'use client'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import AppShell, { viewsFor, type View } from '@/components/shell/AppShell'
import Toasts from '@/components/ui/Toasts'
import ChangePassword from '@/components/shell/ChangePassword'
import { Api, errorText, TOKEN_KEY } from '@/lib/api'
import { connectLive, disconnectLive } from '@/lib/live'
import { useStore } from '@/store/useStore'

const Loading = () => <div className="py-20 text-center text-sm text-fg-muted">Loading…</div>
const pages: Record<View, React.ComponentType> = {
  trade: dynamic(() => import('@/components/trade/TradePage'), { ssr: false, loading: Loading }),
  orders: dynamic(() => import('@/components/orders/OrdersPage'), { ssr: false, loading: Loading }),
  positions: dynamic(() => import('@/components/portfolio/PositionsPage'), { ssr: false, loading: Loading }),
  holdings: dynamic(() => import('@/components/portfolio/HoldingsPage'), { ssr: false, loading: Loading }),
  control: dynamic(() => import('@/components/control/ControlPage'), { ssr: false, loading: Loading }),
  funds: dynamic(() => import('@/components/portfolio/FundsPage'), { ssr: false, loading: Loading }),
  accounts: dynamic(() => import('@/components/accounts/AccountsPage'), { ssr: false, loading: Loading }),
  groups: dynamic(() => import('@/components/accounts/GroupsPage'), { ssr: false, loading: Loading }),
  copy: dynamic(() => import('@/components/accounts/CopyTradingPage'), { ssr: false, loading: Loading }),
  users: dynamic(() => import('@/components/admin/UsersPage'), { ssr: false, loading: Loading }),
}
const VIEWS = Object.keys(pages) as View[]

export default function Dashboard() {
  const router = useRouter()
  const [view, setView] = useState<View>('trade')
  const [ready, setReady] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const user = useStore(s => s.user)

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) { router.replace('/login'); return }
    const fromHash = location.hash.slice(1) as View
    if (VIEWS.includes(fromHash)) setView(fromHash)
    const s = useStore.getState()
    Promise.allSettled([Api.me(), Api.clients()]).then(async ([me, cl]) => {
      if (me.status === 'fulfilled') {
        s.setUser(me.value)
        if (me.value.is_admin) await Api.groups().then(s.setGroups).catch(() => {})
        else if (cl.status === 'fulfilled' && cl.value.length === 0) setView('accounts')
      }
      if (cl.status === 'fulfilled') s.setClients(cl.value)
      else s.toast({ tone: 'err', title: 'Could not load your accounts', body: errorText(cl.reason) })
      setReady(true)
    })
    connectLive()
    const onHash = () => { const h = location.hash.slice(1) as View; if (VIEWS.includes(h)) setView(h) }
    window.addEventListener('hashchange', onHash)
    return () => { window.removeEventListener('hashchange', onHash); disconnectLive() }
  }, [router])

  // keep account list (status, margin) in step with stream changes
  const streams = useStore(s => s.streams)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => Api.clients().then(useStore.getState().setClients).catch(() => {}), 400)
    return () => clearTimeout(t)
  }, [streams, ready])

  const go = useCallback((v: View) => { setView(v); history.replaceState(null, '', `#${v}`) }, [])
  const logout = () => {
    disconnectLive()
    localStorage.removeItem(TOKEN_KEY)
    useStore.getState().reset()
    router.replace('/login')
  }

  const allowed = viewsFor(!!user?.is_admin)
  const current: View = allowed.includes(view) ? view : allowed[0]
  const Page = pages[current]
  return (
    <AppShell view={current} onView={go} onLogout={logout} onChangePassword={() => setPwOpen(true)}>
      {ready && user ? <Page /> : <Loading />}
      <ChangePassword open={pwOpen || !!user?.must_change_password} forced={!!user?.must_change_password} onClose={() => setPwOpen(false)} />
      <Toasts />
    </AppShell>
  )
}
