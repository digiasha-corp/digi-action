# 🗺️ ROADMAP MIGRASI DIGI-ACTION (HTML/Vanilla JS → React + Capacitor)

> **Acuan Standar:** [DIGIASHA_MAIN_RULE.md](./DIGIASHA_MAIN_RULE.md)
> **Prinsip:** Zero Downtime — versi lama di root (`index.html`, `app.js`, `screens/`, `api/`) tetap berjalan normal di Production sampai versi React 100% lulus uji.

---

## Struktur Kerja Side-by-Side
```text
Digi-Action/
├── index.html, app.js, screens/, api/   <-- Versi v1 (Live Production, tidak diganggu)
├── supabase/                            <-- Database Supabase bersama
├── docs/
│   ├── DIGIASHA_MAIN_RULE.md            <-- Main Rule Ekosistem DigiasHa
│   └── MIGRATION_ROADMAP.md             <-- Dokumen roadmap ini
└── web-react/                           <-- Project v2 (React + Vite + Tailwind + Capacitor)
```

---

## Fase 0 — Persiapan & Fondasi
- [x] Commit / rapikan perubahan yang sedang berlangsung di branch `develop`.
- [x] Buat & tetapkan `docs/DIGIASHA_MAIN_RULE.md` + Global Rule Antigravity (`~/.gemini/config/GEMINI.md`).
- [x] Buat branch baru `feature/react-v2` dari `develop`.
- [x] Inisialisasi `web-react/` dengan Vite + React + TypeScript + Tailwind CSS + Lucide + React Router + TanStack Query + Supabase + PWA.
- [x] Siapkan `.env.example` dan `.env` lokal (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- [x] Buat komponen dasar `src/components/ui/` dan adapter `src/lib/native/` (Kamera, GPS, Share/PDF, Platform).

## Fase 1 — Core Shell & Autentikasi
- [x] Setup `src/lib/supabase.ts` & `src/types/database.ts`.
- [x] Migrasi `login.html` → `src/features/auth/` (Login NIP/Email, Session persistence, RBAC Permissions).
- [x] Bangun `AppShell.tsx` (Topbar gelap `slate-900` identik Digi-Action v1 + Safe-Area iPhone).

## Fase 2 — Migrasi Fitur Karyawan Lapangan (Prioritas Mobile & Safari iPhone)
- [x] `dashboard.html` → `src/features/dashboard/` (Presensi Banner, Carousel `m_announcement`, 4 Grup Launcher Grid + RBAC & Badge Persetujuan)
- [x] `absensi.html` → `src/features/absensi/` (Geofence `hr_work_locations`, Kamera + GPS via `src/lib/native/`, Upload Storage + Insert `hr_absensi_log`)
- [x] `visit.html` → `src/features/fac-visit/` (Form Visit FAC: Identitas, Concern Prioritas, Validasi Onboarding New Mitra, Kondisi Showroom, Checklist Unit Aktif, Geotagging & Kamera via Native Adapter, Multi-Media Stock, Submit Atomik + Rekap WA) | `visit_md.html` pending
- [ ] `gps.html` → `src/features/gps/`
- [x] `izin.html` → `src/features/izin/` (WFA, Terlambat, Cuti, Sakit + Live PIC Approval + Selfie Auto-Submit)
- [ ] `history.html` → `src/features/history/`
- [ ] `slip_gaji.html` → `src/features/slip-gaji/`
- [x] `profile.html` → `src/features/profile/` (Akun & Rincian Data Kepegawaian)
- [ ] **Milestone Uji Coba:** Deploy preview `web-react/` di Vercel staging & uji di Chrome Android + Safari iPhone.

## Fase 3 — Migrasi Fitur Admin, Leader & Backoffice
- [x] `persetujuan.html` → `src/features/persetujuan/` (Pusat Persetujuan Tim & Pengajuan Saya: Izin, Transaksi Karir Berjenjang, & Persetujuan Pribadi Elektronik)
- [x] `rekap_absen.html` & `rekap_tim.html` → `src/features/rekap/` (Kalender Presensi 6-Kategori + Modal Detail Harian + Summary Presensi Tim & Monitoring PIC Bawahan)
- [ ] `assignment.html` → `src/features/assignment/`
- [ ] `fac.html` → `src/features/fac/`
- [ ] `pipeline.html` → `src/features/pipeline/`
- [x] `priority.html` → `src/features/fac-visit/` (Priority FAC: Cover Area Filter, Search Mitra/Nopol, 4 Level Urgensi, Modal Kriteria/Mitra/Fasilitas, Tombol Visit/Re-visit) | `priority_md.html` pending
- [x] `cover_area_management.html` → `src/features/cover-area/` (Setup Wilayah & Mitra + Penugasan PIC FAC & Marketing)
- [x] `personalia.html` → `src/features/personalia/` (4 Tab: Data Karyawan + Dossier Edit, Bagan Organisasi, Riwayat Transaksi, Rekap Absensi)
- [x] `organization_setting.html` → `src/features/organization/` (6 Tab: Unit Organisasi, Master Jabatan + RBAC Single Source of Truth, Level/Grade, Bagan Visual, Work Location, Integrasi SSO)
- [x] `sop_management.html` & `ketentuan.html` → `src/features/sop/` (Upload/Link PDF, Hak Akses Jabatan, Protected Watermark Viewer)
- [x] `settings.html` → `src/features/settings/` (In-App Management: Banner Info + Stok GPS CRUD)
- [ ] `laporan_activity.html` → `src/features/reports/`
- [ ] Integrasi endpoint `/api/*` (`m.js`, `mceasy.js`, `sync-gps-v2.js`, `sync-mceasy.js`) ke `web-react/api/`.
- [ ] **Milestone Cutover Web:** Uji 100% fitur di staging → ganti Vercel Production Root Directory ke `web-react/` → arsipkan file lama ke `legacy/` setelah stabil.

## Fase 4 — Build Native Android APK (Capacitor)
- [ ] Jalankan `npx cap init` & `npx cap add android` di `web-react/`.
- [ ] Pasang & hubungkan plugin native di `src/lib/native/` (`@capacitor/camera`, `@capacitor/geolocation`, `@capacitor/app`, `@capacitor/status-bar`, `@capacitor/push-notifications`, `@capacitor/filesystem`, `@capacitor/share`).
- [ ] Konfigurasi `AndroidManifest.xml` (izin Kamera, GPS, Internet) & Splash Screen / App Icon.
- [ ] Uji APK Debug/Staging di perangkat Android fisik (tes Absensi, Visit, Kamera, GPS, PDF, Tombol Back).
- [ ] Build Signed Release APK / AAB untuk distribusi internal / Google Play Store.
