# 📋 DIGI-ACTION — GUIDE UTAMA PROYEK

> **File ini adalah SATU-SATUNYA referensi kebenaran untuk semua AI Agent dan session kerja.**
> Sebelum mengerjakan apapun, baca file ini terlebih dahulu.
> Setelah selesai mengerjakan sesuatu, **UPDATE** file ini.

---

## 🌿 GIT BRANCHING & MULTI-DEVICE WORKFLOW (SOP TESTING WAJIB)

> ⚠️ **ATURAN MUTLAK (ZERO ACCIDENTAL DEPLOY)**:
> - **DILARANG KERAS** melakukan `git push origin main` secara langsung saat proses coding/development sehari-hari, baik di laptop utama maupun laptop kedua/lainnya!
> - Branch `main` **TERKONEKSI LANGSUNG DENGAN LIVE PRODUCTION DI VERCEL**. Setiap push ke `main` langsung dinikmati oleh seluruh pengguna/karyawan.
> - **Seluruh pengembangan di laptop lain WAJIB** menggunakan branch testing/staging: `develop` (atau branch fitur spesifik `feature/*`).

---

### 1. Struktur Branch & Target Deployment Vercel

| Branch | Lingkungan | Target Vercel | Keterangan |
|---|---|---|---|
| `develop` | **Staging / Testing** | **Preview Deployment** | **Wajib dipakai untuk develop sehari-hari & antar laptop**. Perubahan di sini menghasilkan preview link otomatis di Vercel tanpa mengganggu user live. |
| `feature/*` | **Fitur Baru** | **Preview Deployment** | Digunakan jika mengerjakan fitur terisolasi (contoh: `feature/fac-workflow`). |
| `main` | **Production (Live)** | **Production URL (Live)** | **Hanya menerima Merge / Pull Request** setelah pengujian di branch `develop` dinyatakan 100% lulus & disetujui owner. |

> **CATATAN PENTING ARSITEKTUR**:
> - **Branching HANYA memisahkan Frontend**: GitHub & Vercel memisahkan file tampilan (HTML/JS/CSS).
> - **Database Supabase adalah SATU (SHARED LIVE)**: Perubahan skema SQL atau modifikasi data di Supabase langsung berdampak real-time ke semua branch. Selalu uji script SQL dengan hati-hati.

---

### 2. Prosedur SOP Multi-Device (Saat Pindah ke Laptop Lain)

#### A. Di Laptop A (Sebelum Ditinggal / Diakhiri):
Simpan dan kirim semua progress ke branch `develop`:
```powershell
# 1. Pastikan sedang di branch develop
git checkout develop
git pull origin develop

# 2. Ambil perubahan terbaru dari main (jika ada update sebelumnya)
git merge main

# 3. Tambahkan semua perubahan file yang dikerjakan
git add .
git commit -m "feat/fix: deskripsi progress pekerjaan hari ini"

# 4. Push ke remote branch develop (JANGAN PUSH KE MAIN!)
git push origin develop
```

---

#### B. Di Laptop B (Saat Membuka / Melanjutkan Kerja):
```powershell
# 1. Jika baru pertama kali di laptop B, clone repo:
git clone https://github.com/digiasha-corp/digi-action.git
cd digi-action

# 2. Pindah dan tarik versi develop teranyar:
git checkout develop
git pull origin develop

# 3. Jalankan local test server (misal: node server.js atau Live Server)
# 4. Lanjutkan proses coding dengan aman!
```

---

### 3. Prosedur Testing Sebelum Rilis ke Production (`main`)

Sebelum kode di branch `develop` dinaikkan ke `main`, wajib mengikuti checklist berikut:

1. **Local / Preview Testing**:
   - Jalankan web di local (`run-local.bat` atau `node server.js`).
   - Atau cek link **Vercel Preview Deployment** yang otomatis terbuat saat branch `develop` di-push.
2. **Uji Fungsionalitas Kritis**:
   - [ ] Autentikasi Login & Role Access (Admin, Karyawan, Leader).
   - [ ] CRUD data terkait yang baru diubah (misal: Cover Area, Priority Scoring, Kunjungan).
   - [ ] Buka Browser Console (F12) dan pastikan tidak ada error JavaScript berwarna merah.
3. **Merge ke Production (`main`)**:
   Hanya setelah lolos uji, lakukan penggabungan ke `main`:
   
   **Opsi Rekomendasi (Via GitHub Pull Request):**
   - Buat PR dari `develop` ke `main` di web GitHub.
   - Periksa perubahan diff dan klik **Merge Pull Request**.

   **Opsi Terminal (Jika dilakukan langsung oleh Owner):**
   ```powershell
   git checkout main
   git pull origin main
   git merge develop
   git push origin main
   ```
   *(Vercel akan otomatis mendeteksi perubahan `main` dan memperbarui web Production secara aman).*


---

## 🏗️ ARSITEKTUR PROYEK

