'use client'
import clsx from 'clsx'
import { useMemo } from 'react'
import { fmt, fmtSigned, ltpOf, positionPnl, tone } from '@/lib/format'
import { useStore } from '@/store/useStore'
import { Dot, Empty, PageHead, STREAM_TEXT } from '@/components/ui/bits'

export default function FundsPage() {
  const clients = useStore(s => s.clients)
  const margins = useStore(s => s.margins)
  const streams = useStore(s => s.streams)
  const positions = useStore(s => s.positions)
  const holdings = useStore(s => s.holdings)
  const ticks = useStore(s => s.ticks)

  const rows = useMemo(() => clients.map(c => {
    const pnl = (positions[c.id] || []).reduce((a, p) => a + positionPnl(p, ltpOf(p.tick, ticks, p.ltp)), 0)
    const hv = (holdings[c.id] || []).reduce((a, h) => a + (ticks[h.tick]?.l || 0) * h.qty, 0)
    return { c, pnl, hv, margin: margins[c.id], stream: streams[c.id] || 'off' }
  }), [clients, positions, holdings, ticks, margins, streams])

  const tot = rows.reduce((a, r) => ({ cap: a.cap + (r.c.capital || 0), m: a.m + (r.margin || 0), pnl: a.pnl + r.pnl, hv: a.hv + r.hv }), { cap: 0, m: 0, pnl: 0, hv: 0 })

  return (
    <div>
      <PageHead title="Funds" />
      <div className="panel overflow-x-auto">
        {rows.length === 0 ? <Empty title="No accounts yet" /> : (
          <table className="tbl">
            <thead><tr>
              <th>Account</th><th>Status</th><th className="r">Capital</th><th className="r">Available margin</th>
              <th className="r">Today&apos;s P&amp;L</th><th className="r">Holdings value</th>
            </tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.c.id}>
                  <td><div className="font-medium">{r.c.name}</div><div className="text-2xs text-fg-faint">{r.c.client_id}</div></td>
                  <td><span className="flex items-center gap-2 text-fg-muted"><Dot status={r.stream} />{STREAM_TEXT[r.stream]}</span></td>
                  <td className="num r">{fmt(r.c.capital, 0)}</td>
                  <td className="num r">{r.margin == null ? '—' : fmt(r.margin)}</td>
                  <td className={clsx('num r font-medium', tone(r.pnl))}>{fmtSigned(r.pnl)}</td>
                  <td className="num r">{r.hv ? fmt(r.hv, 0) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2.5">Total</td><td />
                <td className="num px-3 text-right">{fmt(tot.cap, 0)}</td>
                <td className="num px-3 text-right">{fmt(tot.m)}</td>
                <td className={clsx('num px-3 text-right', tone(tot.pnl))}>{fmtSigned(tot.pnl)}</td>
                <td className="num px-3 text-right">{fmt(tot.hv, 0)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  )
}
