/**
 * 06_PeriodicSourceSync.gs - DIGIASHA FIELD MONITORING SYSTEM
 * Script Sinkronisasi Data dari Spreadsheet Sumber Asli Operasional ke Supabase
 * Arsitektur: Apps Script bertindak murni sebagai ETL Kurir Operasional (Dealer & Unit) -> Supabase PostgreSQL Engine
 *
 * PEMBARUAN (Permanent SYNC_UUID + Atomic Rename):
 * - Kolom AK (kolom ke-37, index 36) di sheet REKAP FASILITAS digunakan sebagai SYNC_UUID permanen per baris.
 * - Jika OPR mengedit NO FASILITAS di Kolom B, script mendeteksi baris yang sama via SYNC_UUID
 *   lalu memanggil RPC Supabase `rename_or_merge_facility` (edit in-place + cascade ke seluruh tabel transaksi & GPS).
 * - Pembersihan baris orphan (dihapus dari Sheet) menggunakan HTTP PATCH agar tidak terkena error NOT NULL.
 */

const PERIODIC_SYNC_CONFIG = {
  SUPABASE_URL: "https://pqfzkizqqhmsnidocumv.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxZnpraXpxcWhtc25pZG9jdW12Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg4Nzc2MTUsImV4cCI6MjEwNDQ1MzYxNX0.06q1t6BEk01wwQOO68hH_HtcsIdfUgbtBbcOhoXukKo",

  // Spreadsheet Dealer & Fasilitas Operasional
  DEALER_SOURCE_ID: "1ST9KvTCE9iyhz0GD4gRQIBt6gS_3pnGOUZbHYkAO75M",
  DEALER_SHEET_GID: "126845644",
  FACILITY_SHEET_GID: "1137250571",

  // Kolom AK = kolom ke-37 (1-based) / index 36 (0-based)
  UUID_COL_NUMBER: 37,
  UUID_COL_INDEX: 36
};

function parseDateValue(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : Utilities.formatDate(val, "Asia/Jakarta", "yyyy-MM-dd");
  const s = String(val).trim();
  if (!s || s === "-" || s.toLowerCase() === "null") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return (!isNaN(d.getTime()) && d.getFullYear() > 1990) ? Utilities.formatDate(d, "Asia/Jakarta", "yyyy-MM-dd") : null;
}

/**
 * Fetch seluruh baris dari Supabase dengan paginasi 1000 baris per halaman
 * (aman melampaui batas default db-max-rows PostgREST = 1000)
 */
function fetchSupabaseExisting(tableName, selectColumns) {
  const allRows = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const url = `${PERIODIC_SYNC_CONFIG.SUPABASE_URL}/rest/v1/${tableName}?select=${selectColumns}&limit=${pageSize}&offset=${offset}`;
    const options = {
      method: "GET",
      headers: {
        "apikey": PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY}`
      },
      muteHttpExceptions: true
    };
    try {
      const res = UrlFetchApp.fetch(url, options);
      if (res.getResponseCode() !== 200) {
        Logger.log(`[ERROR] Fetch existing ${tableName} offset ${offset} (${res.getResponseCode()}): ${res.getContentText()}`);
        break;
      }
      const batch = JSON.parse(res.getContentText());
      if (!Array.isArray(batch) || batch.length === 0) break;
      allRows.push.apply(allRows, batch);
      if (batch.length < pageSize) break;
      offset += pageSize;
    } catch (e) {
      Logger.log(`Error fetch existing ${tableName} offset ${offset}: ` + e.toString());
      break;
    }
  }
  return allRows;
}

function upsertToSupabase(tableName, payloadArray, onConflict) {
  if (!payloadArray || payloadArray.length === 0) return;
  const endpoint = `${PERIODIC_SYNC_CONFIG.SUPABASE_URL}/rest/v1/${tableName}${onConflict ? '?on_conflict=' + onConflict : ''}`;
  const options = {
    method: "POST",
    headers: {
      "apikey": PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY,
      "Authorization": `Bearer ${PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "resolution=merge-duplicates,return=minimal"
    },
    payload: JSON.stringify(payloadArray),
    muteHttpExceptions: true
  };
  try {
    const res = UrlFetchApp.fetch(endpoint, options);
    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      Logger.log(`[OK] Upsert ${payloadArray.length} baris ke ${tableName} berhasil.`);
    } else {
      Logger.log(`[ERROR] Upsert ke ${tableName} (${code}): ${res.getContentText()}`);
    }
  } catch (e) {
    Logger.log(`Exception upsert ${tableName}: ` + e.toString());
  }
}