### Stack Teknologi
- **Frontend**: HTML + Vanilla JS (Single Page Application)
- **Backend**: Supabase (PostgreSQL + REST API)
- **Deploy**: Vercel
- **GAS Integration**: Google Apps Script (`gas/`) untuk sync data lama

### File Utama
| File | Peran |
|------|-------|
| `app.js` | ~1MB, ~22400 baris. Seluruh logika frontend (auth, CRUD, sync, screen controller) |
| `index.html` | Shell HTML + CSS + script loader |
| `screens/*.html` | Komponen per halaman (22 screen), di-inject dinamis ke index.html |
| `supabase/*.sql` | Migrasi database (01-11) |
| `gas/*.gs` | Google Apps Script sync |
| `config.js` | Konfigurasi Supabase URL & Key |

---

## 🗄️ SKEMA DATABASE

> **PENTING**: Semua tabel telah di-rename dengan prefix `hr_` (via migrasi 06). Nama lama (`employees`, `employee_personal_details`, dll.) adalah **SQL VIEW**, bukan tabel fisik. Operasi `UPDATE`/`INSERT` ke VIEW dari Supabase REST API **sering gagal silent** — selalu target tabel fisik `hr_*`.

### Tabel Fisik Aktif
| Tabel Fisik | View Lama | Keterangan |
|-------------|-----------|------------|
| `hr_employees` | `employees` | **Master data karyawan inti** |
| `hr_employee_personal_details` | `employee_personal_details` | Data pribadi sipil |
| `hr_employee_career_histories` | `employee_career_histories` | Riwayat karir |
| `hr_employee_transactions` | *(tidak ada view)* | Transaksi kepegawaian |
| `hr_transaction_staging_approvals` | *(tidak ada view)* | Approval bertingkat |
| `hr_transaction_agreements` | *(tidak ada view)* | Audit trail persetujuan elektronik |
| `hr_organization_units` | `organization_units` | Master unit org |
| `hr_job_positions` | `job_positions` | Master jabatan |
| `hr_master_levels` | `master_levels` | Level/grade jabatan |
| `hr_work_locations` | `work_locations` | Master lokasi kerja |
| `hr_payroll_parameters` | *(tidak ada view)* | Master parameter rumus payroll (BPJS, PPh21, dll.) |

### Kolom Kritis: `hr_employees`
```sql
id              UUID PRIMARY KEY
nip             TEXT UNIQUE          -- Format: MMYYXXXX (e.g. 09260001)
name            TEXT
email           TEXT UNIQUE
location_id     TEXT                 -- FK → hr_organization_units.id_unit (BOD, HO-CORP, dll.)
position_id     TEXT                 -- FK → hr_job_positions.id_position (COO, POS-GM-OPS, dll.)
supervisor_id   UUID                 -- FK → hr_employees.id
status_kerja    TEXT                 -- 'PKWTT' | 'PKWT' | 'PROBATION' | 'MAGANG'
tanggal_masuk   DATE
tanggal_selesai_kontrak DATE
deleted_at      TIMESTAMPTZ          -- NULL = AKTIF; NOT NULL = NONAKTIF/Keluar
created_at, updated_at TIMESTAMPTZ
```

> **CATATAN:** Kolom `user_id` dan `role` telah dihapus dari `hr_employees`. Autentikasi dan SSO kini mengandalkan NIP (atau id uuid), sedangkan hak akses role sepenuhnya diturunkan secara dinamis dari relasi master jabatan di `hr_job_position_permissions`.

> **Kolom yang TIDAK ADA di hr_employees** (jangan dikirim!):
> `work_location_id`, `unit_id`, `basic_salary`, `level_id`, `status_aktif`, `is_active`, `tanggal_keluar`, `contract_no`, `contract_start_date`

### Kolom Kritis: `hr_employee_personal_details`
```sql
id UUID PRIMARY KEY
employee_id UUID UNIQUE       -- FK → hr_employees.id
ktp_number TEXT               -- NIK KTP 16 digit
pob TEXT                      -- Tempat Lahir
dob DATE                      -- Tanggal Lahir
gender TEXT                   -- 'Laki-laki' / 'Perempuan'
religion TEXT
marital_status TEXT            -- 'Lajang' | 'Menikah' | 'Cerai'
spouse_name TEXT
number_of_dependents INTEGER
address_ktp, address_domicile TEXT
phone TEXT
emergency_contact_name, emergency_contact_phone, emergency_contact_relation TEXT
foto_profile_url TEXT
name TEXT                     -- (added via migration 10)
email TEXT                    -- (added via migration 10)
personal_details JSONB        -- Raw data snapshot (added via migration 10 & 11)
education TEXT, major TEXT    -- (added via migration 11)
created_at, updated_at TIMESTAMPTZ
```

