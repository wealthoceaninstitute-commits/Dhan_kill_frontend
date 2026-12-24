'use client'
import clsx from 'clsx'
import { CheckCircle2, CircleAlert, Pencil, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { fmt, PRODUCT_LABEL } from '@/lib/format'
import { toast, useStore } from '@/store/useStore'
import type { GttLeg, GttRule } from '@/types'
import { Empty, Modal, Segmented, SideTag } from '@/components/ui/bits'
import { LivePrice } from '@/components/ui/Price'

const STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: 'Waiting', cls: 'text-tide' }, triggering: { label: 'Firing…', cls: 'text-warn' },
  triggered: { label: 'Triggered', cls: 'text-gain' }, partial: { label: 'Partly placed', cls: 'text-warn' },
  failed: { label: 'Failed', cls: 'text-loss' }, cancelled: { label: 'Cancelled', cls: 'text-fg-muted' },
  expired: { label: 'Expired', cls: 'text-fg-muted' },
}
const fmtDay = (d: string | null) => (d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '')

function Trigger({ leg, ltp, label }: { leg: GttLeg; ltp?: number; label?: string }) {
  const away = ltp ? ((leg.trigger - ltp) / ltp) * 100 : null
  return (
    <div className="whitespace-nowrap">
      {label && <span className="text-2xs text-fg-faint">{label} </span>}
      <span className="num font-medium">{leg.dir === 'above' ? '≥' : '≤'} {fmt(leg.trigger)}</span>
      {away !== null && <span className="num ml-1.5 text-2xs text-fg-faint">{away > 0 ? '+' : ''}{away.toFixed(2)}%</span>}
      <div className="text-2xs text-fg-muted">{leg.order_type === 'MARKET' ? 'then market' : `then limit ${fmt(leg.price)}`}</div>
    </div>
  )
}

export function useGtts() {
  const gtts = useStore(s => s.gtts)
  useEffect(() => { Api.gtts().then(useStore.getState().setGtts).catch(() => {}) }, [])
  return gtts
}

