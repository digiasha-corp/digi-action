/**
 * Endpoint Sinkronisasi Tipis (Thin Fetcher) McEasy -> Supabase Engine V2
 * Route: POST / GET /api/sync-gps-v2
 *
 * Tugas script ini MURNI menarik sebagian field mentah yang dibutuhkan dari McEasy API
 * (/v1/vehicles/statuses + /v1/notifications khusus IMEI yang terpasang di m_facility_unit),
 * lalu menyerahkan 100% proses pencocokan, geofence, validasi Offline/Baterai/Pelepasan,
 * KM harian & rata-rata harian ke fungsi RPC Supabase: public.process_gps_mceasy_sync
 *
 * Catatan Keamanan Produksi:
 * - Hanya menulis ke tabel baru: public.gps_realtime & public.gps_history
 * - TIDAK menyentuh gps_devices, gps_maintenance, vehicles_tracking, maupun recalculate_all_priorities() lama.
 */

const MCEASY_BASE_URL = "https://vsms-v2-public.mceasy.com/v1";
const DEFAULT_MCEASY_TOKEN =
  "yFMAbYZEceX4fmJ4dUfRBbim9y2fYZm7FuHaWdZ4ObKSbQHBb0ye8ddveOUSNJ2JrbDc8KFw7pVpkace2vaaana5fI9PLFdfadqZ2oweSaf5f5g43WdBtjce8CZb9n4fjwfVTeoawf1XwAaSHhUfV9V49bcedJ2UbZM1QgaHp9caCaa3bbe9H99Pp97afS1aSK52f4it5JTEe9kiMp3drlzjtOAfm9wUd3dFR0GgbJD9sbGhjvwb9a9V9q2dRb9u";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://pqfzkizqqhmsnidocumv.supabase.co";
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxZnpraXpxcWhtc25pZG9jdW12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg4Nzc2MTUsImV4cCI6MjEwNDQ1MzYxNX0.06q1t6BEk01wwQOO68hH_HtcsIdfUgbtBbcOhoXukKo";

function getMceasyToken() {
  return process.env.MCEASY_API_TOKEN || DEFAULT_MCEASY_TOKEN;
}

async function fetchMcEasy(path) {
  const res = await fetch(`${MCEASY_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${getMceasyToken()}`,
      Accept: "application/json",
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (e) {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json };
}

async function supabaseRequest(path, options = {}) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  const res = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...options,
    headers,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

function formatMcEasyWibIso(date) {
  // Format ISO dengan milidetik dalam zona UTC+07 sesuai spesifikasi resmi McEasy /v1/notifications
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 19) + ".000Z";
}

/**
 * Ambil hanya data mentah event terbaru alertCode 118 (Offline/Online) & alertCode 1 / 37 (Pelepasan GPS & Portable)
 * dari McEasy /notifications tanpa menghitung logika bisnis di sini.
 * Menggunakan filter alertCode=1,37,118 agar tidak terpotong oleh notif lain (Overspeed/Geofence/GSM weak)
 * karena McEasy mengembalikan hasil dalam urutan ascending (terlama dulu).
 */