### Kolom Kritis: `hr_employee_transactions`
```sql
id UUID PRIMARY KEY
employee_id UUID
nip TEXT
transaction_types TEXT[]       -- Array jenis transaksi
effective_date DATE
status TEXT                   -- DRAFT | PENDING_AGREEMENT | PENDING_APPROVAL | IN_REVIEW | APPROVED | REJECTED
current_stage INT
created_by_nip TEXT
-- Posisi & Lokasi:
work_location_id TEXT          -- ID lokasi kerja (WL-HO-01, dll.)
unit_id TEXT                  -- ID unit organisasi baru (BOD, dll.)
position_id TEXT
new_position_id TEXT           -- Jabatan baru (Rotasi/Promosi)
prev_position_id TEXT
new_location_id TEXT           -- Lokasi baru
prev_location_id TEXT
new_unit_id TEXT               -- Unit baru (Mutasi)
prev_unit_id TEXT
-- Kontrak:
join_date DATE, employment_status TEXT
contract_no TEXT, contract_start_date DATE, contract_end_date DATE
-- Remunerasi (NUMERIC, 9 jenis tunjangan):
prev_basic_salary, new_basic_salary
prev_allowance_jabatan, new_allowance_jabatan
prev_allowance_transport, new_allowance_transport
prev_allowance_komunikasi, new_allowance_komunikasi
prev_allowance_tempat_tinggal, new_allowance_tempat_tinggal
prev_allowance_penempatan, new_allowance_penempatan
prev_allowance_kemahalan, new_allowance_kemahalan
prev_allowance_makan, new_allowance_makan
prev_allowance_khusus, new_allowance_khusus
prev_allowance_insentif, new_allowance_insentif
-- Payroll Parameters:
payroll_period_type TEXT         -- 'CUT_OFF' | 'BULANAN'
payroll_deductions_json JSONB    -- Flag potongan/subsidi otomatis (BPJS, PPh21)
-- PHK:
uang_pisah NUMERIC, uang_pisah_notes TEXT
exit_interview_no TEXT, inventory_returned TEXT, inventory_not_returned TEXT
-- Dokumen:
doc_cv_url, doc_ktp_url, doc_kk_url, doc_npwp_url, doc_kontrak_url TEXT
-- Data Pribadi:
personal_data_updates JSONB
```

---

## 🔄 ALUR PROSES TRANSAKSI KEPEGAWAIAN

```
[HR Input Form Transaksi]
    ↓ INSERT ke hr_employee_transactions (status: DRAFT / PENDING_AGREEMENT)
[Karyawan Tanda Tangan Elektronik]
    ↓ INSERT ke hr_transaction_agreements
    ↓ UPDATE hr_employee_transactions (status: IN_REVIEW, current_stage: 1)
[Atasan Level 1 Approve]
    ↓ UPDATE hr_transaction_staging_approvals (stage 1 → APPROVED)
    ↓ Jika ada stage berikutnya: UPDATE current_stage++
[Atasan Level N Approve — Final Stage]
    ↓ UPDATE hr_employee_transactions (status: APPROVED)
    ↓ CALL applyApprovedTransactionToEmployee(tx)
        ↓ UPDATE hr_employees (location_id, position_id, status_kerja, dll.)
        ↓ UPSERT hr_employee_personal_details (jika ada personal_data_updates)
        ↓ INSERT hr_employee_career_histories (audit trail riwayat karir)
```

### Mapping Jenis Transaksi → Efek ke hr_employees
| Jenis Transaksi | Kolom yang diupdate |
|----------------|---------------------|
| `Penerimaan Karyawan` | position_id, location_id, status_kerja, tanggal_masuk |
| `Perpanjang Kontrak` | status_kerja=PKWT, tanggal_selesai_kontrak |
| `Pengangkatan Kontrak` | status_kerja=PKWT, tanggal_selesai_kontrak |
| `Tetap (PKWTT)` | status_kerja=PKWTT, tanggal_selesai_kontrak=null |
| `Rotasi` | position_id (dari new_position_id) |
| `Mutasi` | location_id (dari new_unit_id → new_location_id → unit_id) |
| `Promosi` | position_id (dari new_position_id) |
| `Demosi` | position_id (dari new_position_id) |
| `Pembaruan Data Pribadi` | name, email di hr_employees + UPSERT hr_employee_personal_details |
| `Resign` / `PHK` / `Pensiun` | deleted_at = effective_date |

---

## 📁 FUNGSI KUNCI DI `app.js`

| Fungsi | Baris (approx) | Keterangan |
|--------|---------------|------------|
| `applyApprovedTransactionToEmployee(tx)` | ~22181 | **ENGINE UTAMA** — menerapkan transaksi ke hr_employees |
| `syncPendingApprovedTransactions()` | ~22356 | Scan & sync transaksi APPROVED saat app boot |
| `executeTransactionApproval(txId, stageId, action, notes)` | ~22078 | Controller approval atasan |
| `loadPersonaliaEmployees()` | ~19556 | Load daftar karyawan ke halaman Personalia |
| `initAppBootstrap()` | (awal file) | Bootstrap aplikasi + session |
| `supabaseClient` | (global) | Instance Supabase JS client |

