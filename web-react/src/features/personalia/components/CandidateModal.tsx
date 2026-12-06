import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Info, Loader2, PhoneCall, Plus, Save, Trash2, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { createCandidateEmployee } from '@/features/personalia/services/personaliaWriteService'

interface CandidateModalProps {
  onClose: () => void
}

export function CandidateModal({ onClose }: CandidateModalProps) {
  const queryClient = useQueryClient()

  const [nama, setNama] = useState('')
  const [nik, setNik] = useState('')
  const [npwp, setNpwp] = useState('')
  const [pob, setPob] = useState('')
  const [dob, setDob] = useState('')
  const [gender, setGender] = useState('Laki-laki')
  const [marital, setMarital] = useState('Belum Kawin')
  const [spouse, setSpouse] = useState('')
  const [childrenCount, setChildrenCount] = useState(0)
  const [children, setChildren] = useState<string[]>([])
  const [alamatKtp, setAlamatKtp] = useState('')
  const [alamatDom, setAlamatDom] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [phone, setPhone] = useState('')
  const [wa, setWa] = useState('')
  const [emergName, setEmergName] = useState('')
  const [emergRel, setEmergRel] = useState('')
  const [emergPhone, setEmergPhone] = useState('')
  const [education, setEducation] = useState('S1')
  const [major, setMajor] = useState('')
  const [email, setEmail] = useState('')

  const saveMutation = useMutation({
    mutationFn: () =>
      createCandidateEmployee({
        nama,
        nik,
        npwp,
        pob,
        dob,
        gender,
        marital,
        spouse,
        childrenCount,
        children: children.map((c) => c.trim()).filter(Boolean),
        alamatKtp,
        alamatDom,
        lat,
        lng,
        phone,
        wa,
        emergName,
        emergRel,
        emergPhone,
        education,
        major,
        email,
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['personalia-employees'] })
      alert(
        `Data Calon Karyawan "${nama}" (${res.tempNip}) berhasil disimpan! Ajukan transaksi Penerimaan Karyawan untuk aktivasi NIP resmi.`,
      )
      onClose()
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan calon karyawan'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate()
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm">Input Data Calon Karyawan</h4>
              <p className="text-[10px] text-emerald-300">
                Formulir Rekrutmen &amp; Berkas Data Pribadi Sipil
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3.5 text-xs">
          <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-2xl">
            <span className="text-[10px] font-bold text-emerald-800 uppercase flex items-center gap-1 mb-1">
              <Info className="h-3.5 w-3.5" /> Identitas Pokok Calon Pegawai
            </span>
            <p className="text-[11px] text-emerald-700 leading-relaxed">
              Calon karyawan yang diinput di sini berstatus{' '}
              <strong>Calon Karyawan (Belum NIP)</strong>. NIP resmi dan penempatan kerja akan
              otomatis dibuat saat transaksi <em>Penerimaan Karyawan</em> diajukan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Lengkap (Wajib Huruf Besar): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) =>
                  setNama(e.target.value.toUpperCase().replace(/[^A-Z\s.,']/g, ''))
                }
                placeholder="CONTOH: AHMAD FAUZI RIDWAN"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold uppercase text-slate-900 focus:bg-white focus:border-indigo-600 outline-none"
              />
              <span className="text-[9px] text-slate-400 mt-0.5 block">
                Hanya huruf besar (tidak boleh ada angka)
              </span>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                NIK KTP (16 Digit): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={16}
                value={nik}
                onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                placeholder="3201xxxxxxxxxxxx"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900 focus:bg-white focus:border-indigo-600 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor NPWP:</label>
              <input
                type="text"
                maxLength={16}
                value={npwp}
                onChange={(e) => setNpwp(e.target.value.replace(/\D/g, ''))}
                placeholder="15/16 digit NPWP"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-slate-900 focus:bg-white focus:border-indigo-600 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tempat Lahir:</label>
              <input
                type="text"
                value={pob}
                onChange={(e) => setPob(e.target.value)}
                placeholder="Contoh: Jakarta"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tanggal Lahir: <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jenis Kelamin: <span className="text-rose-500">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Pernikahan: <span className="text-rose-500">*</span>
              </label>
              <select
                value={marital}
                onChange={(e) => setMarital(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
              >
                <option value="Belum Kawin">Belum Kawin</option>
                <option value="Kawin">Kawin</option>
                <option value="Cerai Hidup">Cerai Hidup</option>
                <option value="Cerai Mati">Cerai Mati</option>
              </select>
            </div>
          </div>

          {/* Data Keluarga & Anak */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
              Data Keluarga &amp; Anak
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Istri / Suami (Pasangan):
                </label>
                <input
                  type="text"
                  value={spouse}
                  onChange={(e) => setSpouse(e.target.value)}
                  placeholder="Nama pasangan jika sudah menikah"
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jumlah Anak:</label>
                <input
                  type="number"
                  min={0}
                  value={childrenCount}
                  onChange={(e) => setChildrenCount(parseInt(e.target.value, 10) || 0)}
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-slate-700 text-xs">Daftar Nama Anak:</label>
                <button
                  type="button"
                  onClick={() => setChildren((prev) => [...prev, ''])}
                  className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg font-bold text-[10px] border border-indigo-200 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Tambah Anak</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {children.map((child, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={child}
                      onChange={(e) =>
                        setChildren((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item)),
                        )
                      }
                      placeholder={`Nama Anak ke-${idx + 1}`}
                      className="flex-1 bg-white border border-slate-300 rounded-xl p-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setChildren((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 bg-rose-50 text-rose-600 rounded-xl cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Alamat & Geotagging Domisili */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
              Alamat &amp; Geotagging Domisili
            </span>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Alamat Sesuai KTP:</label>
              <textarea
                rows={2}
                value={alamatKtp}
                onChange={(e) => setAlamatKtp(e.target.value)}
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
                value={alamatDom}
                onChange={(e) => setAlamatDom(e.target.value)}
                placeholder="Alamat tinggal saat ini (kos/kontrak/rumah)"
                className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900 outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Latitude Domisili:</label>
                <input
                  type="text"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="-6.2088"
                  className="w-full bg-white border border-slate-300 rounded-xl p-2 font-mono text-slate-900 outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Longitude Domisili:
                </label>
                <input
                  type="text"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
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
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="08xxxxxxxxxx"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor WhatsApp:</label>
              <input
                type="tel"
                value={wa}
                onChange={(e) => setWa(e.target.value.replace(/\D/g, ''))}
                placeholder="08xxxxxxxxxx"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 outline-none"
              />
            </div>
          </div>

          <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-2xl space-y-2">
            <span className="text-[10px] font-bold text-rose-800 uppercase flex items-center gap-1">
              <PhoneCall className="h-3 w-3" /> Kontak Darurat
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-rose-700 mb-0.5">
                  Nama Kontak:
                </label>
                <input
                  type="text"
                  value={emergName}
                  onChange={(e) => setEmergName(e.target.value)}
                  placeholder="Nama Saudara/Istri"
                  className="w-full bg-white border border-rose-200 rounded-xl p-2 text-slate-900 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-rose-700 mb-0.5">
                  Hubungan:
                </label>
                <input
                  type="text"
                  value={emergRel}
                  onChange={(e) => setEmergRel(e.target.value)}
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
                  value={emergPhone}
                  onChange={(e) => setEmergPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="08xxxxxxxxxx"
                  className="w-full bg-white border border-rose-200 rounded-xl p-2 font-mono text-slate-900 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Pendidikan & Email Akun */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pendidikan Terakhir:</label>
              <select
                value={education}
                onChange={(e) => setEducation(e.target.value)}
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
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="Contoh: Manajemen / Teknik Informatika"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Email Akun Login: <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama.karyawan@email.com"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900 outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow flex items-center space-x-1.5 transition cursor-pointer"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Data Calon Karyawan'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
