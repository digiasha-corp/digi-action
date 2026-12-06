import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, KeyRound, Loader2 } from 'lucide-react'
import {
  fetchSsoClients,
  toggleSsoClientStatus,
} from '@/features/organization/services/organizationService'

export function SsoIntegrationTab() {
  const queryClient = useQueryClient()
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['org-sso-clients'],
    queryFn: fetchSsoClients,
  })

  const toggleMutation = useMutation({
    mutationFn: ({ clientId, isActive }: { clientId: string; isActive: boolean }) =>
      toggleSsoClientStatus(clientId, isActive),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-sso-clients'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal mengubah status SSO'),
  })

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-xs font-bold text-slate-800">Integrasi Single Sign-On (SSO)</h4>
        <p className="text-[10px] text-slate-500">
          Daftar aplikasi terhubung dalam ekosistem DigiasHa (DigiCore, Digi Action, dll.)
        </p>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-amber-600 mx-auto mb-1.5" />
          Memuat daftar client SSO...
        </div>
      ) : clients.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <KeyRound className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada aplikasi SSO terdaftar di tabel <code className="font-mono">sso_clients</code>.
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map((client) => (
            <div
              key={client.client_id}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    {client.client_id}
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                      client.is_active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {client.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <h5 className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 truncate">
                  {client.client_name}
                </h5>
                {client.app_url && (
                  <a
                    href={client.app_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-indigo-600 hover:underline inline-flex items-center gap-1 mt-0.5"
                  >
                    <span>{client.app_url}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <button
                type="button"
                disabled={toggleMutation.isPending}
                onClick={() =>
                  toggleMutation.mutate({
                    clientId: client.client_id,
                    isActive: !client.is_active,
                  })
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                  client.is_active
                    ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {client.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
