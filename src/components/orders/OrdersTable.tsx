'use client'
import clsx from 'clsx'
import { fmt, PRODUCT_LABEL } from '@/lib/format'
import type { Order } from '@/types'
import { Check, SideTag } from '@/components/ui/bits'
import { LivePrice } from '@/components/ui/Price'

const STATUS_TONE: Record<string, string> = {
  pending: 'text-tide', traded: 'text-gain', rejected: 'text-loss', cancelled: 'text-fg-muted', others: 'text-fg-muted',
}

export const timeOf = (s: string) => (s.match(/(\d{2}:\d{2}:\d{2})/)?.[1] ?? s)

export default function OrdersTable({ rows, selectable, selected, onToggle, onToggleAll, compact }: {
  rows: Order[]; selectable?: boolean; selected?: Set<string>; onToggle?: (k: string) => void; onToggleAll?: (v: boolean) => void; compact?: boolean
}) {
  const all = selectable && rows.length > 0 && rows.every(r => selected?.has(r.key))
  const some = selectable && rows.some(r => selected?.has(r.key))
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            {selectable && <th className="w-8"><Check checked={!!all} indeterminate={!!some} onChange={v => onToggleAll?.(v)} label="Select all" /></th>}
            <th>Time</th>
            <th>Account</th>
            <th>Symbol</th>
            <th>Side</th>
            {!compact && <th>Type</th>}
            <th className="r">Filled / qty</th>
            <th className="r">Price</th>
            {!compact && <th className="r">LTP</th>}
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(o => (
            <tr key={o.key} className={clsx(selected?.has(o.key) && 'bg-tide/10')} onClick={selectable ? () => onToggle?.(o.key) : undefined}>
              {selectable && <td onClick={e => e.stopPropagation()}><Check checked={!!selected?.has(o.key)} onChange={() => onToggle?.(o.key)} label={`Select ${o.symbol}`} /></td>}
              <td className="num whitespace-nowrap text-fg-muted">{timeOf(o.last_modified || o.placed_at)}</td>
              <td className="whitespace-nowrap">{o.client_name}</td>
              <td className="whitespace-nowrap font-medium">{o.symbol}<span className="ml-1.5 text-2xs text-fg-faint">{o.exchange}</span></td>
              <td><SideTag side={o.side} /></td>
              {!compact && <td className="whitespace-nowrap text-fg-muted">{o.order_type === 'STOPLOSS' ? 'Stop-loss' : o.order_type.charAt(0) + o.order_type.slice(1).toLowerCase()}, {PRODUCT_LABEL[o.product] || o.product}
                {o.duration === 'GTD' && <div className="text-2xs text-fg-faint">GTD till {o.good_till || '?'}</div>}
                {o.duration === 'IOC' && <div className="text-2xs text-fg-faint">IOC</div>}
                {o.tag?.startsWith('GTT') && <div className="text-2xs text-tide">From GTT</div>}</td>}
              <td className="num r whitespace-nowrap">{o.filled}/{o.qty}</td>
              <td className="num r whitespace-nowrap">
                {o.avg_price ? fmt(o.avg_price) : o.order_type === 'MARKET' ? 'Market' : fmt(o.price)}
                {o.trigger_price ? <div className="text-2xs text-fg-faint">trigger {fmt(o.trigger_price)}</div> : null}
              </td>
              {!compact && <td className="r"><LivePrice tickKey={`${o.exchange}:${o.token}`} className="text-fg-muted" /></td>}
              <td className="max-w-[16rem]">
                <span className={clsx('text-xs font-medium', STATUS_TONE[o.bucket])}>{o.status}</span>
                {o.error && <div className="truncate text-2xs text-loss/80" title={o.error}>{o.error}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
