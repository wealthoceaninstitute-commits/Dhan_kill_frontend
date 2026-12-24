'use client'
import clsx from 'clsx'
import { ArrowLeftRight, BriefcaseBusiness, Copy, KeyRound, LayoutList, Lock, LogOut, PieChart, ShieldAlert, ShieldCheck, Users, UsersRound, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { allOrders, allPositions, useStore } from '@/store/useStore'
import { fmtCompact, fmtSigned, ltpOf, positionPnl, tone } from '@/lib/format'
import { Dot } from '@/components/ui/bits'

export type View = 'trade' | 'orders' | 'positions' | 'holdings' | 'funds' | 'control' | 'accounts' | 'groups' | 'copy' | 'users'

type Item = { id: View; label: string; icon: React.ElementType }

const ADMIN_NAV: Item[] = [
  { id: 'trade', label: 'Trade', icon: ArrowLeftRight },
  { id: 'control', label: 'Trader control', icon: ShieldAlert },
  { id: 'orders', label: 'Orders', icon: LayoutList },
  { id: 'positions', label: 'Positions', icon: BriefcaseBusiness },
  { id: 'holdings', label: 'Holdings', icon: PieChart },
  { id: 'funds', label: 'Funds', icon: Wallet },
  { id: 'accounts', label: 'Accounts', icon: Users },
  { id: 'groups', label: 'Groups', icon: UsersRound },
  { id: 'copy', label: 'Copy trading', icon: Copy },
  { id: 'users', label: 'Users', icon: ShieldCheck },
]

const CLIENT_NAV: Item[] = [
  { id: 'positions', label: 'Positions', icon: BriefcaseBusiness },
  { id: 'holdings', label: 'Holdings', icon: PieChart },
  { id: 'orders', label: 'Orders', icon: LayoutList },
  { id: 'accounts', label: 'My account', icon: Users },
]

export const viewsFor = (admin: boolean) => (admin ? ADMIN_NAV : CLIENT_NAV).map(n => n.id)

export function Wordmark({ small }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg width={small ? 26 : 32} height={small ? 26 : 32} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="7" fill="#1833B2" />
        <path d="M5 18c3-4 6-4 9 0s6 4 9 0 3-2 4-1" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M5 23c3-3 6-3 9 0s6 3 9 0" stroke="#9fb0ff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-semibold tracking-tight">Wealth Ocean</div>
        <div className="text-2xs text-fg-muted">Trader Control on Dhan</div>
      </div>
    </div>
  )
}

function TopBar() {
  const conn = useStore(s => s.conn)
  const clients = useStore(s => s.clients)
  const streams = useStore(s => s.streams)
  const positions = useStore(s => s.positions)
  const ticks = useStore(s => s.ticks)
  const margins = useStore(s => s.margins)
  const orders = useStore(s => s.orders)

  const live = clients.filter(c => streams[c.id] && streams[c.id] !== 'off').length
  const down = clients.filter(c => streams[c.id] === 'error').length
  const pnl = useMemo(() => allPositions(positions).reduce((a, p) => a + positionPnl(p, ltpOf(p.tick, ticks, p.ltp)), 0), [positions, ticks])
  const margin = Object.values(margins).reduce<number>((a, m) => a + (m || 0), 0)
  const pending = useMemo(() => allOrders(orders).filter(o => o.bucket === 'pending').length, [orders])

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-6 border-b border-rule bg-ink/95 px-5 backdrop-blur">
      <div className="flex items-center gap-2 text-sm" title="Connection to the server">
        <Dot status={conn === 'live' ? 'live' : conn === 'offline' ? 'error' : 'connecting'} />
        <span className="text-fg-muted">{conn === 'live' ? 'Live' : conn === 'reconnecting' ? 'Reconnecting…' : conn === 'offline' ? 'Offline' : 'Connecting…'}</span>
      </div>
      <div className="hidden text-sm sm:block">
        <span className="text-fg-muted">Accounts </span>
        <span className="num font-medium">{live}/{clients.length}</span>
        <span className="text-fg-muted"> live</span>
        {down > 0 && <span className="ml-2 text-warn">{down} on fallback</span>}
      </div>
      <div className="hidden text-sm md:block">
        <span className="text-fg-muted">Pending orders </span><span className="num font-medium">{pending}</span>
      </div>
      <div className="ml-auto flex items-center gap-6 text-sm">
        <div className="hidden text-right lg:block">
          <div className="text-2xs text-fg-muted">Available margin</div>
          <div className="num font-medium">₹{fmtCompact(margin)}</div>
        </div>
        <div className="text-right">
          <div className="text-2xs text-fg-muted">Today&apos;s P&amp;L</div>
          <div className={clsx('num text-base font-semibold', tone(pnl))}>{fmtSigned(pnl)}</div>
        </div>
      </div>
    </header>
  )
}

