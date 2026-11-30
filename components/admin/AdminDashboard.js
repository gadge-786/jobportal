'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { todayIST } from '../../lib/lastDateToday'
import { summarize } from '../../lib/adminDashboard'
import { card, h2, btn, Notice, muted } from './ui'

async function loadActiveJobs() {
  const all = []
  let start = 0
  for (;;) {   // read until an EMPTY page: the server may cap a page below the size we ask for
    const { data, error } = await supabase.from('jobs').select('id, title, category, job_type, last_date').eq('is_active', true).order('id').range(start, start + 499)
    if (error) throw error
    if (!data || data.length === 0) return all
    all.push(...data)
    start += data.length
  }
}

function JobList({ jobs, onEdit, onHide, max = 15 }) {
  if (!jobs.length) return <p style={muted}>Nothing here 🎉</p>
  return (
    <div>
      {jobs.slice(0, max).map(j => (
        <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '7px 0', borderTop: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', flex: '1 1 300px' }}>{j.title} <span style={muted}>— {j.last_date || 'no date'}</span></span>
          <span style={{ display: 'flex', gap: '6px' }}>
            <button style={btn()} onClick={() => onEdit(j.id)}>Edit</button>
            {onHide && <button style={btn('danger')} onClick={() => onHide([j.id])}>Hide</button>}
          </span>
        </div>
      ))}
      {jobs.length > max && <p style={muted}>…and {jobs.length - max} more</p>}
    </div>
  )
}

export default function AdminDashboard({ onEdit }) {
  const [stats, setStats] = useState(null)
  const [hiddenCount, setHiddenCount] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    try {
      const jobs = await loadActiveJobs()
      setStats(summarize(jobs, todayIST()))
      const { count } = await supabase.from('jobs').select('id', { count: 'exact', head: true }).eq('is_active', false)
      setHiddenCount(count ?? 0)
    } catch (e) { setError(e.message || 'Could not load') }
  }
  useEffect(() => { refresh() }, [])

  async function hide(ids) {
    setNotice(''); setError('')
    const { data, error: err } = await supabase.from('jobs').update({ is_active: false }).in('id', ids).select('id')
    if (err || !data?.length) { setError(err?.message || 'Nothing changed - are you signed in as an admin?'); return }
    setNotice(`Hidden ${data.length} job(s).`)
    refresh()
  }

  async function hideAllExpired() {
    const ids = stats.expired.map(j => j.id)
    if (!ids.length) return
    if (!window.confirm(`Hide ${ids.length} jobs whose last date has passed? You can show them again from the Jobs tab (filter: Hidden).`)) return
    for (let i = 0; i < ids.length; i += 100) await hide(ids.slice(i, i + 100))
  }

  if (error && !stats) return <Notice kind="error">{error}</Notice>
  if (!stats) return <p style={muted}>Loading dashboard…</p>

  const cats = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1])
  return (
    <div>
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="ok">{notice}</Notice>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '14px' }}>
        {[['Visible jobs', stats.total], ['Hidden jobs', hiddenCount ?? '…'], ['Closing in 7 days', stats.closingSoon.length], ['Expired, still visible', stats.expired.length], ['No deadline found', stats.noDate.length]].map(([k, v]) => (
          <div key={k} style={{ ...card, marginBottom: 0, textAlign: 'center' }}>
            <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--color-ink)', fontFamily: 'var(--font-heading)' }}>{v}</div>
            <div style={muted}>{k}</div>
          </div>
        ))}
      </div>

      <div style={card}>
        <h2 style={h2}>⏳ Expired but still visible</h2>
        <p style={{ ...muted, marginTop: 0 }}>Openings whose last date is before today (India time). Private and update posts are not included.</p>
        {stats.expired.length > 0 && <button style={{ ...btn('danger'), marginBottom: '8px' }} onClick={hideAllExpired}>Hide all {stats.expired.length}</button>}
        <JobList jobs={stats.expired} onEdit={onEdit} onHide={hide} />
      </div>

      <div style={card}>
        <h2 style={h2}>⚡ Closing in the next 7 days</h2>
        <JobList jobs={stats.closingSoon} onEdit={onEdit} />
      </div>

      <div style={card}>
        <h2 style={h2}>❓ No readable last date</h2>
        <p style={{ ...muted, marginTop: 0 }}>These show text like "Soon" or nothing. Add a real date with Edit when it is announced.</p>
        <JobList jobs={stats.noDate} onEdit={onEdit} />
      </div>

      <div style={card}>
        <h2 style={h2}>📊 Visible jobs by category</h2>
        {cats.map(([c, n]) => <div key={c} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '4px 0', borderTop: '1px solid var(--color-border)' }}><span>{c}</span><b>{n}</b></div>)}
      </div>
    </div>
  )
}