'use client'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { fmt, fmtSigned, ltpOf, positionPnl, PRODUCT_LABEL, tone } from '@/lib/format'
import { allPositions, toast, useStore } from '@/store/useStore'
import { Check, Empty, PageHead, Segmented } from '@/components/ui/bits'
import { Flash } from '@/components/ui/Price'

type Filter = 'open' | 'closed' | 'all'

export default function PositionsPage() {
  const positions = useStore(s => s.positions)
  const admin = !!useStore(s => s.user?.is_admin)
  const ticks = useStore(s => s.ticks)
  const [filter, setFilter] = useState<Filter>('open')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  const all = useMemo(() => allPositions(positions), [positions])
  const rows = useMemo(() => all
    .filter(p => filter === 'all' || (filter === 'open' ? p.net_qty !== 0 : p.net_qty === 0))
    .map(p => { const l = ltpOf(p.tick, ticks, p.ltp); return { p, ltp: l, pnl: positionPnl(p, l) } })
    .sort((a, b) => a.p.client_name.localeCompare(b.p.client_name) || a.p.symbol.localeCompare(b.p.symbol)), [all, filter, ticks])

  const totals = useMemo(() => {
    let total = 0, open = 0
    const byAcct = new Map<string, number>()
    for (const p of all) {
      const v = positionPnl(p, ltpOf(p.tick, ticks, p.ltp))
      total += v
      if (p.net_qty) open++
      byAcct.set(p.client_name, (byAcct.get(p.client_name) || 0) + v)
    }
    return { total, open, byAcct: Array.from(byAcct.entries()).sort((a, b) => b[1] - a[1]) }
  }, [all, ticks])

  const selectable = admin ? rows.filter(r => r.p.net_qty !== 0) : []
  const chosen = selectable.filter(r => sel.has(r.p.key))
  const toggle = (k: string) => setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })

  async function squareOff() {
    if (!chosen.length || !confirm(`Square off ${chosen.length} position${chosen.length > 1 ? 's' : ''} at market?`)) return
    setBusy(true)
    try {
      const r = await Api.closePositions(chosen.map(c => c.p.key))
      const ok = r.results.filter(x => x.status === 'SUCCESS').length
      const notes = r.results.filter(x => x.status !== 'SUCCESS').map(x => x.message).join('\n')
      toast({ tone: r.results.some(x => x.status === 'FAILED') ? 'warn' : 'ok', title: `Square-off sent for ${ok} of ${r.results.length}`, body: notes || undefined })
      setSel(new Set())
    } catch (e) { toast({ tone: 'err', title: 'Square-off failed', body: errorText(e) }) }
    finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="Positions">
        <Segmented size="sm" value={filter} onChange={v => { setFilter(v); setSel(new Set()) }}
          options={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' }]} />
      </PageHead>

      <div className="mb-4 flex flex-wrap items-stretch gap-x-10 gap-y-3 border-b border-rule pb-4">
        <div>
          <div className="text-xs text-fg-muted">Total P&amp;L</div>
          <div className={clsx('num text-3xl font-semibold tracking-tight', tone(totals.total))}><Flash value={totals.total}>{fmtSigned(totals.total)}</Flash></div>
          <div className="text-xs text-fg-muted">{totals.open} open position{totals.open === 1 ? '' : 's'}</div>
        </div>
        <ul className="flex flex-wrap items-end gap-x-6 gap-y-1 text-sm">
          {totals.byAcct.map(([name, v]) => (
            <li key={name}><span className="text-fg-muted">{name} </span><span className={clsx('num font-medium', tone(v))}>{fmtSigned(v)}</span></li>
          ))}
        </ul>
      </div>

      <div className="panel">
        {chosen.length > 0 && (
          <div className="flex items-center justify-between border-b border-rule bg-ink-3 px-3 py-2">
            <span className="text-sm">{chosen.length} selected</span>
            <button className="btn-danger py-1.5" disabled={busy} onClick={squareOff}>{busy ? 'Sending…' : 'Square off at market'}</button>
          </div>
        )}
        {rows.length === 0 ? (
          <Empty title={filter === 'open' ? 'No open positions' : 'No positions'}>Positions update by themselves as orders fill.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  {admin && <th className="w-8">{selectable.length > 0 && <Check checked={chosen.length === selectable.length} indeterminate={chosen.length > 0}
                    onChange={v => setSel(v ? new Set(selectable.map(r => r.p.key)) : new Set())} label="Select all open" />}</th>}
                  <th>Account</th><th>Symbol</th><th>Product</th>
                  <th className="r">Net qty</th><th className="r">Buy avg</th><th className="r">Sell avg</th><th className="r">LTP</th><th className="r">P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, ltp, pnl }) => (
                  <tr key={p.key} className={clsx(sel.has(p.key) && 'bg-tide/10', p.net_qty === 0 && 'text-fg-muted')}>
                    {admin && <td>{p.net_qty !== 0 && <Check checked={sel.has(p.key)} onChange={() => toggle(p.key)} label={`Select ${p.symbol}`} />}</td>}
                    <td className="whitespace-nowrap">{p.client_name}</td>
                    <td className="whitespace-nowrap font-medium">{p.symbol}<span className="ml-1.5 text-2xs text-fg-faint">{p.exchange}</span></td>
                    <td className="text-fg-muted">{PRODUCT_LABEL[p.product] || p.product}</td>
                    <td className={clsx('num r font-medium', p.net_qty > 0 ? 'text-gain' : p.net_qty < 0 ? 'text-loss' : '')}>{p.net_qty}</td>
                    <td className="num r">{p.buy_avg ? fmt(p.buy_avg) : '—'}</td>
                    <td className="num r">{p.sell_avg ? fmt(p.sell_avg) : '—'}</td>
                    <td className="r"><Flash value={ltp} /></td>
                    <td className={clsx('num r font-medium', tone(pnl))}>{fmtSigned(pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
