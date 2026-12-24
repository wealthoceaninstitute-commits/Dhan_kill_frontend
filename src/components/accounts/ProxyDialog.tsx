'use client'
import clsx from 'clsx'
import { CheckCircle2, CircleAlert, ClipboardPaste, Copy, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { toast } from '@/store/useStore'
import type { Client, ProxyTest } from '@/types'
import { Modal } from '@/components/ui/bits'

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/
const HOST = /^(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+$/i

/** Reads a row copied from the static-IP provider's email:
 *  "Provisioned IPv4  Dhan  178.94.250.59  dc-mum-004.staticip.in  443  sip_…  password  10-03-2027" */
export function parseProviderRow(text: string) {
  const t = text.split(/[\s|,;]+/).map(x => x.trim()).filter(Boolean)
  const hi = t.findIndex(x => HOST.test(x) && !IPV4.test(x))
  if (hi < 0) return null
  const ip = t.slice(0, hi).reverse().find(x => IPV4.test(x)) || null
  const port = /^\d{2,5}$/.test(t[hi + 1] || '') ? Number(t[hi + 1]) : null
  const j = port ? hi + 2 : hi + 1
  const isDate = (x?: string) => !!x && /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(x)
  const username = t[j] && !isDate(t[j]) ? t[j] : null
  const password = t[j + 1] && !isDate(t[j + 1]) ? t[j + 1] : null
  const validity = t.find(isDate) || null
  return { host: t[hi], port, username, password, ip, validity }
}

export default function ProxyDialog({ client, onClose, onSaved }: { client: Client; onClose: () => void; onSaved: (c: Client) => void }) {
  const [enabled, setEnabled] = useState(client.proxy_enabled || !client.proxy_host)
  const [scheme, setScheme] = useState(client.proxy_scheme || 'https')
  const [host, setHost] = useState(client.proxy_host || '')
  const [port, setPort] = useState(String(client.proxy_port ?? 443))
  const [username, setUsername] = useState(client.proxy_username || '')
  const [password, setPassword] = useState('')
  const [expectedIp, setExpectedIp] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [test, setTest] = useState<ProxyTest | null>(client.proxy_ip ? { ok: true, ip: client.proxy_ip, latency_ms: null, broker_reachable: true, error: null } : null)
  const [busy, setBusy] = useState<'test' | 'save' | null>(null)

  const body = () => ({ enabled, scheme, host: host.trim(), port: Number(port) || null, username: username.trim() || null, password: password || null })

  function applyPaste(text: string) {
    setPaste(text)
    const r = parseProviderRow(text)
    if (!r) return
    setHost(r.host)
    if (r.port) setPort(String(r.port))
    if (r.username) setUsername(r.username)
    if (r.password) setPassword(r.password)
    setExpectedIp(r.ip)
    setEnabled(true)
    setTest(null)
    toast({ tone: 'info', title: 'Filled from the pasted row', body: [r.ip && `Static IP ${r.ip}`, r.validity && `valid till ${r.validity}`].filter(Boolean).join(', ') || undefined })
  }

  async function runTest() {
    if (!host.trim()) { toast({ tone: 'warn', title: 'Enter the proxy host first' }); return }
    setBusy('test')
    try { setTest(await Api.testProxy(client.id, body())) }
    catch (e) { setTest({ ok: false, ip: null, latency_ms: null, broker_reachable: false, error: errorText(e) }) }
    finally { setBusy(null) }
  }

  async function save() {
    setBusy('save')
    try {
      const r = await Api.saveProxy(client.id, body())
      if (r.test) setTest(r.test)
      const failed = r.test && !r.test.ok
      toast({
        tone: failed || r.relogin?.status === 'failed' ? 'warn' : 'ok',
        title: !enabled ? 'Proxy turned off. Orders go out directly.' : failed ? 'Saved, but the proxy test failed' : `Saved. Orders leave from ${r.test?.ip}`,
        body: r.relogin?.message,
      })
      onSaved(r.client)
      if (!failed) onClose()
    } catch (e) { toast({ tone: 'err', title: 'Could not save proxy', body: errorText(e) }) }
    finally { setBusy(null) }
  }

  const active = host.trim() ? `${scheme}://${host.trim()}${port ? ':' + port : ''}` : ''
  const mismatch = test?.ip && expectedIp && test.ip !== expectedIp

  return (
    <Modal open onClose={onClose} title={`Static IP for ${client.name}`} width="max-w-xl">
      <div className="space-y-4">
        <p className="rounded-md border border-tide/30 bg-tide/10 px-3 py-2 text-sm text-fg-muted">
          Dhan only accepts orders from the static IP registered for this account. With the proxy on, all of this
          account&apos;s traffic (login, orders, live updates) leaves from the proxy&apos;s IP.
        </p>

        <div>
          <label className="label" htmlFor="paste">Paste a row from your static IP provider&apos;s email (optional)</label>
          <div className="relative">
            <ClipboardPaste size={15} className="pointer-events-none absolute left-3 top-2.5 text-fg-faint" />
            <textarea id="paste" rows={2} className="field pl-9 text-xs" value={paste} onChange={e => applyPaste(e.target.value)}
              placeholder="Provisioned IPv4  Dhan  178.94.250.59  dc-mum-004.staticip.in  443  sip_…  password  10-03-2027" />
          </div>
        </div>

        <label className="flex items-center justify-between rounded-md border border-rule px-3 py-2.5">
          <span><span className="block text-sm font-medium">Route through proxy</span><span className="text-xs text-fg-muted">Off = connect directly from the server</span></span>
          <button type="button" role="switch" aria-checked={enabled} onClick={() => setEnabled(v => !v)}
            className={clsx('relative h-5 w-9 rounded-full transition-colors', enabled ? 'bg-tide' : 'bg-ink-4')}>
            <span className={clsx('absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all', enabled ? 'left-[1.125rem]' : 'left-0.5')} />
          </button>
        </label>

        <fieldset disabled={!enabled} className="space-y-3 disabled:opacity-50">
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <label><span className="label">Scheme</span>
              <select className="field" value={scheme} onChange={e => setScheme(e.target.value)}><option value="https">https</option><option value="http">http</option></select></label>
            <label><span className="label">Proxy host</span><input className="field" value={host} onChange={e => setHost(e.target.value)} placeholder="dc-mum-004.staticip.in" autoComplete="off" /></label>
          </div>
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <label><span className="label">Port</span><input className="field num" inputMode="numeric" value={port} onChange={e => setPort(e.target.value.replace(/\D/g, ''))} /></label>
            <label><span className="label">Username</span><input className="field" value={username} onChange={e => setUsername(e.target.value)} placeholder="sip_…" autoComplete="off" /></label>
          </div>
          <label className="block"><span className="label">Password</span>
            <input type="password" className="field" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password"
              placeholder={client.has_proxy_password ? 'Saved. Leave blank to keep it.' : 'Proxy password'} /></label>
          {active && <div className="rounded-md bg-ink px-3 py-2 text-xs text-fg-muted">Active: <span className="text-fg">{active}</span></div>}
        </fieldset>

        {test && enabled && (
          <div className={clsx('rounded-md border px-3 py-3', test.ok && !mismatch ? 'border-gain/40' : 'border-loss/50')} aria-live="polite">
            {test.ok ? (
              <>
                <div className="mb-1 flex items-center justify-between text-xs text-fg-muted">
                  <span>Register this IP with Dhan for {client.client_id}</span>
                  <button type="button" className="flex items-center gap-1 hover:text-fg" onClick={runTest} disabled={!!busy}><RefreshCw size={12} /> Re-check</button>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-gain" />
                  <span className="num text-base font-semibold">{test.ip}</span>
                  <button type="button" aria-label="Copy IP" className="text-fg-faint hover:text-fg" onClick={() => { navigator.clipboard?.writeText(test.ip || ''); toast({ tone: 'ok', title: 'IP copied' }) }}><Copy size={14} /></button>
                  {test.latency_ms != null && <span className="ml-auto text-xs text-fg-muted">{test.latency_ms} ms{test.broker_reachable ? ', Dhan reachable' : ''}</span>}
                </div>
                {mismatch && <p className="mt-2 text-xs text-loss">This doesn&apos;t match the IP in the pasted row ({expectedIp}). Check that you picked the right username.</p>}
              </>
            ) : (
              <div className="flex gap-2 text-sm"><CircleAlert size={16} className="mt-0.5 shrink-0 text-loss" /><span>{test.error}</span></div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-line" disabled={!enabled || !!busy} onClick={runTest}><RefreshCw size={14} className={busy === 'test' ? 'animate-spin' : ''} /> {busy === 'test' ? 'Testing…' : 'Test'}</button>
          <button type="button" className="btn-primary" disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save proxy'}</button>
        </div>
        {client.is_live && <p className="text-right text-2xs text-fg-faint">This account is connected. Saving reconnects it through the new route.</p>}
      </div>
    </Modal>
  )
}