export default function GttTable() {
  const gtts = useGtts()
  const ticks = useStore(s => s.ticks)
  const [show, setShow] = useState<'active' | 'done'>('active')
  const [edit, setEdit] = useState<GttRule | null>(null)
  const rows = useMemo(() => gtts.filter(g => (show === 'active' ? g.status === 'active' || g.status === 'triggering' : g.status !== 'active')), [gtts, show])

  async function cancel(g: GttRule) {
    if (!confirm(`Cancel the GTT to ${g.side === 'BUY' ? 'buy' : 'sell'} ${g.symbol}?`)) return
    try { useStore.getState().upsertGtt(await Api.cancelGtt(g.id)); toast({ tone: 'ok', title: 'GTT cancelled' }) }
    catch (e) { toast({ tone: 'err', title: 'Could not cancel', body: errorText(e) }) }
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b border-rule px-3 py-2">
        <Segmented size="sm" value={show} onChange={setShow} options={[
          { value: 'active', label: `Waiting ${gtts.filter(g => g.status === 'active').length}` },
          { value: 'done', label: 'Triggered and closed' },
        ]} />
        <span className="hidden text-xs text-fg-faint md:block">Create GTTs from the Trade ticket (switch it to GTT)</span>
      </div>
      {rows.length === 0 ? (
        <Empty title={show === 'active' ? 'No GTTs waiting' : 'Nothing triggered yet'}>
          {show === 'active' ? 'On the Trade page, switch the ticket from Order to GTT to set a price trigger.' : undefined}
        </Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr>
              <th>Symbol</th><th>Side</th>{show === 'active' && <th className="r">LTP</th>}<th>Trigger</th><th>Accounts</th><th>{show === 'active' ? 'Expires' : 'Result'}</th><th className="r">{show === 'active' ? 'Actions' : 'Status'}</th>
            </tr></thead>
            <tbody>
              {rows.map(g => {
                const ltp = ticks[g.key]?.l
                const st = STATUS[g.status] || { label: g.status, cls: '' }
                return (
                  <tr key={g.id}>
                    <td className="whitespace-nowrap">
                      <div className="font-medium">{g.symbol}<span className="ml-1.5 text-2xs text-fg-faint">{g.exchange}</span></div>
                      <div className="text-2xs text-fg-faint">{g.kind === 'oco' ? 'OCO' : 'Single'}, {PRODUCT_LABEL[g.product] || g.product}</div>
                    </td>
                    <td><SideTag side={g.side} /></td>
                    {show === 'active' && <td className="r"><LivePrice tickKey={g.key} /></td>}
                    <td className="space-y-1">
                      <Trigger leg={g.leg1} ltp={g.status === 'active' ? ltp : undefined} label={g.leg2 ? (g.triggered_leg === 1 ? 'Hit' : undefined) : undefined} />
                      {g.leg2 && <Trigger leg={g.leg2} ltp={g.status === 'active' ? ltp : undefined} label={g.triggered_leg === 2 ? 'Hit' : undefined} />}
                    </td>
                    <td className="text-sm">{g.accounts.map(a => `${a.name} × ${a.lots}`).join(', ')}</td>
                    {show === 'active' ? (
                      <td className="num whitespace-nowrap text-sm text-fg-muted">{fmtDay(g.expires_on)}</td>
                    ) : (
                      <td className="max-w-xs text-xs">
                        {g.triggered_at && <div className="text-fg-muted">At {fmt(g.trigger_ltp)} on {new Date(g.triggered_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>}
                        {g.results?.map(r => (
                          <div key={r.client_id} className="flex items-start gap-1">
                            {r.status === 'SUCCESS' ? <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-gain" /> : <CircleAlert size={12} className="mt-0.5 shrink-0 text-loss" />}
                            <span>{r.client_name}{r.status === 'SUCCESS' ? '' : `: ${r.message}`}</span>
                          </div>
                        ))}
                        {g.note && <div className="text-warn">{g.note}</div>}
                      </td>
                    )}
                    <td className="r whitespace-nowrap">
                      {g.status === 'active' ? (<>
                        <button className="btn-ghost px-2 py-1" aria-label={`Edit GTT ${g.symbol}`} onClick={() => setEdit(g)}><Pencil size={14} /></button>
                        <button className="btn-ghost px-2 py-1 hover:text-loss" aria-label={`Cancel GTT ${g.symbol}`} onClick={() => cancel(g)}><X size={15} /></button>
                      </>) : <span className={clsx('text-xs font-medium', st.cls)}>{st.label}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {edit && <EditGtt g={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

function EditGtt({ g, onClose }: { g: GttRule; onClose: () => void }) {
  const ltp = useStore(s => s.ticks[g.key]?.l)
  const init = (l: GttLeg | null) => ({ trigger: l ? String(l.trigger) : '', type: (l?.order_type || 'LIMIT') as 'LIMIT' | 'MARKET', price: l && l.order_type === 'LIMIT' ? String(l.price) : '' })
  const [l1, setL1] = useState(init(g.leg1))
  const [l2, setL2] = useState(init(g.leg2))
  const [expires, setExpires] = useState(g.expires_on)
  const [busy, setBusy] = useState(false)
  const leg = (l: typeof l1) => ({ trigger: parseFloat(l.trigger), order_type: l.type, price: l.type === 'MARKET' ? 0 : parseFloat(l.price) || parseFloat(l.trigger) })

  async function save() {
    setBusy(true)
    try {
      const r = await Api.editGtt(g.id, { leg1: leg(l1), ...(g.leg2 ? { leg2: leg(l2) } : {}), expires_on: expires })
      useStore.getState().upsertGtt(r)
      toast({ tone: 'ok', title: 'GTT updated' })
      onClose()
    } catch (e) { toast({ tone: 'err', title: 'Could not update GTT', body: errorText(e) }) }
    finally { setBusy(false) }
  }

  const row = (l: typeof l1, set: (v: typeof l1) => void, label: string) => (
    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
      <label><span className="label">{label}</span><input className="field num" value={l.trigger} onChange={e => set({ ...l, trigger: e.target.value.replace(/[^\d.]/g, '') })} /></label>
      <Segmented size="sm" value={l.type} onChange={v => set({ ...l, type: v })} options={[{ value: 'LIMIT', label: 'Limit' }, { value: 'MARKET', label: 'Market' }]} />
      <label><span className="label">Limit price</span><input className="field num" disabled={l.type === 'MARKET'} placeholder={l.type === 'MARKET' ? 'Market' : 'Same as trigger'}
        value={l.type === 'MARKET' ? '' : l.price} onChange={e => set({ ...l, price: e.target.value.replace(/[^\d.]/g, '') })} /></label>
    </div>
  )

  return (
    <Modal open onClose={onClose} title={`Edit GTT: ${g.side === 'BUY' ? 'buy' : 'sell'} ${g.symbol}`}>
      <p className="mb-4 text-sm text-fg-muted">Current price {ltp ? fmt(ltp) : '—'}. Directions are worked out again from the price when you save.</p>
      <div className="space-y-3">
        {row(l1, setL1, g.leg2 ? (g.side === 'SELL' ? 'Stop-loss (below price)' : 'Lower trigger') : 'Trigger price')}
        {g.leg2 && row(l2, setL2, g.side === 'SELL' ? 'Target (above price)' : 'Upper trigger')}
        <label className="flex items-center gap-2 text-sm text-fg-muted">Active until
          <input type="date" className="field w-40 py-1" value={expires} onChange={e => setExpires(e.target.value)} /></label>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Keep as is</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save GTT'}</button>
      </div>
    </Modal>
  )
}