---

## ✅ PROGRESS & STATUS PERBAIKAN

### [SELESAI] Fix Sinkronisasi Transaksi → hr_employees
**Tanggal**: 2026-09-19 s/d 2026-09-20
**Status**: ✅ DONE

**Root Cause Ditemukan**:
1. Query UPDATE menarget VIEW `employees` bukan tabel fisik `hr_employees` → silent fail
2. Payload membawa kolom yang tidak ada di skema (`work_location_id`, `contract_end_date`, dll.)
3. Error tersembunyi di balik `console.warn` — tidak terlihat saat production

**Yang Sudah Diperbaiki** (di `app.js` baris ~22181-22353):
- [x] Target query: `"employees"` → `"hr_employees"`
- [x] Perbaiki pemetaan kolom: `work_location_id` → `location_id`, `contract_end_date` → `tanggal_selesai_kontrak`
- [x] Hapus kolom tidak valid dari payload: `basic_salary`, `level_id`, `contract_no`, `status_aktif`, `is_active`, `tanggal_keluar`
- [x] Mutasi: priority chain `new_unit_id → new_location_id → unit_id → work_location_id` → `location_id`
- [x] PHK/Resign: gunakan `deleted_at` (bukan `status_aktif`)
- [x] Fallback ke VIEW `employees` jika `hr_employees` gagal (toleransi hak akses)
- [x] Riwayat karir → `hr_employee_career_histories` (tabel fisik)
- [x] Tambah `syncPendingApprovedTransactions()` — jalankan otomatis saat app boot
- [x] Error logging: ganti `console.warn` → `console.error` agar terlihat di DevTools

### [SELESAI] Fix Form Input Calon Karyawan
**Tanggal**: 2026-09-21
**Status**: ✅ DONE

**Root Cause Ditemukan**:
1. `handleSaveCandidate()` insert ke VIEW `employees` (bukan `hr_employees`) → error "Could not find the 'dob' column of 'employees' in the schema cache"
2. Payload berisi kolom yang TIDAK ADA di `hr_employees`: `dob`, `gender`, `marital_status`, `status_aktif`, `is_active`
3. Label UI form menampilkan istilah teknis "(JSONB)" yang membingungkan user
4. Error message menampilkan detail teknis Supabase langsung ke user

**Yang Sudah Diperbaiki**:
- [x] Target query: `.from("employees")` → `.from("hr_employees")` (baris ~19978)
- [x] Hapus kolom tidak valid dari empPayload: `dob`, `gender`, `marital_status`, `status_aktif`, `is_active`
- [x] Data pribadi (dob, gender, marital_status, dll.) tetap disimpan di `hr_employee_personal_details` (sudah benar sejak awal)
- [x] Tambah kolom baru ke personalPayload: `name`, `email`, `spouse_name`, `education`, `major`
- [x] Hapus label "(JSONB)" dari 3 section UI di `index.html`: "Data Keluarga & Anak", "Alamat & Geotagging Domisili", "Kontak Darurat"
- [x] Error handling: pesan teknis Supabase di-log ke `console.error`, user hanya melihat pesan user-friendly
- [x] Tambah error handling eksplisit untuk upsert `hr_employee_personal_details`

### [SELESAI] Fix NIP & Tab Kepegawaian Dossier Sync
**Tanggal**: 2026-09-21
**Status**: ✅ DONE

**Root Cause Ditemukan**:
1. `applyApprovedTransactionToEmployee(tx)` tidak pernah meng-assign `updatePayload.nip = tx.nip` sehingga NIP karyawan tidak pernah terupdate dari temporary (`CAND-xxxx`) ke NIP resmi baru (`09260001`).
2. Di `handleSubmitEmployeeTransaction`, blok `isPenerimaan` mengupdate VIEW `employees` dengan kolom-kolom yang tidak ada di skema fisik (`unit_id`, `work_location_id`, `contract_no`, dll.) sehingga ditolak PostgreSQL.
3. Karena `emp.nip` tetap berawalan `CAND-`, logika `isCalon` selalu `true` di seluruh halaman Personalia dan modal Dossier, menyebabkan header modal terkunci di "MENUNGGU PROSES" / "Calon Karyawan • Menunggu Penerimaan", dan field-field kepegawaian dipaksa bernilai `"N/A"`.
4. Di Tab Kepegawaian (`loadDossierJobDetails`), Level/Grade tidak mencari ke master posisi/level, Penempatan tidak mengecek work location transaksi, dan No. Kontrak tidak mengambil dari transaksi approved.

