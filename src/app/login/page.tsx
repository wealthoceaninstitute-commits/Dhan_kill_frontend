'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Wordmark } from '@/components/shell/AppShell'
import { Api, API_BASE, BLOCKED_KEY, errorText, TOKEN_KEY } from '@/lib/api'
import type { AuthConfig } from '@/types'

type Mode = 'in' | 'up' | 'forgot'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('in')
  const [cfg, setCfg] = useState<AuthConfig | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    const m = sessionStorage.getItem(BLOCKED_KEY)
    if (m) { setNotice(m); sessionStorage.removeItem(BLOCKED_KEY) }
    Api.authConfig().then(setCfg).catch(() => setOffline(true))
  }, [])

  const go = (m: Mode) => { setMode(m); setError('') }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'forgot') {
        const r = await Api.forgotPassword(email.trim())
        setNotice(r.email_reset ? r.message : `Password resets are handled by your administrator${cfg?.support_contact ? ` (${cfg.support_contact})` : ''}. They can give you a temporary password.`)
        setMode('in')
        return
      }
      const r = mode === 'in' ? await Api.login(email.trim(), password) : await Api.register(name.trim(), email.trim(), password)
      localStorage.setItem(TOKEN_KEY, r.access_token)
      router.replace('/dashboard')
    } catch (err) {
      setError(errorText(err))
    } finally { setBusy(false) }
  }

  const title = mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create your login' : 'Reset your password'
  const sub = mode === 'forgot'
    ? (cfg?.email_reset ? 'Enter your login email and we’ll send a reset link.' : 'Enter your login email.')
    : mode === 'up' ? 'Then add your Dhan account to see your positions, holdings and orders.'
    : 'Your trades, and the limits that keep a bad day small.'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full opacity-60" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden>
        <path d="M0 140 C 240 80 480 200 720 140 S 1200 80 1440 140 V260 H0Z" fill="#0F1B3D" />
        <path d="M0 190 C 260 140 520 240 780 190 S 1220 140 1440 190 V260 H0Z" fill="#14224A" />
        <path d="M0 140 C 240 80 480 200 720 140 S 1200 80 1440 140" stroke="#1833B2" strokeWidth="1.5" fill="none" />
      </svg>
      <div className="relative w-full max-w-sm">
        <div className="mb-8"><Wordmark /></div>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mb-6 text-sm text-fg-muted">{sub}</p>
        {notice && <p className="mb-4 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-sm text-fg" role="status">{notice}</p>}
        {offline && <p className="mb-4 break-all rounded-md border border-loss/40 bg-loss-soft px-3 py-2 text-sm text-fg" role="alert">Can’t reach the server at {API_BASE}, so sign-in and sign-up won’t work.</p>}
        <form onSubmit={submit} className="space-y-3">
          {mode === 'up' && <label className="block"><span className="label">Name</span><input required className="field" value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>}
          <label className="block"><span className="label">Email</span><input required type="email" className="field" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
          {mode !== 'forgot' && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="pw" className="text-xs font-medium text-fg-muted">Password</label>
                {mode === 'in' && <button type="button" className="text-xs text-tide hover:underline" onClick={() => go('forgot')}>Forgot password?</button>}
              </div>
              <input id="pw" required type="password" minLength={mode === 'up' ? 8 : undefined} className="field" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
            </div>
          )}
          {error && <p className="text-sm text-loss" role="alert">{error}</p>}
          <button className="btn-primary w-full py-2.5" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create login' : cfg?.email_reset ? 'Send reset link' : 'Continue'}
          </button>
        </form>
        <div className="mt-4 flex gap-4 text-sm">
          {mode !== 'in' && <button className="text-fg-muted hover:text-fg" onClick={() => go('in')}>Back to sign in</button>}
          {mode === 'in' && cfg?.registration && <button className="text-fg-muted hover:text-fg" onClick={() => go('up')}>New here? Create a login</button>}
        </div>
      </div>
    </div>
  )
}
