'use client'
import clsx from 'clsx'
import { RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { resync } from '@/lib/live'
import { allOrders, toast, useStore } from '@/store/useStore'
import type { Bucket, Order } from '@/types'
import { Empty, Modal, PageHead, Segmented } from '@/components/ui/bits'
import OrdersTable from './OrdersTable'
import GttTable from './GttTable'

const TABS: { key: Bucket; label: string }[] = [
  { key: 'pending', label: 'Open' }, { key: 'traded', label: 'Executed' }, { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' }, { key: 'others', label: 'Other' },
]

export default function OrdersPage() {
  const orders = useStore(s => s.orders)
  const admin = !!useStore(s => s.user?.is_admin)
  const clients = useStore(s => s.clients)
  const [tab, setTab] = useState<Bucket | 'gtt'>('pending')
  const gtts = useStore(s => s.gtts)
  useEffect(() => { if (admin) Api.gtts().then(useStore.getState().setGtts).catch(() => {}) }, [admin])
  const [q, setQ] = useState('')
  const [acct, setAcct] = useState<number | ''>('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [modify, setModify] = useState<Order[] | null>(null)
  const [busy, setBusy] = useState(false)

  const list = useMemo(() => allOrders(orders), [orders])
  const counts = useMemo(() => Object.fromEntries(TABS.map(t => [t.key, list.filter(o => o.bucket === t.key).length])), [list])
  const rows = useMemo(() => {
    const words = q.toUpperCase().split(/\s+/).filter(Boolean)
    return list
      .filter(o => tab !== 'gtt' && o.bucket === tab && (acct === '' || o.client_id === acct))
      .filter(o => words.every(w => `${o.symbol} ${o.client_name} ${o.order_id}`.toUpperCase().includes(w)))
      .sort((a, b) => (b.last_modified || b.placed_at).localeCompare(a.last_modified || a.placed_at))
  }, [list, tab, q, acct])

  const selected = rows.filter(r => sel.has(r.key))
  const toggle = (k: string) => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })

  async function cancel() {
    if (!selected.length || !confirm(`Cancel ${selected.length} open order${selected.length > 1 ? 's' : ''}?`)) return
    setBusy(true)
    try {
      const r = await Api.cancel(selected.map(o => ({ client_id: o.client_id, order_id: o.order_id })))
      const bad = r.results.filter(x => x.status !== 'SUCCESS')
      toast({ tone: bad.length ? 'warn' : 'ok', title: `Cancel sent for ${r.results.length - bad.length} of ${r.results.length}`, body: bad.map(b => b.message).join('\n') || undefined })
      setSel(new Set())
    } catch (e) { toast({ tone: 'err', title: 'Cancel failed', body: errorText(e) }) }
    finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="Orders">
        <input className="field w-56" placeholder="Filter by symbol or account" value={q} onChange={e => setQ(e.target.value)} />
        <select className="field w-44" value={acct} onChange={e => setAcct(e.target.value ? Number(e.target.value) : '')}>
          <option value="">All accounts</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button className="btn-line" onClick={() => { resync(); toast({ tone: 'info', title: 'Refreshing from Dhan' }) }}><RefreshCw size={15} /> Refresh</button>
      </PageHead>

      <div className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-3 py-2">
          <div className="flex gap-1" role="tablist">
            {TABS.map(t => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => { setTab(t.key); setSel(new Set()) }}
                className={clsx('rounded-md px-3 py-1.5 text-sm', tab === t.key ? 'bg-ink-4 font-medium text-fg' : 'text-fg-muted hover:text-fg')}>
                {t.label} <span className="num ml-1 text-xs text-fg-faint">{counts[t.key]}</span>
              </button>
            ))}
            {admin && (
            <button role="tab" aria-selected={tab === 'gtt'} onClick={() => { setTab('gtt'); setSel(new Set()) }}
              className={clsx('ml-2 rounded-md border-l border-rule px-3 py-1.5 text-sm', tab === 'gtt' ? 'bg-ink-4 font-medium text-fg' : 'text-fg-muted hover:text-fg')}>
              GTT <span className="num ml-1 text-xs text-fg-faint">{gtts.filter(g => g.status === 'active').length}</span>
            </button>
            )}
          </div>
          {admin && tab === 'pending' && selected.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-fg-muted">{selected.length} selected</span>
              <button className="btn-line py-1.5" onClick={() => setModify(selected)}>Modify</button>
              <button className="btn-danger py-1.5" disabled={busy} onClick={cancel}>Cancel orders</button>
            </div>
          )}
        </div>
        {tab === 'gtt' ? <GttTable /> : rows.length ? (
          <OrdersTable rows={rows} selectable={admin && tab === 'pending'} selected={sel} onToggle={toggle}
            onToggleAll={v => setSel(v ? new Set(rows.map(r => r.key)) : new Set())} />
        ) : (
          <Empty title={q || acct ? 'No orders match this filter' : `No ${(TABS.find(t => t.key === tab)?.label || '').toLowerCase()} orders`} />
        )}
      </div>
      {modify && <ModifyDialog orders={modify} onClose={() => setModify(null)} onDone={() => { setModify(null); setSel(new Set()) }} />}
    </div>
  )
}

