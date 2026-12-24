'use client'
import { Globe, Lock, LogIn, LogOut, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { fmt } from '@/lib/format'
import { toast, useStore } from '@/store/useStore'
import type { Client } from '@/types'
import { Check, Dot, Empty, Modal, PageHead, Segmented, STREAM_TEXT } from '@/components/ui/bits'
import ProxyDialog from './ProxyDialog'

type Form = { name: string; client_id: string; auth_mode: 'totp' | 'token'; pin: string; totp_secret: string; access_token: string; capital: string; qty_multiplier: string; is_active: boolean; consent: boolean }
const BLANK: Form = { name: '', client_id: '', auth_mode: 'totp', pin: '', totp_secret: '', access_token: '', capital: '', qty_multiplier: '1', is_active: true, consent: false }

export default function AccountsPage() {
  const clients = useStore(s => s.clients)
  const streams = useStore(s => s.streams)
  const upsert = useStore(s => s.upsertClient)
  const admin = !!useStore(s => s.user?.is_admin)
  const setClients = useStore(s => s.setClients)
  const [edit, setEdit] = useState<Client | 'new' | null>(null)
  const [proxyFor, setProxyFor] = useState<Client | null>(null)
  const [busy, setBusy] = useState<Set<number | 'all'>>(new Set())

  const mark = (id: number | 'all', on: boolean) => setBusy(s => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n })
  const reload = async () => setClients(await Api.clients())

  async function login(c: Client) {
    mark(c.id, true)
    try { upsert(await Api.loginClient(c.id)); toast({ tone: 'ok', title: `${c.name} connected` }) }
    catch (e) { toast({ tone: 'err', title: `${c.name}: connection failed`, body: errorText(e) }) }
    finally { mark(c.id, false) }
  }
  async function logout(c: Client) {
    mark(c.id, true)
    try { upsert(await Api.logoutClient(c.id)) } catch (e) { toast({ tone: 'err', title: 'Disconnect failed', body: errorText(e) }) }
    finally { mark(c.id, false) }
  }
  async function loginAll() {
    mark('all', true)
    try {
      const r = await Api.loginAll()
      const bad = r.results.filter(x => x.status === 'failed')
      toast({ tone: bad.length ? 'warn' : 'ok', title: `${r.results.length - bad.length} of ${r.results.length} accounts connected`, body: bad.map(b => `${b.name}: ${b.error}`).join('\n') || undefined })
      await reload()
    } catch (e) { toast({ tone: 'err', title: 'Connect all failed', body: errorText(e) }) }
    finally { mark('all', false) }
  }
  async function remove(c: Client) {
    if (!confirm(`Delete ${c.name} (${c.client_id})? This removes its saved credentials.`)) return
    try { await Api.deleteClient(c.id); await reload() } catch (e) { toast({ tone: 'err', title: 'Delete failed', body: errorText(e) }) }
  }

  return (
    <div>
      <PageHead title={admin ? 'Accounts' : 'My account'}>
        {admin && <button className="btn-line" disabled={busy.has('all') || !clients.length} onClick={loginAll}><LogIn size={15} />{busy.has('all') ? 'Connecting…' : 'Connect all'}</button>}
        {(admin || clients.length === 0) && <button className="btn-primary" onClick={() => setEdit('new')}><Plus size={15} /> Add Dhan account</button>}
      </PageHead>
      <div className="panel overflow-x-auto">
        {clients.length === 0 ? (
          <Empty title="No Dhan account yet">{admin ? 'Clients add their own accounts after creating a login. You can also add one here.' : 'Add your Dhan account so your positions, holdings and orders show here.'}</Empty>
        ) : (
          <table className="tbl">
            <thead><tr><th>Account</th>{admin && <th>Login</th>}<th>Status</th>{admin && <th>Static IP</th>}<th className="r">Capital</th>{admin && <th className="r">Multiplier</th>}<th>Sign-in method</th><th className="r">Actions</th></tr></thead>
            <tbody>
              {clients.map(c => {
                const st = streams[c.id] || 'off'
                const live = st !== 'off'
                return (
                  <tr key={c.id} className={!c.is_active ? 'opacity-50' : ''}>
                    <td><div className="font-medium">{c.name}</div><div className="text-2xs text-fg-faint">{c.client_id}{!c.is_active && ', disabled'}</div></td>
                    {admin && <td className="text-xs text-fg-muted">{c.owner}{c.consent_at && <div className="text-2xs text-fg-faint">Consent given</div>}</td>}
                    <td><span className="flex items-center gap-2 text-fg-muted"><Dot status={st} />{STREAM_TEXT[st]}</span>
                      {c.locked && <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-loss"><Lock size={12} />Trading locked</span>}</td>
                    {admin && <td className="whitespace-nowrap text-sm">
                      <button className="text-left hover:underline" onClick={() => setProxyFor(c)}>
                        {c.proxy_enabled
                          ? c.proxy_ip ? <span className="num text-fg">{c.proxy_ip}</span> : <span className="text-warn">Proxy on, not tested</span>
                          : <span className="text-fg-muted">Direct</span>}
                      </button>
                    </td>}
                    <td className="num r">{fmt(c.capital, 0)}</td>
                    {admin && <td className="num r">{c.qty_multiplier}×</td>}
                    <td className="text-xs text-fg-muted">{c.auth_mode === 'totp' ? 'PIN and TOTP (daily auto connect)' : 'Access token (paste daily)'}</td>
                    <td className="r whitespace-nowrap">
                      {live
                        ? admin && <button className="btn-ghost px-2 py-1" disabled={busy.has(c.id)} onClick={() => logout(c)}><LogOut size={14} /> Disconnect</button>
                        : <button className="btn-line px-2 py-1" disabled={busy.has(c.id) || !c.is_active} onClick={() => login(c)}><LogIn size={14} />{busy.has(c.id) ? 'Connecting…' : 'Connect'}</button>}
                      {admin && <button className="btn-ghost px-2 py-1" onClick={() => setProxyFor(c)} aria-label={`Static IP proxy for ${c.name}`} title="Static IP proxy"><Globe size={14} /></button>}
                      <button className="btn-ghost px-2 py-1" onClick={() => setEdit(c)} aria-label={`Edit ${c.name}`}><Pencil size={14} /></button>
                      <button className="btn-ghost px-2 py-1 hover:text-loss" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {proxyFor && <ProxyDialog client={proxyFor} onClose={() => setProxyFor(null)} onSaved={c => { upsert(c); setProxyFor(p => (p ? c : p)) }} />}
      {edit && <AccountForm admin={admin} client={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); await reload() }} />}
    </div>
  )
}

function AccountForm({ admin, client, onClose, onSaved }: { admin: boolean; client: Client | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Form>(client ? { ...BLANK, name: client.name, client_id: client.client_id, auth_mode: client.auth_mode, capital: String(client.capital || ''), qty_multiplier: String(client.qty_multiplier), is_active: client.is_active } : BLANK)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setF(x => ({ ...x, [k]: e.target.value }))
  const keep = client ? 'Leave blank to keep the saved value' : undefined
  const needs = (mode: 'totp' | 'token') => !client || client.auth_mode !== mode

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const body: Record<string, unknown> = {
      name: f.name.trim(), client_id: f.client_id.trim(), auth_mode: f.auth_mode, capital: Number(f.capital) || 0,
      pin: f.pin.trim(), totp_secret: f.totp_secret.replace(/\s/g, ''), access_token: f.access_token.trim(),
    }
    if (admin) body.qty_multiplier = Number(f.qty_multiplier) || 1
    if (client && admin) body.is_active = f.is_active
    if (!client) body.consent = f.consent
    try {
      client ? await Api.updateClient(client.id, body) : await Api.createClient(body)
      toast({ tone: 'ok', title: client ? `${f.name} updated` : `${f.name} added`, body: client ? undefined : 'Press Connect to start.' })
      onSaved()
    } catch (err) { toast({ tone: 'err', title: 'Could not save account', body: errorText(err) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={client ? `Edit ${client.name}` : 'Add Dhan account'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Account holder name</span><input required className="field" value={f.name} onChange={set('name')} placeholder="e.g. Ramesh K" /></label>
          <label><span className="label">Dhan client ID</span><input required inputMode="numeric" className="field" value={f.client_id} onChange={set('client_id')} placeholder="e.g. 1100012345" /></label>
        </div>
        <fieldset className="space-y-3 rounded-md border border-rule p-3">
          <legend className="px-1 text-xs text-fg-muted">Dhan sign-in{client ? ' (stored encrypted, never shown again)' : ''}</legend>
          <Segmented size="sm" value={f.auth_mode} onChange={v => setF(x => ({ ...x, auth_mode: v }))}
            options={[{ value: 'totp', label: 'PIN and TOTP' }, { value: 'token', label: 'Access token' }]} />
          {f.auth_mode === 'totp' ? (
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">6-digit PIN</span><input required={needs('totp')} type="password" inputMode="numeric" maxLength={6} className="field" value={f.pin} onChange={set('pin')} placeholder={keep} autoComplete="new-password" /></label>
              <label><span className="label">TOTP secret</span><input required={needs('totp')} type="password" className="field" value={f.totp_secret} onChange={set('totp_secret')} placeholder={keep || 'Text key from TOTP setup'} autoComplete="off" /></label>
              <p className="col-span-2 text-2xs text-fg-muted">Enable TOTP in Dhan Web under DhanHQ Trading APIs. The account then connects by itself every morning.</p>
            </div>
          ) : (
            <div>
              <label className="block"><span className="label">Access token</span><input required={needs('token')} type="password" className="field" value={f.access_token} onChange={set('access_token')} placeholder={keep || 'Generated on web.dhan.co'} autoComplete="off" /></label>
              <p className="mt-2 text-2xs text-fg-muted">The token lasts 24 hours. Paste a new one each trading day, or monitoring stops.</p>
            </div>
          )}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Trading capital (₹)</span><input className="field num" inputMode="numeric" value={f.capital} onChange={set('capital')} /></label>
          {admin && <label><span className="label">Quantity multiplier</span><input className="field num" inputMode="decimal" value={f.qty_multiplier} onChange={set('qty_multiplier')} />
            <span className="mt-1 block text-2xs text-fg-faint">Used when the ticket is set to Multipliers</span></label>}
        </div>
        {!client && (
          <label className="flex items-start gap-2 text-sm"><Check checked={f.consent} onChange={v => setF(x => ({ ...x, consent: v }))} label="Consent" />
            <span>I allow the desk to view this account, place orders in it, and apply Dhan&apos;s kill switch, which can close my open positions and stop trading for the day.</span></label>
        )}
        {client && admin && <label className="flex items-center gap-2 text-sm"><Check checked={f.is_active} onChange={v => setF(x => ({ ...x, is_active: v }))} /> Account enabled</label>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || (!client && !admin && !f.consent)}>{busy ? 'Saving…' : client ? 'Save changes' : 'Add account'}</button>
        </div>
      </form>
    </Modal>
  )
}
