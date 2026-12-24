'use client'
import { useState } from 'react'
import { Api, errorText, TOKEN_KEY } from '@/lib/api'
import { toast, useStore } from '@/store/useStore'
import { Modal } from '@/components/ui/bits'

/** forced = shown after an admin reset; can't be dismissed until changed. */
export default function ChangePassword({ open, onClose, forced }: { open: boolean; onClose: () => void; forced?: boolean }) {
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pw !== pw2) { setError('The two new passwords don’t match.'); return }
    setBusy(true)
    setError('')
    try {
      const r = await Api.changePassword(cur, pw)
      localStorage.setItem(TOKEN_KEY, r.access_token)
      const u = useStore.getState().user
      if (u) useStore.getState().setUser({ ...u, must_change_password: false })
      toast({ tone: 'ok', title: 'Password changed', body: 'Other devices were signed out.' })
      setCur(''); setPw(''); setPw2('')
      onClose()
    } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} dismissable={!forced} title={forced ? 'Set your own password' : 'Change password'} width="max-w-sm">
      {forced && <p className="mb-4 text-sm text-fg-muted">You signed in with a temporary password. Choose your own to continue.</p>}
      <form onSubmit={submit} className="space-y-3">
        <label className="block"><span className="label">{forced ? 'Temporary password' : 'Current password'}</span>
          <input required type="password" className="field" value={cur} onChange={e => setCur(e.target.value)} autoComplete="current-password" /></label>
        <label className="block"><span className="label">New password</span>
          <input required minLength={8} type="password" className="field" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" />
          <span className="mt-1 block text-2xs text-fg-faint">At least 8 characters</span></label>
        <label className="block"><span className="label">Type it again</span>
          <input required minLength={8} type="password" className="field" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" /></label>
        {error && <p className="text-sm text-loss" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          {!forced && <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>}
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        </div>
      </form>
    </Modal>
  )
}
