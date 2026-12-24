'use client'
import clsx from 'clsx'
import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Api } from '@/lib/api'
import type { Scrip } from '@/types'

const EXCH = ['All', 'NSE', 'BSE', 'NSEFO', 'BSEFO', 'MCX', 'NSECD']

export default function SymbolSearch({ onPick, placeholder = 'Search symbol, e.g. RELIANCE or NIFTY 24500 CE', autoFocus, compact }: {
  onPick: (s: Scrip) => void; placeholder?: string; autoFocus?: boolean; compact?: boolean
}) {
  const [q, setQ] = useState('')
  const [ex, setEx] = useState('All')
  const [res, setRes] = useState<Scrip[]>([])
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    if (!q.trim()) { setRes([]); return }
    const id = ++seq.current
    setLoading(true)
    const t = setTimeout(async () => {
      try {
        const r = await Api.search(q, ex === 'All' ? undefined : ex)
        if (id === seq.current) { setRes(r); setHi(0); setOpen(true) }
      } catch { if (id === seq.current) setRes([]) }
      finally { if (id === seq.current) setLoading(false) }
    }, 160)
    return () => clearTimeout(t)
  }, [q, ex])

  const pick = (s: Scrip) => { onPick(s); setQ(''); setRes([]); setOpen(false) }

  const onKey = (e: React.KeyboardEvent) => {
    if (!open || !res.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, res.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); pick(res[hi]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-faint" />
        <input
          className="field pl-9"
          value={q}
          autoFocus={autoFocus}
          onChange={e => setQ(e.target.value)}
          onFocus={() => res.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKey}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
        />
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap gap-1">
          {EXCH.map(x => (
            <button key={x} type="button" onClick={() => setEx(x)}
              className={clsx('rounded px-2 py-0.5 text-xs', ex === x ? 'bg-ink-4 text-fg' : 'text-fg-muted hover:text-fg')}>{x === 'All' ? 'All exchanges' : x}</button>
          ))}
        </div>
      )}
      {open && (
        <ul role="listbox" className="absolute z-40 mt-1 max-h-80 w-full overflow-y-auto rounded-md border border-rule-strong bg-ink-3 py-1 shadow-2xl shadow-black/40">
          {res.length === 0 && !loading && <li className="px-3 py-2 text-sm text-fg-muted">No match. Try the trading symbol, like SBIN or BANKNIFTY.</li>}
          {res.map((s, i) => (
            <li key={s.key} role="option" aria-selected={i === hi}
              onMouseDown={() => pick(s)} onMouseEnter={() => setHi(i)}
              className={clsx('flex cursor-pointer items-center justify-between gap-3 px-3 py-2', i === hi && 'bg-ink-4')}>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{s.label}</div>
                <div className="truncate text-xs text-fg-muted">{s.name}</div>
              </div>
              <div className="shrink-0 text-right text-xs text-fg-muted">
                <div>{s.exchange}</div>
                {s.lot_size > 1 && <div>Lot {s.lot_size}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
