import type { AuthUser } from '@/features/auth/types'
import type { BannerSlide, TodayAbsenStatus } from '@/features/dashboard/types'
import { supabase } from '@/lib/supabase'

export const DEFAULT_BANNER_SLIDES: BannerSlide[] = [
  {
    banner_id: 'BNR-01',
    title: 'Selamat Datang di Digi Action',
    description: 'Aplikasi aktivitas harian terpadu, presensi cerdas, dan operasional karyawan.',
    image_url:
      'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=1000&q=80',
    tag: 'DIGI ACTION',
    tag_bg: 'bg-teal-500 text-slate-950',
  },
  {
    banner_id: 'BNR-02',
    title: 'SOP Presensi Lapangan & Geofence Radius 100m',
    description: 'Lakukan absensi kedatangan tepat waktu sebelum 09:00 waktu setempat.',
    image_url:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=80',
    tag: 'SOP OPERASIONAL',
    tag_bg: 'bg-emerald-500 text-slate-950',
  },
  {
    banner_id: 'BNR-03',
    title: 'Pusat Layanan Support Operasional & Memo',
    description:
      'Ajukan klaim biaya operasional, memo pengajuan, dan perizinan dalam satu aplikasi.',
    image_url:
      'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1000&q=80',
    tag: 'LAYANAN KARYAWAN',
    tag_bg: 'bg-indigo-500 text-white',
  },
]

interface AnnouncementRow {
  banner_id?: string
  id?: string
  title?: string
  description?: string
  image_url?: string
}

export async function fetchBannerSlides(): Promise<BannerSlide[]> {
  try {
    const { data, error } = await supabase
      .from('m_announcement')
      .select('*')
      .eq('is_active', true)
      .order('order_seq', { ascending: true })

    if (!error && Array.isArray(data) && data.length > 0) {
      return (data as AnnouncementRow[]).map((b, idx) => {
        const title = b.title || 'Digi Action Update'
        const tag = title.includes('SOP')
          ? 'SOP OPERASIONAL'
          : title.includes('Layanan') || title.includes('Biaya')
            ? 'LAYANAN KARYAWAN'
            : 'DIGIASHA UPDATE'
        const tagBg =
          idx % 3 === 0
            ? 'bg-teal-500 text-slate-950'
            : idx % 3 === 1
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-indigo-500 text-white'

        return {
          banner_id: b.banner_id || b.id || `BNR-${idx + 1}`,
          title,
          description: b.description || '',
          image_url: b.image_url || DEFAULT_BANNER_SLIDES[0].image_url,
          tag,
          tag_bg: tagBg,
        }
      })
    }
  } catch {
    // fallback to default slides
  }

  return DEFAULT_BANNER_SLIDES
}

function formatLocalDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export async function fetchTodayAbsenStatus(user: AuthUser): Promise<TodayAbsenStatus> {
  const clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
  const now = new Date()
  const localDateStr = formatLocalDate(now, clientTz)
  const startDateUtc = new Date(now.getTime() - 36 * 60 * 60 * 1000).toISOString().slice(0, 10)

  try {
    let query = supabase
      .from('hr_absensi_log')
      .select('jenis_absen, timestamp, nip, nama_karyawan')
      .gte('timestamp', `${startDateUtc}T00:00:00`)
      .order('timestamp', { ascending: true })

    if (user.nip) {
      query = query.eq('nip', user.nip)
    } else if (user.nama) {
      query = query.eq('nama_karyawan', user.nama)
    }

    const { data, error } = await query
    if (error || !Array.isArray(data)) return 'BELUM_ABSEN'

    let hasDatang = false
    let hasPulang = false

    for (const row of data) {
      const ts = row.timestamp as string | null
      if (!ts) continue
      const rowDateStr = formatLocalDate(new Date(ts), clientTz)
      if (rowDateStr === localDateStr) {
        const jenis = String(row.jenis_absen || '').toLowerCase()
        if (jenis.includes('datang') || jenis.includes('masuk')) hasDatang = true
        if (jenis.includes('pulang')) hasPulang = true
      }
    }

    if (hasPulang) return 'SUDAH_PULANG'
    if (hasDatang) return 'SUDAH_DATANG'
  } catch {
    // ignore and return default
  }

  return 'BELUM_ABSEN'
}

export async function fetchPendingApprovalCount(nip: string | null): Promise<number> {
  if (!nip) return 0
  try {
    const { data, error } = await supabase
      .from('hr_izin_log')
      .select('izin_id')
      .eq('pic_approval_nip', nip)
      .eq('status_approval', 'PENDING')
      .neq('nip', nip)

    if (!error && Array.isArray(data)) {
      return data.length
    }
  } catch {
    // ignore
  }
  return 0
}
