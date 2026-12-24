import type { Holding, Position, Tick } from '@/types'

const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export const fmt = (n: number | null | undefined, digits = 2) =>
  n == null || !Number.isFinite(n) ? '—' : digits === 0 ? inr0.format(n) : inr2.format(n)

export const fmtSigned = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + inr2.format(Math.abs(n))

export const fmtPct = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%'

/** Compact rupees: 1.25 L, 3.4 Cr */
export const fmtCompact = (n: number | null | undefined) => {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n), s = n < 0 ? '−' : ''
  if (a >= 1e7) return `${s}${(a / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${s}${(a / 1e5).toFixed(2)} L`
  return s + inr0.format(a)
}

export const tone = (n: number | null | undefined) => (!n ? 'text-fg-muted' : n > 0 ? 'text-gain' : 'text-loss')

export const ltpOf = (key: string, ticks: Record<string, Tick>, fallback = 0) => ticks[key]?.l ?? fallback

/** Universal P&L: realised + unrealised = sells − buys + net × LTP */
export const positionPnl = (p: Position, ltp: number) => p.sell_amount - p.buy_amount + p.net_qty * (p.mult || 1) * (ltp || p.ltp)

export const holdingPnl = (h: Holding, ltp: number) => (ltp ? (ltp - h.avg_price) * h.qty : 0)

export const holdingDay = (h: Holding, t?: Tick) => (t?.l && t?.c ? (t.l - t.c) * h.qty : 0)

export const changePct = (t?: Tick) => (t?.l && t?.c ? ((t.l - t.c) / t.c) * 100 : null)

export const PRODUCT_LABEL: Record<string, string> = {
  INTRADAY: 'Intraday', CNC: 'Delivery', MARGIN: 'Carry forward', MTF: 'MTF', CO: 'Cover', BO: 'Bracket',
}

export const isDerivative = (exchange: string) => ['NSEFO', 'BSEFO', 'MCX', 'NSECD', 'NCDEX'].includes(exchange)