**Yang Sudah Diperbaiki**:
- [x] Tambah update NIP resmi di `applyApprovedTransactionToEmployee(tx)`: `updatePayload.nip = tx.nip`
- [x] Perbaiki blok `isPenerimaan` di `handleSubmitEmployeeTransaction` agar menarget tabel fisik `hr_employees` dengan kolom skema valid (`location_id`, `position_id`, `status_kerja`, `tanggal_masuk`, `tanggal_selesai_kontrak`)
- [x] Perbaiki logika `isCalon`: memeriksa apakah karyawan memiliki transaksi penerimaan APPROVED atau status kerja aktif (Magang, PKWT, PKWTT) sehingga tidak keliru dianggap calon
- [x] Update `openEmployeeDossierModal`: memuat transaksi approved lebih dulu, mensinkronkan NIP resmi, mengupdate badge status aktif (AKTIF) dan sub-judul jabatan/unit kerja
- [x] Refactor `loadDossierJobDetails`:
  - NIP: menampilkan NIP resmi transaksi (`09260001`)
  - Status Kerja: menampilkan status kerja aktif (`Magang`)
  - Level/Grade: lookup otomatis dari jabatan (`FAC`) → `hr_job_positions.level_id` (`L-07`) → `hr_master_levels` (`L-07 - Field Staff / FAC / Pelaksana`)
  - Penempatan: lookup otomatis dari `work_location_id` transaksi (`WL-HO-01`) → `hr_work_locations` (`Head Office Graha Digiasha`)
  - Unit Kerja: lookup otomatis dari `unit_id` / `location_id` (`TGR 1`) → `hr_organization_units` (`Cabang Tangerang 1`)
  - No. Kontrak: menampilkan nomor kontrak dari transaksi (`PK/HRD`)
  - Tgl Perjanjian: menampilkan tanggal mulai perjanjian (`2026-09-21`)
  - Berakhir: menampilkan tanggal berakhir kontrak (`2026-12-21`)
- [x] Buat file migrasi database: `supabase/13_sync_approved_transactions_and_fix_dossier.sql` untuk sinkronisasi NIP dan data kepegawaian langsung di database Supabase.

---

## 🚨 MASALAH YANG MASIH TERBUKA (TODO)

### [OPEN] Submit Data Belum Konsisten
**Status**: 🔴 BELUM SELESAI
**Ditemukan**: 2026-09-20

**Yang Perlu Diinvestigasi**:

1. **FK Violation — `location_id`**: Nilai `new_unit_id` dari form transaksi mungkin tidak cocok dengan `id_unit` di `hr_organization_units`. Contoh: transaksi kirim `"BOD"` tapi tabel master mungkin pakai `"HO-BOD"`.

2. **FK Violation — `position_id`**: Nilai `new_position_id` dari form transaksi mungkin tidak cocok dengan `id_position` di `hr_job_positions`. Contoh: transaksi kirim `"COO"` tapi master pakai `"POS-COO"`.

3. **Form populate dropdown**: Cek apakah dropdown jabatan & unit di form transaksi terisi dengan **ID** (bukan label/teks) dari data master.

4. **Status APPLIED belum ada**: Setelah `applyApprovedTransactionToEmployee` berhasil, status transaksi tidak berubah. `syncPendingApprovedTransactions` akan terus memproses ulang transaksi yang sama setiap kali app dibuka.

5. **RLS Supabase**: Pastikan di dashboard Supabase, RLS semua tabel HR benar-benar disabled atau ada permissive policy.

---

## 📐 KONVENSI WAJIB UNTUK SEMUA AGENT

### Aturan Database
```javascript
// ✅ BENAR — selalu target tabel fisik
await supabaseClient
  .from("hr_employees")          // TABEL FISIK
  .update({ 
    location_id: "BOD",          // ID dari hr_organization_units.id_unit
    position_id: "POS-COO",      // ID dari hr_job_positions.id_position
    status_kerja: "PKWT",
    tanggal_selesai_kontrak: "2027-09-19",
  })
  .eq("id", empId);

// ❌ SALAH
await supabaseClient
  .from("employees")             // VIEW — silent fail di Supabase REST!
  .update({ work_location_id: "WL-HO-01" })  // Kolom TIDAK ADA!
  .eq("id", empId);
```

### Aturan Error Handling
- **Selalu destructure error**: `const { data, error } = await supabase...`
- **Selalu log error eksplisit**: `if (error) console.error("[FunctionName]", error);`
- **Jangan sembunyikan error** dengan `console.warn` di catch blok utama

---

#### ⚙️ ARSITEKTUR PAYROLL ENGINE
**Fase 1 (Saat ini): Setup Benefit & Potongan di Formulir Transaksi**
- Formulir transaksi "Penyesuaian Benefit" hanya bertugas mendaftarkan komponen benefit dan menyimpan konfigurasi penggajian:
  - **Periode Penggajian**: Radio button compact `1-30` atau `16-15`
  - **Skema PPh**: Dropdown `Net`, `Gross`, atau `Gross Up`
  - **Kepesertaan BPJS**: Checkbox `BPJS Kesehatan` dan `BPJS Ketenagakerjaan` (terletak di bagian bawah kelompok Benefit Perubahan Baru)
