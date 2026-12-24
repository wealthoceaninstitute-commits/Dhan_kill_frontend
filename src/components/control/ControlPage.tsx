'use client'
import clsx from 'clsx'
import { History, Lock, LockOpen, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { fmt, fmtCompact, fmtSigned, tone } from '@/lib/format'
import { toast, useStore } from '@/store/useStore'
import type { RiskAccount, RiskConfig, RiskDay, RiskMetrics, RiskOverview, RiskRules, RuleKey } from '@/types'
import { Check, Empty, Modal, PageHead } from '@/components/ui/bits'

const ORDER: RuleKey[] = ['max_daily_loss', 'max_profit', 'max_orders', 'max_trades', 'burst_orders', 'max_open_positions', 'max_exposure']

function valueOf(k: RuleKey, m: RiskMetrics) {
  return {
    max_daily_loss: Math.max(-m.pnl, 0), max_profit: Math.max(m.pnl, 0), max_orders: m.orders, max_trades: m.trades,
    burst_orders: m.burst, max_open_positions: m.open_positions, max_exposure: m.exposure,
  }[k]
}

const amount = (n: number) => (n >= 100000 ? fmtCompact(n) : fmt(n, 0))

export default function ControlPage() {
  const live = useStore(s => s.riskLive)
  const events = useStore(s => s.riskEvents)
  const [data, setData] = useState<RiskOverview | null>(null)
  const [limits, setLimits] = useState<RiskAccount | 'defaults' | null>(null)
  const [locking, setLocking] = useState<RiskAccount | null>(null)
  const [past, setPast] = useState<RiskAccount | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  const load = useCallback(() => Api.risk().then(setData).catch(e => toast({ tone: 'err', title: 'Could not load Trader control', body: errorText(e) })), [])
  useEffect(() => {
    load()
    Api.riskEvents().then(riskEvents => useStore.setState({ riskEvents })).catch(() => {})
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load])
  const lastEvent = events[0]?.id
  useEffect(() => { if (lastEvent) load() }, [lastEvent, load])

  async function unlock(a: RiskAccount) {
    if (!confirm(`Turn off the kill switch for ${a.name}? They can trade again at once.`)) return
    setBusy(a.client_id)
    try { await Api.unlock(a.client_id); toast({ tone: 'ok', title: `${a.name} unlocked` }) }
    catch (e) { toast({ tone: 'err', title: `${a.name}: could not unlock`, body: errorText(e) }) }
    finally { setBusy(null); load() }
  }

  if (!data) return <div className="py-20 text-center text-sm text-fg-muted">Loading…</div>
  const d = data.defaults.config
  const noDefaults = ORDER.every(k => !d[k].limit)

  // most urgent first: locked or being locked, then breached, then the rest
  const rank = (a: RiskAccount) => (a.day.lock_wanted ? 0 : a.day.breaches.length && !a.day.locked ? 1 : a.day.locked ? 2 : 3)
  const accounts = [...data.accounts].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))

  return (
    <div>
      <PageHead title="Trader control">
        <button className="btn-line" onClick={() => setLimits('defaults')}><SlidersHorizontal size={15} /> Desk default limits</button>
      </PageHead>
      {noDefaults && (
        <p className="mb-4 rounded-md border border-warn/40 bg-warn-soft px-3 py-2.5 text-sm">
          No desk default limits are set, so accounts without their own limits are only being watched. Set defaults to flag overtrading and over-risk.
        </p>
      )}

      {accounts.length === 0 ? <div className="panel"><Empty title="No accounts to watch yet">Accounts appear here once clients add them.</Empty></div> : (
        <div className="space-y-3">
          {accounts.map(a => {
            const m = (a.connected && live[a.client_id]) || a.metrics
            const cfg = a.rules.config
            const active = ORDER.filter(k => cfg[k].limit > 0)
            const flagged = a.day.breaches.length > 0
            return (
              <section key={a.client_id} aria-label={a.name}
                className={clsx('panel border-l-4 p-4', a.day.locked || a.day.lock_wanted ? 'border-l-loss' : flagged ? 'border-l-warn' : a.connected ? 'border-l-gain' : 'border-l-rule')}>
                <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
                  <div className="min-w-[11rem]">
                    <div className="font-semibold">{a.name}</div>
                    <div className="text-2xs text-fg-faint">{a.broker_id}{a.rules.own ? ', own limits' : ', desk limits'}{!a.rules.enabled && ', limits off'}</div>
                    <div className={clsx('mt-1 text-xs font-medium', a.day.locked || a.day.lock_wanted ? 'text-loss' : a.connected ? 'text-fg-muted' : 'text-warn')}>
                      {a.day.locked ? 'Locked for today' : a.day.lock_wanted ? 'Locking now…' : a.connected ? 'Watching' : 'Not connected, not watched'}
                    </div>
                  </div>
                  <div>
                    <div className="text-2xs text-fg-muted">Day P&amp;L</div>
                    <div className={clsx('num text-lg font-semibold', tone(m?.pnl ?? a.day.pnl))}>{fmtSigned(m?.pnl ?? a.day.pnl)}</div>
                    <div className="num text-2xs text-fg-faint">high {fmtSigned(a.day.peak_pnl)}, low {fmtSigned(a.day.low_pnl)}</div>
                  </div>
                  <div>
                    <div className="text-2xs text-fg-muted">Activity</div>
                    <div className="num text-sm">{m?.orders ?? a.day.orders} orders, {m?.trades ?? a.day.trades} executed</div>
                    <div className="num text-2xs text-fg-faint">{m?.open_positions ?? 0} open, {m?.pending_orders ?? 0} pending, ₹{fmtCompact(m?.exposure ?? 0)} exposed</div>
                  </div>
                  <div className="ml-auto flex flex-wrap gap-1.5">
                    <button className="btn-ghost px-2 py-1" onClick={() => setPast(a)}><History size={14} /> History</button>
                    <button className="btn-line px-2 py-1" onClick={() => setLimits(a)}><SlidersHorizontal size={14} /> Limits</button>
                    {a.day.locked
                      ? <button className="btn-line px-2 py-1" disabled={!a.connected || busy === a.client_id} onClick={() => unlock(a)}><LockOpen size={14} /> Unlock</button>
                      : <button className="btn-danger px-2 py-1" disabled={!a.connected} onClick={() => setLocking(a)}><Lock size={14} /> Kill switch</button>}
                  </div>
                </div>

                {a.rules.enabled && m && active.length > 0 && (
                  <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4">
                    {active.map(k => {
                      const v = valueOf(k, m), limit = cfg[k].limit
                      const over = data.labels[k].inclusive ? v >= limit : v > limit
                      const share = Math.min(v / limit, 1)
                      return (
                        <div key={k}>
                          <div className="flex justify-between gap-2 text-2xs">
                            <span className="truncate text-fg-muted">{data.labels[k].label}{cfg[k].auto && ', locks'}</span>
                            <span className={clsx('num shrink-0', over ? 'font-semibold text-loss' : 'text-fg')}>{amount(v)} / {amount(limit)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-4" role="meter" aria-label={data.labels[k].label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={limit}>
                            <div className={clsx('h-full rounded-full', over ? 'bg-loss' : share >= 0.8 && k !== 'max_profit' ? 'bg-warn' : 'bg-tide')} style={{ width: `${share * 100}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {(flagged || a.day.revenge_orders > 0 || a.day.averaged_down > 0 || a.day.reopened > 0 || a.day.lock_reason) && (
                  <ul className="mt-3 flex flex-wrap gap-1.5 text-2xs">
                    {a.day.lock_reason && <li className="rounded bg-loss-soft px-2 py-1">{a.day.lock_reason}</li>}
                    {a.day.breaches.map(b => <li key={b.rule} className="rounded bg-warn-soft px-2 py-1">{data.labels[b.rule].label} crossed at {b.at}</li>)}
                    {a.day.revenge_orders > 0 && <li className="rounded bg-warn-soft px-2 py-1">{a.day.revenge_orders} order(s) right after a loss</li>}
                    {a.day.averaged_down > 0 && <li className="rounded bg-warn-soft px-2 py-1">Added to a losing position {a.day.averaged_down} time(s)</li>}
                    {a.day.reopened > 0 && <li className="rounded bg-loss-soft px-2 py-1">Reopened in Dhan {a.day.reopened} time(s)</li>}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <div className="panel mt-4">
        <h2 className="border-b border-rule px-4 py-2.5 text-sm font-semibold">Activity log</h2>
        {events.length === 0 ? <Empty title="Nothing recorded yet" /> : (
          <ul className="max-h-96 overflow-y-auto">
            {events.map(e => (
              <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 border-b border-rule/60 px-4 py-2 text-sm last:border-0">
                <time className="num text-2xs text-fg-faint">{new Date(e.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
                <span className="font-medium">{e.name}</span>
                <span className={clsx('min-w-0 flex-1', e.level === 'breach' || e.level === 'error' ? 'text-loss' : e.level === 'warn' ? 'text-warn' : 'text-fg-muted')}>{e.message}</span>
                <span className="text-2xs text-fg-faint">{e.actor === 'system' ? 'automatic' : e.actor}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {limits && <LimitsDialog target={limits} overview={data} onClose={() => setLimits(null)} onSaved={() => { setLimits(null); load() }} />}
      {locking && <LockDialog account={locking} metrics={live[locking.client_id] || locking.metrics} onClose={() => setLocking(null)} onDone={() => { setLocking(null); load() }} />}
      {past && <HistoryDialog account={past} onClose={() => setPast(null)} />}
    </div>
  )
}

function LockDialog({ account, metrics, onClose, onDone }: { account: RiskAccount; metrics: RiskMetrics | null; onClose: () => void; onDone: () => void }) {
  const open = metrics?.open_positions ?? 0, pending = metrics?.pending_orders ?? 0
  const [flatten, setFlatten] = useState(false)
  const [relock, setRelock] = useState(true)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const needsExit = open + pending > 0

  async function go() {
    setBusy(true)
    try {
      await Api.lock(account.client_id, { flatten, relock, reason: reason.trim() || 'Locked by desk' })
      toast({ tone: 'ok', title: `${account.name}: trading locked` })
      onDone()
    } catch (e) { toast({ tone: 'err', title: `${account.name}: not locked`, body: errorText(e) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={`Kill switch for ${account.name}`}>
      <div className="space-y-4 text-sm">
        <p className="text-fg-muted">Dhan stops all new orders on this account for the rest of the day.</p>
        {needsExit && (
          <label className="flex items-start gap-2 rounded-md border border-loss/40 bg-loss-soft p-3">
            <Check checked={flatten} onChange={setFlatten} label="Exit everything first" />
            <span><b>Exit everything first.</b> {open} open position(s) will be closed at market and {pending} pending order(s) cancelled. Dhan needs this before it accepts the kill switch.</span>
          </label>
        )}
        <label className="flex items-start gap-2">
          <Check checked={relock} onChange={setRelock} label="Lock again if reopened" />
          <span>Lock again if the client turns it off in the Dhan app</span>
        </label>
        <label className="block"><span className="label">Reason (kept in the log)</span><input className="field" maxLength={200} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Chasing losses, cool off for today" /></label>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-danger" disabled={busy || (needsExit && !flatten)} onClick={go}>{busy ? 'Locking…' : flatten && needsExit ? 'Exit and lock' : 'Lock trading'}</button>
      </div>
    </Modal>
  )
}

function LimitsDialog({ target, overview, onClose, onSaved }: { target: RiskAccount | 'defaults'; overview: RiskOverview; onClose: () => void; onSaved: () => void }) {
  const isDefault = target === 'defaults'
  const id = isDefault ? 0 : target.client_id
  const rules: RiskRules = isDefault ? overview.defaults : target.rules
  const [cfg, setCfg] = useState<RiskConfig>(rules.config)
  const [enabled, setEnabled] = useState(rules.enabled)
  const [guard, setGuard] = useState(rules.dhan_guard)
  const [busy, setBusy] = useState(false)
  const setRule = (k: RuleKey, p: Partial<{ limit: number; auto: boolean }>) => setCfg(c => ({ ...c, [k]: { ...c[k], ...p } }))

  async function save() {
    setBusy(true)
    try {
      const r = await Api.saveRules(id, { enabled, dhan_guard: guard, config: cfg })
      toast({ tone: r.warnings.length ? 'warn' : 'ok', title: 'Limits saved', body: r.warnings.join('\n') || undefined })
      onSaved()
    } catch (e) { toast({ tone: 'err', title: 'Could not save limits', body: errorText(e) }) }
    finally { setBusy(false) }
  }
  async function reset() {
    try { await Api.useDefaultRules(id); toast({ tone: 'ok', title: 'Now using desk limits' }); onSaved() }
    catch (e) { toast({ tone: 'err', title: 'Could not reset', body: errorText(e) }) }
  }

  return (
    <Modal open onClose={onClose} title={isDefault ? 'Desk default limits' : `Limits for ${target.name}`} width="max-w-xl">
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-sm"><Check checked={enabled} onChange={setEnabled} /> Check these limits</label>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-fg-muted"><th className="pb-2 font-medium">Limit (0 = off)</th><th className="pb-2 font-medium">Value</th><th className="pb-2 text-center font-medium">Auto kill switch</th></tr></thead>
          <tbody>
            {ORDER.map(k => (
              <tr key={k} className="border-t border-rule/60">
                <td className="py-1.5 pr-3">{overview.labels[k].label}{k === 'burst_orders' && ` (${cfg.burst_minutes} min)`}</td>
                <td className="py-1.5"><input className="field num w-32 py-1" inputMode="numeric" aria-label={overview.labels[k].label} value={cfg[k].limit || ''} placeholder="0"
                  onChange={e => setRule(k, { limit: Number(e.target.value.replace(/\D/g, '')) })} /></td>
                <td className="py-1.5 text-center"><Check checked={cfg[k].auto} onChange={v => setRule(k, { auto: v })} label={`Auto kill on ${overview.labels[k].label}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-2xs text-fg-muted">Without “Auto kill switch” you only get an alert. With it, the server exits all positions, cancels pending orders and locks the account, without asking.</p>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Burst window (minutes)</span><input className="field num" inputMode="numeric" value={cfg.burst_minutes} onChange={e => setCfg(c => ({ ...c, burst_minutes: Number(e.target.value.replace(/\D/g, '')) }))} /></label>
          <label><span className="label">“Right after a loss” window (minutes)</span><input className="field num" inputMode="numeric" value={cfg.revenge_minutes} onChange={e => setCfg(c => ({ ...c, revenge_minutes: Number(e.target.value.replace(/\D/g, '')) }))} /></label>
        </div>
        <label className="flex items-start gap-2 rounded-md border border-rule p-3 text-sm">
          <Check checked={guard} onChange={setGuard} label="Dhan backup" />
          <span><b>Backup at Dhan.</b> Also give the day-loss and profit values to Dhan&apos;s own P&amp;L auto-exit, which works even if this server is down.</span>
        </label>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        {!isDefault && target.rules.own && <button className="btn-ghost mr-auto" onClick={reset}>Use desk limits</button>}
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save limits'}</button>
      </div>
    </Modal>
  )
}

function HistoryDialog({ account, onClose }: { account: RiskAccount; onClose: () => void }) {
  const [rows, setRows] = useState<RiskDay[] | null>(null)
  useEffect(() => { Api.riskHistory(account.client_id).then(setRows).catch(() => setRows([])) }, [account.client_id])
  return (
    <Modal open onClose={onClose} title={`${account.name}: last 30 days`} width="max-w-3xl">
      {!rows ? <p className="text-sm text-fg-muted">Loading…</p> : rows.length === 0 ? <Empty title="No days recorded yet" /> : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Day</th><th className="r">P&amp;L</th><th className="r">Worst</th><th className="r">Orders</th><th className="r">Executed</th><th className="r">After loss</th><th className="r">Added to loser</th><th className="r">Limits crossed</th><th>Lock</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.day}>
                  <td className="num whitespace-nowrap">{r.day}</td>
                  <td className={clsx('num r', tone(r.pnl))}>{fmtSigned(r.pnl)}</td>
                  <td className={clsx('num r', tone(r.low_pnl))}>{fmtSigned(r.low_pnl)}</td>
                  <td className="num r">{r.orders}</td><td className="num r">{r.trades}</td>
                  <td className="num r">{r.revenge_orders}</td><td className="num r">{r.averaged_down}</td><td className="num r">{r.breaches.length}</td>
                  <td className="text-xs">{r.locked ? 'Locked' : r.reopened ? 'Reopened' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}