/**
 * Helper HTTP PATCH ke Supabase (untuk update sebagian kolom tanpa memicu NOT NULL constraint pada INSERT)
 */
function patchSupabaseByEq(tableName, filterColumn, filterValue, updatePayload) {
  const endpoint = `${PERIODIC_SYNC_CONFIG.SUPABASE_URL}/rest/v1/${tableName}?${filterColumn}=eq.${encodeURIComponent(filterValue)}`;
  const options = {
    method: "PATCH",
    headers: {
      "apikey": PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY,
      "Authorization": `Bearer ${PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "return=minimal"
    },
    payload: JSON.stringify(updatePayload),
    muteHttpExceptions: true
  };
  try {
    const res = UrlFetchApp.fetch(endpoint, options);
    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      return { success: true };
    }
    Logger.log(`[ERROR] PATCH ${tableName} (${filterColumn}=${filterValue}) HTTP ${code}: ${res.getContentText()}`);
    return { success: false, message: res.getContentText() };
  } catch (e) {
    Logger.log(`Exception PATCH ${tableName}: ` + e.toString());
    return { success: false, message: e.toString() };
  }
}

/**
 * Helper pemanggil fungsi RPC PostgreSQL di Supabase
 */
function callSupabaseRpc(rpcName, paramsObj) {
  const endpoint = `${PERIODIC_SYNC_CONFIG.SUPABASE_URL}/rest/v1/rpc/${rpcName}`;
  const options = {
    method: "POST",
    headers: {
      "apikey": PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY,
      "Authorization": `Bearer ${PERIODIC_SYNC_CONFIG.SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json"
    },
    payload: JSON.stringify(paramsObj || {}),
    muteHttpExceptions: true
  };
  try {
    const res = UrlFetchApp.fetch(endpoint, options);
    const code = res.getResponseCode();
    const body = res.getContentText();
    if (code >= 200 && code < 300) {
      return body ? JSON.parse(body) : { success: true };
    }
    Logger.log(`[ERROR] RPC ${rpcName} HTTP ${code}: ${body}`);
    return { success: false, message: body };
  } catch (e) {
    Logger.log(`Exception RPC ${rpcName}: ` + e.toString());
    return { success: false, message: e.toString() };
  }
}

/**
 * SINKRONISASI DATA DEALER & FASILITAS DARI SUMBER OPERASIONAL
 */
function syncDealersAndFacilitiesFromSource() {
  // Lock agar 2 trigger 5-menit yang berdekatan tidak pernah berjalan tumpang tindih
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    Logger.log("[SKIP] Sinkronisasi lain sedang berjalan. Melewati siklus ini.");
    return;
  }

  try {
    Logger.log("=== SINKRONISASI DEALER & FASILITAS DARI SUMBER ===");
    const ss = SpreadsheetApp.openById(PERIODIC_SYNC_CONFIG.DEALER_SOURCE_ID);
    const sheets = ss.getSheets();

    // A. Sheet Facility Unit (Data dimulai dari Baris ke-4, Header di Baris ke-3)
    let facSheet = sheets.find(s => String(s.getSheetId()) === PERIODIC_SYNC_CONFIG.FACILITY_SHEET_GID) || ss.getSheetByName("M_FACILITY_UNIT");
    if (facSheet) {
      const lastRow = facSheet.getLastRow();
      if (lastRow > 3) {
        const uuidColNum = PERIODIC_SYNC_CONFIG.UUID_COL_NUMBER; // Kolom AK (37)
        const uuidColIdx = PERIODIC_SYNC_CONFIG.UUID_COL_INDEX;  // Index 36

        // Pastikan sheet minimal memiliki 37 kolom (sampai Kolom AK)
        if (facSheet.getMaxColumns() < uuidColNum) {
          facSheet.insertColumnsAfter(facSheet.getMaxColumns(), uuidColNum - facSheet.getMaxColumns());
        }

        // Baca tepat 37 kolom (A..AK) agar Kolom AK selalu terbaca meskipun masih kosong
        const fData = facSheet.getRange(1, 1, lastRow, uuidColNum).getValues();

        // Pastikan header AK3 tertulis "SYNC_UUID"
        if (!String(fData[2][uuidColIdx] || "").trim()) {
          facSheet.getRange(3, uuidColNum).setValue("SYNC_UUID");
        }

        // STEP 1: Generate & Deduplikasi SYNC_UUID di Kolom AK (tahan copy-paste baris penuh)
        const seenSheetUuids = new Set();
        const uuidColumnOutput = [];
        let uuidDirty = false;
        let uuidGeneratedCount = 0;

        for (let i = 3; i < fData.length; i++) {
          const noFas = String(fData[i][1] || "").trim().toUpperCase();
          let rowUuid = String(fData[i][uuidColIdx] || "").trim();

          if (noFas && !noFas.includes("FASILITAS") && noFas.length >= 5) {
            if (!rowUuid || seenSheetUuids.has(rowUuid)) {
              rowUuid = Utilities.getUuid();
              fData[i][uuidColIdx] = rowUuid;
              uuidDirty = true;
              uuidGeneratedCount++;
            }
            seenSheetUuids.add(rowUuid);
          }
          uuidColumnOutput.push([rowUuid]);
        }

        if (uuidDirty && uuidColumnOutput.length > 0) {
          facSheet.getRange(4, uuidColNum, uuidColumnOutput.length, 1).setValues(uuidColumnOutput);
          SpreadsheetApp.flush();
          Logger.log(`[UUID] ${uuidGeneratedCount} baris baru/duplikat diberi SYNC_UUID permanen di Kolom AK.`);
        }

        // STEP 2: Ambil data existing dari Supabase & bangun peta pencarian
        const existingUnits = fetchSupabaseExisting(
          "m_facility_unit",
          "no_fasilitas,sync_uuid,dealer_name,nopol,contract_status,imei_gps,gps_status,last_visit_date"
        );
        const uByFac = {};
        const uByUuid = {};
        existingUnits.forEach(u => {
          const nf = String(u.no_fasilitas || "").trim().toUpperCase();
          if (nf) uByFac[nf] = u;
          const su = String(u.sync_uuid || "").trim();
          if (su) uByUuid[su] = u;
        });

        // Kumpulkan seluruh no_fasilitas yang masih eksis di Spreadsheet saat ini
        const sheetFacSet = new Set();
        for (let i = 3; i < fData.length; i++) {
          const nf = String(fData[i][1] || "").trim().toUpperCase();
          if (nf && !nf.includes("FASILITAS") && nf.length >= 5) sheetFacSet.add(nf);
        }

        // STEP 3: Deteksi RENAME NO FASILITAS via SYNC_UUID -> panggil RPC atomik di Supabase
        const renamedOldFacs = new Set();
        for (let i = 3; i < fData.length; i++) {
          const noFas = String(fData[i][1] || "").trim().toUpperCase();
          const rowUuid = String(fData[i][uuidColIdx] || "").trim();
          if (!noFas || noFas.includes("FASILITAS") || noFas.length < 5 || !rowUuid) continue;

          const prevByUuid = uByUuid[rowUuid];
          if (prevByUuid) {
            const oldNo = String(prevByUuid.no_fasilitas || "").trim().toUpperCase();
            // Hanya rename jika nomor berubah DAN nomor lama benar-benar sudah tidak ada di baris lain di Sheet
            if (oldNo && oldNo !== noFas && !sheetFacSet.has(oldNo)) {
              Logger.log(`[RENAME] Terdeteksi edit no_fasilitas (UUID ${rowUuid}): ${oldNo} -> ${noFas}`);
              const rpcRes = callSupabaseRpc("rename_or_merge_facility", {
                p_old_no: oldNo,
                p_new_no: noFas,
                p_sync_uuid: rowUuid,
                p_source: "SHEET_SYNC"
              });

              if (rpcRes && rpcRes.success) {
                Logger.log(`[RENAME OK] Mode=${rpcRes.mode} ${oldNo} -> ${noFas} | IMEI=${rpcRes.preserved_imei || "-"} | Cascade=${JSON.stringify(rpcRes.affected_counts || {})}`);
                renamedOldFacs.add(oldNo);

                // Sinkronkan cache lokal agar STEP 4 (upsert) tidak menimpa IMEI/visit yang dipertahankan
                const existingNew = uByFac[noFas];
                const mergedCache = {
                  no_fasilitas: noFas,
                  sync_uuid: rowUuid,
                  dealer_name: (existingNew && existingNew.dealer_name) || prevByUuid.dealer_name,
                  nopol: (existingNew && existingNew.nopol) || prevByUuid.nopol,
                  contract_status: (existingNew && existingNew.contract_status) || prevByUuid.contract_status,
                  imei_gps: rpcRes.preserved_imei || (existingNew && existingNew.imei_gps) || prevByUuid.imei_gps || "",
                  gps_status: (existingNew && existingNew.imei_gps ? existingNew.gps_status : prevByUuid.gps_status) || "Normal",
                  last_visit_date: (existingNew && existingNew.last_visit_date) || prevByUuid.last_visit_date || null
                };
                delete uByFac[oldNo];
                uByFac[noFas] = mergedCache;
                uByUuid[rowUuid] = mergedCache;
              } else {
                Logger.log(`[RENAME WARN] Gagal rename ${oldNo} -> ${noFas}: ${JSON.stringify(rpcRes)}`);
              }
            }
          }
        }

        // STEP 4: Susun payload UPSERT reguler (termasuk backfill sync_uuid)
        // Gunakan map by no_fasilitas untuk mencegah duplikat key dalam 1 batch upsert
        const fRowsMap = {};
        for (let i = 3; i < fData.length; i++) {
          const row = fData[i];
          const noFas = String(row[1] || "").trim().toUpperCase(); // Kolom B (Index 1)
          if (!noFas || noFas.includes("FASILITAS") || noFas.length < 5) continue;

          const rowUuid = String(row[uuidColIdx] || "").trim() || null; // Kolom AK (Index 36)
          const rawStatusAju = String(row[18] || "").trim().toLowerCase(); // Kolom S
          const old = uByFac[noFas];
          const isCancelledAju =
            rawStatusAju.includes("cancel") ||
            rawStatusAju.includes("batal") ||
            rawStatusAju.includes("reject");

          // Jika baris BELUM ada di Supabase, hanya masukkan yang berstatus Cair / Aju (dan bukan Cancel).
          // Jika baris SUDAH ada di Supabase (old), tetap proses agar perubahan status ke CANCEL / EXPIRED ikut ter-update!
          if (!old && (!rawStatusAju.includes("cair") && !rawStatusAju.includes("aju"))) continue;
          if (!old && isCancelledAju) continue;

          const dealerName = String(row[5] || "").trim(); // Kolom F (Index 5)
          const assetDesc = String(row[6] || "").trim();  // Kolom G (Index 6)
          const tahun = String(row[7] || "").trim();      // Kolom H (Index 7)
          const unitDesc = tahun ? `${assetDesc} (${tahun})` : assetDesc;
          const nopol = String(row[8] || "-").trim().toUpperCase(); // Kolom I (Index 8)
          const jtoDate = parseDateValue(row[23]);        // Kolom X (Index 23)
          const lifetime = parseInt(row[24]) || 0;        // Kolom Y (Index 24)
          const overdue = parseInt(row[25]) || 0;         // Kolom Z (Index 25)
          let contractStatus = String(row[26] || "").trim().toUpperCase(); // Kolom AA (Index 26)
          const isFormulaError = contractStatus.startsWith("#");

          if (isCancelledAju) {
            contractStatus = "CANCEL";
          } else if (!contractStatus || isFormulaError) {
            contractStatus = old?.contract_status && !String(old.contract_status).startsWith("#")
              ? old.contract_status
              : (rawStatusAju.includes("cair") ? "LIVE" : "ON PROCESS");
          }

          fRowsMap[noFas] = {
            no_fasilitas: noFas,
            sync_uuid: rowUuid,
            dealer_name: dealerName,
            nopol: nopol,
            unit: unitDesc,
            contract_status: contractStatus,
            jto_date: jtoDate,
            overdue_days: overdue,
            lifetime_days: lifetime,
            imei_gps: old?.imei_gps || "",
            gps_status: old?.gps_status || "Normal",
            last_visit_date: old?.last_visit_date || null
          };
        }

        const fRows = Object.keys(fRowsMap).map(k => fRowsMap[k]);
        for (let i = 0; i < fRows.length; i += 100) {
          upsertToSupabase("m_facility_unit", fRows.slice(i, i + 100), "no_fasilitas");
        }

        // STEP 5: Pembersihan Baris Orphan (benar-benar dihapus dari Sheet, BUKAN hasil rename)
        // Menggunakan HTTP PATCH agar tidak terkena constraint NOT NULL pada dealer_name / nopol.
        // IMEI GPS pada unit yang benar-benar CANCEL tetap dipertahankan agar terpantau untuk pencabutan.
        const orphanUnits = existingUnits.filter(u => {
          const nf = String(u.no_fasilitas || "").trim().toUpperCase();
          return nf && !sheetFacSet.has(nf) && !renamedOldFacs.has(nf);
        });

        if (fRows.length >= 50 && orphanUnits.length > 0) {
          let cancelledCount = 0;
          orphanUnits.forEach(u => {
            const curSt = String(u.contract_status || "").toUpperCase();
            if (curSt.includes("LIVE") || curSt.includes("EXTEND") || curSt.includes("ON PROCESS") || curSt.startsWith("#")) {
              const patchRes = patchSupabaseByEq("m_facility_unit", "no_fasilitas", u.no_fasilitas, {
                contract_status: "CANCEL"
              });
              if (patchRes.success) cancelledCount++;
            }
          });
          if (cancelledCount > 0) {
            Logger.log(`[CLEANUP] ${cancelledCount} baris orphan (dihapus dari Sheet) berhasil diubah ke CANCEL via PATCH.`);
          }
        }

        Logger.log(`[OK] Sinkronisasi Fasilitas selesai: ${fRows.length} unit fasilitas diproses.`);
      }
    }

    // B. Sheet Dealer
    let dealerSheet = sheets.find(s => String(s.getSheetId()) === PERIODIC_SYNC_CONFIG.DEALER_SHEET_GID) || ss.getSheetByName("M_DEALER") || sheets[0];
    if (dealerSheet) {
      const dData = dealerSheet.getDataRange().getValues();
      const existingDealers = fetchSupabaseExisting("m_dealer", "dealer_id,dealer_name,area_cover,last_visit_date");
      const dMap = {};
      existingDealers.forEach(d => { dMap[String(d.dealer_name).trim().toLowerCase()] = d; });

      const dRows = [];
      for (let i = 1; i < dData.length; i++) {
        const row = dData[i];
        const name = String(row[1] || "").trim(); // Kolom B (Index 1)
        if (!name || name.toUpperCase() === "NAMA DEALER") continue;

        const tglKerjasama = parseDateValue(row[27]); // Kolom AB (Index 27)
        if (!tglKerjasama) continue;

        const rawNo = row[0]; // Kolom A (Index 0)
        let formattedId = "";
        if (!isNaN(rawNo) && String(rawNo).trim() !== "") {
          formattedId = "MTR-" + String(rawNo).trim().padStart(4, '0');
        } else {
          formattedId = "MTR-" + String(i).padStart(4, '0');
        }

        const old = dMap[name.toLowerCase()];
        const dealerId = old?.dealer_id || formattedId;

        dRows.push({
          dealer_id: dealerId,
          dealer_name: name,
          owner_name: String(row[2] || "").trim(),     // Kolom C (Index 2)
          cabang: String(row[5] || "").trim(),         // Kolom F (Index 5)
          area_cover: old?.area_cover || "",           // Preserved dari In-App
          productivity: String(row[42] || "Normal").trim(), // Kolom AQ (Index 42)
          status: "AKTIF",
          tanggal_kerjasama: tglKerjasama,
          last_visit_date: old?.last_visit_date || null
        });
      }

      for (let i = 0; i < dRows.length; i += 100) {
        upsertToSupabase("m_dealer", dRows.slice(i, i + 100), "dealer_id");
      }
      Logger.log(`[OK] Sinkronisasi Dealer selesai: ${dRows.length} mitra dealer diproses.`);
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * 🚀 FUNGSI UTAMA HARIAN / PERIODIK
 * Pasang fungsi ini pada Trigger Google Apps Script (misal: Timer 5 Menit atau Harian)
 */
function runPeriodicDailySync() {
  Logger.log("=== MEMULAI SINKRONISASI PERIODIK HARIAN ===");
  try {
    syncDealersAndFacilitiesFromSource();
    Logger.log("=== SINKRONISASI PERIODIK SELESAI DENGAN SUKSES ===");
  } catch (e) {
    Logger.log("Error sync periodik: " + e.toString());
  }
}

/**
 * 📡 TRIGGER AUTO-SYNC MCEASY GPS SETIAP 30 MENIT (GRATIS PENGGANTI VERCEL CRON PRO)
 * Pasang fungsi ini di Menu Triggers Google Apps Script:
 * - Event source: Time-driven
 * - Type: Minutes timer -> Every 30 minutes
 * Ganti VERCEL_APP_URL dengan domain produksi Vercel Digi-Action Anda.
 */
function triggerMcEasySync30Min() {
  const VERCEL_APP_URL = "https://active.digiasha.my.id"; // <-- Sesuaikan jika pakai custom domain
  const url = `${VERCEL_APP_URL.replace(/\/+$/, "")}/api/sync-mceasy`;
  try {
    const res = UrlFetchApp.fetch(url, {
      method: "post",
      muteHttpExceptions: true
    });
    Logger.log(`[McEasy Sync 30m] HTTP ${res.getResponseCode()}: ${res.getContentText().slice(0, 500)}`);
  } catch (e) {
    Logger.log(`[McEasy Sync 30m] Error: ${e.toString()}`);
  }
}
