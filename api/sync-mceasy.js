/**
 * Endpoint Auto-Sync 30 Menit (Dipanggil oleh Trigger Google Apps Script / Cron)
 * Route: POST / GET /api/sync-mceasy
 *
 * Cutover Produksi:
 * Meneruskan eksekusi langsung ke engine V2 (./sync-gps-v2.js) agar trigger 30 menit
 * yang sudah berjalan otomatis mengisi public.gps_realtime, public.gps_history,
 * dan memperbarui recalculate_all_priorities() di Supabase.
 */

const syncGpsV2Handler = require("./sync-gps-v2.js");

module.exports = async function handler(req, res) {
  return syncGpsV2Handler(req, res);
};
