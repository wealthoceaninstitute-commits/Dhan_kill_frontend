'use client'
import clsx from 'clsx'
import { Copy, KeyRound, LogOut, Pencil, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { toast, useStore } from '@/store/useStore'
import type { AdminUser } from '@/types'
import { Check, Empty, Modal, PageHead, Segmented } from '@/components/ui/bits'

type Filter = 'all' | 'active' | 'soon' | 'expired' | 'disabled'

const daysLeft = (d: string | null) => (d ? Math.round((new Date(d + 'T23:59:59').getTime() - Date.now()) / 86400000) : null)
const fmtDate = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '')
const isoPlus = (base: string | null, days: number) => {
  const start = base && new Date(base) > new Date() ? new Date(base + 'T00:00:00') : new Date()
  start.setDate(start.getDate() + days)
  return start.toISOString().slice(0, 10)
}
const ago = (iso: string | null) => {
  if (!iso) return 'Never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return m < 60 ? `${Math.max(m, 1)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`
}

function StatusCell({ u }: { u: AdminUser }) {
  const left = daysLeft(u.paid_until)
  if (u.status === 'disabled') return <span className="text-loss">Disabled</span>
  if (u.status === 'expired') return <span className="text-warn">Expired {fmtDate(u.paid_until)}</span>
  if (u.is_admin) return <span className="text-fg">Admin</span>
  if (left === null) return <span className="text-gain">Active, no end date</span>
  return <span className={left <= 7 ? 'text-warn' : 'text-gain'}>Active until {fmtDate(u.paid_until)}<span className="text-fg-faint"> ({left} d)</span></span>
}

