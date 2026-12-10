/**
 * Vercel Serverless Function (ESM)
 * Endpoint Sinkronisasi Tipis McEasy -> Supabase Engine V2
 * Route: POST / GET /api/sync-gps-v2
 */

const MCEASY_BASE_URL = 'https://vsms-v2-public.mceasy.com/v1'

function getMceasyToken() {
  const token = process.env.MCEASY_API_TOKEN
  if (!token) {
    throw new Error(
      'MCEASY_API_TOKEN belum dikonfigurasi di Environment Variables Vercel project digi-action-v2.',
    )
  }
  return token
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL / SUPABASE_KEY belum dikonfigurasi di Environment Variables.')
  }
  return { url, key }
}

async function fetchMcEasy(path) {
  const res = await fetch(`${MCEASY_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${getMceasyToken()}`,
      Accept: 'application/json',
    },
  })
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  return { ok: res.ok, status: res.status, json }
}

async function supabaseRequest(path, options = {}) {
  const { url, key } = getSupabaseConfig()
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  const res = await fetch(`${url}/rest/v1${path}`, {
    ...options,
    headers,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { ok: res.ok, status: res.status, data }
}

function formatMcEasyWibIso(date) {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000)
  return wib.toISOString().slice(0, 19) + '.000Z'
}

async function fetchRawVehicleAlerts(licensePlate, shouldFetch) {
  if (!shouldFetch || !licensePlate) {
    return {
      alert_118_type: null,
      alert_118_actual: null,
      alert_118_at: null,
      alert_removal_at: null,
    }
  }

  const now = new Date()
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)
  const startDate = formatMcEasyWibIso(sixDaysAgo)
  const endDate = formatMcEasyWibIso(new Date(now.getTime() + 60 * 60 * 1000))

  try {
    const baseQuery = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&alertCode=1,37,118&limit=50`
    let notifRes = await fetchMcEasy(baseQuery)

    const totalPage = Number(notifRes.json?.metadata?.total_page || 1)
    if (notifRes.ok && totalPage > 1) {
      const lastPageRes = await fetchMcEasy(`${baseQuery}&page=${totalPage}`)
      if (lastPageRes.ok && Array.isArray(lastPageRes.json?.data?.paginated_result)) {
        notifRes = lastPageRes
      }
    }

    if (notifRes.ok && Array.isArray(notifRes.json?.data?.paginated_result)) {
      const items = notifRes.json.data.paginated_result
      items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())

      const latest118 = items.find((a) => Number(a.alertCode) === 118) || null
      const latestRemoval =
        items.find((a) => Number(a.alertCode) === 1 || Number(a.alertCode) === 37) || null

      return {
        alert_118_type: latest118 ? latest118.alertType || null : null,
        alert_118_actual: latest118 ? latest118.actual || null : null,
        alert_118_at: latest118 ? latest118.date || null : null,
        alert_removal_at: latestRemoval ? latestRemoval.date || null : null,
      }
    }
  } catch {
    // Fallback kosong jika gagal tarik notifikasi satu kendaraan
  }

  return {
    alert_118_type: null,
    alert_118_actual: null,
    alert_118_at: null,
    alert_removal_at: null,
  }
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length)
  let idx = 0
  async function next() {
    while (idx < items.length) {
      const current = idx++
      results[current] = await worker(items[current], current)
    }
  }
  const workers = []
  for (let i = 0; i < Math.min(limit, items.length); i++) {
    workers.push(next())
  }
  await Promise.all(workers)
  return results
}

async function runSyncV2() {
  const [mceasyRes, facImeiRes] = await Promise.all([
    fetchMcEasy('/vehicles/statuses'),
    supabaseRequest('/m_facility_unit?select=imei_gps,contract_status&imei_gps=neq.&limit=5000'),
  ])

  if (!mceasyRes.ok || !Array.isArray(mceasyRes.json?.data)) {
    throw new Error(`Gagal menarik /vehicles/statuses dari McEasy (HTTP ${mceasyRes.status})`)
  }

  const installedImeis = new Set()
  if (Array.isArray(facImeiRes.data)) {
    facImeiRes.data.forEach((r) => {
      const st = String(r.contract_status || '').toUpperCase()
      if (st.includes('CANCEL')) return
      const clean = String(r.imei_gps || '').replace(/\D/g, '')
      if (clean.length >= 6) installedImeis.add(clean)
    })
  }

  const vehicles = mceasyRes.json.data

  const rawItems = await runWithConcurrency(vehicles, 6, async (v) => {
    const cleanImei = String(v.imei || '').replace(/\s+/g, '').trim()
    const imeiDigits = cleanImei.replace(/\D/g, '')
    const isInstalled = imeiDigits.length >= 6 && installedImeis.has(imeiDigits)
    const rawAlerts = await fetchRawVehicleAlerts(v.licensePlate, isInstalled)

    return {
      imei: cleanImei,
      vehicle_id: v.vehicleId !== undefined && v.vehicleId !== null ? String(v.vehicleId) : null,
      license_plate: v.licensePlate || '-',
      last_packet: v.lastPacket || null,
      last_receive: v.lastReceive || null,
      last_motion: v.lastMotion || null,
      last_status_chg: v.lastStatusChg || null,
      latitude: typeof v.latitude === 'number' ? v.latitude : parseFloat(v.latitude) || null,
      longitude: typeof v.longitude === 'number' ? v.longitude : parseFloat(v.longitude) || null,
      speed: Number(v.speed || 0),
      motion_status: v.motionStatus || null,
      battery: v.battery !== null && v.battery !== undefined ? Number(v.battery) : null,
      signal_strength:
        v.signalStrength !== null && v.signalStrength !== undefined
          ? Number(v.signalStrength)
          : null,
      gsm_alarm_set: Boolean(v.gsmAlarmSet),
      sum_distance: Number(v.sumDistance || 0),
      alert_118_type: rawAlerts.alert_118_type,
      alert_118_actual: rawAlerts.alert_118_actual,
      alert_118_at: rawAlerts.alert_118_at,
      alert_removal_at: rawAlerts.alert_removal_at,
    }
  })

  const rpcRes = await supabaseRequest('/rpc/process_gps_mceasy_sync', {
    method: 'POST',
    body: JSON.stringify({
      p_items: rawItems,
      p_offline_minutes: 30,
      p_install_grace_minutes: 30,
    }),
  })

  if (!rpcRes.ok) {
    throw new Error(
      `Gagal memproses RPC process_gps_mceasy_sync di Supabase (HTTP ${rpcRes.status}): ${JSON.stringify(rpcRes.data)}`,
    )
  }

  let priorityRecalcOk = false
  try {
    const prioRes = await supabaseRequest('/rpc/recalculate_all_priorities', {
      method: 'POST',
      body: '{}',
    })
    priorityRecalcOk = prioRes.ok
  } catch {
    // Non-blocking
  }

  return {
    ...(rpcRes.data || {}),
    priority_recalculated: priorityRecalcOk,
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    res.statusCode = 200
    res.end()
    return
  }

  try {
    const summary = await runSyncV2()
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ success: true, summary }))
  } catch (err) {
    console.error('[api/sync-gps-v2] Error:', err)
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(
      JSON.stringify({
        success: false,
        message: err instanceof Error ? err.message : 'Sync V2 failed',
      }),
    )
  }
}