- Menyimpan flag JSONB untuk potongan/subsidi: `payroll_deductions_json` (`apply_bpjs_kes`, `apply_bpjs_tk`, `pph_scheme`, `apply_pph21`)
- Kalkulasi nominal Rupiah pajak/BPJS TIDAK dilakukan di form transaksi ini
- Parameter rumus disimpan di tabel `hr_payroll_parameters` dengan format string (contoh: `({gaji_pokok} + {tunj_tetap}) * 0.01`)

**Fase 2 (Akan Datang): Mesin Kalkulasi Penggajian Bulanan**
- Modul terpisah yang akan membaca flag JSONB dari transaksi benefit yang sudah disetujui
- Mesin akan mem-parsing string rumus dari `hr_payroll_parameters` dan mengganti placeholder variabel
- Kalkulasi pro-rata berdasarkan kalender absensi (cut-off vs bulanan penuh)
- Menghasilkan slip gaji final dengan semua potongan dan subsidi otomatis

---

## 🔜 RENCANA KERJA SELANJUTNYA (PRIORITAS)

### P1 — Verifikasi FK & Konsistensi ID (Segera)
- [ ] Trace nilai `unit_id`, `new_unit_id` yang dikirim form transaksi
- [ ] Bandingkan dengan `id_unit` di `hr_organization_units`
- [ ] Trace nilai `position_id`, `new_position_id` vs `id_position` di `hr_job_positions`
- [ ] Fix populate dropdown form agar pakai ID yang valid

### P2 — Tambah Status APPLIED (Segera)
- [ ] Buat migrasi `12_add_applied_status.sql`: tambah `applied_at TIMESTAMPTZ NULL` ke `hr_employee_transactions`
- [ ] Update `applyApprovedTransactionToEmployee`: set `applied_at = NOW()` setelah sukses
- [ ] Update `syncPendingApprovedTransactions`: query `WHERE status = 'APPROVED' AND applied_at IS NULL`

### P3 — Audit & Validasi Form Submit (Berikutnya)
- [ ] Trace fungsi submit form transaksi di app.js
- [ ] Pastikan semua ID relasional (jabatan, unit) terisi dengan benar
- [ ] Tambah client-side validation sebelum submit

### P4 — Testing End-to-End (Setelah P1-P3)
- [ ] Buat transaksi baru dari form
- [ ] Approve transaksi
- [ ] Verifikasi data terupdate di hr_employees, hr_employee_personal_details, hr_employee_career_histories

---

## 📊 STATUS MIGRASI DATABASE

| File | Status | Keterangan |
|------|--------|------------|
| `01_priority_scoring_engine.sql` | ✅ Applied | Engine scoring prioritas |
| `02_storage_policies.sql` | ✅ Applied | Kebijakan storage |
| `03_ketentuan_pdf_portal.sql` | ✅ Applied | Portal ketentuan |
| `04_mceasy_tracking_schema.sql` | ✅ Applied | Tracking GPS |
| `05_organization_and_sso_schema.sql` | ✅ Applied | Skema organisasi & SSO awal |
| `06_reorganize_tables_prefixes.sql` | ✅ Applied | Rename tabel → prefix hr_, gps_, dll. + VIEW lama |
| `07_duplicate_m_employee_to_new_core_hr.sql` | ✅ Applied | Duplikasi data m_employee → hr_employees |
| `08_disable_rls_and_fix_permissions.sql` | ✅ Applied | Disable RLS + fix GRANT |
| `09_job_position_multi_app_permissions.sql` | ✅ Applied | Izin multi-app per jabatan |
| `10_employee_lifecycle_transactions.sql` | ✅ Applied | Tabel transaksi kepegawaian |
| `11_fix_personal_details_sync.sql` | ✅ Applied | Fix skema personal_details + backfill APPROVED |
| `12_ensure_personal_details_schema.sql` | ⏳ SIAP DIJALANKAN | Pastikan kolom personal details lengkap, disable RLS, reload cache, & backfill orphan |
| `13_sync_approved_transactions_and_fix_dossier.sql` | ⏳ SIAP DIJALANKAN | Sinkronisasi NIP resmi & data kepegawaian dari transaksi APPROVED ke hr_employees |
| `14_add_applied_status.sql` | ⏳ PLANNED | Tambah applied_at + status APPLIED |
| `15_payroll_setup_and_allowances.sql` | ⏳ SIAP DIJALANKAN | Setup parameter payroll & tambah tunjangan baru (makan, khusus, insentif) + payroll period type |
| `18_update_trigger_generate_nip.sql` | ⏳ SIAP DIJALANKAN | Penentuan NIP otomatis sepenuhnya merujuk ke hr_employees (tahunan YY) |
| `19_update_priority_scoring_fac.sql` | ⏳ SIAP DIJALANKAN | Penyempurnaan parameter prioritas FAC: SP Terbit (OVD 3/6/9), Aging >= 3 & OVD >= 11, Aging visit diler (>= 61, >= 31, >= 21) |
| `20_create_cover_area_management.sql` | ⏳ SIAP DIJALANKAN | Tabel m_cover_area (id_area, nama_area, unit_id, pic_id, is_active) & relasi cover_area_id di m_dealer |
| `21_add_pic_marketing_to_cover_area.sql` | ⏳ SIAP DIJALANKAN | Tambah kolom pic_marketing_id dan rename pic_id -> pic_fac_id pada m_cover_area |
| `31_standardize_priority_reasons_and_escalation.sql` | ⏳ SIAP DIJALANKAN | Standarisasi alasan prioritas statis (anti-dinamis) & implementasi Opsi A (In-Ticket Escalation) di recalculate_all_priorities() |
| `40_md_priority_and_visit_module.sql` | ⏳ SIAP DIJALANKAN | Modul MD Terpadu: Kolom aging & prioritas MD di `m_dealer`, `target_division` di `t_priority_action`, tabel `tr_visit_md`, 5 status pipeline di `tr_onboarding_log`, & update `recalculate_all_priorities()` |

