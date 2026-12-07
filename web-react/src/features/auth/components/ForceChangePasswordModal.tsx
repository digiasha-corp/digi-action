import { Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { changeOwnPassword } from '@/features/auth/services/authService'

export function ForceChangePasswordModal() {
  const { user, markPasswordChanged } = useAuth()
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user?.status_ganti_pass) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMsg('')
    if (newPass.trim().length < 6) {
      setErrorMsg('Kata sandi baru minimal 6 karakter.')
      return
    }
    if (newPass !== confirmPass) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.')
      return
    }
    setSaving(true)
    try {
      await changeOwnPassword(user!, newPass)
      markPasswordChanged()
      alert('Kata sandi baru berhasil disimpan! Anda sekarang dapat menggunakan Digi Action.')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden text-xs">
        <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h4 className="font-bold text-sm">Wajib Buat Kata Sandi Baru</h4>
            <p className="text-[10px] text-amber-200">
              Kata sandi akun Anda baru saja direset oleh Administrator.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <p className="text-slate-600 leading-relaxed">
            Demi keamanan akun <strong>{user.nama}</strong> ({user.nip}), silakan buat kata sandi
            baru terlebih dahulu sebelum melanjutkan.
          </p>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kata Sandi Baru (min. 6 karakter):
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Masukkan kata sandi baru"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 pr-10 text-xs outline-none focus:border-indigo-600"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Konfirmasi Kata Sandi Baru:
            </label>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:border-indigo-600"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-[11px] font-semibold">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            <span>{saving ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
