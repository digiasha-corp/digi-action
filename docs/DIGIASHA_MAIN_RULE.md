# 🏛️ DIGIASHA ENGINEERING MAIN RULE (STANDAR EKOSISTEM APLIKASI)

> **Dokumen ini adalah standar arsitektur utama untuk seluruh aplikasi di ekosistem DigiasHa**, baik pembangunan aplikasi baru maupun migrasi dari HTML/Vanilla JS atau Flutter ke React.
> **Prinsip Utama:** **1 Codebase → Web Desktop + Web Mobile (Safari iPhone / Chrome) + Native Android APK (Capacitor)** dengan workflow **"Develop & Uji di Web → Stabil → Build APK"**.

---

## 1. Tech Stack Standar Wajib

| Layer | Teknologi Wajib | Keterangan |
| :--- | :--- | :--- |
| **Frontend Core** | **React 18+ + TypeScript + Vite** | Cepat, modular, type-safe, optimal untuk kolaborasi dengan AI Assistant |
| **Styling & UI** | **Tailwind CSS + Lucide Icons (`lucide-react`)** | Mobile-first utility CSS, komponen reusable bergaya `shadcn/ui` |
| **Routing** | **React Router (`react-router-dom`)** | SPA routing dengan role guard |
| **Data & Caching** | **TanStack Query (`@tanstack/react-query`)** | Manajemen fetch, caching, loading/error state untuk Supabase & API |
| **Form & Validasi** | **React Hook Form + Zod** *(opsional untuk form kompleks)* | Validasi skema yang rapi & konsisten |
| **Backend & DB** | **Supabase (`@supabase/supabase-js`) + Vercel `/api/*`** | PostgreSQL, Auth, Storage, RLS, dan serverless endpoints |
| **Offline Storage** | **Dexie.js (IndexedDB)** *(jika butuh offline)* | Berjalan konsisten di Desktop, Safari iPhone, dan Android APK |
| **Web & iPhone Mobile** | **Vercel + PWA (`vite-plugin-pwa`)** | Preview per branch, Add to Home Screen untuk user iPhone (Safari) |
| **Native Mobile** | **Capacitor (`@capacitor/core`, `@capacitor/android`)** | Membungkus Web React menjadi APK/AAB native (siap juga untuk iOS IPA) |

---

## 2. Arsitektur Folder Wajib (`Feature-Based`)

Setiap proyek aplikasi React di DigiasHa **WAJIB** menggunakan struktur folder berbasis fitur berikut:

```text
src/
├── app/
│   ├── App.tsx                 # Root aplikasi
│   ├── router.tsx              # Definisi semua route + ProtectedRoute / RoleGuard
│   ├── providers.tsx           # QueryClientProvider, AuthProvider, ToastProvider
│   └── layouts/
│       └── AppShell.tsx        # Layout responsif (Sidebar Desktop + BottomNav Mobile)
├── components/
│   └── ui/                     # Komponen UI global reusable (Button, Input, Modal, Card, Table, Badge, Toast)
├── features/                   # 1 FOLDER = 1 FITUR TERISOLASI
│   ├── auth/
│   │   ├── pages/              # Halaman utama fitur (misal LoginPage.tsx)
│   │   ├── components/         # Komponen khusus fitur ini
│   │   ├── hooks/              # Custom hooks (useAuth, useLogin)
│   │   ├── services/           # Query Supabase / panggilan API khusus fitur ini
│   │   └── types.ts            # Tipe TypeScript khusus fitur ini
│   ├── absensi/
│   ├── visit/
│   └── ...
├── lib/
│   ├── supabase.ts             # Inisialisasi tunggal Supabase client
│   ├── api.ts                  # Helper fetch untuk endpoint /api/*
│   ├── platform.ts             # Deteksi platform (isNative, isAndroid, isIOS, isWeb)
│   ├── utils.ts                # Helper format tanggal, rupiah, className (cn)
│   └── native/                 # ADAPTER TUNGGAL HARDWARE (Web vs Capacitor APK)
│       ├── camera.ts           # Kamera (Capacitor Camera di APK, file/media input di Web)
│       ├── geolocation.ts      # GPS (Capacitor Geolocation di APK, browser API di Web)
│       ├── share.ts            # Download / Share PDF & file
│       └── backButton.ts       # Handler tombol Back fisik Android
└── types/
    └── database.ts             # Tipe data tabel Supabase & model global
```

### Aturan Isolasi & Ukuran File
1. **DILARANG membuat file monolitik raksasa** (seperti `app.js` ribuan baris).
2. **Batas ideal file:** maksimal **~250–300 baris** per file. Jika lebih panjang, pecah menjadi sub-komponen, custom hook, atau service.
3. **Isolasi Fitur:** Perubahan pada `src/features/fitur-a/` **tidak boleh** memengaruhi atau merusak `src/features/fitur-b/`.

---

