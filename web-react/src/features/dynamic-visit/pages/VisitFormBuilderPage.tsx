import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, History, Layers, Sliders, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { DynamicSubmissionsTab } from '@/features/dynamic-visit/components/DynamicSubmissionsTab'
import { PositionSegmentMatrixTab } from '@/features/dynamic-visit/components/PositionSegmentMatrixTab'
import { SegmentBuilderTab } from '@/features/dynamic-visit/components/SegmentBuilderTab'
import { fetchVisitSegments } from '@/features/dynamic-visit/services/dynamicVisitService'

type BuilderTab = 'segments' | 'matrix' | 'submissions'

export function VisitFormBuilderPage() {
  const [activeTab, setActiveTab] = useState<BuilderTab>('matrix')

  const { data = { segments: [], tableReady: false, sessionMissing: false } } = useQuery({
    queryKey: ['dynamic-visit-segments'],
    queryFn: fetchVisitSegments,
  })

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-700/80 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/30">
            Hybrid Form Engine (Pola 3)
          </span>
          <h3 className="text-base sm:text-lg font-black mt-1.5 leading-tight">
            Builder &amp; Setting Form Kunjungan Dinamis
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Kelola Segmen Inti &amp; Kustom (No-Code), atur tampilan per Jabatan, dan kondisi
            muncul otomatis.
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-indigo-300 shrink-0 border border-white/10">
          <Sparkles className="h-5 w-5" />
        </div>
      </div>

      {/* Warning jika sesi Auth Supabase kosong / kedaluwarsa */}
      {data.sessionMissing && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-2xl text-xs text-rose-950 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Sesi Autentikasi Supabase Tidak Aktif / Kedaluwarsa</p>
            <p className="text-[11px] text-rose-900">
              Data katalog segmen dari database tidak dapat dibaca karena sesi login Supabase sudah
              habis. Silakan klik tombol <strong>Keluar</strong> di pojok kanan atas lalu{' '}
              <strong>Login ulang</strong> agar seluruh segmen kustom tampil kembali.
            </p>
          </div>
        </div>
      )}

      {/* Warning jika migrasi SQL belum dijalankan */}
      {!data.tableReady && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Tabel Database Baru Belum Aktif di Supabase</p>
            <p className="text-[11px] text-amber-900">
              Jalankan file SQL{' '}
              <code className="px-1.5 py-0.5 bg-amber-100 rounded font-mono font-bold">
                supabase/44_dynamic_visit_form_engine.sql
              </code>{' '}
              di Supabase SQL Editor terlebih dahulu untuk mengaktifkan penyimpanan Segmen Kustom,
              Matriks Jabatan, dan Pengajuan Kunjungan Dinamis.
            </p>
          </div>
        </div>
      )}

      {/* 3 Tab Navigasi */}
      <div className="flex space-x-1.5 p-1.5 bg-slate-200/90 rounded-2xl text-xs font-bold shadow-inner overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          className={`flex-1 min-w-fit py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            activeTab === 'matrix'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-indigo-600" />
          <span>Atur per Jabatan &amp; Rule</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('segments')}
          className={`flex-1 min-w-fit py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            activeTab === 'segments'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-emerald-600" />
          <span>Katalog &amp; Builder Segmen</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submissions')}
          className={`flex-1 min-w-fit py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            activeTab === 'submissions'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="h-3.5 w-3.5 text-amber-600" />
          <span>Riwayat Kunjungan Dinamis</span>
        </button>
      </div>

      {activeTab === 'matrix' && (
        <PositionSegmentMatrixTab segments={data.segments} tableReady={data.tableReady} />
      )}
      {activeTab === 'segments' && (
        <SegmentBuilderTab segments={data.segments} tableReady={data.tableReady} />
      )}
      {activeTab === 'submissions' && <DynamicSubmissionsTab />}
    </div>
  )
}
