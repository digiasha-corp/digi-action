/**
 * Vercel Serverless Short-Link Redirector untuk Media Bukti Digiasha
 * Route (via vercel.json): GET /m/:f/:name -> /api/m?f=:f&name=:name
 * Contoh: https://<domain>/m/u/UNIT-B2124BIM-20261203161200-1234.jpg
 */

const SUPABASE_STORAGE_PUBLIC_BASE =
  "https://pqfzkizqqhmsnidocumv.supabase.co/storage/v1/object/public/digiasha-media";

const FOLDER_MAP = {
  v: "visits",
  u: "units",
  g: "gps",
  o: "onboarding",
  m: "visits_md",
  a: "absensi",
};

module.exports = (req, res) => {
  const fCode = String(req.query?.f || "").trim().toLowerCase();
  const rawName = String(req.query?.name || "").trim();

  const folder = FOLDER_MAP[fCode];
  if (!folder || !rawName) {
    res.status(404).send("Media tidak ditemukan.");
    return;
  }

  // Cegah path traversal & karakter berbahaya
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeName || safeName.includes("..")) {
    res.status(400).send("Parameter media tidak valid.");
    return;
  }

  const targetUrl = `${SUPABASE_STORAGE_PUBLIC_BASE}/${folder}/${encodeURIComponent(safeName)}`;
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.writeHead(302, { Location: targetUrl });
  res.end();
};