> ✅ UPDATE: Modul MD Terpadu (`Priority Visit MD`, `Form Visit MD`, & Integrasi Modul Operasional — v235). Menambahkan layar `priority_md.html` (kriteria Aging Visit Dealer MD: >15 hr Sangat Penting, >10 hr Penting, >5 hr Moderat; difilter berdasarkan `pic_marketing_id` di `m_cover_area` dengan fallback hierarki Cabang/Area/HO) dan `visit_md.html` (6 segmen: Maintain & Onboarding/Rekruitment New/Existing Database, multi-chip input Unit Baru Bulan Ini, pop-up opsional status kontrak aktif, kamera langsung anti-galeri untuk selfie bukti visit, serta generator rekap WA otomatis dengan link Google Maps & link foto publik). Menggabungkan pilihan target divisi (`FAC` / `MD` / `FAC & MD`) di Assign, memperluas status Pipeline menjadi 5 tahap (`Penawaran`, `Coll Doc`, `Survey`, `Done`, `Cancel`), menyatukan log aktivitas & Same-Day Edit MD di Riwayat, serta menambahkan filter divisi & matriks kunjungan MD di Laporan Activity. Menu `Calon Mitra` terpisah telah dilebur ke dalam `Form Visit MD`.

> ✅ UPDATE: Modul Priority FAC. Layout diubah menjadi terpusat (max-w-2xl). Implementasi Dual-Approach Filtering: sistem membaca relasi `m_cover_area` secara real-time dari Supabase berdasarkan penugasan PIC (pic_fac_id). Jika PIC tidak terdaftar di cover area manapun, sistem menerapkan fallback hierarki cabang yang presisi: karyawan cabang (misal: Cabang Tangerang 1) HANYA dapat melihat mitra dari cabang mereka sendiri (tidak akan bocor ke cabang lain seperti Balikpapan). Header area kini dinamis.

> ✅ UPDATE: UI/UX Desktop Optimization (Tahap 1). Menghapus batasan `max-w-2xl` menjadi `max-w-7xl` pada kontainer utama. Menerapkan grid responsif pada tombol menu Dashboard dan daftar kartu Cover Area agar proporsional di layar desktop.

> ✅ UPDATE: Modul Manajemen Cover Area kini mendukung sistem penugasan dual-PIC (FAC dan Marketing). Menambahkan kolom pic_marketing_id dan me-rename pic_id menjadi pic_fac_id di Supabase. Modal dan matriks tabel PIC diperbarui.

> ✅ UPDATE: Fitur 'Lihat Mitra' dalam bentuk pop-up modal ditambahkan pada kartu Cover Area (tersedia melalui tombol 'Lihat Mitra' dan klik pada badge jumlah mitra). Dilengkapi tabel detail mitra terdaftar, fitur pencarian, dan tombol 'Lepas' (unassign mitra) langsung dari area.

> ✅ UPDATE: Normalisasi pencocokan cabang di modul Cover Area ditingkatkan. Sistem kini otomatis mencocokkan format nama cabang dengan atau tanpa prefix 'Cabang ' (misal: 'Cabang Tangerang 1' di organization_units otomatis cocok dengan 'Tangerang 1' di m_dealer/datacore).

> ✅ UPDATE: Fitur Hapus Cover Area ditambahkan pada kartu area. Dilengkapi validasi proteksi ganda: area tidak dapat dihapus jika masih memiliki PIC yang ditugaskan atau mitra yang terhubung, guna menjaga integritas data relasional.

