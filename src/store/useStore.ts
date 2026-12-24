import { create } from 'zustand'
import type { Client, GttRule, Group, Holding, Order, Position, RiskEvent, RiskMetrics, StreamStatus, Tick, User, WatchItem } from '@/types'

export type Conn = 'connecting' | 'live' | 'reconnecting' | 'offline'

export interface Toast { id: number; tone: 'ok' | 'err' | 'info' | 'warn'; title: string; body?: string }

interface State {
  user: User | null
  conn: Conn
  clients: Client[]
  groups: Group[]
  orders: Record<number, Record<string, Order>>
  positions: Record<number, Position[]>
  holdings: Record<number, Holding[]>
  margins: Record<number, number | null>
  streams: Record<number, StreamStatus>
  ticks: Record<string, Tick>
  watchlist: WatchItem[]
  gtts: GttRule[]
  toasts: Toast[]
  riskLive: Record<number, RiskMetrics>
  riskEvents: RiskEvent[]

  setUser: (u: User | null) => void
  setConn: (c: Conn) => void
  setClients: (c: Client[]) => void
  upsertClient: (c: Client) => void
  setGroups: (g: Group[]) => void
  setWatchlist: (w: WatchItem[]) => void
  setGtts: (g: GttRule[]) => void
  upsertGtt: (g: Partial<GttRule> & { id: number }) => void
  applySnapshot: (s: SnapshotMsg) => void
  setOrders: (cid: number, orders: Order[]) => void
  upsertOrder: (o: Order) => void
  setPositions: (cid: number, p: Position[]) => void
  setHoldings: (cid: number, h: Holding[]) => void
  setMargin: (cid: number, m: number | null) => void
  setStream: (cid: number, s: StreamStatus) => void
  dropClient: (cid: number) => void
  mergeTicks: (d: Record<string, Tick>) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
  reset: () => void
}

export interface SnapshotMsg {
  clients: Record<string, { stream: StreamStatus; margin: number | null; orders: Order[]; positions: Position[]; holdings: Holding[] }>
  ticks: Record<string, Tick>
  watchlist?: WatchItem[]
}

let toastId = 1

const empty = {
  user: null, conn: 'connecting' as Conn, clients: [], groups: [], orders: {}, positions: {}, holdings: {},
  margins: {}, streams: {}, ticks: {}, watchlist: [], gtts: [], toasts: [], riskLive: {}, riskEvents: [],
}

export const useStore = create<State>((set) => ({
  ...empty,
  setUser: (user) => set({ user }),
  setConn: (conn) => set({ conn }),
  setClients: (clients) => set({ clients }),
  upsertClient: (c) => set((s) => ({ clients: s.clients.some(x => x.id === c.id) ? s.clients.map(x => x.id === c.id ? c : x) : [...s.clients, c] })),
  setGroups: (groups) => set({ groups }),
  setWatchlist: (watchlist) => set({ watchlist }),
  setGtts: (gtts) => set({ gtts }),
  upsertGtt: (g) => set((s) => ({
    gtts: s.gtts.some(x => x.id === g.id) ? s.gtts.map(x => (x.id === g.id ? { ...x, ...g } : x)) : [g as GttRule, ...s.gtts],
  })),
  applySnapshot: (snap) => set(() => {
    const orders: State['orders'] = {}, positions: State['positions'] = {}, holdings: State['holdings'] = {}
    const margins: State['margins'] = {}, streams: State['streams'] = {}
    for (const [k, c] of Object.entries(snap.clients || {})) {
      const id = Number(k)
      orders[id] = Object.fromEntries(c.orders.map(o => [o.key, o]))
      positions[id] = c.positions
      holdings[id] = c.holdings
      margins[id] = c.margin
      streams[id] = c.stream
    }
    return { orders, positions, holdings, margins, streams, ticks: snap.ticks || {}, ...(snap.watchlist ? { watchlist: snap.watchlist } : {}) }
  }),
  setOrders: (cid, list) => set((s) => ({ orders: { ...s.orders, [cid]: Object.fromEntries(list.map(o => [o.key, o])) } })),
  upsertOrder: (o) => set((s) => ({ orders: { ...s.orders, [o.client_id]: { ...(s.orders[o.client_id] || {}), [o.key]: o } } })),
  setPositions: (cid, p) => set((s) => ({ positions: { ...s.positions, [cid]: p } })),
  setHoldings: (cid, h) => set((s) => ({ holdings: { ...s.holdings, [cid]: h } })),
  setMargin: (cid, m) => set((s) => ({ margins: { ...s.margins, [cid]: m } })),
  setStream: (cid, st) => set((s) => ({ streams: { ...s.streams, [cid]: st } })),
  dropClient: (cid) => set((s) => {
    const strip = <T,>(r: Record<number, T>) => { const n = { ...r }; delete n[cid]; return n }
    return { orders: strip(s.orders), positions: strip(s.positions), holdings: strip(s.holdings), margins: strip(s.margins), streams: { ...s.streams, [cid]: 'off' } }
  }),
  mergeTicks: (d) => set((s) => {
    const next = { ...s.ticks }
    for (const [k, v] of Object.entries(d)) next[k] = { ...next[k], ...v }
    return { ticks: next }
  }),
  toast: (t) => {
    const id = toastId++
    set((s) => ({ toasts: [...s.toasts.slice(-4), { ...t, id }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter(x => x.id !== id) })), t.tone === 'err' ? 8000 : 4500)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter(x => x.id !== id) })),
  reset: () => set({ ...empty }),
}))

// ── derived helpers ──
export const allOrders = (o: State['orders']) => Object.values(o).flatMap(m => Object.values(m))
export const allPositions = (p: State['positions']) => Object.values(p).flat()
export const allHoldings = (h: State['holdings']) => Object.values(h).flat()
export const toast = (t: Omit<Toast, 'id'>) => useStore.getState().toast(t)
