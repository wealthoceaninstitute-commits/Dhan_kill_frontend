'use client'
import { useMemo } from 'react'
import { allOrders, useStore } from '@/store/useStore'
import { Empty } from '@/components/ui/bits'
import OrdersTable from './OrdersTable'

export default function RecentOrders() {
  const orders = useStore(s => s.orders)
  const rows = useMemo(() => allOrders(orders).sort((a, b) => (b.last_modified || b.placed_at).localeCompare(a.last_modified || a.placed_at)).slice(0, 8), [orders])
  return (
    <section className="panel" aria-label="Recent orders">
      <div className="border-b border-rule px-4 py-3"><h2 className="text-sm font-semibold">Recent orders</h2></div>
      {rows.length ? <OrdersTable rows={rows} compact /> : <Empty title="No orders today">Orders you place from the ticket show up here as the exchange confirms them.</Empty>}
    </section>
  )
}
