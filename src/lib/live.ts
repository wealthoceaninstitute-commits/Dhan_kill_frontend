/**
 * Single WebSocket to the backend. Everything live (orders, fills, positions,
 * holdings, margin, prices, copy events) arrives here and goes into the store.
 * No polling anywhere in the app.
 */
import { signOutWith, TOKEN_KEY, WS_URL } from '@/lib/api'
import { useStore } from '@/store/useStore'
import type { Order } from '@/types'

let ws: WebSocket | null = null
let retry = 0
let timer: ReturnType<typeof setTimeout> | null = null
let pinger: ReturnType<typeof setInterval> | null = null
let stopped = false
let watchKeys: string[] = []

function send(obj: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj))
}

export function watch(keys: string[]) {
  watchKeys = keys
  send({ type: 'watch', keys })
}

export function resync() { send({ type: 'resync' }) }

const sideWord = (o: Order) => (o.side === 'BUY' ? 'Bought' : 'Sold')

function onOrder(o: Order, prevStatus: string | null) {
  const s = useStore.getState()
  s.upsertOrder(o)
  if (prevStatus === o.status) return
  if (o.bucket === 'traded') {
    s.toast({ tone: 'ok', title: `${sideWord(o)} ${o.filled || o.qty} ${o.symbol}`, body: `${o.client_name} at ${o.avg_price || o.price}` })
  } else if (o.bucket === 'rejected') {
    s.toast({ tone: 'err', title: `Rejected: ${o.side} ${o.symbol}`, body: `${o.client_name}: ${o.error || o.status}` })
  }
}

export function connectLive() {
  stopped = false
  const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
  if (!token) return
  const st = useStore.getState()
  st.setConn(retry ? 'reconnecting' : 'connecting')
  ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`)

  ws.onopen = () => {
    retry = 0
    useStore.getState().setConn('live')
    if (watchKeys.length) send({ type: 'watch', keys: watchKeys })
    pinger = setInterval(() => send({ type: 'ping' }), 25000)
  }

  ws.onmessage = (ev) => {
    let m: any
    try { m = JSON.parse(ev.data) } catch { return }
    const s = useStore.getState()
    switch (m.type) {
      case 'blocked':
        stopped = true
        signOutWith(m.reason === 'expired' ? 'Your subscription has ended. Contact your administrator to renew.'
          : m.reason === 'password_reset' ? 'Your password was reset by an administrator. Sign in with the temporary password.'
          : m.reason === 'signed_out' ? 'You were signed out by an administrator.'
          : 'Your access has been turned off. Contact your administrator.')
        break
      case 'snapshot': s.applySnapshot(m); break
      case 'ticks': s.mergeTicks(m.d); break
      case 'orders': s.setOrders(m.client_id, m.orders); break
      case 'order': onOrder(m.order, m.prev_status); break
      case 'positions': s.setPositions(m.client_id, m.positions); break
      case 'holdings': s.setHoldings(m.client_id, m.holdings); break
      case 'margin': s.setMargin(m.client_id, m.available); break
      case 'stream': s.setStream(m.client_id, m.status); break
      case 'client_dropped': s.dropClient(m.client_id); break
      case 'risk': useStore.setState(x => ({ riskLive: { ...x.riskLive, [m.client_id]: m.metrics } })); break
      case 'risk_event': {
        const e = m.event
        useStore.setState(x => ({ riskEvents: [e, ...x.riskEvents].slice(0, 100) }))
        if (e.level !== 'info') s.toast({ tone: e.level === 'warn' ? 'warn' : e.level === 'lock' ? 'info' : 'err', title: e.name, body: e.message })
        break
      }
      case 'lock': {
        const c = s.clients.find(x => x.id === m.client_id)
        if (c) s.upsertClient({ ...c, locked: m.locked })
        break
      }
      case 'sync_error': s.toast({ tone: 'warn', title: `Couldn't refresh ${m.what}`, body: m.message }); break
      case 'gtt': {
        s.upsertGtt(m.rule)
        if (m.fired) {
          const r = m.rule
          const ok = (r.results || []).filter((x: any) => x.status === 'SUCCESS').length
          const bad = (r.results || []).filter((x: any) => x.status !== 'SUCCESS')
          s.toast({
            tone: bad.length ? (ok ? 'warn' : 'err') : 'ok',
            title: `GTT triggered: ${r.side === 'BUY' ? 'Buy' : 'Sell'} ${r.symbol} at ${r.trigger_ltp}`,
            body: `${ok} of ${(r.results || []).length} orders placed` + (bad.length ? '\n' + bad.map((b: any) => `${b.client_name}: ${b.message}`).join('\n') : ''),
          })
        }
        break
      }
      case 'copy_event': {
        const ok = m.results.filter((r: any) => r.status === 'SUCCESS').length
        const bad = m.results.filter((r: any) => r.status === 'FAILED')
        s.toast({
          tone: bad.length ? 'warn' : 'info',
          title: `Copied ${m.side} ${m.symbol} to ${ok} of ${m.results.length} accounts`,
          body: bad.length ? bad.map((r: any) => `${r.client_name}: ${r.message}`).join('\n') : `From ${m.master} (${m.setup})`,
        })
        break
      }
    }
  }

  ws.onclose = (ev) => {
    if (pinger) clearInterval(pinger)
    ws = null
    if (stopped) return
    if (ev.code === 4401) { signOutWith('You were signed out. Please sign in again.'); return }
    if (ev.code === 4403) { signOutWith(); return }
    useStore.getState().setConn('reconnecting')
    const delay = Math.min(1000 * 2 ** retry, 15000)
    retry++
    timer = setTimeout(connectLive, delay)
  }
}

export function disconnectLive() {
  stopped = true
  if (timer) clearTimeout(timer)
  if (pinger) clearInterval(pinger)
  ws?.close()
  ws = null
}
