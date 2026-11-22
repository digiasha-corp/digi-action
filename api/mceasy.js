/**
 * Vercel Serverless Function & Local Node Handler
 * Proxy Real-Time ke McEasy VSMS v2 Public API
 * Endpoint: GET /api/mceasy?action=check_imei&imei=XXXXXXXXXXXXXXX
 */

const MCEASY_BASE_URL = "https://vsms-v2-public.mceasy.com/v1";
const DEFAULT_MCEASY_TOKEN =
  "yFMAbYZEceX4fmJ4dUfRBbim9y2fYZm7FuHaWdZ4ObKSbQHBb0ye8ddveOUSNJ2JrbDc8KFw7pVpkace2vaaana5fI9PLFdfadqZ2oweSaf5f5g43WdBtjce8CZb9n4fjwfVTeoawf1XwAaSHhUfV9V49bcedJ2UbZM1QgaHp9caCaa3bbe9H99Pp97afS1aSK52f4it5JTEe9kiMp3drlzjtOAfm9wUd3dFR0GgbJD9sbGhjvwb9a9V9q2dRb9u";

function getToken() {
  return process.env.MCEASY_API_TOKEN || DEFAULT_MCEASY_TOKEN;
}

function formatDateUTC(date) {
  return date.toISOString().slice(0, 10);
}

