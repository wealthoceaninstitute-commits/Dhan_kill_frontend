'use client'
import clsx from 'clsx'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { fmt } from '@/lib/format'
import { toast, useStore } from '@/store/useStore'
import type { CopySetup } from '@/types'
import { Check, Empty, Modal, PageHead } from '@/components/ui/bits'
import { timeOf } from '@/components/orders/OrdersTable'

type Log = Awaited<ReturnType<typeof Api.copyLogs>>[number]

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={clsx('relative h-5 w-9 rounded-full transition-colors', on ? 'bg-gain' : 'bg-ink-4')}>
      <span className={clsx('absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all', on ? 'left-[1.125rem]' : 'left-0.5')} />
    </button>
  )
}

export default function CopyTradingPage() {
  const clients = useStore(s => s.clients)
  const name = (id: number) => clients.find(c => c.id === id)?.name || `#${id}`
  const [setups, setSetups] = useState<CopySetup[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [edit, setEdit] = useState<CopySetup | 'new' | null>(null)

  const load = useCallback(async () => {
    try { const [s, l] = await Promise.all([Api.copySetups(), Api.copyLogs()]); setSetups(s); setLogs(l) }
    catch (e) { toast({ tone: 'err', title: 'Could not load copy trading', body: errorText(e) }) }
  }, [])
  useEffect(() => { load() }, [load])

  async function toggle(s: CopySetup, on: boolean) {
    if (on && !confirm(`Turn on "${s.name}"? From now, every fill on ${name(s.master_client_id)} places market orders on ${s.children.length} account(s).`)) return
    try { const n = await Api.toggleCopySetup(s.id, on); setSetups(x => x.map(y => (y.id === n.id ? n : y))) }
    catch (e) { toast({ tone: 'err', title: 'Could not change setup', body: errorText(e) }) }
  }
  async function remove(s: CopySetup) {
    if (!confirm(`Delete copy setup ${s.name}?`)) return
    try { await Api.deleteCopySetup(s.id); load() } catch (e) { toast({ tone: 'err', title: 'Delete failed', body: errorText(e) }) }
  }

  return (
    <div className="space-y-6">
      <div>
        <PageHead title="Copy trading"><button className="btn-primary" onClick={() => setEdit('new')}><Plus size={15} /> New setup</button></PageHead>
        <p className="-mt-2 mb-4 max-w-2xl text-sm text-fg-muted">
          When the master account gets a fill, from this app, the MO app or the website, each child gets a market order for the same scrip,
          side and product. Quantity is master lots × multiplier, rounded down. A child that rounds to zero lots is skipped.
        </p>
        <div className="panel overflow-x-auto">
          {setups.length === 0 ? <Empty title="No copy setups">Create one to mirror a master account&apos;s trades into other accounts.</Empty> : (
            <table className="tbl">
              <thead><tr><th>On</th><th>Setup</th><th>Master</th><th>Copies to</th><th className="r">Actions</th></tr></thead>
              <tbody>
                {setups.map(s => (
                  <tr key={s.id}>
                    <td><Switch on={s.enabled} onChange={v => toggle(s, v)} label={`Enable ${s.name}`} /></td>
                    <td className="font-medium">{s.name}</td>
                    <td>{name(s.master_client_id)}</td>
                    <td className="text-fg-muted">{s.children.map(c => `${name(c.client_id)} ${c.multiplier}×`).join(', ')}</td>
                    <td className="r whitespace-nowrap">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEdit(s)} aria-label={`Edit ${s.name}`}><Pencil size={14} /></button>
                      <button className="btn-ghost px-2 py-1 hover:text-loss" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <section className="panel">
        <div className="flex items-center justify-between border-b border-rule px-4 py-3">
          <h2 className="text-sm font-semibold">Copied orders</h2>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={load}>Reload</button>
        </div>
        {logs.length === 0 ? <Empty title="Nothing copied yet" /> : (
          <div className="max-h-96 overflow-auto">
            <table className="tbl">
              <thead><tr><th>Time</th><th>From</th><th>To</th><th>Symbol</th><th>Side</th><th className="r">Lots</th><th className="r">Master price</th><th>Result</th></tr></thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td className="num text-fg-muted">{timeOf(new Date(l.created_at).toLocaleTimeString('en-IN', { hour12: false }))}</td>
                    <td>{name(l.source_client_id)}</td><td>{name(l.target_client_id)}</td>
                    <td className="font-medium">{l.symbol}</td>
                    <td className={l.action === 'BUY' ? 'text-gain' : 'text-loss'}>{l.action === 'BUY' ? 'Buy' : 'Sell'}</td>
                    <td className="num r">{l.qty}</td><td className="num r">{fmt(l.price)}</td>
                    <td className={clsx('text-xs', l.status === 'SUCCESS' ? 'text-gain' : l.status === 'SKIPPED' ? 'text-fg-muted' : 'text-loss')}>
                      {l.status === 'SUCCESS' ? 'Placed' : l.status === 'SKIPPED' ? 'Skipped' : 'Failed'}{l.error ? `: ${l.error}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {edit && <SetupForm setup={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </div>
  )
}

function SetupForm({ setup, onClose, onSaved }: { setup: CopySetup | null; onClose: () => void; onSaved: () => void }) {
  const clients = useStore(s => s.clients)
  const [title, setTitle] = useState(setup?.name || '')
  const [master, setMaster] = useState<number | ''>(setup?.master_client_id ?? '')
  const [kids, setKids] = useState<Record<number, string>>(Object.fromEntries((setup?.children || []).map(c => [c.client_id, String(c.multiplier)])))
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const children = Object.entries(kids).filter(([id]) => Number(id) !== master)
      .map(([id, m]) => ({ client_id: Number(id), multiplier: Number(m) || 1 }))
    if (master === '' || !children.length) { toast({ tone: 'warn', title: 'Pick a master and at least one other account' }); return }
    setBusy(true)
    try { await Api.saveCopySetup({ name: title.trim(), master_client_id: master, children, enabled: setup?.enabled ?? false }, setup?.id); onSaved() }
    catch (err) { toast({ tone: 'err', title: 'Could not save setup', body: errorText(err) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={setup ? `Edit ${setup.name}` : 'New copy setup'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Name</span><input required className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Nifty options desk" /></label>
          <label><span className="label">Master account</span>
            <select required className="field" value={master} onChange={e => setMaster(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Choose…</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <div>
          <span className="label">Child accounts and multipliers</span>
          <ul className="max-h-72 overflow-y-auto rounded-md border border-rule">
            {clients.filter(c => c.id !== master).map(c => {
              const on = c.id in kids
              return (
                <li key={c.id} className="flex items-center gap-3 border-b border-rule/60 px-3 py-2 last:border-0">
                  <Check checked={on} label={`Copy to ${c.name}`} onChange={v => setKids(k => { const n = { ...k }; v ? (n[c.id] = String(c.qty_multiplier || 1)) : delete n[c.id]; return n })} />
                  <span className="flex-1 text-sm">{c.name}</span>
                  <input className="field num w-20 px-2 py-1 text-right" disabled={!on} inputMode="decimal" aria-label={`Multiplier for ${c.name}`}
                    value={kids[c.id] ?? ''} onChange={e => setKids(k => ({ ...k, [c.id]: e.target.value }))} />
                  <span className="text-xs text-fg-faint">×</span>
                </li>
              )
            })}
          </ul>
        </div>
        <p className="text-xs text-fg-muted">New setups start switched off. Turn it on from the list when you&apos;re ready.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save setup'}</button>
        </div>
      </form>
    </Modal>
  )
}
