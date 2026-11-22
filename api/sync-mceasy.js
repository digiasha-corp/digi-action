/**
 * Vercel Cron (setiap 30 menit) & Manual Trigger Endpoint
 * Sinkronisasi Berkala McEasy GPS -> Supabase (vehicles_tracking & vehicles_tracking_history)
 * Evaluasi otomatis:
 * - Code 4: Baterai Lemah (battery < 30%)
 * - Code 5: Unit Geser (jarak > radius_meter dari seluruh geofence mitra di m_dealer_geofences)
 * - Code 6: Pelepasan GPS (Notification Alert alertCode: 1 dalam 72 jam terakhir)
 * - Code 7: GPS Offline (Notification Alert alertCode: 118 ATAU lastPacket >= 3 jam)
 * + Hitung KM Hari Ini, Rata-rata Harian (7 hari), dan Link Google Maps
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

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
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

function getWibDateStr(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

/**
 * Evaluasi alerts McEasy (Offline alertCode 118 + Pelepasan GPS alertCode 1)
 * + backup 3 jam lastPacket untuk Offline
 */
async function evaluateVehicleAlerts(licensePlate, lastPacketIso, shouldFetchAlerts) {
  const now = new Date();
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startDate = sixDaysAgo.toISOString().slice(0, 10);
  const endDate = now.toISOString().slice(0, 10);

  let isOffline = false;
  let offlineReason = "";
  let hasRemovalAlert = false;
  let removalAlertAt = null;

  if (shouldFetchAlerts && licensePlate) {
    try {
      const q = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${startDate}&endDate=${endDate}&limit=30`;
      const notifRes = await fetchMcEasy(q);
      if (notifRes.ok && Array.isArray(notifRes.json?.data?.paginated_result)) {
        const items = notifRes.json.data.paginated_result;
        items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

        const latestStatus = items.find((a) => Number(a.alertCode) === 118);
        if (latestStatus) {
          const typeText = String(latestStatus.alertType || "").toLowerCase();
          const actualText = String(latestStatus.actual || "").toLowerCase();
          const isBackOnline =
            typeText.includes("back online") ||
            typeText.includes("is online") ||
            actualText === "on_gsm" ||
            actualText === "online";
          const isOfflineEvent = typeText.includes("offline") || actualText.includes("off");
          if (isOfflineEvent && !isBackOnline) {
            isOffline = true;
            offlineReason = `Alert McEasy: ${latestStatus.alertType}`;
          }
        }

        // Cek Pelepasan GPS (alertCode: 1) dalam 72 jam terakhir
        const latestRemoval = items.find((a) => Number(a.alertCode) === 1);
        if (latestRemoval && latestRemoval.date) {
          const ageHours = (now.getTime() - new Date(latestRemoval.date).getTime()) / (1000 * 60 * 60);
          if (ageHours <= 72) {
            hasRemovalAlert = true;
            removalAlertAt = latestRemoval.date;
          }
        }
      }
    } catch (e) {
      // Lanjut ke backup rule jika request notifikasi gagal
    }
  }

  // Backup rule 3 jam lastPacket (interval GPS 10 menit saat berhenti)
  if (!isOffline) {
    if (lastPacketIso) {
      const diffHours = (now.getTime() - new Date(lastPacketIso).getTime()) / (1000 * 60 * 60);
      if (diffHours >= 3) {
        isOffline = true;
        const durationLabel =
          diffHours >= 24
            ? `${Math.floor(diffHours / 24)} hari ${Math.floor(diffHours % 24)} jam`
            : `${diffHours.toFixed(1)} jam`;
        offlineReason = `Tidak ada paket data ${durationLabel} (≥ 3 jam)`;
      }
    } else {
      isOffline = true;
      offlineReason = "Belum ada paket data GPS";
    }
  }

  return { isOffline, offlineReason, hasRemovalAlert, removalAlertAt };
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

async function runSync() {
  const nowUtc = new Date().toISOString();
  const todayWib = getWibDateStr(nowUtc);
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Tarik data paralel: McEasy statuses + m_facility_unit + m_dealer_geofences + existing vehicles_tracking (untuk hysteresis baterai) + history 7 hari
  const [mceasyRes, facRes, geoRes, prevTrackRes, histRes] = await Promise.all([
    fetchMcEasy("/vehicles/statuses"),
    supabaseRequest("/m_facility_unit?select=no_fasilitas,dealer_name,nopol,unit,imei_gps,contract_status&limit=5000"),
    supabaseRequest("/m_dealer_geofences?select=dealer_name,label_lokasi,latitude,longitude,radius_meter&is_active=eq.true&limit=2000"),
    supabaseRequest("/vehicles_tracking?select=vehicle_id,is_low_battery&limit=500"),
    supabaseRequest(
      `/vehicles_tracking_history?select=vehicle_id,trip_distance,gps_timestamp,created_at&created_at=gte.${encodeURIComponent(sevenDaysAgoIso)}&order=created_at.asc&limit=20000`
    ),
  ]);

  if (!mceasyRes.ok || !Array.isArray(mceasyRes.json?.data)) {
    throw new Error(`Gagal menarik data dari McEasy API (HTTP ${mceasyRes.status})`);
  }

  const vehicles = mceasyRes.json.data;
  const facilities = Array.isArray(facRes.data) ? facRes.data : [];
  const geofences = Array.isArray(geoRes.data) ? geoRes.data : [];
  const prevTrackRows = Array.isArray(prevTrackRes.data) ? prevTrackRes.data : [];
  const historyRows = Array.isArray(histRes.data) ? histRes.data : [];

  const prevLowBatMap = new Map();
  prevTrackRows.forEach((p) => {
    if (p.vehicle_id) prevLowBatMap.set(String(p.vehicle_id), Boolean(p.is_low_battery));
  });

  // Map IMEI -> Facility Unit (prioritaskan LIVE / EXTEND / ON PROCESS)
  const imeiToFacility = new Map();
  facilities.forEach((f) => {
    const imei = String(f.imei_gps || "").replace(/\s+/g, "").trim();
    if (!imei || imei === "-" || imei.length < 5) return;
    const statusUp = String(f.contract_status || "").toUpperCase();
    const isLive = statusUp.includes("LIVE") || statusUp.includes("EXTEND") || statusUp.includes("ON PROCESS");
    if (!imeiToFacility.has(imei) || isLive) {
      imeiToFacility.set(imei, f);
    }
  });

  // Map dealer_name (lowercase) -> Array of Geofences
  const dealerGeofencesMap = new Map();
  geofences.forEach((g) => {
    const key = String(g.dealer_name || "").trim().toLowerCase();
    if (!key) return;
    if (!dealerGeofencesMap.has(key)) dealerGeofencesMap.set(key, []);
    dealerGeofencesMap.get(key).push(g);
  });

  // Hitung KM harian per vehicle_id dari vehicles_tracking_history (menggunakan max trip_distance atau delta)
  // Catatan: kita juga simpan total_distance di vehicles_tracking; untuk history kita kelompokkan per tanggal WIB
  const kmStatsByVehicle = new Map(); // vehicle_id -> Map(dateWib -> { maxTrip })
  historyRows.forEach((h) => {
    const vId = String(h.vehicle_id || "");
    if (!vId) return;
    const dStr = getWibDateStr(h.gps_timestamp || h.created_at);
    if (!kmStatsByVehicle.has(vId)) kmStatsByVehicle.set(vId, new Map());
    const dayMap = kmStatsByVehicle.get(vId);
    const val = Number(h.trip_distance || 0);
    const cur = dayMap.get(dStr) || 0;
    if (val > cur) dayMap.set(dStr, val);
  });

  // 2. Evaluasi setiap unit kendaraan (dengan batasan concurrency 6 untuk call /notifications khusus unit terpasang)
  const evaluatedRecords = await runWithConcurrency(vehicles, 6, async (item) => {
    const vId = String(item.vehicleId);
    const imei = String(item.imei || "").replace(/\s+/g, "").trim();
    const matchedFac = imeiToFacility.get(imei) || null;
    const dealerName = matchedFac ? matchedFac.dealer_name : null;

    const lat = typeof item.latitude === "number" ? item.latitude : parseFloat(item.latitude) || 0;
    const lng = typeof item.longitude === "number" ? item.longitude : parseFloat(item.longitude) || 0;
    const hasValidCoords = lat !== 0 || lng !== 0;

    const lastPacket = item.lastPacket || item.lastMotion || item.lastReceive || null;
    const battery = item.battery !== null && item.battery !== undefined ? Number(item.battery) : null;
    // Hysteresis Baterai: aktif saat < 30%, dan baru SOLVE (false) ketika baterai > 50%
    const wasLowBattery = prevLowBatMap.get(vId) || false;
    const isLowBattery =
      battery !== null
        ? (battery < 30 ? true : (wasLowBattery && battery <= 50 ? true : false))
        : wasLowBattery;

    // Fetch notification alerts hanya untuk unit yang terpasang di fasilitas agar cepat & hemat kuota API
    const alertEval = await evaluateVehicleAlerts(item.licensePlate, lastPacket, Boolean(matchedFac));

    // Evaluasi Multi-Geofence Mitra (batas default 50m)
    let isOutOfGeofence = false;
    let nearestGeofenceLabel = null;
    let distanceFromGeofenceM = null;

    if (dealerName && hasValidCoords) {
      const dealerFences = dealerGeofencesMap.get(dealerName.trim().toLowerCase()) || [];
      if (dealerFences.length > 0) {
        let minDist = Infinity;
        let nearest = null;
        let insideAny = false;

        for (const gf of dealerFences) {
          const dist = haversineMeters(lat, lng, Number(gf.latitude), Number(gf.longitude));
          const rad = Number(gf.radius_meter || 50);
          if (dist <= rad) insideAny = true;
          if (dist < minDist) {
            minDist = dist;
            nearest = gf;
          }
        }

        distanceFromGeofenceM = isFinite(minDist) ? minDist : null;
        nearestGeofenceLabel = nearest ? nearest.label_lokasi : null;
        isOutOfGeofence = !insideAny;
      }
    }

    // Hitung KM Hari Ini & Rata-rata Harian (7 hari)
    const liveTripKm = Number(item.tripDistance || 0);
    const dayMap = kmStatsByVehicle.get(vId) || new Map();
    const prevTodayMax = dayMap.get(todayWib) || 0;
    const kmToday = Number(Math.max(prevTodayMax, liveTripKm).toFixed(2));
    dayMap.set(todayWib, kmToday);

    const dayValues = Array.from(dayMap.values());
    const kmDailyAvg =
      dayValues.length > 0
        ? Number((dayValues.reduce((acc, n) => acc + n, 0) / dayValues.length).toFixed(2))
        : kmToday;

    // Susun auto_status_codes sesuai kode FAC: 4=Baterai Lemah, 5=Geser, 6=Pelepasan, 7=Offline
    const autoCodes = [];
    if (isLowBattery) autoCodes.push("4");
    if (isOutOfGeofence) autoCodes.push("5");
    if (alertEval.hasRemovalAlert) autoCodes.push("6");
    if (alertEval.isOffline) autoCodes.push("7");

    const groupName = Array.isArray(item.vehicleGroups) && item.vehicleGroups.length > 0 ? item.vehicleGroups[0] : null;
    const gmapsUrl = hasValidCoords ? `https://www.google.com/maps?q=${lat},${lng}` : null;

    const trackingRow = {
      vehicle_id: vId,
      plate_number: String(item.licensePlate || "-"),
      vehicle_name: item.device?.deviceName || "Concox AT4",
      imei: imei || null,
      vehicle_group_name: groupName,
      company_name: String(item.companyName || "PT SURYA SARANA INVESTASI"),
      latitude: lat,
      longitude: lng,
      speed: Number(item.speed || 0),
      direction: Number(item.direction || 0),
      engine_on: Boolean(item.engineOn),
      motion_status: String(item.motionStatus || "I"),
      battery: battery,
      signal_strength: item.signalStrength !== null && item.signalStrength !== undefined ? Number(item.signalStrength) : null,
      trip_distance: liveTripKm,
      total_distance: Number(item.sumDistance || 0),
      address: item.address || null,
      gps_updated_at: lastPacket || nowUtc,
      synced_at: nowUtc,
      // Kolom monitoring harian
      dealer_name: dealerName,
      no_fasilitas: matchedFac ? matchedFac.no_fasilitas : null,
      nopol: matchedFac ? matchedFac.nopol : null,
      unit_desc: matchedFac ? matchedFac.unit : null,
      is_offline: alertEval.isOffline,
      offline_reason: alertEval.offlineReason || null,
      is_low_battery: isLowBattery,
      is_out_of_geofence: isOutOfGeofence,
      nearest_geofence_label: nearestGeofenceLabel,
      distance_from_geofence_m: distanceFromGeofenceM,
      has_removal_alert: alertEval.hasRemovalAlert,
      removal_alert_at: alertEval.removalAlertAt,
      km_today: kmToday,
      km_daily_avg: kmDailyAvg,
      gmaps_url: gmapsUrl,
      auto_status_codes: autoCodes,
    };

    const historyRow = hasValidCoords
      ? {
          vehicle_id: vId,
          plate_number: String(item.licensePlate || "-"),
          latitude: lat,
          longitude: lng,
          speed: Number(item.speed || 0),
          direction: Number(item.direction || 0),
          engine_on: Boolean(item.engineOn),
          motion_status: String(item.motionStatus || "I"),
          battery: battery,
          trip_distance: liveTripKm,
          gps_timestamp: lastPacket || nowUtc,
          created_at: nowUtc,
        }
      : null;

    return { trackingRow, historyRow };
  });

  const trackingPayload = evaluatedRecords.map((r) => r.trackingRow);
  const historyPayload = evaluatedRecords.map((r) => r.historyRow).filter(Boolean);

  // 3. Upsert ke public.vehicles_tracking
  const upsertRes = await supabaseRequest("/vehicles_tracking", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(trackingPayload),
  });

  if (!upsertRes.ok) {
    throw new Error(`Gagal upsert vehicles_tracking (HTTP ${upsertRes.status}): ${JSON.stringify(upsertRes.data)}`);
  }

  // 4. Insert snapshot ke public.vehicles_tracking_history
  if (historyPayload.length > 0) {
    await supabaseRequest("/vehicles_tracking_history", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(historyPayload),
    });
  }

  // 5. Otomatis pemicu recalculate_all_priorities() agar Priority FAC selalu ter-update 24/7
  let priorityRecalcOk = false;
  try {
    const rpcRes = await supabaseRequest("/rpc/recalculate_all_priorities", {
      method: "POST",
      body: "{}",
    });
    priorityRecalcOk = rpcRes.ok;
  } catch (rpcErr) {
    console.warn("[api/sync-mceasy] recalculate_all_priorities warning:", rpcErr.message);
  }

  const summary = {
    synced_at: nowUtc,
    total_vehicles: trackingPayload.length,
    matched_facilities: trackingPayload.filter((r) => r.no_fasilitas).length,
    geofences_loaded: geofences.length,
    offline_count: trackingPayload.filter((r) => r.is_offline).length,
    low_battery_count: trackingPayload.filter((r) => r.is_low_battery).length,
    out_of_geofence_count: trackingPayload.filter((r) => r.is_out_of_geofence).length,
    removal_alert_count: trackingPayload.filter((r) => r.has_removal_alert).length,
    priority_recalculated: priorityRecalcOk,
  };

  return summary;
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
    const summary = await runSync();
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: true, summary }));
  } catch (err) {
    console.error("[api/sync-mceasy] Error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: false, message: err.message || "Sync failed" }));
  }
};
