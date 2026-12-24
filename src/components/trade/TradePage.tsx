'use client'
import { useState } from 'react'
import MarketWatch from './MarketWatch'
import OrderTicket, { type TicketPreset } from './OrderTicket'
import RecentOrders from '@/components/orders/RecentOrders'

export default function TradePage() {
  const [preset, setPreset] = useState<TicketPreset | undefined>()
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(380px,440px)_minmax(0,1fr)]">
      <div className="min-w-0 xl:sticky xl:top-[4.5rem] xl:self-start">
        <OrderTicket preset={preset} />
      </div>
      <div className="min-w-0 space-y-4">
        <MarketWatch onTrade={(scrip, side) => setPreset(p => ({ scrip, side, n: (p?.n || 0) + 1 }))} />
        <RecentOrders />
      </div>
    </div>
  )
}
