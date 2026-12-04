import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import { apiRequest, clearSession } from './api'
import { appConfirm } from './appDialogBus'
import './AccountTools.css'

function Workspace({ activePage, title, description, children }) {
  return <div className="app-container account-tools-app"><Sidebar activePage={activePage}/><main className="main-content"><div className="account-tools-page">
    <header><h1>{title}</h1><p>{description}</p></header>{children}
  </div></main></div>
}

function ErrorNotice({ message, onRetry }) {
  if (!message) return null
  return <div className="account-tools-error" role="alert"><span>{message}</span>{onRetry && <button type="button" onClick={onRetry}>Try again</button>}</div>
}

function SettingsPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [settings, setSettings] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profileError, setProfileError] = useState('')
  const [settingsError, setSettingsError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState('')
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm_password: '' })

  const refresh = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    const results = await Promise.allSettled([
      apiRequest('/users/me/'), apiRequest('/settings/'), apiRequest('/auth/sessions/'),
    ])
    const failures = []
    if (results[0].status === 'fulfilled') setProfile(results[0].value.data)
    else failures.push(results[0].reason?.message || 'Profile could not be loaded.')
    if (results[1].status === 'fulfilled') setSettings(results[1].value.data)
    else failures.push(results[1].reason?.message || 'Preferences could not be loaded.')
    if (results[2].status === 'fulfilled') setSessions(Array.isArray(results[2].value.data) ? results[2].value.data : [])
    else failures.push(results[2].reason?.message || 'Sessions could not be loaded.')
    setError(failures.join(' '))
    setLoading(false)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    Promise.allSettled([apiRequest('/users/me/', { signal: controller.signal }), apiRequest('/settings/', { signal: controller.signal }), apiRequest('/auth/sessions/', { signal: controller.signal })]).then(results => {
      if (!active) return
      const failures = []
      if (results[0].status === 'fulfilled') setProfile(results[0].value.data)
      else failures.push(results[0].reason?.message || 'Profile could not be loaded.')
      if (results[1].status === 'fulfilled') setSettings(results[1].value.data)
      else failures.push(results[1].reason?.message || 'Preferences could not be loaded.')
      if (results[2].status === 'fulfilled') setSessions(Array.isArray(results[2].value.data) ? results[2].value.data : [])
      else failures.push(results[2].reason?.message || 'Sessions could not be loaded.')
      setError(failures.join(' ')); setLoading(false)
    })
    return () => { active = false; controller.abort() }
  }, [])

  async function saveProfile(event) {
    event.preventDefault(); setSaving('profile'); setProfileError(''); setNotice('')
    try {
      const response = await apiRequest('/users/me/', { method: 'PATCH', body: JSON.stringify({ full_name: profile.full_name.trim(), display_name: profile.display_name || '', phone: profile.phone || '', college_name: profile.college_name || '' }) })
      setProfile(response.data); setNotice('Profile saved.')
    } catch (saveError) { setProfileError(saveError.message || 'Profile could not be saved.') }
    finally { setSaving('') }
  }

  async function savePreferences(event) {
    event.preventDefault(); setSaving('settings'); setSettingsError(''); setNotice('')
    const budget = settings.monthly_budget_input.trim() === '' ? null : Math.round(Number(settings.monthly_budget_input) * 100)
    if (budget !== null && (!Number.isFinite(budget) || budget < 1)) { setSettingsError('Enter a valid monthly budget greater than zero, or leave it blank.'); setSaving(''); return }
    const threshold = Number(settings.budget_alert_threshold)
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) { setSettingsError('Budget alert threshold must be a whole number from 1 to 100.'); setSaving(''); return }
    try {
      const response = await apiRequest('/settings/', { method: 'PATCH', body: JSON.stringify({ monthly_budget_paise: budget, budget_alert_threshold: threshold, push_enabled: settings.push_enabled, notify_budget_alerts: settings.notify_budget_alerts, notify_payment_updates: settings.notify_payment_updates, notify_system: settings.notify_system }) })
      setSettings({ ...response.data, monthly_budget_input: response.data.monthly_budget_paise == null ? '' : (response.data.monthly_budget_paise / 100).toFixed(2) })
      setNotice('Preferences saved.')
    } catch (saveError) { setSettingsError(saveError.message || 'Preferences could not be saved.') }
    finally { setSaving('') }
  }

  async function changePassword(event) {
    event.preventDefault(); setSaving('password'); setPasswordError(''); setNotice('')
    try {
      await apiRequest('/auth/change-password/', { method: 'POST', body: JSON.stringify(passwords) })
      setPasswords({ current_password: '', new_password: '', confirm_password: '' }); setNotice('Password changed. Other active sessions were revoked.')
      await refresh(false)
    } catch (changeError) { setPasswordError(changeError.message || 'Password could not be changed.') }
    finally { setSaving('') }
  }

  async function revokeSession(session) {
    setError('')
    try {
      await apiRequest(`/auth/sessions/${encodeURIComponent(session.public_id)}/`, { method: 'DELETE' })
      setSessions(current => current.filter(item => item.public_id !== session.public_id))
    } catch (revokeError) { setError(revokeError.message || 'Session could not be revoked.') }
  }

  async function revokeAllSessions() {
    if (!(await appConfirm('Sign out all devices, including this one?', { title: 'Sign out everywhere', confirmLabel: 'Sign out all' }))) return
    setError('')
    try { await apiRequest('/auth/sessions/', { method: 'DELETE' }); clearSession(); navigate('/', { replace: true }) }
    catch (revokeError) { setError(revokeError.message || 'Sessions could not be revoked.') }
  }

  return <Workspace activePage="settings" title="Account settings" description="Manage your profile, preferences, password, and active sessions.">
    <ErrorNotice message={error} onRetry={() => void refresh()}/>{notice && <p className="account-tools-success" role="status">{notice}</p>}
    {loading ? <p role="status">Loading account settings…</p> : <>
      {profile && <form className="account-tools-card" onSubmit={saveProfile}><h2>Profile</h2><label>Full name<input required maxLength="120" value={profile.full_name || ''} onChange={e => setProfile({ ...profile, full_name: e.target.value })}/></label><label>Display name<input maxLength="60" value={profile.display_name || ''} onChange={e => setProfile({ ...profile, display_name: e.target.value })}/></label><label>Email<input type="email" value={profile.email || ''} readOnly/></label><label>Phone<input type="tel" maxLength="13" value={profile.phone || ''} onChange={e => setProfile({ ...profile, phone: e.target.value })}/></label><label>College<input maxLength="160" value={profile.college_name || ''} onChange={e => setProfile({ ...profile, college_name: e.target.value })}/></label><ErrorNotice message={profileError}/><button disabled={saving === 'profile'}>{saving === 'profile' ? 'Saving…' : 'Save profile'}</button></form>}
      {settings && <form className="account-tools-card" onSubmit={savePreferences}><h2>Preferences</h2><label>Monthly budget (₹)<input type="number" min="0.01" step="0.01" value={settings.monthly_budget_input ?? (settings.monthly_budget_paise == null ? '' : (settings.monthly_budget_paise / 100).toFixed(2))} onChange={e => setSettings({ ...settings, monthly_budget_input: e.target.value })} placeholder="Leave blank to unset"/></label><label>Budget alert threshold (%)<input type="number" min="1" max="100" step="1" value={settings.budget_alert_threshold ?? 80} onChange={e => setSettings({ ...settings, budget_alert_threshold: e.target.value === '' ? '' : Number(e.target.value) })}/></label><p>Currency: INR</p>{[['notify_budget_alerts','Budget notifications'],['notify_payment_updates','Payment notifications'],['notify_system','System notifications'],['push_enabled','Allow push delivery']].map(([key,label])=><label className="account-tools-check" key={key}><input type="checkbox" checked={Boolean(settings[key])} onChange={e => setSettings({ ...settings, [key]: e.target.checked })}/>{label}</label>)}<p className="account-tools-hint">Push delivery requires an FCM device token. This browser app does not currently register push tokens.</p><ErrorNotice message={settingsError}/><button disabled={saving === 'settings'}>{saving === 'settings' ? 'Saving…' : 'Save preferences'}</button></form>}
      <form className="account-tools-card" onSubmit={changePassword}><h2>Change password</h2><p className="account-tools-hint">This endpoint requires the current password. Accounts created with Google sign-in may not have a password to change.</p>{[['current_password','Current password'],['new_password','New password'],['confirm_password','Confirm new password']].map(([key,label])=><label key={key}>{label}<input required type="password" autoComplete={key === 'current_password' ? 'current-password' : 'new-password'} minLength={key === 'current_password' ? undefined : 10} value={passwords[key]} onChange={e => setPasswords({ ...passwords, [key]: e.target.value })}/></label>)}<ErrorNotice message={passwordError}/><button disabled={saving === 'password'}>{saving === 'password' ? 'Updating…' : 'Update password'}</button></form>
      <section className="account-tools-card"><h2>Active sessions</h2>{sessions.length ? sessions.map(session=><article className="account-tools-row" key={session.public_id}><div><strong>{session.device_label || 'Browser session'} {session.is_current && '(this device)'}</strong><p>Last active {new Date(session.last_active_at).toLocaleString()}</p></div>{!session.is_current && <button type="button" className="secondary" onClick={() => void revokeSession(session)}>Revoke</button>}</article>) : <p>No active sessions were returned.</p>}<button type="button" className="danger" onClick={() => void revokeAllSessions()}>Sign out all devices</button></section>
    </>}
  </Workspace>
}