async function fetchMcEasyJson(path) {
  const res = await fetch(`${MCEASY_BASE_URL}${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${getToken()}`,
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

/**
 * Evaluasi status Online/Offline berdasarkan Notification Alert McEasy (alertCode: 118)
 * serta cek indikasi Pelepasan GPS (alertCode: 1) dalam 6 hari terakhir (batas API 168 jam).
 */
async function checkVehicleAlerts(licensePlate, lastPacketIso) {
  const now = new Date();
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startDate = formatDateUTC(sixDaysAgo);
  const endDate = formatDateUTC(now);

  let latestStatusAlert = null;
  let latestRemovalAlert = null;
  let latestLowPowerAlert = null;
  let isOffline = false;
  let offlineReason = "";
  let alertCheckError = null;

  if (licensePlate) {
    try {
      const q = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${startDate}&endDate=${endDate}&limit=50`;
      const notifRes = await fetchMcEasyJson(q);
      if (notifRes.ok && notifRes.json?.data?.paginated_result) {
        const items = notifRes.json.data.paginated_result;
        // Urutkan terbaru ke terlama berdasarkan date
        items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

        latestStatusAlert = items.find((a) => Number(a.alertCode) === 118) || null;
        latestRemovalAlert = items.find((a) => Number(a.alertCode) === 1) || null;
        latestLowPowerAlert = items.find((a) => Number(a.alertCode) === 2) || null;
      }
    } catch (err) {
      alertCheckError = err.message;
    }
  }

  // 1. Cek status offline dari alertCode 118 terbaru
  if (latestStatusAlert) {
    const typeText = String(latestStatusAlert.alertType || "").toLowerCase();
    const actualText = String(latestStatusAlert.actual || "").toLowerCase();
    const isBackOnline =
      typeText.includes("back online") ||
      typeText.includes("is online") ||
      actualText === "on_gsm" ||
      actualText === "online";
    const isOfflineEvent =
      typeText.includes("offline") ||
      actualText.includes("off");

    if (isOfflineEvent && !isBackOnline) {
      isOffline = true;
      offlineReason = `Notifikasi McEasy: ${latestStatusAlert.alertType}`;
    }
  }

  // 2. Backup rule (selalu dievaluasi): karena interval update GPS 10 menit saat berhenti,
  // jika lastPacket >= 3 jam yang lalu (atau kosong), maka dipastikan OFFLINE.
  if (!isOffline) {
    if (lastPacketIso) {
      const diffHours = (now.getTime() - new Date(lastPacketIso).getTime()) / (1000 * 60 * 60);
      if (diffHours >= 3) {
        isOffline = true;
        const durationLabel =
          diffHours >= 24
            ? `${Math.floor(diffHours / 24)} hari ${Math.floor(diffHours % 24)} jam`
            : `${diffHours.toFixed(1)} jam`;
        offlineReason = `Tidak ada paket data selama ${durationLabel} (melebihi batas 3 jam)`;
      }
    } else {
      isOffline = true;
      offlineReason = "Belum ada data paket GPS dari perangkat";
    }
  }

  return {
    isOffline,
    offlineReason,
    latestStatusAlert,
    latestRemovalAlert,
    latestLowPowerAlert,
    alertCheckError,
  };
}

async function handleCheckImei(imeiRaw) {
  const targetImei = String(imeiRaw || "").replace(/\s+/g, "").trim();
  if (!targetImei) {
    return { status: 400, body: { success: false, message: "Parameter imei wajib diisi." } };
  }

  const statusesRes = await fetchMcEasyJson("/vehicles/statuses");
  if (!statusesRes.ok || !Array.isArray(statusesRes.json?.data)) {
    return {
      status: 502,
      body: {
        success: false,
        message: "Gagal menghubungi server McEasy API.",
        detail: statusesRes.json?.message || `HTTP ${statusesRes.status}`,
      },
    };
  }

  const vehicles = statusesRes.json.data;
  const matched = vehicles.find(
    (v) => String(v.imei || "").replace(/\s+/g, "").trim() === targetImei
  );

  if (!matched) {
    return {
      status: 200,
      body: {
        success: true,
        found: false,
        imei: targetImei,
        message: `IMEI ${targetImei} tidak ditemukan di server McEasy.`,
      },
    };
  }

  // Ambil detail status real-time per vehicleId untuk memastikan data paling segar
  let liveData = matched;
  if (matched.vehicleId) {
    try {
      const detailRes = await fetchMcEasyJson(`/vehicles/${matched.vehicleId}/status`);
      if (detailRes.ok && detailRes.json?.data) {
        liveData = { ...matched, ...detailRes.json.data };
      }
    } catch (e) {
      // Gunakan data dari /vehicles/statuses jika endpoint detail gagal
    }
  }

  const lastPacket = liveData.lastPacket || liveData.lastReceive || liveData.lastMotion || null;
  const alertInfo = await checkVehicleAlerts(liveData.licensePlate, lastPacket);

  return {
    status: 200,
    body: {
      success: true,
      found: true,
      data: {
        vehicle_id: liveData.vehicleId || null,
        imei: liveData.imei || targetImei,
        license_plate: liveData.licensePlate || "-",
        vehicle_groups: Array.isArray(liveData.vehicleGroups) ? liveData.vehicleGroups : [],
        latitude: typeof liveData.latitude === "number" ? liveData.latitude : parseFloat(liveData.latitude) || null,
        longitude: typeof liveData.longitude === "number" ? liveData.longitude : parseFloat(liveData.longitude) || null,
        battery: liveData.battery !== null && liveData.battery !== undefined ? Number(liveData.battery) : null,
        battery_alarm: Boolean(liveData.batteryAlarmSet),
        signal_strength: liveData.signalStrength !== null && liveData.signalStrength !== undefined ? Number(liveData.signalStrength) : null,
        engine_on: Boolean(liveData.engineOn),
        motion_status: liveData.motionStatus || "-",
        speed: Number(liveData.speed || 0),
        last_packet: lastPacket,
        last_receive: liveData.lastReceive || null,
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
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return;
  }

  try {
    // Support both Vercel req.query and raw Node req.url
    let query = req.query;
    if (!query) {
      const parsedUrl = new URL(req.url, "http://localhost");
      query = Object.fromEntries(parsedUrl.searchParams.entries());
    }

    const action = query.action || "check_imei";
    let result;

    if (action === "check_imei") {
      result = await handleCheckImei(query.imei);
    } else {
      result = { status: 400, body: { success: false, message: `Action '${action}' tidak dikenali.` } };
    }

    res.statusCode = result.status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(result.body));
  } catch (err) {
    console.error("[api/mceasy] Error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: false, message: err.message || "Internal server error" }));
  }
};
