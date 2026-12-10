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

function formatDateWibIso(date) {
  // Format ISO dengan milidetik dalam zona UTC+07 sesuai spesifikasi resmi McEasy /v1/notifications
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 19) + ".000Z";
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
 * Evaluasi status Online/Offline sesuai Hierarchy V2:
 * 1. Notification Alert McEasy (alertCode: 118) vs lastReceive
 * 2. Umur komunikasi GSM terakhir (NOW - lastReceive >= 30 menit)
 * Serta cek indikasi Pelepasan GPS (alertCode: 1).
 */
async function checkVehicleAlerts(licensePlate, lastReceiveIso) {
  const now = new Date();
  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startDate = formatDateWibIso(sixDaysAgo);
  const endDate = formatDateWibIso(new Date(now.getTime() + 60 * 60 * 1000));

  let latestStatusAlert = null;
  let latestRemovalAlert = null;
  let latestLowPowerAlert = null;
  let isOffline = false;
  let offlineReason = "";
  let alertCheckError = null;

  if (licensePlate) {
    try {
      const baseQuery = `/notifications?licensePlate=${encodeURIComponent(licensePlate)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&alertCode=1,2,37,118&limit=50`;
      let notifRes = await fetchMcEasyJson(baseQuery);

      // Karena McEasy mengurutkan ascending (terlama dulu), jika lebih dari 1 halaman ambil halaman terakhir
      const totalPage = Number(notifRes.json?.metadata?.total_page || 1);
      if (notifRes.ok && totalPage > 1) {
        const lastPageRes = await fetchMcEasyJson(`${baseQuery}&page=${totalPage}`);
        if (lastPageRes.ok && Array.isArray(lastPageRes.json?.data?.paginated_result)) {
          notifRes = lastPageRes;
        }
      }

      if (notifRes.ok && notifRes.json?.data?.paginated_result) {
        const items = notifRes.json.data.paginated_result;
        // Urutkan terbaru ke terlama berdasarkan date
        items.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

        latestStatusAlert = items.find((a) => Number(a.alertCode) === 118) || null;
        // alertCode 1 = Device disarmed (GPS kabel), alertCode 37 = Portable Device Disarm (GPS portable)
        latestRemovalAlert = items.find((a) => Number(a.alertCode) === 1 || Number(a.alertCode) === 37) || null;
        latestLowPowerAlert = items.find((a) => Number(a.alertCode) === 2) || null;
      }
    } catch (err) {
      alertCheckError = err.message;
    }
  }

  // Hirarki 1: Cek status offline dari alertCode 118 terbaru vs lastReceive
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
      const hasNewerReceive =
        lastReceiveIso &&
        latestStatusAlert.date &&
        new Date(lastReceiveIso).getTime() > new Date(latestStatusAlert.date).getTime();
      if (!hasNewerReceive) {
        isOffline = true;
        offlineReason = `Notifikasi McEasy: ${latestStatusAlert.alertType}`;
      }
    }
  }

  // Hirarki 2: Cek umur komunikasi GSM terakhir (batas 30 menit)
  if (!isOffline) {
    if (lastReceiveIso) {
      const diffMins = (now.getTime() - new Date(lastReceiveIso).getTime()) / (1000 * 60);
      if (diffMins >= 30) {
        isOffline = true;
        const durationLabel =
          diffMins >= 1440
            ? `${Math.floor(diffMins / 1440)} hari ${Math.floor((diffMins % 1440) / 60)} jam`
            : diffMins >= 60
              ? `${Math.floor(diffMins / 60)} jam ${Math.round(diffMins % 60)} mnt`
              : `${Math.round(diffMins)} menit`;
        offlineReason = `Tidak ada komunikasi GSM selama ${durationLabel} (melebihi batas 30 menit)`;
      }
    } else {
      isOffline = true;
      offlineReason = "Belum ada komunikasi sinyal GSM dari perangkat";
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

  const lastPacket = liveData.lastPacket || liveData.lastMotion || null;
  const lastReceive = liveData.lastReceive || liveData.lastPacket || null;
  const alertInfo = await checkVehicleAlerts(liveData.licensePlate, lastReceive);
  const latNum = typeof liveData.latitude === "number" ? liveData.latitude : parseFloat(liveData.latitude) || null;
  const lngNum = typeof liveData.longitude === "number" ? liveData.longitude : parseFloat(liveData.longitude) || null;
  const gmapsUrl = latNum !== null && lngNum !== null && (latNum !== 0 || lngNum !== 0)
    ? `https://www.google.com/maps?q=${latNum},${lngNum}`
    : null;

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
        latitude: latNum,
        longitude: lngNum,
        gmaps_url: gmapsUrl,
        battery: liveData.battery !== null && liveData.battery !== undefined ? Number(liveData.battery) : null,
        gsm_alarm: Boolean(liveData.gsmAlarmSet),
        signal_strength: liveData.signalStrength !== null && liveData.signalStrength !== undefined ? Number(liveData.signalStrength) : null,
        motion_status: liveData.motionStatus || "-",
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