import { useQuery } from '@tanstack/react-query'
import {
  Camera,
  Car,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  Save,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import {
  fetchVisitUnitChecks,
  formatDisplayDateTime,
  saveActivitySameDayEdit,
} from '@/features/activity/services/activityHistoryService'
import type { ActivityHistoryItem } from '@/features/activity/types'
import { MD_BERTEMU_OPTIONS } from '@/features/md-visit/types'

interface ActivityDetailModalProps {
  item: ActivityHistoryItem | null
  allowEdit: boolean
  onClose: () => void
  onSaved?: () => void
}

export function ActivityDetailModal({
  item,
  allowEdit,
  onClose,
  onSaved,
}: ActivityDetailModalProps) {
  const canEdit = Boolean(item && allowEdit && item.isToday)
  const [saving, setSaving] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  // Editable states
  const [lokasi, setLokasi] = useState('')
  const [bertemu, setBertemu] = useState('')
  const [stock, setStock] = useState('')
  const [sales, setSales] = useState('')
  const [issueDigiasha, setIssueDigiasha] = useState('')
  const [issueInternal, setIssueInternal] = useState('')
  const [issueKompetitor, setIssueKompetitor] = useState('')

  // MD Maintain
  const [stockIdle, setStockIdle] = useState('')
  const [salesCash, setSalesCash] = useState('')
  const [salesCredit, setSalesCredit] = useState('')
  const [sfKomp, setSfKomp] = useState('')
  const [potensiSales, setPotensiSales] = useState('')

  // Onboarding
  const [statusProses, setStatusProses] = useState('')
  const [kendala, setKendala] = useState('')
  const [planNext, setPlanNext] = useState('')

  // GPS
  const [catatanTeknis, setCatatanTeknis] = useState('')

  useEffect(() => {
    if (!item) return
    const r = item.raw
    setLokasi(String(r.lokasi || ''))
    setBertemu(String(r.bertemu || r.bertemu_dengan || 'Owner'))
    setStock(String(r.jumlah_stock ?? r.stock_kunjungan ?? 0))
    setSales(String(r.penjualan_bulan_ini ?? 0))
    setIssueDigiasha(String(r.issue_digiasha || ''))
    setIssueInternal(String(r.issue_internal || ''))
    setIssueKompetitor(String(r.issue_kompetitor || ''))

    setStockIdle(String(r.stock_idle_bpkb ?? 0))
    setSalesCash(String(r.penjualan_cash ?? 0))
    setSalesCredit(String(r.penjualan_credit_po ?? 0))
    setSfKomp(String(r.sf_kompetitor_aktif || ''))
    setPotensiSales(String(r.potensi_sales || ''))

    setStatusProses(String(r.status_proses_onboarding || r.status_proses || ''))
    setKendala(String(r.kendala_onboarding || ''))
    setPlanNext(String(r.plan_selanjutnya || ''))

    setCatatanTeknis(String(r.catatan_teknis || ''))
  }, [item])

  const { data: unitChecks = [], isLoading: loadingChecks } = useQuery({
    queryKey: ['activity-visit-unit-checks', item?.id],
    queryFn: () => fetchVisitUnitChecks(item!.id),
    enabled: Boolean(item && item.type === 'VISIT'),
  })

  if (!item) return null

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!item || !canEdit || saving) return

    setSaving(true)
    try {
      if (item.type === 'VISIT') {
        await saveActivitySameDayEdit(item, {
          lokasi: lokasi.trim(),
          bertemu: bertemu.trim(),
          jumlah_stock: parseInt(stock, 10) || 0,
          penjualan_bulan_ini: parseInt(sales, 10) || 0,
          issue_digiasha: issueDigiasha.trim() || '-',
          issue_internal: issueInternal.trim() || '-',
          issue_kompetitor: issueKompetitor.trim() || '-',
        })
      } else if (item.type === 'VISIT_MD_MAINTAIN') {
        await saveActivitySameDayEdit(item, {
          bertemu_dengan: bertemu,
          stock_kunjungan: parseInt(stock, 10) || 0,
          stock_idle_bpkb: parseInt(stockIdle, 10) || 0,
          penjualan_cash: parseInt(salesCash, 10) || 0,
          penjualan_credit_po: parseInt(salesCredit, 10) || 0,
          sf_kompetitor_aktif: sfKomp.trim() || '-',
          potensi_sales: potensiSales.trim() || null,
        })
      } else if (item.type === 'VISIT_MD_ONBOARDING') {
        await saveActivitySameDayEdit(item, {
          bertemu_dengan: bertemu,
          status_proses_onboarding: statusProses.trim(),
          kendala_onboarding: kendala.trim(),
          plan_selanjutnya: planNext.trim(),
        })
      } else if (item.type === 'ONBOARDING') {
        await saveActivitySameDayEdit(item, {
          status_proses: statusProses.trim(),
          kendala_onboarding: kendala.trim(),
          plan_selanjutnya: planNext.trim(),
        })
      } else if (item.type === 'GPS') {
        await saveActivitySameDayEdit(item, {
          catatan_teknis: catatanTeknis.trim() || '-',
        })
      }
      onSaved?.()
      onClose()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan perubahan')
    } finally {
      setSaving(false)
    }
  }

  const gmapsUrl =
    item.lat !== null && item.lng !== null && (item.lat !== 0 || item.lng !== 0)
      ? `https://www.google.com/maps?q=${item.lat},${item.lng}`
      : null

  const mdKontrakList = Array.isArray(item.raw.kontrak_aktif_status)
    ? (item.raw.kontrak_aktif_status as { nopol?: string; unit?: string; statuses?: string[] }[])
    : []

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-white/15 text-amber-300">
                {item.typeLabel}
              </span>
              {canEdit ? (
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  🟢 Same-Day Edit Aktif
                </span>
              ) : (
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 inline-flex items-center gap-1">
                  <Lock className="h-2.5 w-2.5" /> Final / Read-Only
                </span>
              )}
            </div>
            <h4 className="font-bold text-sm mt-1 truncate">{item.title}</h4>
            <p className="text-[10px] text-slate-300 mt-0.5">
              {formatDisplayDateTime(item.createdAt)}
              {item.picName ? ` • PIC: ${item.picName} (${item.picNip || item.nip})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
          {/* Locked Geotag & Photos */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                <span>Geotag Lokasi (Terkunci)</span>
              </div>
              {gmapsUrl ? (
                <a
                  href={gmapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold text-teal-700 hover:underline inline-flex items-center gap-1"
                >
                  <span>
                    {item.lat?.toFixed(5)}, {item.lng?.toFixed(5)}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-[10px] text-slate-400">Tidak tersedia</span>
              )}
            </div>

            {item.photos.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                  <Camera className="h-3 w-3" /> Bukti Foto ({item.photos.length}) — Klik untuk
                  perbesar
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {item.photos.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxUrl(p.url)}
                      className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 text-left cursor-pointer group"
                    >
                      <img
                        src={p.url}
                        alt={p.label}
                        className="w-full h-24 object-cover group-hover:opacity-90 transition"
                      />
                      <span className="block px-1.5 py-1 text-[9px] font-semibold text-white truncate bg-slate-900">
                        {p.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Detail Fields per Activity Type */}
          {item.type === 'VISIT' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Lokasi Kunjungan
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={lokasi}
                    onChange={(e) => setLokasi(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Bertemu Dengan
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={bertemu}
                    onChange={(e) => setBertemu(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Jumlah Stock
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Penjualan Bulan Ini
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={sales}
                    onChange={(e) => setSales(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Issue Digiasha
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={issueDigiasha}
                  onChange={(e) => setIssueDigiasha(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Issue Internal Mitra
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={issueInternal}
                  onChange={(e) => setIssueInternal(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Info Kompetitor
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={issueKompetitor}
                  onChange={(e) => setIssueKompetitor(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>

              {/* Unit Checks */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <h5 className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <Car className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Pemeriksaan Unit Fasilitas ({unitChecks.length})</span>
                </h5>
                {loadingChecks ? (
                  <p className="text-[11px] text-slate-400">Memuat pemeriksaan unit...</p>
                ) : unitChecks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">Tidak ada pemeriksaan unit.</p>
                ) : (
                  <div className="space-y-1.5">
                    {unitChecks.map((u) => (
                      <div
                        key={u.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 font-mono">{u.nopol}</span>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              u.status_keberadaan.toLowerCase().includes('tidak')
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {u.status_keberadaan}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-600">
                          {u.unit} • GPS: <strong>{u.gps_match}</strong>
                        </p>
                        {u.catatan && u.catatan !== '-' && (
                          <p className="text-[10px] text-slate-500 italic">{u.catatan}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {item.type === 'VISIT_MD_MAINTAIN' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Bertemu Dengan
                </label>
                <select
                  disabled={!canEdit}
                  value={bertemu}
                  onChange={(e) => setBertemu(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                >
                  {MD_BERTEMU_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Stock Kunjungan
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Stock Idle (BPKB Ready)
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={stockIdle}
                    onChange={(e) => setStockIdle(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Penjualan Cash
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={salesCash}
                    onChange={(e) => setSalesCash(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Penjualan Credit (Min PO)
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={salesCredit}
                    onChange={(e) => setSalesCredit(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  SF Kompetitor Aktif
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={sfKomp}
                  onChange={(e) => setSfKomp(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Potensi Sales
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={potensiSales}
                  onChange={(e) => setPotensiSales(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              {mdKontrakList.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-bold text-slate-600 block">
                    Update Status Kontrak Aktif ({mdKontrakList.length})
                  </span>
                  {mdKontrakList.map((k, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px]"
                    >
                      <strong>{k.nopol}</strong> ({k.unit}) →{' '}
                      <span className="text-indigo-800 font-semibold">
                        {(k.statuses || []).join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(item.type === 'VISIT_MD_ONBOARDING' || item.type === 'ONBOARDING') && (
            <div className="space-y-3">
              {item.type === 'VISIT_MD_ONBOARDING' && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Bertemu Dengan
                  </label>
                  <select
                    disabled={!canEdit}
                    value={bertemu}
                    onChange={(e) => setBertemu(e.target.value)}
                    className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  >
                    {MD_BERTEMU_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Status Proses Onboarding
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={statusProses}
                  onChange={(e) => setStatusProses(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Kendala Onboarding
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={kendala}
                  onChange={(e) => setKendala(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Plan Selanjutnya
                </label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={planNext}
                  onChange={(e) => setPlanNext(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
            </div>
          )}

          {item.type === 'GPS' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">Aktivitas</span>
                  <strong className="text-slate-800">{String(item.raw.act_type || '-')}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Nopol / Fasilitas</span>
                  <strong className="font-mono text-slate-800">
                    {String(item.raw.nopol || '-')} / {String(item.raw.no_fasilitas || '-')}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">IMEI Lama</span>
                  <strong className="font-mono text-slate-800">
                    {String(item.raw.imei_lama || '-')}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">IMEI Baru</span>
                  <strong className="font-mono text-emerald-700">
                    {String(item.raw.imei_baru || '-')}
                  </strong>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Catatan Teknis
                </label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={catatanTeknis}
                  onChange={(e) => setCatatanTeknis(e.target.value)}
                  className="w-full bg-slate-50 disabled:bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 border-t border-slate-100 flex justify-end gap-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Tutup
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Preview Bukti"
            className="max-w-full max-h-full rounded-2xl shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  )
}