function ModifyDialog({ orders, onClose, onDone }: { orders: Order[]; onClose: () => void; onDone: () => void }) {
  const first = orders[0]
  const single = orders.length === 1
  const sameScrip = orders.every(o => o.token === first.token && o.exchange === first.exchange)
  const sameType = orders.every(o => o.order_type === first.order_type)
  const [otype, setOtype] = useState<string>(sameType ? first.order_type || 'LIMIT' : 'KEEP')
  const [price, setPrice] = useState(sameScrip && first.price ? String(first.price) : '')
  const [trigger, setTrigger] = useState(first.trigger_price ? String(first.trigger_price) : '')
  const lots = (o: Order) => (o.lot_size > 1 && o.qty % o.lot_size === 0 ? o.qty / o.lot_size : o.qty)
  const [qty, setQty] = useState(single ? String(lots(first)) : '')
  const [busy, setBusy] = useState(false)
  const tick = useStore(s => s.ticks[`${first.exchange}:${first.token}`])

  async function save() {
    setBusy(true)
    try {
      const r = await Api.modify(orders.map(o => ({
        client_id: o.client_id, order_id: o.order_id, ordertype: otype === 'KEEP' ? undefined : otype,
        price: otype === 'MARKET' ? 0 : sameScrip && price ? parseFloat(price) : undefined,
        triggerprice: !sameScrip || otype === 'KEEP' ? undefined : otype === 'STOPLOSS' ? (trigger ? parseFloat(trigger) : undefined) : 0,
        quantityinlot: qty ? parseInt(qty, 10) : undefined,
      })))
      const bad = r.results.filter(x => x.status !== 'SUCCESS')
      toast({ tone: bad.length ? 'warn' : 'ok', title: `Modified ${r.results.length - bad.length} of ${r.results.length}`, body: bad.map(b => b.message).join('\n') || undefined })
      if (!bad.length) onDone()
    } catch (e) { toast({ tone: 'err', title: 'Modify failed', body: errorText(e) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={single ? `Modify ${first.symbol}` : `Modify ${orders.length} orders`}>
      {!sameScrip && <p className="mb-4 rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">These orders are for different symbols, so only quantity and order type can change together. Select orders for one symbol to change the price.</p>}
      <p className="mb-4 text-sm text-fg-muted">
        {single ? `${first.client_name}, ${first.side === 'BUY' ? 'buy' : 'sell'} ${first.qty} at ${first.price || 'market'}.` : `${orders.length} orders across ${new Set(orders.map(o => o.client_id)).size} accounts.`}
        {sameScrip && tick?.l ? ` Last price ${tick.l.toFixed(2)}.` : ''} Leave a field empty to keep it unchanged.
      </p>
      <div className="space-y-4">
        <div><span className="label">Order type</span>
          <Segmented size="sm" value={otype} onChange={setOtype} options={[...(sameType ? [] : [{ value: 'KEEP', label: 'Keep each' }]), { value: 'LIMIT', label: 'Limit' }, { value: 'MARKET', label: 'Market' }, { value: 'STOPLOSS', label: 'Stop-loss' }]} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label><span className="label">{first.lot_size > 1 ? 'Lots' : 'Quantity'}</span><input className="field num" value={qty} placeholder="Keep" onChange={e => setQty(e.target.value.replace(/\D/g, ''))} /></label>
          <label><span className="label">Price</span><input className="field num" disabled={otype === 'MARKET' || !sameScrip} value={otype === 'MARKET' || !sameScrip ? '' : price} placeholder="Keep" onChange={e => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /></label>
          <label><span className="label">Trigger</span><input className="field num" disabled={otype !== 'STOPLOSS' || !sameScrip} value={otype === 'STOPLOSS' && sameScrip ? trigger : ''} placeholder="Keep" onChange={e => setTrigger(e.target.value.replace(/[^\d.]/g, ''))} /></label>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Keep as is</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </Modal>
  )
}
