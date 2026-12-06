import { useQuery } from '@tanstack/react-query'
import { Loader2, Minus, Network, Plus, RotateCcw, User, Users, ZoomIn, ZoomOut } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  fetchJobPositions,
  fetchMasterLevels,
  fetchOrgEmployeeHolders,
  fetchOrgUnits,
  type OrgEmployeeHolder,
} from '@/features/organization/services/organizationService'
import type { JobPosition, MasterLevel } from '@/features/organization/types'

interface OrgTreeNode {
  position: JobPosition
  bobot: number
  sameGradeDepth: number
  rowIndex: number
  children: OrgTreeNode[]
}

interface GradeStyle {
  bar: string
  badge: string
  dot: string
  avatar: string
}

/** Tinggi 1 baris grade: kartu (144px) + konektor vertikal ul+li (48px) = 192px */
const CARD_HEIGHT_PX = 144
const CONNECTOR_HEIGHT_PX = 48
const ROW_SLOT_PX = CARD_HEIGHT_PX + CONNECTOR_HEIGHT_PX

const GRADE_PALETTE: GradeStyle[] = [
  {
    bar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    dot: 'bg-amber-500',
    avatar: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    bar: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-600',
    avatar: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    bar: 'bg-purple-600',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-600',
    avatar: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    bar: 'bg-teal-600',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600',
    avatar: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    bar: 'bg-blue-600',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-600',
    avatar: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    bar: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    avatar: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    bar: 'bg-slate-500',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    avatar: 'bg-slate-100 text-slate-600 border-slate-200',
  },
]

function getGradeStyle(index: number): GradeStyle {
  if (index < 0) return GRADE_PALETTE[GRADE_PALETTE.length - 1]
  return GRADE_PALETTE[Math.min(index, GRADE_PALETTE.length - 1)]
}

/**
 * Bangun tree dengan Grade-Row Alignment ketat:
 * - Tidak akan pernah ada 2 jabatan berbeda Grade di baris horizontal yang sama.
 * - Jabatan dengan Grade sama (misal G6 Taxation Manager & G6 Branch Manager) otomatis sejajar di 1 baris.
 */