function NotificationsPage() {
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [page, setPage] = useState(1); const [unreadOnly, setUnreadOnly] = useState(false); const [busyId, setBusyId] = useState('')
  const load = useCallback(async (pageNumber = page, unread = unreadOnly) => { setLoading(true); setError(''); try { const query = new URLSearchParams({ page: String(pageNumber), page_size: '20', ...(unread ? { unread_only: 'true' } : {}) }); const response = await apiRequest(`/notifications/?${query}`); if (!Array.isArray(response?.data?.results)) throw new Error('The server returned an unexpected notification list.'); setData(response.data) } catch (loadError) { setError(loadError.message || 'Notifications could not be loaded.') } finally { setLoading(false) } }, [page, unreadOnly])
  useEffect(() => { const controller=new AbortController();let active=true; const query=new URLSearchParams({page:String(page),page_size:'20',...(unreadOnly?{unread_only:'true'}:{})}); apiRequest(`/notifications/?${query}`,{signal:controller.signal}).then(r=>{if(active)setData(r.data)}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message||'Notifications could not be loaded.')}).finally(()=>{if(active)setLoading(false)}); return()=>{active=false;controller.abort()} }, [page, unreadOnly])
  async function markRead(item) { setBusyId(item.public_id); setError(''); try { await apiRequest(`/notifications/${item.public_id}/`, { method:'PATCH', body:JSON.stringify({is_read:!item.is_read}) }); await load() } catch(e) { setError(e.message||'Notification could not be updated.') } finally { setBusyId('') } }
  async function markAllRead() { setBusyId('all'); setError(''); try { await apiRequest('/notifications/read-all/',{method:'POST'}); if(page===1) await load(1,unreadOnly); else setPage(1) } catch(e) { setError(e.message||'Notifications could not be updated.') } finally { setBusyId('') } }
  return <Workspace activePage="notifications" title="Notifications" description="In-app updates for budgets, payments, and your account."><div className="account-tools-toolbar"><span>{data?.unread_count ?? 0} unread</span><label className="account-tools-check"><input type="checkbox" checked={unreadOnly} onChange={e=>{setPage(1);setUnreadOnly(e.target.checked)}}/>Unread only</label><button type="button" className="secondary" disabled={busyId==='all'||!data?.unread_count} onClick={()=>void markAllRead()}>Mark all read</button></div><ErrorNotice message={error} onRetry={()=>void load()}/>{loading?<p role="status">Loading notifications…</p>:!data?.results?.length?<p className="account-tools-empty">{unreadOnly?'No unread notifications.':'No notifications yet.'}</p>:<div className="account-tools-card">{data.results.map(item=><article className={`account-tools-row ${item.is_read?'':'unread'}`} key={item.public_id}><div><strong>{item.title}</strong><p>{item.body}</p><small>{item.type.replaceAll('_',' ')} · {new Date(item.created_at).toLocaleString()}</small></div><button type="button" className="secondary" disabled={busyId===item.public_id} onClick={()=>void markRead(item)}>{item.is_read?'Mark unread':'Mark read'}</button></article>)}</div>}{data?.pagination&&<div className="account-tools-pagination"><button type="button" className="secondary" disabled={!data.pagination.has_previous||loading} onClick={()=>setPage(p=>Math.max(1,p-1))}>Previous</button><span>Page {data.pagination.page} of {Math.max(1,data.pagination.total_pages)}</span><button type="button" className="secondary" disabled={!data.pagination.has_next||loading} onClick={()=>setPage(p=>p+1)}>Next</button></div>}</Workspace>
}