function endsSoon(paidUntil: string | null | undefined) {
  if (!paidUntil) return null
  const days = Math.round((new Date(paidUntil + 'T23:59:59').getTime() - Date.now()) / 86400000)
  return days <= 7 ? days : null
}

export default function AppShell({ view, onView, onLogout, onChangePassword, children }: {
  view: View; onView: (v: View) => void; onLogout: () => void; onChangePassword: () => void; children: React.ReactNode
}) {
  const user = useStore(s => s.user)
  const nav = user?.is_admin ? ADMIN_NAV : CLIENT_NAV
  const clients = useStore(s => s.clients)
  const locked = clients.filter(c => c.locked)
  const soon = user && !user.is_admin ? endsSoon(user.paid_until) : null
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-rule bg-ink-2 md:flex">
        <div className="flex h-14 items-center border-b border-rule px-4"><Wordmark small /></div>
        <nav className="flex-1 space-y-0.5 p-2" aria-label="Main">
          {nav.map(n => (
            <button
              key={n.id}
              onClick={() => onView(n.id)}
              aria-current={view === n.id ? 'page' : undefined}
              className={clsx(
                'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                view === n.id ? 'bg-tide/15 font-medium text-fg' : 'text-fg-muted hover:bg-ink-3 hover:text-fg',
              )}
            >
              <n.icon size={17} className={view === n.id ? 'text-tide' : ''} />
              {n.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-rule p-3">
          {soon !== null && (
            <p className="mb-2 rounded-md bg-warn-soft px-2 py-1.5 text-2xs text-warn">
              {soon <= 0 ? 'Your access ends today.' : `Your access ends in ${soon} day${soon === 1 ? '' : 's'}.`} Ask your desk to renew.
            </p>
          )}
          <div className="truncate px-1 text-xs text-fg-muted" title={user?.email}>{user?.name || user?.email}{user?.is_admin ? ', admin' : ''}</div>
          <button onClick={onChangePassword} className="btn-ghost mt-1 w-full justify-start px-1 text-xs"><KeyRound size={14} /> Change password</button>
          <button onClick={onLogout} className="btn-ghost w-full justify-start px-1 text-xs"><LogOut size={14} /> Sign out</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <TopBar />
        {/* mobile nav */}
        <nav className="flex gap-1 overflow-x-auto border-b border-rule bg-ink-2 px-2 py-1.5 md:hidden" aria-label="Main">
          {nav.map(n => (
            <button key={n.id} onClick={() => onView(n.id)} className={clsx('whitespace-nowrap rounded px-3 py-1.5 text-sm', view === n.id ? 'bg-tide/15 text-fg' : 'text-fg-muted')}>{n.label}</button>
          ))}
        </nav>
        <main className="flex-1 p-4 lg:p-6">
          {!user?.is_admin && locked.length > 0 && (
            <p className="mb-4 flex items-center gap-2 rounded-md border border-loss/40 bg-loss-soft px-3 py-2.5 text-sm" role="status">
              <Lock size={16} className="shrink-0 text-loss" />Trading is locked on your Dhan account for today. Take a break; your desk can tell you why.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}
