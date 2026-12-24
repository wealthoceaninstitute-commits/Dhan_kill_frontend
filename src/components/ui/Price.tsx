'use client'
import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import { useStore } from '@/store/useStore'
import { fmt } from '@/lib/format'

/** A live price that briefly tints green/coral when it ticks. */
export function Flash({ value, className, children }: { value: number | undefined; className?: string; children?: React.ReactNode }) {
  const prev = useRef(value)
  const [dir, setDir] = useState<'up' | 'down' | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (value != null && prev.current != null && value !== prev.current) {
      setDir(value > prev.current ? 'up' : 'down')
      setN(x => x + 1)
    }
    prev.current = value
  }, [value])
  return (
    <span key={n} className={clsx('num rounded px-1 -mx-1', dir === 'up' && 'animate-up', dir === 'down' && 'animate-down', className)}>
      {children ?? fmt(value)}
    </span>
  )
}

export function LivePrice({ tickKey, fallback, className }: { tickKey: string; fallback?: number; className?: string }) {
  const l = useStore(s => s.ticks[tickKey]?.l)
  return <Flash value={l ?? fallback} className={className} />
}
