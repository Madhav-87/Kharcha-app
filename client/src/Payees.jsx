import { useCallback, useEffect, useState } from 'react'
import { Heart, Pencil, Plus, Trash2 } from 'lucide-react'
import Sidebar from './Sidebar'
import { apiRequest } from './api'
import { appConfirm } from './appDialogBus'
import './Payees.css'

const blank = { name: '', upi_id: '', is_favorite: false }

export default function Payees() {
  const [payees, setPayees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState('')
  const [saving, setSaving] = useState(false)
  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const response = await apiRequest('/payees/')
      if (!Array.isArray(response?.data)) throw new Error('The server returned an unexpected payee list.')
      setPayees(response.data)
    } catch (loadError) { setError(loadError.message || 'Could not load saved payees.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => {
    let active = true
    apiRequest('/payees/').then(response => {
      if (!Array.isArray(response?.data)) throw new Error('The server returned an unexpected payee list.')
      if (active) setPayees(response.data)
    }).catch(loadError => { if (active) setError(loadError.message || 'Could not load saved payees.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      await apiRequest(editing ? `/payees/${editing}/` : '/payees/', {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify(form),
      })
      setForm(blank); setEditing(''); await load()
    } catch (saveError) { setError(saveError.message || 'Could not save this payee.') }
    finally { setSaving(false) }
  }
  function edit(payee) { setEditing(payee.public_id); setForm({ name: payee.name, upi_id: payee.upi_id, is_favorite: payee.is_favorite }) }
  async function remove(payee) {
    if (!(await appConfirm(`Delete saved payee ${payee.name}?`, { title: 'Delete payee', confirmLabel: 'Delete' }))) return
    setError('')
    try { await apiRequest(`/payees/${payee.public_id}/`, { method: 'DELETE' }); await load() }
    catch (deleteError) { setError(deleteError.message || 'Could not delete this payee.') }
  }

  return <div className="app-container payees-app"><Sidebar activePage="payees"/><main className="main-content"><section className="payees-page">
    <header><p>UPI recipients</p><h1>Saved payees</h1><span>Manage recipients saved to your account.</span></header>
    <form className="payee-form" onSubmit={submit}>
      <h2>{editing ? 'Edit payee' : 'Add a payee'}</h2>
      <label>Name<input required maxLength="120" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
      <label>UPI ID<input required maxLength="100" autoComplete="off" placeholder="name@bank" value={form.upi_id} onChange={e => setForm({ ...form, upi_id: e.target.value })}/></label>
      <label className="payee-favorite"><input type="checkbox" checked={form.is_favorite} onChange={e => setForm({ ...form, is_favorite: e.target.checked })}/> Favorite</label>
      <div className="payee-actions"><button type="submit" disabled={saving}>{saving ? 'Saving…' : <><Plus size={17}/>{editing ? 'Save changes' : 'Add payee'}</>}</button>{editing && <button type="button" onClick={() => { setEditing(''); setForm(blank) }}>Cancel</button>}</div>
    </form>
    {error && <div className="payees-error" role="alert">{error}<button onClick={() => void load()} type="button">Retry loading</button></div>}
    <section className="payee-list" aria-label="Your saved payees"><h2>Your payees</h2>
      {loading ? <p role="status">Loading saved payees…</p> : payees.length === 0 ? <p>No saved payees yet. Add one above to reuse recipient details.</p> : payees.map(payee => <article key={payee.public_id}>
        <div><h3>{payee.name} {payee.is_favorite && <Heart size={15} fill="currentColor" aria-label="Favorite"/>}</h3><p>{payee.upi_id}</p><small>Used {payee.use_count} times</small></div>
        <div className="payee-row-actions"><button type="button" aria-label={`Edit ${payee.name}`} onClick={() => edit(payee)}><Pencil size={17}/></button><button type="button" aria-label={`Delete ${payee.name}`} onClick={() => void remove(payee)}><Trash2 size={17}/></button></div>
      </article>)}
    </section>
  </section></main></div>
}
