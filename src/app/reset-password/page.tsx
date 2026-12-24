'use client'
import { useRouter } from 'next/navigation'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Wordmark } from '@/components/shell/AppShell'
import { Api, errorText, TOKEN_KEY } from '@/lib/api'

function ResetForm() {
  const router = useRouter()
  const token = useSearchParams().get('token') || ''
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pw !== pw2) { setError('The two passwords don’t match.'); return }
    setBusy(true)
    setError('')
    try {
      const r = await Api.resetPassword(token, pw)
      localStorage.setItem(TOKEN_KEY, r.access_token)
      router.replace('/dashboard')
    } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8"><Wordmark /></div>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="mb-6 text-sm text-fg-muted">At least 8 characters. You’ll be signed out on other devices.</p>
        {!token ? <p className="text-sm text-loss">This link is incomplete. Request a new one from the sign-in page.</p> : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block"><span className="label">New password</span><input required minLength={8} type="password" className="field" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" /></label>
            <label className="block"><span className="label">Type it again</span><input required minLength={8} type="password" className="field" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" /></label>
            {error && <p className="text-sm text-loss" role="alert">{error}</p>}
            <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Saving…' : 'Set password and sign in'}</button>
          </form>
        )}
        <a href="/login" className="mt-4 inline-block text-sm text-fg-muted hover:text-fg">Back to sign in</a>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return <Suspense fallback={null}><ResetForm /></Suspense>
}
