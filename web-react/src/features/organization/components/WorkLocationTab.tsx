import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Crosshair, Loader2, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  deleteOrgWorkLocation,
  fetchOrgWorkLocations,
  upsertOrgWorkLocation,
} from '@/features/organization/services/organizationService'
import type { OrgWorkLocation } from '@/features/organization/types'
import { getCurrentPosition } from '@/lib/native'

export function WorkLocationTab() {
  const queryClient = useQueryClient()
  const { data: locations = [], isLoading } = useQuery({
    queryKey: ['org-work-locations'],
    queryFn: fetchOrgWorkLocations,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [form, setForm] = useState<OrgWorkLocation>({
    id_work_location: '',
    nama_lokasi: '',
    alamat_lengkap: '',
    kota: '',
    provinsi: '',
    latitude: 0,
    longitude: 0,
    radius_meter: 100,
    is_active: true,
  })

  const saveMutation = useMutation({
    mutationFn: upsertOrgWorkLocation,
    onSuccess: async () => {
      setModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['org-work-locations'] })
      await queryClient.invalidateQueries({ queryKey: ['hr-work-locations'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan lokasi'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteOrgWorkLocation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-work-locations'] })
      await queryClient.invalidateQueries({ queryKey: ['hr-work-locations'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus lokasi'),
  })

  function openAdd() {
    setIsEditing(false)
    setForm({
      id_work_location: `WL-${Date.now().toString().slice(-4)}`,
      nama_lokasi: '',
      alamat_lengkap: '',
      kota: '',
      provinsi: '',
      latitude: 0,
      longitude: 0,
      radius_meter: 100,
      is_active: true,
    })
    setModalOpen(true)
  }

  function openEdit(loc: OrgWorkLocation) {
    setIsEditing(true)
    setForm({ ...loc })
    setModalOpen(true)
  }

  async function handleGrabCurrentGps() {
    setGpsLoading(true)
    try {
      const coords = await getCurrentPosition({ enableHighAccuracy: true, timeoutMs: 12000 })
      setForm((prev) => ({
        ...prev,
        latitude: Number(coords.latitude.toFixed(6)),
        longitude: Number(coords.longitude.toFixed(6)),
      }))
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengambil titik GPS')
    } finally {
      setGpsLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate(form)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Master Work Location (Geofence)</h4>
          <p className="text-[10px] text-slate-500">
            Titik koordinat kantor resmi &amp; radius presensi kehadiran
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition cursor-pointer shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Lokasi</span>
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600 mx-auto mb-1.5" />
          Memuat daftar Work Location...
        </div>
      ) : (
        <div className="space-y-2">
          {locations.map((loc) => (
            <div
              key={loc.id_work_location}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10px] font-bold text-slate-500">
                    {loc.id_work_location}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                    Radius {loc.radius_meter}m
                  </span>
                </div>
                <h5 className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 truncate">
                  {loc.nama_lokasi}
                </h5>
                <p className="text-[10px] text-slate-500 truncate mt-0.5">
                  {loc.alamat_lengkap || `${loc.kota} ${loc.provinsi}`.trim() || '-'}
                </p>
                <p className="text-[10px] font-mono text-slate-400 mt-0.5 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-emerald-600" />
                  {loc.latitude}, {loc.longitude}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(loc)}
                  className="p-2 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-xl transition cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Hapus lokasi ${loc.nama_lokasi}?`)) {
                      deleteMutation.mutate(loc.id_work_location)
                    }
                  }}
                  className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-xs">
            <div className="p-3.5 bg-emerald-800 text-white flex justify-between items-center">
              <h4 className="font-bold">
                {isEditing ? 'Edit Work Location' : 'Tambah Work Location'}
              </h4>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Lokasi *</label>
                  <input
                    type="text"
                    required
                    disabled={isEditing}
                    value={form.id_work_location}
                    onChange={(e) => setForm({ ...form, id_work_location: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold uppercase disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Radius (Meter) *</label>
                  <input
                    type="number"
                    min={20}
                    required
                    value={form.radius_meter}
                    onChange={(e) =>
                      setForm({ ...form, radius_meter: parseInt(e.target.value, 10) || 100 })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Kantor *</label>
                <input
                  type="text"
                  required
                  value={form.nama_lokasi}
                  onChange={(e) => setForm({ ...form, nama_lokasi: e.target.value })}
                  placeholder="Head Office / Cabang..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.alamat_lengkap}
                  onChange={(e) => setForm({ ...form, alamat_lengkap: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.longitude}
                    onChange={(e) =>
                      setForm({ ...form, longitude: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={gpsLoading}
                onClick={() => void handleGrabCurrentGps()}
                className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                {gpsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5" />
                )}
                <span>Ambil Koordinat GPS Saat Ini</span>
              </button>
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow cursor-pointer"
                >
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Lokasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