function buildGradeAlignedTree(
  positions: JobPosition[],
  bobotByLevelId: Map<string, number>,
): OrgTreeNode[] {
  const map = new Map<string, OrgTreeNode>()
  for (const pos of positions) {
    const bobot = pos.level_id ? (bobotByLevelId.get(pos.level_id) ?? 0) : 0
    map.set(pos.id_position, {
      position: pos,
      bobot,
      sameGradeDepth: 0,
      rowIndex: 0,
      children: [],
    })
  }

  const roots: OrgTreeNode[] = []
  for (const pos of positions) {
    const node = map.get(pos.id_position)!
    if (pos.reports_to_unit_id && map.has(pos.reports_to_unit_id)) {
      map.get(pos.reports_to_unit_id)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  // 1. Hitung kedalaman internal untuk parent-child yang memiliki Grade sama (misal CEO G9 -> COO G9)
  const maxDepthByBobot = new Map<number, number>()
  function computeDepth(node: OrgTreeNode, parentBobot: number | null, parentSameDepth: number) {
    node.sameGradeDepth = parentBobot === node.bobot ? parentSameDepth + 1 : 0
    const prevMax = maxDepthByBobot.get(node.bobot) ?? 0
    if (node.sameGradeDepth + 1 > prevMax) {
      maxDepthByBobot.set(node.bobot, node.sameGradeDepth + 1)
    }
    // Urutkan anak berdasarkan bobot tertinggi dulu agar bagan simetris & rapi
    node.children.sort((a, b) => b.bobot - a.bobot)
    for (const child of node.children) {
      computeDepth(child, node.bobot, node.sameGradeDepth)
    }
  }
  roots.sort((a, b) => b.bobot - a.bobot)
  for (const root of roots) {
    computeDepth(root, null, 0)
  }

  // 2. Tetapkan baris awal unik untuk setiap Grade (urut dari bobot terbesar/tertinggi)
  const distinctBobots = Array.from(maxDepthByBobot.keys()).sort((a, b) => b - a)
  const startRowByBobot = new Map<number, number>()
  let cursorRow = 0
  for (const bobot of distinctBobots) {
    startRowByBobot.set(bobot, cursorRow)
    cursorRow += maxDepthByBobot.get(bobot) ?? 1
  }

  // 3. Assign rowIndex final (minimal parentRow + 1)
  function assignRows(node: OrgTreeNode, parentRow: number | null) {
    const gradeRow = (startRowByBobot.get(node.bobot) ?? 0) + node.sameGradeDepth
    node.rowIndex = parentRow === null ? gradeRow : Math.max(parentRow + 1, gradeRow)
    for (const child of node.children) {
      assignRows(child, node.rowIndex)
    }
  }
  for (const root of roots) {
    assignRows(root, null)
  }

  return roots
}

interface TreeBranchProps {
  node: OrgTreeNode
  parentRowIndex: number | null
  levelMap: Map<string, { level: MasterLevel; style: GradeStyle }>
  holdersByPos: Map<string, OrgEmployeeHolder[]>
  collapsedIds: Set<string>
  onToggleCollapse: (id: string) => void
}

function TreeBranch({
  node,
  parentRowIndex,
  levelMap,
  holdersByPos,
  collapsedIds,
  onToggleCollapse,
}: TreeBranchProps) {
  const { position, children, rowIndex } = node
  const hasChildren = children.length > 0
  const isCollapsed = collapsedIds.has(position.id_position)

  const gradeInfo = position.level_id ? levelMap.get(position.level_id) : undefined
  const style = gradeInfo?.style ?? GRADE_PALETTE[GRADE_PALETTE.length - 1]
  const gradeLabel = gradeInfo
    ? `G${gradeInfo.level.bobot_level} • ${gradeInfo.level.nama_level}`
    : position.level_id || 'Staff'

  const holders = holdersByPos.get(position.id_position) || []
  const primaryHolder = holders[0]

  // Hitung panjang batang vertikal tambahan jika node melompati 1+ baris Grade
  const skippedRows =
    parentRowIndex === null ? rowIndex : Math.max(0, rowIndex - (parentRowIndex + 1))
  const extraStemHeight = skippedRows * ROW_SLOT_PX

  return (
    <li>
      {/* Batang vertikal penghubung bila Grade node ini lebih rendah dari baris tepat di bawah atasan */}
      {extraStemHeight > 0 && (
        <div
          className="w-[2px] bg-slate-300 shrink-0"
          style={{ height: `${extraStemHeight}px` }}
          aria-hidden="true"
        />
      )}

      <div
        className="org-node-card bg-white rounded-2xl border border-slate-200/90 shadow-xs w-56 text-left overflow-hidden flex flex-col justify-between"
        style={{ height: `${CARD_HEIGHT_PX}px` }}
      >
        <div>
          {/* Colored Level Grade Top Accent */}
          <div className={`h-1.5 w-full ${style.bar}`} />

          <div className="p-3 pb-2">
            <div className="flex items-start gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${style.avatar}`}
              >
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded border leading-none truncate max-w-full ${style.badge}`}
                >
                  {gradeLabel}
                </span>
                <h5 className="font-bold text-[11px] text-slate-900 leading-snug mt-1 line-clamp-2">
                  {position.nama_jabatan}
                </h5>
                <p className="text-[10px] text-slate-600 font-medium truncate mt-0.5">
                  {primaryHolder
                    ? holders.length > 1
                      ? `${primaryHolder.name} (+${holders.length - 1})`
                      : primaryHolder.name
                    : 'Belum Ditugaskan'}
                </p>
                <span className="text-[9px] text-slate-400 font-mono block truncate">
                  {position.id_position}
                  {primaryHolder ? ` • ${primaryHolder.nip}` : ''}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-[9px] text-slate-500">
          <span className="font-bold text-indigo-700 inline-flex items-center gap-1">
            <Users className="h-3 w-3" />
            {hasChildren ? `${children.length} Bawahan` : 'Pelaksana'}
          </span>
          {hasChildren && (
            <button
              type="button"
              onClick={() => onToggleCollapse(position.id_position)}
              title={isCollapsed ? 'Tampilkan bawahan' : 'Sembunyikan bawahan'}
              className="w-5 h-5 rounded-md bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 transition cursor-pointer"
            >
              {isCollapsed ? <Plus className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
            </button>
          )}
        </div>
      </div>

      {hasChildren && !isCollapsed && (
        <ul>
          {children.map((child) => (
            <TreeBranch
              key={child.position.id_position}
              node={child}
              parentRowIndex={rowIndex}
              levelMap={levelMap}
              holdersByPos={holdersByPos}
              collapsedIds={collapsedIds}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function OrgChartTab() {
  const { data: positions = [], isLoading } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })
  const { data: levels = [] } = useQuery({
    queryKey: ['org-levels'],
    queryFn: fetchMasterLevels,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })
  const { data: employees = [] } = useQuery({
    queryKey: ['org-employee-holders'],
    queryFn: fetchOrgEmployeeHolders,
  })

  const [filterUnit, setFilterUnit] = useState('ALL')
  const [zoom, setZoom] = useState(100)
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set())

  // Urutkan Grade dari bobot tertinggi (BOD/G9) ke terendah (Staff/G2)
  const sortedLevels = useMemo(
    () => [...levels].sort((a, b) => b.bobot_level - a.bobot_level),
    [levels],
  )

  const levelMap = useMemo(() => {
    const map = new Map<string, { level: MasterLevel; style: GradeStyle }>()
    sortedLevels.forEach((lvl, idx) => {
      map.set(lvl.id_level, { level: lvl, style: getGradeStyle(idx) })
    })
    return map
  }, [sortedLevels])

  const bobotByLevelId = useMemo(() => {
    const map = new Map<string, number>()
    for (const lvl of levels) {
      map.set(lvl.id_level, lvl.bobot_level)
    }
    return map
  }, [levels])

  const holdersByPos = useMemo(() => {
    const map = new Map<string, OrgEmployeeHolder[]>()
    for (const emp of employees) {
      if (!emp.position_id) continue
      const list = map.get(emp.position_id) || []
      list.push(emp)
      map.set(emp.position_id, list)
    }
    return map
  }, [employees])

  const filteredPositions = useMemo(() => {
    if (filterUnit === 'ALL') return positions
    return positions.filter((p) => p.unit_id === filterUnit)
  }, [positions, filterUnit])

  const tree = useMemo(
    () => buildGradeAlignedTree(filteredPositions, bobotByLevelId),
    [filteredPositions, bobotByLevelId],
  )

  function handleToggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="space-y-3">
      {/* Toolbar: Filter Unit + Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Bagan Struktur Organisasi Visual</h4>
          <p className="text-[10px] text-slate-500">
            Sejajar otomatis per Level Grade — jabatan berbeda Grade tidak berada di baris yang sama
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
          >
            <option value="ALL">Semua Unit</option>
            {units.map((u) => (
              <option key={u.id_unit} value={u.id_unit}>
                {u.nama_unit}
              </option>
            ))}
          </select>

          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 10))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              title="Perkecil"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px] font-bold text-slate-700 min-w-[42px] text-center">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(130, z + 10))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              title="Perbesar"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(100)
                setCollapsedIds(new Set())
              }}
              className="p-1.5 text-slate-500 hover:text-indigo-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              title="Reset Zoom & Buka Semua"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Panduan Level Grade (Legend — urut dari Grade tertinggi) */}
      {sortedLevels.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
            Panduan Level Grade (Tertinggi → Terendah)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sortedLevels.map((lvl, idx) => {
              const st = getGradeStyle(idx)
              return (
                <span
                  key={lvl.id_level}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold ${st.badge}`}
                >
                  <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                  <span>
                    G{lvl.bobot_level} — {lvl.nama_level}
                  </span>
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* Kanvas Org Chart Top-Down Grade-Aligned */}
      {isLoading ? (
        <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Menyusun bagan organisasi...
        </div>
      ) : tree.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Network className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Tidak ada struktur posisi yang cocok dengan filter.
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 overflow-auto shadow-inner min-h-[420px]">
          <div
            className="org-tree w-max mx-auto origin-top-left transition-transform duration-200"
            style={{ transform: `scale(${zoom / 100})` }}
          >
            <ul>
              {tree.map((root) => (
                <TreeBranch
                  key={root.position.id_position}
                  node={root}
                  parentRowIndex={null}
                  levelMap={levelMap}
                  holdersByPos={holdersByPos}
                  collapsedIds={collapsedIds}
                  onToggleCollapse={handleToggleCollapse}
                />
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
