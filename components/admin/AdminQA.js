'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { card, h2, input, btn, Notice, muted } from './ui'

const PAGE = 20

export default function AdminQA() {
  const [filter, setFilter] = useState('unanswered')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState(null)
  const [titles, setTitles] = useState({})
  const [drafts, setDrafts] = useState({})
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setError('')
    let q = supabase.from('job_questions').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    if (filter === 'unanswered') q = q.or('answer.is.null,answer.eq.')
    if (filter === 'answered') q = q.not('answer', 'is', null).neq('answer', '')
    const { data, count, error: err } = await q
    if (err) { setError(err.message); setRows([]); return }
    setRows(data || [])
    setTotal(count || 0)
    const ids = [...new Set((data || []).map(r => r.job_id).filter(Boolean))]
    if (ids.length) {
      const { data: jobs } = await supabase.from('jobs').select('id, title').in('id', ids)
      setTitles(Object.fromEntries((jobs || []).map(j => [j.id, j.title])))
    }
  }, [filter, page])

  useEffect(() => { load() }, [load])

  async function saveAnswer(row) {
    setNotice(''); setError('')
    const text = (drafts[row.id] ?? row.answer ?? '').trim()
    const { data, error: err } = await supabase.from('job_questions').update({ answer: text || null }).eq('id', row.id).select()
    if (err || !data?.length) { setError(err?.message || 'Nothing saved - are you signed in as an admin?'); return }
    setNotice('Answer saved.')
    setRows(r => r.map(x => (x.id === row.id ? data[0] : x)))
  }

  async function remove(row) {
    if (!window.confirm('Delete this question permanently?')) return
    setNotice(''); setError('')
    const { data, error: err } = await supabase.from('job_questions').delete().eq('id', row.id).select()
    if (err || !data?.length) { setError(err?.message || 'Nothing deleted - are you signed in as an admin?'); return }
    setRows(r => r.filter(x => x.id !== row.id))
    setTotal(t => t - 1)
    setNotice('Question deleted.')
  }

  const pages = Math.max(1, Math.ceil(total / PAGE))
  return (
    <div style={card}>
      <h2 style={h2}>💬 Questions &amp; answers</h2>
      <select style={{ ...input, width: 'auto', marginBottom: '10px' }} value={filter} onChange={e => { setPage(0); setFilter(e.target.value) }} aria-label="Filter">
        <option value="unanswered">Waiting for an answer</option><option value="answered">Answered</option><option value="all">All</option>
      </select>
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="ok">{notice}</Notice>}
      {rows === null ? <p style={muted}>Loading…</p> : rows.length === 0 ? <p style={muted}>No questions here.</p> : rows.map(r => (
        <div key={r.id} style={{ borderTop: '1px solid var(--color-border)', padding: '12px 0' }}>
          <div style={muted}>
            {r.asker_name || 'Anonymous'} · {new Date(r.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·{' '}
            <Link href={`/jobs/${r.job_id}`} target="_blank" style={{ color: 'var(--color-ink)' }}>{titles[r.job_id] || 'job'} ↗</Link>
          </div>
          <p style={{ margin: '6px 0', fontSize: '14px', whiteSpace: 'pre-wrap' }}>{r.question}</p>
          <textarea style={{ ...input, minHeight: '70px' }} placeholder="Write an answer…" value={drafts[r.id] ?? r.answer ?? ''} onChange={e => setDrafts(d => ({ ...d, [r.id]: e.target.value }))} />
          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
            <button style={btn('primary')} onClick={() => saveAnswer(r)}>Save answer</button>
            <button style={btn('danger')} onClick={() => remove(r)}>Delete</button>
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '10px' }}>
        <button style={btn()} disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
        <span style={muted}>Page {page + 1} of {pages} · {total} questions</span>
        <button style={btn()} disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
      </div>
    </div>
  )
}