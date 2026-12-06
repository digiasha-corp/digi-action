import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeftRight, Loader2, Plus, SatelliteDish, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchWorkLocations } from '@/features/absensi/services/absensiService'
import {
  addGpsDevice,
  fetchGpsDevices,
  transferGpsDevice,
} from '@/features/settings/services/settingsService'
import type { GpsDevice } from '@/features/settings/types'

const FALLBACK_OFFICES = ['Head Office', 'Gowa Office', 'Balikpapan Office']

export function GpsStockTab() {
  const queryClient = useQueryClient()

  const { data: devices = [], isLoading } = useQuery({
    queryKey: ['settings-gps-devices'],
    queryFn: fetchGpsDevices,
  })

  const { data: workLocations = [] } = useQuery({
    queryKey: ['hr-work-locations'],
    queryFn: fetchWorkLocations,
  })

  const officeNames = useMemo(() => {
    const names = workLocations.map((l) => l.name).filter(Boolean)
    return names.length > 0 ? names : FALLBACK_OFFICES
  }, [workLocations])

  const [search, setSearch] = useState('')
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Modal Tambah IMEI
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newImei, setNewImei] = useState('')
  const [newPosisi, setNewPosisi] = useState(FALLBACK_OFFICES[0])

  // Modal Pindah Lokasi
  const [transferDevice, setTransferDevice] = useState<GpsDevice | null>(null)
  const [targetLocation, setTargetLocation] = useState('')
  const [targetStatus, setTargetStatus] = useState('TERSEDIA')

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return devices
    return devices.filter(
      (g) =>
        g.imei.toLowerCase().includes(q) ||
        (g.posisi_stock || '').toLowerCase().includes(q) ||
        g.status_device.toLowerCase().includes(q),
    )
  }, [devices, search])

  const stats = useMemo(() => {
    const total = devices.length
    const idle = devices.filter((g) => g.status_device.toUpperCase() === 'TERSEDIA').length
    return { total, idle, installed: total - idle }
  }, [devices])

  const addMutation = useMutation({
    mutationFn: ({ imei, posisi }: { imei: string; posisi: string }) => addGpsDevice(imei, posisi),
    onSuccess: async () => {
      setAddModalOpen(false)
      setNewImei('')
      setStatusMsg('IMEI GPS baru berhasil disimpan!')
      await queryClient.invalidateQueries({ queryKey: ['settings-gps-devices'] })
    },
    onError: (err) => {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan IMEI GPS')
    },
  })

  const transferMutation = useMutation({
    mutationFn: ({ imei, posisi, status }: { imei: string; posisi: string; status: string }) =>
      transferGpsDevice(imei, posisi, status),
    onSuccess: async (_, vars) => {
      setTransferDevice(null)
      setStatusMsg(`Posisi IMEI ${vars.imei} dipindahkan ke ${vars.posisi}!`)
      await queryClient.invalidateQueries({ queryKey: ['settings-gps-devices'] })
    },
    onError: (err) => {
      alert(err instanceof Error ? err.message : 'Gagal memindahkan lokasi GPS')
    },
  })

  function openAddModal() {
    setNewImei('')
    setNewPosisi(officeNames[0] || 'Head Office')
    setAddModalOpen(true)
  }

  function openTransferModal(device: GpsDevice) {
    setTransferDevice(device)
    setTargetLocation(device.posisi_stock || officeNames[0] || 'Head Office')
    setTargetStatus(device.status_device.toUpperCase() === 'RUSAK' ? 'RUSAK' : 'TERSEDIA')
  }

  return (
    <div className="space-y-3">
      {/* Metrik Ringkasan GPS */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm text-center">
          <span className="text-[10px] text-slate-400 font-bold block uppercase">Total GPS</span>
          <span className="text-base font-black text-slate-800">{stats.total}</span>
        </div>
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm text-center">
          <span className="text-[10px] text-emerald-500 font-bold block uppercase">Tersedia</span>
          <span className="text-base font-black text-emerald-600">{stats.idle}</span>
        </div>
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm text-center">
          <span className="text-[10px] text-cyan-500 font-bold block uppercase">Terpasang</span>
          <span className="text-base font-black text-cyan-600">{stats.installed}</span>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search & Tambah IMEI */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor IMEI / Work Location..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-cyan-600 outline-none shadow-sm"
          />
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-3 py-2 bg-cyan-700 hover:bg-cyan-800 text-white rounded-xl text-xs font-bold shrink-0 shadow flex items-center space-x-1.5 transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah IMEI</span>
        </button>
      </div>

      {/* List GPS */}
      <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-600 mx-auto mb-1.5" />
            Memuat stok GPS...
          </div>
        ) : filteredDevices.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
            <SatelliteDish className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
            Tidak ada data IMEI GPS
          </div>
        ) : (
          filteredDevices.map((g) => {
            const isIdle = g.status_device.toUpperCase() === 'TERSEDIA'
            return (
              <div
                key={g.imei}
                className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-2 hover:border-cyan-300 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-slate-900">{g.imei}</span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${
                        isIdle
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : 'bg-cyan-100 text-cyan-800 border-cyan-200'
                      }`}
                    >
                      {g.status_device}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    Posisi:{' '}
                    <strong className="text-slate-700">{g.posisi_stock || 'Head Office'}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTransferModal(g)}
                  className="px-2.5 py-1.5 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 rounded-xl font-bold text-xs shrink-0 flex items-center space-x-1 border border-cyan-200 transition cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Pindah Lokasi</span>
                </button>
              </div>
            )
          })
        )}
      </div>

      {/* Modal Tambah Stok GPS */}
      {addModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden p-4 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h4 className="font-bold text-sm text-slate-800">Tambah Inventori GPS Baru</h4>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor IMEI GPS:</label>
              <input
                type="text"
                value={newImei}
                onChange={(e) => setNewImei(e.target.value)}
                placeholder="Contoh: 864201041234567"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Posisi Stok Awal (Work Location):
              </label>
              <select
                value={newPosisi}
                onChange={(e) => setNewPosisi(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
              >
                {officeNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-2 flex space-x-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={addMutation.isPending}
                onClick={() => addMutation.mutate({ imei: newImei, posisi: newPosisi })}
                className="w-2/3 py-2.5 bg-cyan-700 hover:bg-cyan-800 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow cursor-pointer"
              >
                {addMutation.isPending ? 'Menyimpan...' : 'Simpan IMEI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pindah / Transfer Lokasi GPS */}
      {transferDevice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden p-4 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h4 className="font-bold text-sm text-slate-800">Pindah / Atur Lokasi GPS</h4>
              <button
                type="button"
                onClick={() => setTransferDevice(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">
                Nomor IMEI:
              </span>
              <h5 className="font-bold font-mono text-sm text-slate-900 mt-0.5">
                {transferDevice.imei}
              </h5>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Posisi Saat Ini:{' '}
                <strong className="text-slate-800">
                  {transferDevice.posisi_stock || 'Head Office'}
                </strong>
              </p>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pindahkan ke Work Location:
              </label>
              <select
                value={targetLocation}
                onChange={(e) => setTargetLocation(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold text-cyan-900"
              >
                {officeNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status Perangkat:</label>
              <select
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
              >
                <option value="TERSEDIA">TERSEDIA (Ready di Kantor)</option>
                <option value="RUSAK">RUSAK / Butuh Servis</option>
              </select>
            </div>
            <div className="pt-2 flex space-x-2">
              <button
                type="button"
                onClick={() => setTransferDevice(null)}
                className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={transferMutation.isPending}
                onClick={() =>
                  transferMutation.mutate({
                    imei: transferDevice.imei,
                    posisi: targetLocation,
                    status: targetStatus,
                  })
                }
                className="w-2/3 py-2.5 bg-cyan-700 hover:bg-cyan-800 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow cursor-pointer"
              >
                {transferMutation.isPending ? 'Menyimpan...' : 'Simpan Pemindahan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