function SupportPage() {
  const [issues,setIssues]=useState([]); const [pagination,setPagination]=useState(null); const [page,setPage]=useState(1); const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [subject,setSubject]=useState(''); const [description,setDescription]=useState(''); const [saving,setSaving]=useState(false); const [notice,setNotice]=useState('')
  const load=useCallback(async(pageNo=page)=>{setLoading(true);setError('');try{const r=await apiRequest(`/support/issues/?page=${pageNo}&page_size=20`);if(!Array.isArray(r?.data?.results))throw new Error('The server returned an unexpected support issue list.');setIssues(r.data.results);setPagination(r.data.pagination)}catch(e){setError(e.message||'Support requests could not be loaded.')}finally{setLoading(false)}},[page])
  useEffect(()=>{const controller=new AbortController();let active=true;apiRequest(`/support/issues/?page=${page}&page_size=20`,{signal:controller.signal}).then(r=>{if(active){setIssues(Array.isArray(r?.data?.results)?r.data.results:[]);setPagination(r?.data?.pagination||null)}}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message||'Support requests could not be loaded.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false;controller.abort()}},[page])
  async function submit(e){e.preventDefault();setSaving(true);setError('');setNotice('');try{await apiRequest('/support/issues/',{method:'POST',body:JSON.stringify({subject:subject.trim(),description:description.trim()})});setSubject('');setDescription('');if(page===1)await load(1);else setPage(1);setNotice('Support request submitted.')}catch(err){setError(err.message||'Support request could not be submitted.')}finally{setSaving(false)}}
  return <Workspace activePage="support" title="Support" description="Submit a request and review its current status."><form className="account-tools-card" onSubmit={submit}><h2>Contact support</h2><label>Subject<input required maxLength="160" value={subject} onChange={e=>setSubject(e.target.value)}/></label><label>Description<textarea maxLength="10000" rows="5" value={description} onChange={e=>setDescription(e.target.value)}/></label><ErrorNotice message={error}/><button disabled={saving}>{saving?'Submitting…':'Submit request'}</button></form>{notice&&<p className="account-tools-success" role="status">{notice}</p>}<section className="account-tools-card"><h2>Your requests</h2><ErrorNotice message={error} onRetry={()=>void load()}/>{loading?<p role="status">Loading support requests…</p>:!issues.length?<p className="account-tools-empty">No support requests yet.</p>:issues.map(issue=><article className="account-tools-row" key={issue.public_id}><div><strong>{issue.subject}</strong><p>{issue.description||'No description provided.'}</p><small>{issue.status.replaceAll('_',' ')} · {new Date(issue.created_at).toLocaleString()}</small></div></article>)}{pagination&&<div className="account-tools-pagination"><button className="secondary" type="button" disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {pagination.page} of {Math.max(1,pagination.total_pages)}</span><button className="secondary" type="button" disabled={page>=pagination.total_pages||loading} onClick={()=>setPage(p=>p+1)}>Next</button></div>}</section></Workspace>
}

function PrivacyPage() {
  const [data,setData]=useState(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [busy,setBusy]=useState('');const [notice,setNotice]=useState('')
  const load=useCallback(async(showLoading=true)=>{if(showLoading)setLoading(true);setError('');try{const r=await apiRequest('/settings/privacy/');setData(r.data)}catch(e){setError(e.message||'Privacy request status could not be loaded.')}finally{setLoading(false)}},[])
  useEffect(()=>{const controller=new AbortController();let active=true;apiRequest('/settings/privacy/',{signal:controller.signal}).then(r=>{if(active)setData(r.data)}).catch(e=>{if(active&&e.name!=='AbortError')setError(e.message||'Privacy request status could not be loaded.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false;controller.abort()}},[])
  async function requestExport(){setBusy('export');setError('');setNotice('');try{const r=await apiRequest('/settings/export-data/',{method:'POST'});setNotice(r.message||'Data export requested.');await load(false)}catch(e){setError(e.message||'Export request could not be submitted.')}finally{setBusy('')}}
  async function requestDelete(){if(!(await appConfirm('Schedule account deletion? The backend applies a 30-day grace period, during which the request can be cancelled.',{title:'Schedule account deletion',confirmLabel:'Schedule deletion'})))return;setBusy('delete');setError('');setNotice('');try{const r=await apiRequest('/settings/delete-account/',{method:'POST',body:JSON.stringify({confirm:true})});setNotice(r.message||'Account deletion scheduled.');await load(false)}catch(e){setError(e.message||'Deletion request could not be submitted.')}finally{setBusy('')}}
  async function cancelDelete(){if(!(await appConfirm('Cancel the active account deletion request?',{title:'Cancel account deletion',confirmLabel:'Keep account',tone:'info'})))return;setBusy('cancel');setError('');try{const r=await apiRequest('/settings/delete-account/',{method:'DELETE'});setNotice(r.message||'Deletion request cancelled.');await load(false)}catch(e){setError(e.message||'Deletion request could not be cancelled.')}finally{setBusy('')}}
  async function downloadExport(fileUrl){setBusy('download');setError('');try{const blob=await apiRequest(fileUrl,{responseType:'blob'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='kharcha-data-export.json';document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setError(e.message||'Export could not be downloaded.')}finally{setBusy('')}}
  return <Workspace activePage="privacy" title="Privacy and data" description="Request an account data export or schedule/cancel account deletion."><ErrorNotice message={error} onRetry={()=>void load()}/>{notice&&<p className="account-tools-success" role="status">{notice}</p>}{loading?<p role="status">Loading privacy request status…</p>:<><section className="account-tools-card"><h2>Account data</h2><p>Account status: {data?.account_status||'unknown'}</p><p>Exports are processed in the background and download links require a signed-in account.</p><button type="button" disabled={busy==='export'} onClick={()=>void requestExport()}>{busy==='export'?'Requesting…':'Request data export'}</button></section><section className="account-tools-card"><h2>Export requests</h2>{!data?.export_requests?.length?<p>No export requests yet.</p>:data.export_requests.map((item,index)=><article className="account-tools-row" key={`${item.created_at}-${index}`}><div><strong>{item.status.replaceAll('_',' ')}</strong><p>Requested {new Date(item.created_at).toLocaleString()}</p>{item.completed_at&&<small>Completed {new Date(item.completed_at).toLocaleString()}</small>}</div>{item.file_url&&<button type="button" className="secondary" disabled={busy==='download'} onClick={()=>void downloadExport(item.file_url)}>Download JSON</button>}</article>)}</section><section className="account-tools-card"><h2>Delete account</h2>{data?.deletion_request?<><p>Deletion scheduled for {data.deletion_request.scheduled_for?new Date(data.deletion_request.scheduled_for).toLocaleString():'the processing queue'}.</p><p>The account remains scheduled until the request is processed. Unresolved payments can delay processing.</p><button type="button" className="danger" disabled={busy==='cancel'} onClick={()=>void cancelDelete()}>{busy==='cancel'?'Cancelling…':'Cancel deletion request'}</button></>:<><p>Deletion is delayed by a 30-day grace period and may wait for unresolved payments. This action does not erase the account immediately.</p><button type="button" className="danger" disabled={busy==='delete'} onClick={()=>void requestDelete()}>{busy==='delete'?'Scheduling…':'Schedule account deletion'}</button></>}</section></>}</Workspace>
}

export { SettingsPage, NotificationsPage, SupportPage, PrivacyPage }
