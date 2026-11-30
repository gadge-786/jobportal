'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { CATEGORIES } from '../../lib/adminJobFields'
import AdminJobForm from './AdminJobForm'
import { card, h2, input, btn, Notice, muted } from './ui'

const PAGE = 25

// editId: open this job straight away (used by the dashboard's Edit buttons)
export default function AdminJobs({ columns, editId, onEditHandled }) {
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('active')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState(null)
  const [total, setTotal] = useState(0)
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    let q = supabase.from('jobs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    if (applied) q = q.ilike('title', `%${applied.replace(/[%,]/g, ' ')}%`)
    if (category) q = q.eq('category', category)
    if (status === 'active') q = q.eq('is_active', true)
    if (status === 'hidden') q = q.eq('is_active', false)
    const { data, count, error: err } = await q
    if (err) { setError(err.message); setRows([]); return }
    setRows(data || [])
    setTotal(count || 0)
  }, [applied, category, status, page])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!editId) return
    supabase.from('jobs').select('*').eq('id', editId).single().then(({ data }) => {
      if (data) setEditing(data)
      onEditHandled?.()
    })
  }, [editId, onEditHandled])

  async function toggleActive(job) {
    const { data, error: err } = await supabase.from('jobs').update({ is_active: !job.is_active }).eq('id', job.id).select()
    if (err || !data?.length) { setError(err?.message || 'Nothing changed - are you signed in as an admin?'); return }
    setRows(r => r.map(x => (x.id === job.id ? data[0] : x)))
  }

  if (editing) {
    return <AdminJobForm job={editing} columns={columns}
      onSaved={saved => setRows(r => (r || []).map(x => (x.id === saved.id ? saved : x)))}
      onCancel={() => { setEditing(null); load() }} />
  }

  const pages = Math.max(1, Math.ceil(total / PAGE))
  return (
    <div style={card}>
      <h2 style={h2}>📋 Jobs</h2>
      <form onSubmit={e => { e.preventDefault(); setPage(0); setApplied(query.trim()) }} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <input style={{ ...input, flex: '1 1 220px', width: 'auto' }} placeholder="Search title…" value={query} onChange={e => setQuery(e.target.value)} />
        <select style={{ ...input, width: 'auto' }} value={category} onChange={e => { setPage(0); setCategory(e.target.value) }} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select style={{ ...input, width: 'auto' }} value={status} onChange={e => { setPage(0); setStatus(e.target.value) }} aria-label="Status">
          <option value="active">Visible</option><option value="hidden">Hidden</option><option value="all">All</option>
        </select>
        <button style={btn('primary')} type="submit">Search</button>
      </form>

      {error && <Notice kind="error">{error}</Notice>}
      {rows === null ? <p style={muted}>Loading…</p> : rows.length === 0 ? <p style={muted}>No jobs found.</p> : (
        <div>
          {rows.map(job => (
            <div key={job.id} style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-ink)', opacity: job.is_active ? 1 : 0.55 }}>{job.title}</div>
                <div style={muted}>{job.company} · {job.category} · last date: {job.last_date || '—'}{job.is_active ? '' : ' · HIDDEN'}{job.is_featured ? ' · ⭐' : ''}</div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button style={btn()} onClick={() => setEditing(job)}>Edit</button>
                <button style={btn(job.is_active ? 'danger' : 'ghost')} onClick={() => toggleActive(job)}>{job.is_active ? 'Hide' : 'Show'}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '12px' }}>
        <button style={btn()} disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
        <span style={muted}>Page {page + 1} of {pages} · {total} jobs</span>
        <button style={btn()} disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
      </div>
    </div>
  )
}