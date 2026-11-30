'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../components/AuthProvider'
import AdminDashboard from '../../components/admin/AdminDashboard'
import AdminJobs from '../../components/admin/AdminJobs'
import AdminJobForm from '../../components/admin/AdminJobForm'
import AdminQA from '../../components/admin/AdminQA'
import { card, h2, btn, Notice, muted } from '../../components/admin/ui'

const TABS = [['dashboard', '📊 Dashboard'], ['jobs', '📋 Jobs'], ['add', '➕ Add job'], ['qa', '💬 Q&A']]

export default function AdminPage() {
  const { user, loading, signInWithGoogle, signOut } = useAuth()
  const [isAdmin, setIsAdmin] = useState(null)      // null = checking
  const [columns, setColumns] = useState([])
  const [tab, setTab] = useState('dashboard')
  const [editId, setEditId] = useState(null)

  // The database decides who is an admin (is_admin()). This page only asks; the edits themselves are
  // refused by the database for anyone else, so hiding the screens here is for convenience, not security.
  useEffect(() => {
    if (!user) { setIsAdmin(null); return }
    let alive = true
    supabase.rpc('is_admin').then(({ data, error }) => { if (alive) setIsAdmin(!error && data === true) })
    return () => { alive = false }
  }, [user])

  useEffect(() => {
    if (!isAdmin) return
    supabase.from('jobs').select('*').limit(1).then(({ data }) => { if (data?.[0]) setColumns(Object.keys(data[0])) })
  }, [isAdmin])

  const openEdit = useCallback(id => { setEditId(id); setTab('jobs') }, [])
  const editHandled = useCallback(() => setEditId(null), [])

  const wrap = { maxWidth: '980px', margin: '0 auto', padding: '24px 16px' }
  if (loading) return <div style={wrap}><p style={muted}>Loading…</p></div>
  if (!user) return (
    <div style={wrap}><div style={card}>
      <h2 style={h2}>Admin</h2>
      <p style={muted}>Sign in with the Google account that is listed as an admin.</p>
      <button style={btn('primary')} onClick={signInWithGoogle}>Sign in with Google</button>
    </div></div>
  )
  if (isAdmin === null) return <div style={wrap}><p style={muted}>Checking access…</p></div>
  if (!isAdmin) return (
    <div style={wrap}><div style={card}>
      <h2 style={h2}>No access</h2>
      <Notice kind="error">{user.email} is not an admin of this site.</Notice>
      <button style={btn()} onClick={signOut}>Sign out</button>
    </div></div>
  )

  return (
    <div style={wrap}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
        <h1 style={{ margin: 0, fontSize: '22px', fontFamily: 'var(--font-heading)', color: 'var(--color-ink)' }}>DwarSing Admin</h1>
        <span style={muted}>{user.email} · <button style={{ ...btn(), padding: '3px 9px' }} onClick={signOut}>Sign out</button></span>
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {TABS.map(([key, name]) => (
          <button key={key} onClick={() => setTab(key)} style={tab === key ? btn('primary') : btn()}>{name}</button>
        ))}
      </div>
      {tab === 'dashboard' && <AdminDashboard onEdit={openEdit} />}
      {tab === 'jobs' && <AdminJobs columns={columns} editId={editId} onEditHandled={editHandled} />}
      {tab === 'add' && <AdminJobForm job={null} columns={columns} />}
      {tab === 'qa' && <AdminQA />}
    </div>
  )
}