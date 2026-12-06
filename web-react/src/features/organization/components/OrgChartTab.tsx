import { useQuery } from '@tanstack/react-query'
import {
  Loader2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  User,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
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
}

/** Tinggi 1 baris grade compact: kartu (96px) + konektor vertikal ul+li (48px) = 144px */
const CARD_HEIGHT_PX = 96
const CONNECTOR_HEIGHT_PX = 48
const ROW_SLOT_PX = CARD_HEIGHT_PX + CONNECTOR_HEIGHT_PX

const GRADE_PALETTE: GradeStyle[] = [
  {
    bar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    dot: 'bg-amber-500',
  },
  {
    bar: 'bg-indigo-600',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-600',
  },
  {
    bar: 'bg-purple-600',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-600',
  },
  {
    bar: 'bg-teal-600',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600',
  },
  {
    bar: 'bg-blue-600',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-600',
  },
  {
    bar: 'bg-emerald-600',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  {
    bar: 'bg-slate-500',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  },
]

function getGradeStyle(index: number): GradeStyle {
  if (index < 0) return GRADE_PALETTE[GRADE_PALETTE.length - 1]
  return GRADE_PALETTE[Math.min(index, GRADE_PALETTE.length - 1)]
}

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

  const maxDepthByBobot = new Map<number, number>()
  function computeDepth(node: OrgTreeNode, parentBobot: number | null, parentSameDepth: number) {
    node.sameGradeDepth = parentBobot === node.bobot ? parentSameDepth + 1 : 0
    const prevMax = maxDepthByBobot.get(node.bobot) ?? 0
    if (node.sameGradeDepth + 1 > prevMax) {
      maxDepthByBobot.set(node.bobot, node.sameGradeDepth + 1)
    }
    node.children.sort((a, b) => b.bobot - a.bobot)
    for (const child of node.children) {
      computeDepth(child, node.bobot, node.sameGradeDepth)
    }
  }
  roots.sort((a, b) => b.bobot - a.bobot)
  for (const root of roots) {
    computeDepth(root, null, 0)
  }

  const distinctBobots = Array.from(maxDepthByBobot.keys()).sort((a, b) => b - a)
  const startRowByBobot = new Map<number, number>()
  let cursorRow = 0
  for (const bobot of distinctBobots) {
    startRowByBobot.set(bobot, cursorRow)
    cursorRow += maxDepthByBobot.get(bobot) ?? 1
  }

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
  onSelectPosition: (pos: JobPosition) => void
}

function TreeBranch({
  node,
  parentRowIndex,
  levelMap,
  holdersByPos,
  collapsedIds,
  onToggleCollapse,
  onSelectPosition,
}: TreeBranchProps) {
  const { position, children, rowIndex } = node
  const hasChildren = children.length > 0
  const isCollapsed = collapsedIds.has(position.id_position)

  const gradeInfo = position.level_id ? levelMap.get(position.level_id) : undefined
  const style = gradeInfo?.style ?? GRADE_PALETTE[GRADE_PALETTE.length - 1]
  const gradeShort = gradeInfo ? `G${gradeInfo.level.bobot_level}` : 'Staff'
  const picCount = (holdersByPos.get(position.id_position) || []).length

  const skippedRows =
    parentRowIndex === null ? rowIndex : Math.max(0, rowIndex - (parentRowIndex + 1))
  const extraStemHeight = skippedRows * ROW_SLOT_PX

  return (
    <li>
      {extraStemHeight > 0 && (
        <div
          className="w-[2px] bg-slate-300 shrink-0"
          style={{ height: `${extraStemHeight}px` }}
          aria-hidden="true"
        />
      )}

      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectPosition(position)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelectPosition(position)
          }
        }}
        title="Klik untuk melihat PIC / pejabat pada posisi ini"
        className="org-node-card bg-white rounded-xl border border-slate-200/90 hover:border-indigo-400 shadow-xs w-44 text-left overflow-hidden flex flex-col justify-between cursor-pointer select-none"
        style={{ height: `${CARD_HEIGHT_PX}px` }}
      >
        <div>
          <div className={`h-1.5 w-full ${style.bar}`} />
          <div className="px-2.5 pt-2 pb-1">
            <div className="flex items-center justify-between gap-1">
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded border leading-none ${style.badge}`}
              >
                {gradeShort}
              </span>
              <span className="text-[9px] font-mono text-slate-400 truncate">
                {position.id_position}
              </span>
            </div>
            <h5 className="font-bold text-[11px] text-slate-900 leading-tight mt-1.5 line-clamp-2">
              {position.nama_jabatan}
            </h5>
          </div>
        </div>

        <div className="px-2.5 py-1 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-[9px] text-slate-500">
          <span className="font-semibold text-slate-600 inline-flex items-center gap-1">
            <Users className="h-2.5 w-2.5 text-indigo-600" />
            {picCount > 0 ? `${picCount} PIC` : 'Kosong'}
          </span>
          {hasChildren && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleCollapse(position.id_position)
              }}
              title={isCollapsed ? 'Tampilkan bawahan' : 'Sembunyikan bawahan'}
              className="w-4 h-4 rounded bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 transition cursor-pointer"
            >
              {isCollapsed ? <Plus className="h-2.5 w-2.5" /> : <Minus className="h-2.5 w-2.5" />}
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
              onSelectPosition={onSelectPosition}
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
  const [selectedPos, setSelectedPos] = useState<JobPosition | null>(null)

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

  const selectedHolders = selectedPos ? holdersByPos.get(selectedPos.id_position) || [] : []
  const selectedGrade = selectedPos?.level_id ? levelMap.get(selectedPos.level_id) : undefined
  const selectedParent = selectedPos?.reports_to_unit_id
    ? positions.find((p) => p.id_position === selectedPos.reports_to_unit_id)
    : undefined

  return (
    <div className="space-y-3">
      {/* Toolbar: Filter Unit + Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Bagan Struktur Organisasi Visual</h4>
          <p className="text-[10px] text-slate-500">
            Klik kotak jabatan untuk melihat daftar PIC / pejabat yang ditugaskan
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

      {/* Panduan Level Grade */}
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

      {/* Kanvas Org Chart Top-Down Compact */}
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
                  onSelectPosition={setSelectedPos}
                />
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Modal Daftar PIC / Pejabat saat Scorecard Diklik */}
      {selectedPos && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedPos(null)}
        >
          <div
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden text-xs max-h-[80dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200 font-bold">
                    {selectedPos.id_position}
                  </span>
                  {selectedGrade && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                      G{selectedGrade.level.bobot_level} • {selectedGrade.level.nama_level}
                    </span>
                  )}
                </div>
                <h4 className="font-bold text-sm mt-1.5 leading-snug">{selectedPos.nama_jabatan}</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Melapor ke: <strong>{selectedParent?.nama_jabatan || 'Puncak / Direksi'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPos(null)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer shrink-0"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Daftar PIC / Pejabat ({selectedHolders.length})
                </span>
              </div>

              {selectedHolders.length === 0 ? (
                <div className="p-5 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500">
                  Belum ada karyawan / PIC yang ditugaskan pada posisi ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedHolders.map((holder) => (
                    <div
                      key={holder.nip}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{holder.name}</p>
                        <p className="text-[10px] font-mono text-slate-500">NIP: {holder.nip}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 pb-safe">
              <button
                type="button"
                onClick={() => setSelectedPos(null)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