> ✅ UPDATE: UI Tab 1 Manajemen Cover Area disederhanakan. Tombol '+ Kelola Mitra' dipindahkan ke scorecard. Modal Kelola Mitra dirombak menjadi model tabel (checkbox row-click) untuk memilih mitra yang belum memiliki area (`cover_area_id IS NULL`), dilengkapi fitur Bulk Update.

> ✅ UPDATE: Modul 'Manajemen Cover Area' diperbarui. Pengguna kini dapat melihat dan membuat Cover Area untuk unit organisasi (Cabang) yang berada di bawah garis komandonya secara rekursif (downline branches).

> ✅ UPDATE: Modul 'Manajemen Cover Area' berhasil ditambahkan. Tabel `m_cover_area` dibuat. Penugasan PIC tidak lagi hardcode jabatan FAC, melainkan menarik seluruh karyawan dalam garis komando (hierarki) bawahan secara rekursif.

> ✅ UPDATE: Penghapusan file GAS legacy (`00_Config.gs`, `01_ApiRouter.gs`, `02_Auth.gs`, `03_DriveUpload.gs`) berhasil dilakukan. Script `05_SupabaseSync.gs` dan `06_PeriodicSourceSync.gs` telah diperbarui agar mandiri (standalone) dengan menyertakan konfigurasi hardcode Spreadsheet ID.

> ✅ UPDATE: Sinkronisasi HR di GAS telah dimatikan secara permanen. File `04_Transactions.gs`, `05_SupabaseSync.gs`, dan `06_PeriodicSourceSync.gs` telah dirombak. GAS kini bertindak murni sebagai ETL Kurir untuk M-Dealer dan M-Unit ke Supabase.

> ✅ UPDATE: Parameter `recalculate_all_priorities` untuk kunjungan FAC telah disempurnakan.
- **Priority by Unit:** Penambahan trigger otomatis Skor 3 saat SP Terbit (OVD 3, 6, 9 hari). Syarat Skor 2 untuk OVD disesuaikan menjadi Aging >= 3 hari dan OVD >= 11 hari.
- **Priority by Dealer:** Aging visit disesuaikan menjadi >= 61 hari (Skor 3), >= 31 hari (Skor 2), dan >= 21 hari (Skor 1). Diler 7.Closed dan 5.Dormant tetap dipisahkan dari kalkulasi otomatis (Skor 0).

> ✅ UPDATE: Fungsi `trg_hr_transaction_generate_nip` telah diperbarui. Penentuan urutan NIP otomatis kini sepenuhnya merujuk pada tabel `hr_employees` (dan `hr_employee_transactions`), meninggalkan tabel legacy `m_employee`. Logika sekuensial tetap dihitung secara tahunan (YY).

> ✅ UPDATE: Modul GPS & FAC Monitoring disempurnakan (v212). Sinkronisasi inventori `gps_devices` (83 unit) dan pemetaan kendaraan `m_facility_unit` (59 unit terpasang, 24 unit tersedia) selesai. Reset `aging_gps_maint: 0` dan standardisasi status/posisi stok saat submit maintenance GPS diaktifkan. Parser status FAC (`initFacMonitoringData`) kini mendukung multi-status anomali gabungan (seperti `Baterai Lemah, Offline`). Antrean tiket prioritas terpadu `t_priority_action` telah di-refresh dan terisi 107 tiket aktif.

> ✅ UPDATE: Modul Priority Engine & Standardisasi Alasan Prioritas (Opsi A - In-Ticket Escalation). Mengatasi kendala duplikasi tiket harian akibat teks aging dinamis `(xx hr)`. Alasan kini dibuat statis murni (misal: `Aging Visit Mitra >= 31 hr`, `Aging Visit Unit > 21 hr`). Mengadopsi Opsi A: saat parameter entitas eskalasi, tiket aktif yang sudah ada langsung diperbarui in-place (skor, level, alasan, updated_at) dengan tetap mempertahankan `created_at` asli agar histori SLA tidak ter-reset dan tidak memunculkan baris tiket duplikat baru. Sebanyak 112 tiket aktif di `t_priority_action` telah dibersihkan dan diselaraskan.

> ✅ UPDATE: Modul GPS Maintain & Filter Lokasi Stok Idle Cabang (v216). Mengintegrasikan penyaringan stok GPS idle (`gps_devices` berstatus TERSEDIA) berdasarkan cabang mitra yang dipilih (atau cabang user yang sedang login): mitra cabang Tangerang/HO diarahkan ke stok 'Kantor Pusat', mitra cabang Makassar ke stok 'Kantor Makassar', dan mitra cabang Balikpapan ke stok 'Kantor Balikpapan'. Menghindari teknisi/FAC di satu cabang memilih fisik GPS yang tersimpan di cabang lain.

---

*Last updated: 2026-11-17 17:40 WIB*
*Project path: `c:\Users\DIGIASHA\.gemini\antigravity-ide\scratch\Digi-Action\`*
*Active branch: `develop` (testing/preview)*