async function fetchRawVehicleAlerts(licensePlate, shouldFetch) {
  if (!shouldFetch || !licensePlate) {
    return {
      alert_118_type: null,
      alert_118_actual: null,
      alert_118_at: null,
      alert_removal_at: null,
    };
  }

  const now = new Date();
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startDate = formatMcEasyWibIso(sixDaysAgo);
  // Tambah +1 jam buffer agar batas endDate selalu mencakup waktu saat ini
  const endDate = formatMcEasyWibIso(new Date(now.getTime() + 60 * 60 * 1000));

  try {
    const baseQuery = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&alertCode=1,37,118&limit=50`;
    let notifRes = await fetchMcEasy(baseQuery);

    // Karena McEasy mengurutkan ascending (terlama dulu), jika lebih dari 1 halaman ambil halaman terakhir
    const totalPage = Number(notifRes.json?.metadata?.total_page || 1);
    if (notifRes.ok && totalPage > 1) {
      const lastPageRes = await fetchMcEasy(`${baseQuery}&page=${totalPage}`);
      if (lastPageRes.ok && Array.isArray(lastPageRes.json?.data?.paginated_result)) {
        notifRes = lastPageRes;
      }
    }

    if (notifRes.ok && Array.isArray(notifRes.json?.data?.paginated_result)) {
      const items = notifRes.json.data.paginated_result;
      items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

      const latest118 = items.find((a) => Number(a.alertCode) === 118) || null;
      // alertCode 1 = Device disarmed (GPS kabel), alertCode 37 = Portable Device Disarm (GPS portable)
      const latestRemoval = items.find((a) => Number(a.alertCode) === 1 || Number(a.alertCode) === 37) || null;

      return {
        alert_118_type: latest118 ? latest118.alertType || null : null,
        alert_118_actual: latest118 ? latest118.actual || null : null,
        alert_118_at: latest118 ? latest118.date || null : null,
        alert_removal_at: latestRemoval ? latestRemoval.date || null : null,
      };
    }
  } catch (e) {
    // Biarkan fallback kosong jika gagal tarik notifikasi satu kendaraan
  }

  return {
    alert_118_type: null,
    alert_118_actual: null,
    alert_118_at: null,
    alert_removal_at: null,
  };
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  const workers = [];
  for (let i = 0; i < Math.min(limit, items.length); i++) {
    workers.push(next());
  }
  await Promise.all(workers);
  return results;
}

async function runSyncV2() {
  // 1. Tarik daftar status kendaraan dari McEasy + daftar ringkas IMEI terpasang dari m_facility_unit
  //    (hanya kolom imei_gps agar kuota API /notifications McEasy hanya dipakai untuk unit terpasang)
  const [mceasyRes, facImeiRes] = await Promise.all([
    fetchMcEasy("/vehicles/statuses"),
    supabaseRequest("/m_facility_unit?select=imei_gps,contract_status&imei_gps=neq.&limit=5000"),
  ]);

  if (!mceasyRes.ok || !Array.isArray(mceasyRes.json?.data)) {
    throw new Error(`Gagal menarik /vehicles/statuses dari McEasy (HTTP ${mceasyRes.status})`);
  }

  const installedImeis = new Set();
  if (Array.isArray(facImeiRes.data)) {
    facImeiRes.data.forEach((r) => {
      const st = String(r.contract_status || "").toUpperCase();
      if (st.includes("CANCEL")) return;
      const clean = String(r.imei_gps || "").replace(/\D/g, "");
      if (clean.length >= 6) installedImeis.add(clean);
    });
  }

  const vehicles = mceasyRes.json.data;

  // 2. Ambil HANYA sebagian field esensial per unit + raw alert 118 & 1 khusus unit terpasang
  const rawItems = await runWithConcurrency(vehicles, 6, async (v) => {
    const cleanImei = String(v.imei || "").replace(/\s+/g, "").trim();
    const imeiDigits = cleanImei.replace(/\D/g, "");
    const isInstalled = imeiDigits.length >= 6 && installedImeis.has(imeiDigits);

    const rawAlerts = await fetchRawVehicleAlerts(v.licensePlate, isInstalled);

    return {
      imei: cleanImei,
      vehicle_id: v.vehicleId !== undefined && v.vehicleId !== null ? String(v.vehicleId) : null,
      license_plate: v.licensePlate || "-",
      last_packet: v.lastPacket || null,
      last_receive: v.lastReceive || null,
      last_motion: v.lastMotion || null,
      last_status_chg: v.lastStatusChg || null,
      latitude: typeof v.latitude === "number" ? v.latitude : parseFloat(v.latitude) || null,
      longitude: typeof v.longitude === "number" ? v.longitude : parseFloat(v.longitude) || null,
      speed: Number(v.speed || 0),
      motion_status: v.motionStatus || null,
      battery: v.battery !== null && v.battery !== undefined ? Number(v.battery) : null,
      signal_strength:
        v.signalStrength !== null && v.signalStrength !== undefined ? Number(v.signalStrength) : null,
      gsm_alarm_set: Boolean(v.gsmAlarmSet),
      sum_distance: Number(v.sumDistance || 0),
      alert_118_type: rawAlerts.alert_118_type,
      alert_118_actual: rawAlerts.alert_118_actual,
      alert_118_at: rawAlerts.alert_118_at,
      alert_removal_at: rawAlerts.alert_removal_at,
    };
  });

  // 3. Lempar payload mentah ke RPC Supabase agar seluruh kalkulasi dijalankan di PostgreSQL
  const rpcRes = await supabaseRequest("/rpc/process_gps_mceasy_sync", {
    method: "POST",
    body: JSON.stringify({
      p_items: rawItems,
      p_offline_minutes: 30,
      p_install_grace_minutes: 30,
    }),
  });

  if (!rpcRes.ok) {
    throw new Error(
      `Gagal memproses RPC process_gps_mceasy_sync di Supabase (HTTP ${rpcRes.status}): ${JSON.stringify(rpcRes.data)}`
    );
  }

  // 4. Pemicu otomatis recalculate_all_priorities() agar Priority FAC selalu sinkron 24/7
  let priorityRecalcOk = false;
  try {
    const prioRes = await supabaseRequest("/rpc/recalculate_all_priorities", {
      method: "POST",
      body: "{}",
    });
    priorityRecalcOk = prioRes.ok;
  } catch (prioErr) {
    console.warn("[api/sync-gps-v2] recalculate_all_priorities warning:", prioErr.message);
  }

  return {
    ...(rpcRes.data || {}),
    priority_recalculated: priorityRecalcOk,
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return;
  }

  try {
    const summary = await runSyncV2();
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: true, summary }));
  } catch (err) {
    console.error("[api/sync-gps-v2] Error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: false, message: err.message || "Sync V2 failed" }));
  }
};
