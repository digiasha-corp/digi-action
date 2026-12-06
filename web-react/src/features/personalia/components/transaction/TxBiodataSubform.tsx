import { PhoneCall, Plus, UserPen, X } from 'lucide-react'
import type { TxBiodataState } from '@/features/personalia/components/transaction/types'

interface TxBiodataSubformProps {
  value: TxBiodataState
  onChange: (next: TxBiodataState) => void
}

export function TxBiodataSubform({ value, onChange }: TxBiodataSubformProps) {
  function setField<K extends keyof TxBiodataState>(key: K, v: TxBiodataState[K]) {
    onChange({ ...value, [key]: v })
  }

  return (
    <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
          <UserPen className="h-4 w-4 text-indigo-600" />
          <span>m. Pembaruan Data Pribadi Sipil &amp; Berkas Karyawan</span>
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
          Pre-filled Data Eksisting
        </span>
      </div>
      <p className="text-[11px] text-slate-500 leading-relaxed">
        Data pribadi di bawah ini telah otomatis terisi sesuai data profil saat ini. Silakan ubah
        data yang perlu diperbarui.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Nama Lengkap (Sipil): <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={value.nama}
            onChange={(e) => setField('nama', e.target.value.toUpperCase())}
            placeholder="NAMA LENGKAP KARYAWAN"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold uppercase text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Nomor Induk Kependudukan (NIK KTP): <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            maxLength={16}
            value={value.nik}
            onChange={(e) => setField('nik', e.target.value.replace(/\D/g, ''))}
            placeholder="16 digit NIK KTP"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Nomor NPWP:</label>
          <input
            type="text"
            maxLength={16}
            value={value.npwp}
            onChange={(e) => setField('npwp', e.target.value.replace(/\D/g, ''))}
            placeholder="15/16 digit NPWP"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Tempat Lahir:</label>
          <input
            type="text"
            value={value.pob}
            onChange={(e) => setField('pob', e.target.value)}
            placeholder="Contoh: Jakarta"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Tanggal Lahir:</label>
          <input
            type="date"
            value={value.dob}
            onChange={(e) => setField('dob', e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none focus:border-indigo-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Jenis Kelamin:</label>
          <select
            value={value.gender}
            onChange={(e) => setField('gender', e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
          >
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Agama:</label>
          <select
            value={value.religion}
            onChange={(e) => setField('religion', e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
          >
            <option value="Islam">Islam</option>
            <option value="Kristen Protestan">Kristen Protestan</option>
            <option value="Katolik">Katolik</option>
            <option value="Hindu">Hindu</option>
            <option value="Buddha">Buddha</option>
            <option value="Konghucu">Konghucu</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Status Pernikahan:</label>
          <select
            value={value.marital}
            onChange={(e) => setField('marital', e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
          >
            <option value="Belum Kawin">Belum Kawin / Lajang</option>
            <option value="Kawin">Kawin / Menikah</option>
            <option value="Cerai Hidup">Cerai Hidup</option>
            <option value="Cerai Mati">Cerai Mati</option>
          </select>
        </div>
      </div>

      {/* Data Pasangan & Anak */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
          Data Pasangan &amp; Anak (Tanggungan)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Istri / Suami (Pasangan):
            </label>
            <input
              type="text"
              value={value.spouse}
              onChange={(e) => setField('spouse', e.target.value)}
              placeholder="Nama pasangan jika sudah menikah"
              className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jumlah Anak:</label>
            <input
              type="number"
              min={0}
              value={value.childrenCount}
              onChange={(e) => setField('childrenCount', parseInt(e.target.value, 10) || 0)}
              className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none"
            />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="font-semibold text-slate-700 text-xs">Daftar Nama Anak:</label>
            <button
              type="button"
              onClick={() => {
                const next = [...value.children, '']
                onChange({ ...value, children: next, childrenCount: next.length })
              }}
              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg font-bold text-[10px] border border-indigo-200 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Tambah Anak</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {value.children.map((child, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={child}
                  onChange={(e) =>
                    setField(
                      'children',
                      value.children.map((item, i) => (i === idx ? e.target.value : item)),
                    )
                  }
                  placeholder="Nama Lengkap Anak"
                  className="flex-1 bg-white border border-slate-300 rounded-lg p-2 text-xs text-slate-800 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = value.children.filter((_, i) => i !== idx)
                    onChange({ ...value, children: next, childrenCount: next.length })
                  }}
                  className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alamat & Geotagging */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
          Alamat &amp; Geotagging Domisili
        </span>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Alamat Sesuai KTP:</label>
          <textarea
            rows={2}
            value={value.alamatKtp}
            onChange={(e) => setField('alamatKtp', e.target.value)}
            placeholder="Nama jalan, RT/RW, Kelurahan, Kecamatan, Kota"
            className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900 outline-none"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Alamat Domisili Saat Ini:
          </label>
          <textarea
            rows={2}
            value={value.alamatDom}
            onChange={(e) => setField('alamatDom', e.target.value)}
            placeholder="Alamat tinggal saat ini (kos/kontrak/rumah)"
            className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900 outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Latitude Domisili:</label>
            <input
              type="text"
              value={value.lat}
              onChange={(e) => setField('lat', e.target.value)}
              placeholder="-6.2088"
              className="w-full bg-white border border-slate-300 rounded-xl p-2 font-mono text-slate-900 outline-none"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Longitude Domisili:</label>
            <input
              type="text"
              value={value.lng}
              onChange={(e) => setField('lng', e.target.value)}
              placeholder="106.8456"
              className="w-full bg-white border border-slate-300 rounded-xl p-2 font-mono text-slate-900 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Kontak & Kontak Darurat */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Nomor HP:</label>
          <input
            type="tel"
            value={value.phone}
            onChange={(e) => setField('phone', e.target.value.replace(/\D/g, ''))}
            placeholder="08xxxxxxxxxx"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 outline-none"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Nomor WhatsApp:</label>
          <input
            type="tel"
            value={value.wa}
            onChange={(e) => setField('wa', e.target.value.replace(/\D/g, ''))}
            placeholder="08xxxxxxxxxx"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 outline-none"
          />
        </div>
      </div>

      <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-2xl space-y-2">
        <span className="text-[10px] font-bold text-rose-800 uppercase flex items-center gap-1">
          <PhoneCall className="h-3 w-3" /> Kontak Darurat (Emergency Contact)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[10px] font-semibold text-rose-700 mb-0.5">
              Nama Kontak:
            </label>
            <input
              type="text"
              value={value.emergName}
              onChange={(e) => setField('emergName', e.target.value)}
              placeholder="Nama Saudara/Istri"
              className="w-full bg-white border border-rose-200 rounded-xl p-2 text-slate-900 outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-rose-700 mb-0.5">Hubungan:</label>
            <input
              type="text"
              value={value.emergRel}
              onChange={(e) => setField('emergRel', e.target.value)}
              placeholder="Istri / Orang Tua"
              className="w-full bg-white border border-rose-200 rounded-xl p-2 text-slate-900 outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-rose-700 mb-0.5">
              No HP Darurat:
            </label>
            <input
              type="tel"
              value={value.emergPhone}
              onChange={(e) => setField('emergPhone', e.target.value.replace(/\D/g, ''))}
              placeholder="08xxxxxxxxxx"
              className="w-full bg-white border border-rose-200 rounded-xl p-2 font-mono text-slate-900 outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Pendidikan Terakhir:</label>
          <select
            value={value.education}
            onChange={(e) => setField('education', e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
          >
            <option value="SMA">SMA</option>
            <option value="SMK">SMK</option>
            <option value="Diploma">Diploma (D3)</option>
            <option value="S1">Strata 1 (S1)</option>
            <option value="S2">Strata 2 (S2)</option>
            <option value="S3">Strata 3 (S3)</option>
            <option value="SMP">SMP</option>
            <option value="SD">SD</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Jurusan Pendidikan:</label>
          <input
            type="text"
            value={value.major}
            onChange={(e) => setField('major', e.target.value)}
            placeholder="Contoh: Manajemen / Teknik Informatika"
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none"
          />
        </div>
      </div>
    </div>
  )
}
