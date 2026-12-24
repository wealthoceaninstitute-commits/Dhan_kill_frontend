'use client'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { useStore } from '@/store/useStore'

export default function Toasts() {
  const toasts = useStore(s => s.toasts)
  const dismiss = useStore(s => s.dismiss)
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={clsx(
          'pointer-events-auto flex gap-3 rounded-md border bg-ink-3 px-3.5 py-3 shadow-xl shadow-black/30',
          { 'border-gain/50': t.tone === 'ok', 'border-loss/60': t.tone === 'err', 'border-tide/50': t.tone === 'info', 'border-warn/50': t.tone === 'warn' },
        )}>
          <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', { 'bg-gain': t.tone === 'ok', 'bg-loss': t.tone === 'err', 'bg-tide': t.tone === 'info', 'bg-warn': t.tone === 'warn' })} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t.title}</p>
            {t.body && <p className="mt-0.5 whitespace-pre-line text-xs text-fg-muted">{t.body}</p>}
          </div>
          <button onClick={() => dismiss(t.id)} className="text-fg-faint hover:text-fg" aria-label="Dismiss"><X size={15} /></button>
        </div>
      ))}
    </div>
  )
}
