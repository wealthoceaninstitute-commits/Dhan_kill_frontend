'use client'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { changePct, fmt, fmtCompact, fmtPct, fmtSigned, holdingDay, holdingPnl, tone } from '@/lib/format'
import { allHoldings, useStore } from '@/store/useStore'
import { Empty, PageHead } from '@/components/ui/bits'
import { Flash } from '@/components/ui/Price'

export default function HoldingsPage() {
  const holdings = useStore(s => s.holdings)
  const ticks = useStore(s => s.ticks)
  const clients = useStore(s => s.clients)
  const [acct, setAcct] = useState<number | ''>('')

  const rows = useMemo(() => allHoldings(holdings)
    .filter(h => acct === '' || h.client_id === acct)
    .map(h => {
      const t = ticks[h.tick]
      const ltp = t?.l || 0
      const invested = h.avg_price * h.qty
      const pnl = holdingPnl(h, ltp)
      return { h, t, ltp, invested, value: ltp * h.qty, pnl, pct: invested ? (pnl / invested) * 100 : 0, day: holdingDay(h, t) }
    })
    .sort((a, b) => b.value - a.value), [holdings, ticks, acct])

  const sum = rows.reduce((a, r) => ({ inv: a.inv + r.invested, val: a.val + r.value, pnl: a.pnl + r.pnl, day: a.day + r.day }), { inv: 0, val: 0, pnl: 0, day: 0 })

  return (
    <div>
      <PageHead title="Holdings">
        <select className="field w-48" value={acct} onChange={e => setAcct(e.target.value ? Number(e.target.value) : '')}>
          <option value="">All accounts</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </PageHead>

      <dl className="mb-4 flex flex-wrap gap-x-10 gap-y-3 border-b border-rule pb-4">
        <div><dt className="text-xs text-fg-muted">Current value</dt><dd className="num text-3xl font-semibold tracking-tight">₹{fmtCompact(sum.val)}</dd></div>
        <div className="self-end"><dt className="text-xs text-fg-muted">Invested</dt><dd className="num text-lg">₹{fmtCompact(sum.inv)}</dd></div>
        <div className="self-end"><dt className="text-xs text-fg-muted">Total P&amp;L</dt>
          <dd className={clsx('num text-lg font-medium', tone(sum.pnl))}>{fmtSigned(sum.pnl)} <span className="text-sm">({fmtPct(sum.inv ? (sum.pnl / sum.inv) * 100 : 0)})</span></dd></div>
        <div className="self-end"><dt className="text-xs text-fg-muted">Today</dt><dd className={clsx('num text-lg font-medium', tone(sum.day))}>{fmtSigned(sum.day)}</dd></div>
      </dl>

      <div className="panel overflow-x-auto">
        {rows.length === 0 ? <Empty title="No holdings">Demat holdings for logged-in accounts appear here.</Empty> : (
          <table className="tbl">
            <thead><tr>
              <th>Account</th><th>Symbol</th><th className="r">Qty</th><th className="r">Avg cost</th><th className="r">LTP</th>
              <th className="r">Day</th><th className="r">Current value</th><th className="r">P&amp;L</th>
            </tr></thead>
            <tbody>
              {rows.map(({ h, t, ltp, value, pnl, pct }) => (
                <tr key={h.key}>
                  <td className="whitespace-nowrap">{h.client_name}</td>
                  <td className="whitespace-nowrap font-medium">{h.symbol}</td>
                  <td className="num r">{h.qty}</td>
                  <td className="num r">{fmt(h.avg_price)}</td>
                  <td className="r"><Flash value={ltp || undefined} /></td>
                  <td className={clsx('num r', tone(changePct(t)))}>{fmtPct(changePct(t))}</td>
                  <td className="num r">{ltp ? fmt(value) : '—'}</td>
                  <td className={clsx('num r font-medium', tone(pnl))}>{ltp ? <>{fmtSigned(pnl)} <span className="text-xs">{fmtPct(pct)}</span></> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
