'use client'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect } from 'react'
import type { StreamStatus } from '@/types'

export function Dot({ status, className }: { status: StreamStatus | 'idle'; className?: string }) {
  return (
    <span
      className={clsx('inline-block h-2 w-2 shrink-0 rounded-full', {
        'bg-gain': status === 'live',
        'bg-warn animate-pulse2': status === 'connecting',
        'bg-loss': status === 'error',
        'bg-fg-faint': status === 'off' || status === 'idle',
      }, className)}
    />
  )
}

export const STREAM_TEXT: Record<string, string> = {
  live: 'Live', connecting: 'Connecting', error: 'Live updates down, polling', off: 'Not connected',
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md', tone }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; disabled?: boolean }[]; size?: 'sm' | 'md'; tone?: 'buy' | 'sell'
}) {
  return (
    <div className="inline-flex rounded-md border border-rule bg-ink p-0.5" role="radiogroup">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded px-3 font-medium transition-colors disabled:opacity-30',
            size === 'sm' ? 'py-1 text-xs' : 'py-1.5 text-sm',
            value === o.value
              ? tone === 'sell' ? 'bg-loss text-white' : tone === 'buy' ? 'bg-gain text-ink' : 'bg-ink-4 text-fg'
              : 'text-fg-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, children, width = 'max-w-lg', dismissable = true }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: string; dismissable?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && dismissable && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose, dismissable])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#050a1c]/75 p-4 pt-[8vh]" onMouseDown={dismissable ? onClose : undefined}>
      <div role="dialog" aria-modal="true" aria-label={title} className={clsx('w-full rounded-lg border border-rule-strong bg-ink-2 shadow-2xl shadow-black/40', width)} onMouseDown={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-rule px-5 py-3.5">
          <h2 className="text-base font-semibold">{title}</h2>
          {dismissable && <button onClick={onClose} className="btn-ghost -mr-2 p-1.5" aria-label="Close"><X size={18} /></button>}
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <p className="font-medium text-fg">{title}</p>
      {children && <div className="max-w-sm text-sm text-fg-muted">{children}</div>}
    </div>
  )
}

export function Check({ checked, onChange, label, indeterminate }: { checked: boolean; onChange: (v: boolean) => void; label?: string; indeterminate?: boolean }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={el => { if (el) el.indeterminate = !!indeterminate && !checked }}
      onChange={e => onChange(e.target.checked)}
      className="h-4 w-4 cursor-pointer rounded border-rule accent-[#4C6BFF]"
    />
  )
}

export function SideTag({ side }: { side: string }) {
  return <span className={clsx('text-xs font-semibold', side === 'BUY' ? 'text-gain' : 'text-loss')}>{side === 'BUY' ? 'Buy' : 'Sell'}</span>
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