export default function UsersPage() {
  const me = useStore(s => s.user)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loaded, setLoaded] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<AdminUser | 'new' | null>(null)
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null)

  const load = useCallback(async () => {
    try { setUsers(await Api.adminUsers()) } catch (e) { toast({ tone: 'err', title: 'Could not load users', body: errorText(e) }) }
    finally { setLoaded(true) }
  }, [])
  useEffect(() => { load() }, [load])

  const soon = (u: AdminUser) => u.status === 'active' && (daysLeft(u.paid_until) ?? 99) <= 7
  const counts = {
    all: users.length, active: users.filter(u => u.status === 'active').length, soon: users.filter(soon).length,
    expired: users.filter(u => u.status === 'expired').length, disabled: users.filter(u => u.status === 'disabled').length,
  }
  const rows = useMemo(() => users
    .filter(u => filter === 'all' || (filter === 'soon' ? soon(u) : u.status === filter))
    .filter(u => !q || `${u.name} ${u.email} ${u.plan || ''}`.toLowerCase().includes(q.toLowerCase())), [users, filter, q])

  const replace = (u: AdminUser) => setUsers(list => list.map(x => (x.id === u.id ? u : x)))

  async function setActive(u: AdminUser, on: boolean) {
    if (!on && !confirm(`Turn off access for ${u.name}? They are signed out at once, their ${u.live_accounts} live Dhan account(s) are logged out, and copy trading stops.`)) return
    try { replace(await Api.adminUpdateUser(u.id, { is_active: on })); toast({ tone: 'ok', title: on ? `${u.name} can sign in again` : `${u.name} is turned off` }) }
    catch (e) { toast({ tone: 'err', title: 'Could not update user', body: errorText(e) }) }
  }
  async function resetPw(u: AdminUser) {
    if (!confirm(`Reset ${u.name}'s password? They are signed out and must choose a new password after signing in with the temporary one.`)) return
    try { const r = await Api.adminResetPassword(u.id); setSecret({ email: r.email, password: r.temporary_password }); load() }
    catch (e) { toast({ tone: 'err', title: 'Reset failed', body: errorText(e) }) }
  }
  async function signOut(u: AdminUser) {
    try { await Api.adminSignOut(u.id); toast({ tone: 'ok', title: `${u.name} signed out on all devices` }); load() }
    catch (e) { toast({ tone: 'err', title: 'Sign-out failed', body: errorText(e) }) }
  }

  const FILTERS: { value: Filter; label: string }[] = [
    { value: 'all', label: `All ${counts.all}` }, { value: 'active', label: `Active ${counts.active}` },
    { value: 'soon', label: `Ending in 7 days ${counts.soon}` }, { value: 'expired', label: `Expired ${counts.expired}` },
    { value: 'disabled', label: `Turned off ${counts.disabled}` },
  ]

  return (
    <div>
      <PageHead title="Users">
        <input className="field w-56" placeholder="Search name, email or plan" value={q} onChange={e => setQ(e.target.value)} />
        <button className="btn-primary" onClick={() => setEdit('new')}><Plus size={15} /> Add user</button>
      </PageHead>
      <div className="mb-3 overflow-x-auto"><Segmented size="sm" value={filter} onChange={setFilter} options={FILTERS} /></div>

      <div className="panel overflow-x-auto">
        {loaded && rows.length === 0 ? <Empty title="No users match" /> : (
          <table className="tbl">
            <thead><tr>
              <th>User</th><th>Access</th><th>Plan</th><th className="r">MO accounts live/total</th><th>Last sign-in</th><th className="r">Actions</th>
            </tr></thead>
            <tbody>
              {rows.map(u => {
                const self = u.id === me?.id
                return (
                  <tr key={u.id} className={u.status !== 'active' ? 'text-fg-muted' : ''}>
                    <td>
                      <div className="flex items-center gap-2 font-medium text-fg">
                        {u.online && <span className="h-2 w-2 rounded-full bg-gain" title="Using the app now" />}
                        {u.name}{self && <span className="text-2xs font-normal text-fg-faint">(you)</span>}
                      </div>
                      <div className="text-xs text-fg-faint">{u.email}</div>
                    </td>
                    <td className="text-sm"><StatusCell u={u} />{u.must_change_password && <div className="text-2xs text-fg-faint">Temporary password</div>}</td>
                    <td className="text-sm">{u.plan || '—'}</td>
                    <td className="num r">{u.live_accounts}/{u.accounts}{u.max_accounts != null && <span className="text-fg-faint"> of {u.max_accounts}</span>}</td>
                    <td className="text-sm text-fg-muted">{ago(u.last_login_at)}</td>
                    <td className="r whitespace-nowrap">
                      {!self && (u.is_active
                        ? <button className="btn-danger px-2 py-1 text-xs" onClick={() => setActive(u, false)}>Turn off</button>
                        : <button className="btn-line px-2 py-1 text-xs" onClick={() => setActive(u, true)}>Turn on</button>)}
                      <button className="btn-ghost px-2 py-1" title="Edit plan and dates" aria-label={`Edit ${u.name}`} onClick={() => setEdit(u)}><Pencil size={14} /></button>
                      <button className="btn-ghost px-2 py-1" title="Reset password" aria-label={`Reset password for ${u.name}`} onClick={() => resetPw(u)}><KeyRound size={14} /></button>
                      {!self && <button className="btn-ghost px-2 py-1" title="Sign out on all devices" aria-label={`Sign out ${u.name}`} onClick={() => signOut(u)}><LogOut size={14} /></button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 max-w-2xl text-xs text-fg-faint">
        A user whose end date passes is blocked automatically within the hour, just like turning them off: they are signed out,
        their Dhan accounts are logged out and their copy trading stops. Admins never expire.
      </p>

      {edit && <UserForm user={edit === 'new' ? null : edit} self={edit !== 'new' && edit.id === me?.id}
        onClose={() => setEdit(null)}
        onSaved={(u, temp) => { setEdit(null); load(); if (temp) setSecret({ email: u.email, password: temp }) }} />}
      {secret && <SecretDialog {...secret} onClose={() => setSecret(null)} />}
    </div>
  )
}

function SecretDialog({ email, password, onClose }: { email: string; password: string; onClose: () => void }) {
  const text = `Login: ${email}\nTemporary password: ${password}`
  return (
    <Modal open onClose={onClose} title="Temporary password" width="max-w-md">
      <p className="mb-3 text-sm text-fg-muted">Share this with the user. It won’t be shown again. They’ll choose their own password after signing in.</p>
      <div className="rounded-md border border-rule bg-ink p-3 text-sm">
        <div className="text-fg-muted">{email}</div>
        <div className="num mt-1 select-all text-lg font-semibold tracking-wide">{password}</div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-line" onClick={() => { navigator.clipboard?.writeText(text); toast({ tone: 'ok', title: 'Copied' }) }}><Copy size={14} /> Copy login details</button>
        <button className="btn-primary" onClick={onClose}>Done</button>
      </div>
    </Modal>
  )
}

function UserForm({ user, self, onClose, onSaved }: {
  user: AdminUser | null; self: boolean; onClose: () => void; onSaved: (u: AdminUser, tempPassword?: string | null) => void
}) {
  const [name, setName] = useState(user?.name || '')
  const [email, setEmail] = useState(user?.email || '')
  const [plan, setPlan] = useState(user?.plan || '')
  const [paidUntil, setPaidUntil] = useState(user?.paid_until || (user ? '' : isoPlus(null, 30)))
  const [maxAcc, setMaxAcc] = useState(user?.max_accounts != null ? String(user.max_accounts) : '')
  const [isAdmin, setIsAdmin] = useState(!!user?.is_admin)
  const [notes, setNotes] = useState(user?.notes || '')
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const common = { name: name.trim(), plan: plan.trim() || null, notes: notes.trim() || null, is_admin: isAdmin }
    try {
      if (user) {
        const u = await Api.adminUpdateUser(user.id, {
          ...common,
          ...(paidUntil ? { paid_until: paidUntil } : { clear_paid_until: true }),
          ...(maxAcc !== '' ? { max_accounts: Number(maxAcc) } : { clear_max_accounts: true }),
        })
        toast({ tone: 'ok', title: `${u.name} updated` })
        onSaved(u)
      } else {
        const r = await Api.adminCreateUser({ ...common, email: email.trim(), paid_until: paidUntil || null, max_accounts: maxAcc !== '' ? Number(maxAcc) : null })
        onSaved(r.user, r.temporary_password)
      }
    } catch (err) { toast({ tone: 'err', title: 'Could not save user', body: errorText(err) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={user ? `Edit ${user.name}` : 'Add user'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Name</span><input required className="field" value={name} onChange={e => setName(e.target.value)} /></label>
          <label><span className="label">Email</span><input required type="email" disabled={!!user} className="field" value={email} onChange={e => setEmail(e.target.value)} /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Plan</span><input className="field" value={plan} onChange={e => setPlan(e.target.value)} placeholder="e.g. Monthly ₹2,999" list="plans" />
            <datalist id="plans"><option value="Trial" /><option value="Monthly" /><option value="Quarterly" /><option value="Yearly" /></datalist></label>
          <label><span className="label">Account limit</span><input className="field num" inputMode="numeric" value={maxAcc} onChange={e => setMaxAcc(e.target.value.replace(/\D/g, ''))} placeholder="Unlimited" /></label>
        </div>
        <div>
          <label><span className="label">Access until (paid up to)</span>
            <input type="date" className="field" value={paidUntil} onChange={e => setPaidUntil(e.target.value)} /></label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[[30, '+1 month'], [90, '+3 months'], [365, '+1 year']].map(([d, l]) => (
              <button key={l} type="button" className="btn-line px-2 py-1 text-xs" onClick={() => setPaidUntil(isoPlus(paidUntil || null, d as number))}>{l}</button>
            ))}
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setPaidUntil('')}>No end date</button>
          </div>
          <p className="mt-1 text-2xs text-fg-faint">Extending adds to the current end date if it’s still in the future.</p>
        </div>
        <label className="block"><span className="label">Notes (only admins see these)</span>
          <textarea className="field min-h-[4rem]" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Payment reference, phone, referred by…" /></label>
        <label className={clsx('flex items-center gap-2 text-sm', self && 'opacity-50')}>
          <Check checked={isAdmin} onChange={v => !self && setIsAdmin(v)} /> Admin: can see and manage all users
        </label>
        {!user && <p className="text-xs text-fg-muted">A temporary password is generated. You’ll see it once, to share with the user.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : user ? 'Save changes' : 'Create user'}</button>
        </div>
      </form>
    </Modal>
  )
}
