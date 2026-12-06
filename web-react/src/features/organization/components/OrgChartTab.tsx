import { useQuery } from '@tanstack/react-query'
import { Loader2, Network } from 'lucide-react'
import {
  fetchJobPositions,
  fetchMasterLevels,
} from '@/features/organization/services/organizationService'
import type { JobPosition } from '@/features/organization/types'

interface OrgTreeNode {
  position: JobPosition
  children: OrgTreeNode[]
}

function buildPositionTree(positions: JobPosition[]): OrgTreeNode[] {
  const map = new Map<string, OrgTreeNode>()
  for (const pos of positions) {
    map.set(pos.id_position, { position: pos, children: [] })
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
  return roots
}

function TreeNodeView({
  node,
  levelNames,
  depth = 0,
}: {
  node: OrgTreeNode
  levelNames: Record<string, string>
  depth?: number
}) {
  const levelLabel = node.position.level_id ? levelNames[node.position.level_id] : null

  return (
    <div className={depth > 0 ? 'ml-5 pl-4 border-l-2 border-indigo-200 mt-2' : ''}>
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs hover:border-indigo-400 transition inline-flex flex-col min-w-[210px] max-w-full">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
            {node.position.id_position}
          </span>
          {levelLabel && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
              {levelLabel}
            </span>
          )}
        </div>
        <p className="text-xs font-bold text-slate-900 mt-1">{node.position.nama_jabatan}</p>
        {node.children.length > 0 && (
          <span className="text-[10px] text-slate-400 mt-0.5">
            {node.children.length} posisi di bawahnya
          </span>
        )}
      </div>

      {node.children.length > 0 && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <TreeNodeView
              key={child.position.id_position}
              node={child}
              levelNames={levelNames}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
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

  const levelNames = Object.fromEntries(levels.map((l) => [l.id_level, l.nama_level]))
  const tree = buildPositionTree(positions)

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-xs font-bold text-slate-800">Bagan Struktur Organisasi Visual</h4>
        <p className="text-[10px] text-slate-500">
          Hierarki pelaporan otomatis berdasarkan relasi Master Jabatan
        </p>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Menyusun bagan organisasi...
        </div>
      ) : tree.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Network className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada data posisi jabatan untuk ditampilkan.
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-3xl p-4 overflow-x-auto space-y-4">
          {tree.map((root) => (
            <TreeNodeView key={root.position.id_position} node={root} levelNames={levelNames} />
          ))}
        </div>
      )}
    </div>
  )
}
