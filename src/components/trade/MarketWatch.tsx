'use client'
import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import { Api, errorText } from '@/lib/api'
import { changePct, fmtPct, tone } from '@/lib/format'
import { toast, useStore } from '@/store/useStore'
import type { Scrip, WatchItem } from '@/types'
import { Empty } from '@/components/ui/bits'
import { LivePrice } from '@/components/ui/Price'
import SymbolSearch from './SymbolSearch'

function Row({ w, onTrade, onRemove }: { w: WatchItem; onTrade: (side: 'BUY' | 'SELL') => void; onRemove: () => void }) {
  const t = useStore(s => s.ticks[w.key])
  const chg = changePct(t)
  return (
    <li className="group flex items-center gap-3 border-b border-rule/60 px-4 py-2.5 last:border-0 hover:bg-ink-3/60">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{w.symbol}</div>
        <div className="text-2xs text-fg-faint">{w.exchange}</div>
      </div>
      <div className="flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button onClick={() => onTrade('BUY')} className="rounded bg-gain/90 px-2 py-0.5 text-xs font-semibold text-ink">Buy</button>
        <button onClick={() => onTrade('SELL')} className="rounded bg-loss/90 px-2 py-0.5 text-xs font-semibold text-white">Sell</button>
        <button onClick={onRemove} className="rounded px-1 text-fg-faint hover:text-loss" aria-label={`Remove ${w.symbol}`}><Trash2 size={14} /></button>
      </div>
      <div className="w-24 text-right">
        <div className="text-sm font-medium"><LivePrice tickKey={w.key} /></div>
        <div className={clsx('num text-xs', tone(chg))}>{fmtPct(chg)}</div>
      </div>
    </li>
  )
}

export default function MarketWatch({ onTrade }: { onTrade: (s: Scrip, side: 'BUY' | 'SELL') => void }) {
  const list = useStore(s => s.watchlist)
  const setList = useStore(s => s.setWatchlist)

  const add = async (s: Scrip) => {
    try { setList(await Api.addWatch({ exchange: s.exchange, token: s.token, symbol: s.label, lot_size: s.lot_size })) }
    catch (e) { toast({ tone: 'err', title: 'Could not add to watchlist', body: errorText(e) }) }
  }
  const remove = async (w: WatchItem) => {
    try { setList(await Api.removeWatch(w.exchange, w.token)) } catch (e) { toast({ tone: 'err', title: 'Could not remove', body: errorText(e) }) }
  }
  const asScrip = (w: WatchItem): Scrip => ({
    exchange: w.exchange, token: w.token, symbol: w.symbol, label: w.symbol, name: w.symbol, instrument: '', expiry: null,
    strike: 0, option_type: '', lot_size: w.lot_size, tick_size: 0.05, key: w.key,
  })

  return (
    <section className="panel" aria-label="Market watch">
      <div className="flex items-center justify-between border-b border-rule px-4 py-3">
        <h2 className="text-sm font-semibold">Market watch</h2>
        <span className="text-xs text-fg-faint">{list.length}/50</span>
      </div>
      <div className="border-b border-rule p-3"><SymbolSearch onPick={add} placeholder="Add a symbol to watch" compact /></div>
      {list.length === 0 ? (
        <Empty title="Nothing on your watchlist">Add symbols to see live prices here. Hover a row to buy or sell it.</Empty>
      ) : (
        <ul>{list.map(w => <Row key={w.key} w={w} onTrade={side => onTrade(asScrip(w), side)} onRemove={() => remove(w)} />)}</ul>
      )}
    </section>
  )
}
