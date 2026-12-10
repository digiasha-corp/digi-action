/**
 * Vercel Serverless Function (ESM)
 * Proxy Real-Time ke McEasy VSMS v2 Public API
 * Endpoint: GET /api/mceasy?action=check_imei&imei=XXXXXXXXXXXXXXX
 */

const MCEASY_BASE_URL = 'https://vsms-v2-public.mceasy.com/v1'

function getToken() {
  const token = process.env.MCEASY_API_TOKEN
  if (!token) {
    throw new Error(
      'MCEASY_API_TOKEN belum dikonfigurasi di Environment Variables Vercel project digi-action-v2.',
    )
  }
  return token
}

function formatDateWibIso(date) {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000)
  return wib.toISOString().slice(0, 19) + '.000Z'
}

async function fetchMcEasyJson(path) {
  const res = await fetch(`${MCEASY_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${getToken()}`,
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

async function checkVehicleAlerts(licensePlate, lastReceiveIso) {
  const now = new Date()
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)
  const startDate = formatDateWibIso(sixDaysAgo)
  const endDate = formatDateWibIso(new Date(now.getTime() + 60 * 60 * 1000))

  let latestStatusAlert = null
  let latestRemovalAlert = null
  let latestLowPowerAlert = null
  let isOffline = false
  let offlineReason = ''
  let alertCheckError = null

  if (licensePlate) {
    try {
      const baseQuery = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&alertCode=1,2,37,118&limit=50`
      let notifRes = await fetchMcEasyJson(baseQuery)

      const totalPage = Number(notifRes.json?.metadata?.total_page || 1)
      if (notifRes.ok && totalPage > 1) {
        const lastPageRes = await fetchMcEasyJson(`${baseQuery}&page=${totalPage}`)
        if (lastPageRes.ok && Array.isArray(lastPageRes.json?.data?.paginated_result)) {
          notifRes = lastPageRes
        }
      }

      if (notifRes.ok && notifRes.json?.data?.paginated_result) {
        const items = notifRes.json.data.paginated_result
        items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())

        latestStatusAlert = items.find((a) => Number(a.alertCode) === 118) || null
        latestRemovalAlert =
          items.find((a) => Number(a.alertCode) === 1 || Number(a.alertCode) === 37) || null
        latestLowPowerAlert = items.find((a) => Number(a.alertCode) === 2) || null
      }
    } catch (err) {
      alertCheckError = err instanceof Error ? err.message : String(err)
    }
  }

  if (latestStatusAlert) {
    const typeText = String(latestStatusAlert.alertType || '').toLowerCase()
    const actualText = String(latestStatusAlert.actual || '').toLowerCase()
    const isBackOnline =
      typeText.includes('back online') ||
      typeText.includes('is online') ||
      actualText === 'on_gsm' ||
      actualText === 'online'
    const isOfflineEvent = typeText.includes('offline') || actualText.includes('off')

    if (isOfflineEvent && !isBackOnline) {
      const hasNewerReceive =
        lastReceiveIso &&
        latestStatusAlert.date &&
        new Date(lastReceiveIso).getTime() > new Date(latestStatusAlert.date).getTime()
      if (!hasNewerReceive) {
        isOffline = true
        offlineReason = `Notifikasi McEasy: ${latestStatusAlert.alertType}`
      }
    }
  }

  if (!isOffline) {
    if (lastReceiveIso) {
      const diffMins = (now.getTime() - new Date(lastReceiveIso).getTime()) / (1000 * 60)
      if (diffMins >= 30) {
        isOffline = true
        const durationLabel =
          diffMins >= 1440
            ? `${Math.floor(diffMins / 1440)} hari ${Math.floor((diffMins % 1440) / 60)} jam`
            : diffMins >= 60
              ? `${Math.floor(diffMins / 60)} jam ${Math.round(diffMins % 60)} mnt`
              : `${Math.round(diffMins)} menit`
        offlineReason = `Tidak ada komunikasi GSM selama ${durationLabel} (melebihi batas 30 menit)`
      }
    } else {
      isOffline = true
      offlineReason = 'Belum ada komunikasi sinyal GSM dari perangkat'
    }
  }

  return {
    isOffline,
    offlineReason,
    latestStatusAlert,
    latestRemovalAlert,
    latestLowPowerAlert,
    alertCheckError,
  }
}

async function handleCheckImei(imeiRaw) {
  const targetImei = String(imeiRaw || '').replace(/\s+/g, '').trim()
  if (!targetImei) {
    return { status: 400, body: { success: false, message: 'Parameter imei wajib diisi.' } }
  }

  const statusesRes = await fetchMcEasyJson('/vehicles/statuses')
  if (!statusesRes.ok || !Array.isArray(statusesRes.json?.data)) {
    return {
      status: 502,
      body: {
        success: false,
        message: 'Gagal menghubungi server McEasy API.',
        detail: statusesRes.json?.message || `HTTP ${statusesRes.status}`,
      },
    }
  }

  const vehicles = statusesRes.json.data
  const matched = vehicles.find(
    (v) => String(v.imei || '').replace(/\s+/g, '').trim() === targetImei,
  )

  if (!matched) {
    return {
      status: 200,
      body: {
        success: true,
        found: false,
        imei: targetImei,
        message: `IMEI ${targetImei} tidak ditemukan di server McEasy.`,
      },
    }
  }

  let liveData = matched
  if (matched.vehicleId) {
    try {
      const detailRes = await fetchMcEasyJson(`/vehicles/${matched.vehicleId}/status`)
      if (detailRes.ok && detailRes.json?.data) {
        liveData = { ...matched, ...detailRes.json.data }
      }
    } catch {
      // Fallback ke data /vehicles/statuses
    }
  }

  const lastPacket = liveData.lastPacket || liveData.lastMotion || null
  const lastReceive = liveData.lastReceive || liveData.lastPacket || null
  const alertInfo = await checkVehicleAlerts(liveData.licensePlate, lastReceive)
  const latNum =
    typeof liveData.latitude === 'number'
      ? liveData.latitude
      : parseFloat(liveData.latitude) || null
  const lngNum =
    typeof liveData.longitude === 'number'
      ? liveData.longitude
      : parseFloat(liveData.longitude) || null
  const gmapsUrl =
    latNum !== null && lngNum !== null && (latNum !== 0 || lngNum !== 0)
      ? `https://www.google.com/maps?q=${latNum},${lngNum}`
      : null

  return {
    status: 200,
    body: {
      success: true,
      found: true,
      data: {
        vehicle_id: liveData.vehicleId || null,
        imei: liveData.imei || targetImei,
        license_plate: liveData.licensePlate || '-',
        vehicle_groups: Array.isArray(liveData.vehicleGroups) ? liveData.vehicleGroups : [],
        latitude: latNum,
        longitude: lngNum,
        gmaps_url: gmapsUrl,
        battery:
          liveData.battery !== null && liveData.battery !== undefined
            ? Number(liveData.battery)
            : null,
        gsm_alarm: Boolean(liveData.gsmAlarmSet),
        signal_strength:
          liveData.signalStrength !== null && liveData.signalStrength !== undefined
            ? Number(liveData.signalStrength)
            : null,
        motion_status: liveData.motionStatus || '-',
        speed: Number(liveData.speed || 0),
        sum_distance: Number(liveData.sumDistance || 0),
        last_packet: lastPacket,
        last_receive: lastReceive,
        is_offline: alertInfo.isOffline,
        offline_reason: alertInfo.offlineReason,
        latest_status_alert: alertInfo.latestStatusAlert
          ? {
              alertCode: alertInfo.latestStatusAlert.alertCode,
              alertType: alertInfo.latestStatusAlert.alertType,
              date: alertInfo.latestStatusAlert.date,
            }
          : null,
        latest_removal_alert: alertInfo.latestRemovalAlert
          ? {
              alertCode: alertInfo.latestRemovalAlert.alertCode,
              alertType: alertInfo.latestRemovalAlert.alertType,
              date: alertInfo.latestRemovalAlert.date,
            }
          : null,
        checked_at: new Date().toISOString(),
      },
    },
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    res.statusCode = 200
    res.end()
    return
  }

  try {
    let query = req.query
    if (!query) {
      const parsedUrl = new URL(req.url, 'http://localhost')
      query = Object.fromEntries(parsedUrl.searchParams.entries())
    }

    const action = query.action || 'check_imei'
    const result =
      action === 'check_imei'
        ? await handleCheckImei(query.imei)
        : { status: 400, body: { success: false, message: `Action '${action}' tidak dikenali.` } }

    res.statusCode = result.status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(result.body))
  } catch (err) {
    console.error('[api/mceasy] Error:', err)
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(
      JSON.stringify({
        success: false,
        message: err instanceof Error ? err.message : 'Internal server error',
      }),
    )
  }
}