## 3. Aturan Multi-Platform (Web + Safari iPhone + Android APK)

1. **Single Native Adapter Rule (WAJIB):**
   - Komponen/halaman di `src/features/` **DILARANG** memanggil plugin Capacitor (`@capacitor/camera`, `@capacitor/geolocation`) atau API hardware browser secara langsung.
   - Semua akses **Kamera, GPS, Download/Share File, Biometrik, dan Push Notification** wajib lewat wrapper di `src/lib/native/` yang otomatis memilih implementasi **Native Capacitor** saat di APK dan **Web API** saat di Browser/Safari iPhone.
2. **Mobile-First & Safe Area (iPhone & Android Modern):**
   - Gunakan `min-h-dvh` (bukan `min-h-screen` / `100vh`) agar tampilan tidak terpotong address bar Safari iPhone.
   - Wajib gunakan `viewport-fit=cover` di `index.html` dan padding `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` untuk area poni (notch) dan home indicator.
   - Layout otomatis beradaptasi: **Bottom Navigation** di Mobile (`< 768px`) dan **Sidebar** di Desktop (`>= 768px`).
3. **Tombol Back Android:**
   - Wajib mendaftarkan `App.addListener('backButton', ...)` di root app agar tombol Back fisik Android kembali ke halaman sebelumnya (dan hanya keluar app jika berada di halaman utama dengan konfirmasi).
4. **Kesiapan Safari iPhone (PWA):**
   - Wajib menyertakan `manifest.json`, `apple-touch-icon`, dan meta tag `apple-mobile-web-app-capable` agar user iPhone bisa memasang aplikasi ke Home Screen dengan pengalaman layaknya aplikasi native.

---

## 4. Aturan Migrasi (HTML/Vanilla JS atau Flutter → React)

1. **Zero-Downtime (Side-by-Side):**
   - Jika aplikasi lama sedang live production, **jangan hapus atau pindahkan file production lama** sebelum versi React 100% lulus uji.
   - Bangun aplikasi React di folder terpisah (`web-react/`) atau branch khusus (`feature/react-v2`).
2. **Database Tetap Sama (Shared Backend):**
   - Migrasi dari HTML/JS maupun dari **Flutter** tetap memakai backend **Supabase** yang sama. Tidak perlu mengubah skema database kecuali memang dibutuhkan fitur baru.
3. **Panduan Mapping Migrasi dari Flutter → React:**
   - `Screen / Page` (Flutter) → `src/features/<fitur>/pages/*Page.tsx`
   - `Reusable Widget` → `src/components/ui/` atau `src/features/<fitur>/components/`
   - `Provider / Riverpod / Bloc / GetX` → `hooks/` + **TanStack Query** (untuk server state) / React Context (untuk auth/theme)
   - `Model / Entity` → `types.ts` (TypeScript `interface` / `type`)
   - `Service / Repository` → `src/features/<fitur>/services/`
4. **Urutan Migrasi Wajib:**
   - Core Shell & Auth → Fitur Harian/Mobile → Fitur Admin/Backoffice → Cutover Web Production → Build & Uji APK Capacitor.

---

## 5. Aturan Keamanan, Environment & Git Workflow

1. **Zero Hardcoded Secrets:**
   - Semua kredensial (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, API key lain) **WAJIB** disimpan di `.env` (lokal) dan Environment Variables Vercel.
   - File `.env` wajib masuk `.gitignore`; selalu sediakan `.env.example` tanpa nilai rahasia.
2. **Keamanan Database Shared:**
   - Karena lingkungan dev/staging sering terhubung ke database Supabase live yang sama, **dilarang menjalankan perintah SQL destruktif** (`DROP`, `TRUNCATE`, `DELETE` massal) tanpa persetujuan eksplisit owner.
3. **SOP Git Branching:**
   - `main` → **Live Production (Vercel)**. **DILARANG push langsung** saat development harian.
   - `develop` → **Staging / Preview Deployment** untuk uji coba harian & kerja lintas perangkat.
   - `feature/<nama>` → Pengembangan fitur spesifik atau migrasi.

---

## 6. Aturan Kerja AI Assistant (Mode 70% AI / 30% Kontrol Owner)

1. AI Assistant wajib mematuhi struktur folder, TypeScript strict (hindari `any` kecuali terpaksa), dan aturan `Single Native Adapter`.
2. Sebelum menyatakan sebuah task selesai, AI Assistant **WAJIB**:
   - Menjalankan `npm run build` (TypeScript check + Vite build) dan memastikan **0 error**.
   - Memastikan tidak ada perubahan yang tidak diminta pada fitur lain.
   - Memastikan tampilan responsif di **Desktop** dan **Mobile (lebar 390px / iPhone)**.
3. Saat melaporkan hasil ke owner, sertakan ringkasan singkat: **apa yang diubah, file mana saja yang disentuh, dan bagaimana cara mengujinya**.
