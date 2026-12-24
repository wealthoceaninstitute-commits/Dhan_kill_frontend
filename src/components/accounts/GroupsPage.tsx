'use client'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Api, errorText } from '@/lib/api'
import { toast, useStore } from '@/store/useStore'
import type { Group } from '@/types'
import { Check, Empty, Modal, PageHead } from '@/components/ui/bits'

export default function GroupsPage() {
  const groups = useStore(s => s.groups)
  const setGroups = useStore(s => s.setGroups)
  const [edit, setEdit] = useState<Group | 'new' | null>(null)
  const reload = async () => setGroups(await Api.groups())

  async function remove(g: Group) {
    if (!confirm(`Delete group ${g.name}? Accounts are not affected.`)) return
    try { await Api.deleteGroup(g.id); await reload() } catch (e) { toast({ tone: 'err', title: 'Delete failed', body: errorText(e) }) }
  }

  return (
    <div>
      <PageHead title="Groups"><button className="btn-primary" onClick={() => setEdit('new')}><Plus size={15} /> New group</button></PageHead>
      <div className="panel overflow-x-auto">
        {groups.length === 0 ? (
          <Empty title="No groups yet">Group accounts that trade together, like all intraday clients, then pick the group in the order ticket.</Empty>
        ) : (
          <table className="tbl">
            <thead><tr><th>Group</th><th className="r">Multiplier</th><th>Accounts</th><th className="r">Actions</th></tr></thead>
            <tbody>
              {groups.map(g => (
                <tr key={g.id}>
                  <td className="font-medium">{g.name}</td>
                  <td className="num r">{g.multiplier}×</td>
                  <td className="text-fg-muted">{g.members.map(m => m.name).join(', ') || 'None'}</td>
                  <td className="r whitespace-nowrap">
                    <button className="btn-ghost px-2 py-1" onClick={() => setEdit(g)} aria-label={`Edit ${g.name}`}><Pencil size={14} /></button>
                    <button className="btn-ghost px-2 py-1 hover:text-loss" onClick={() => remove(g)} aria-label={`Delete ${g.name}`}><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {edit && <GroupForm group={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); await reload() }} />}
    </div>
  )
}

function GroupForm({ group, onClose, onSaved }: { group: Group | null; onClose: () => void; onSaved: () => void }) {
  const clients = useStore(s => s.clients)
  const [name, setName] = useState(group?.name || '')
  const [mult, setMult] = useState(String(group?.multiplier ?? 1))
  const [members, setMembers] = useState<Set<number>>(new Set(group?.members.map(m => m.id) || []))
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!members.size) { toast({ tone: 'warn', title: 'Pick at least one account' }); return }
    setBusy(true)
    try { await Api.saveGroup({ name: name.trim(), multiplier: Number(mult) || 1, member_ids: Array.from(members) }, group?.id); onSaved() }
    catch (err) { toast({ tone: 'err', title: 'Could not save group', body: errorText(err) }) }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={group ? `Edit ${group.name}` : 'New group'}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <label><span className="label">Name</span><input required className="field" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Intraday clients" /></label>
          <label><span className="label">Multiplier</span><input className="field num" inputMode="decimal" value={mult} onChange={e => setMult(e.target.value)} /></label>
        </div>
        <div>
          <span className="label">Accounts ({members.size} selected)</span>
          <ul className="max-h-64 overflow-y-auto rounded-md border border-rule">
            {clients.map(c => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 border-b border-rule/60 px-3 py-2 last:border-0 hover:bg-ink-3">
                  <Check checked={members.has(c.id)} onChange={v => setMembers(s => { const n = new Set(s); v ? n.add(c.id) : n.delete(c.id); return n })} />
                  <span className="flex-1 text-sm">{c.name}</span><span className="text-xs text-fg-faint">{c.client_id}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : group ? 'Save group' : 'Create group'}</button>
        </div>
      </form>
    </Modal>
  )
}
