'use client'
import { useState } from 'react'
import Link from 'next/link'
import { supabase } from '../../lib/supabase'
import { STATES } from '../../lib/states'
import {
  CATEGORIES, JOB_TYPES, BASIC_TEXT, extraTextFields, jsonFieldsFor,
  toFormValues, blankJob, buildChanges, isoToLong,
} from '../../lib/adminJobFields'
import { card, h2, input, label, btn, Notice, muted } from './ui'

// job = existing row to edit, or null to create a new job.
export default function AdminJobForm({ job, columns, onSaved, onCancel }) {
  const isNew = !job
  const [form, setForm] = useState(() => (isNew ? blankJob() : toFormValues(job, columns)))
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)

  const extras = extraTextFields(columns)
  const jsonFields = jsonFieldsFor(columns)
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }))

  async function save() {
    setMessage(null)
    const { payload, errors: errs } = buildChanges(job, form, columns, { isNew })
    setErrors(errs)
    if (Object.keys(errs).length) { setMessage({ kind: 'error', text: 'Fix the highlighted fields first.' }); return }
    if (!isNew && Object.keys(payload).length === 0) { setMessage({ kind: 'info', text: 'Nothing changed.' }); return }

    setSaving(true)
    let res
    if (isNew) res = await supabase.from('jobs').insert(payload).select().single()
    else res = await supabase.from('jobs').update(payload).eq('id', job.id).select()
    setSaving(false)

    if (res.error) { setMessage({ kind: 'error', text: `Could not save: ${res.error.message}` }); return }
    const saved = isNew ? res.data : res.data?.[0]
    if (!saved) { setMessage({ kind: 'error', text: 'Nothing was saved. Your account may not be an admin, or the job no longer exists.' }); return }
    setMessage({ kind: 'ok', text: isNew ? 'Job created.' : `Saved (${Object.keys(payload).join(', ')}).` })
    if (isNew) setForm(blankJob())
    onSaved?.(saved)
  }

  const errText = key => errors[key] && <div style={{ color: 'var(--color-danger)', fontSize: '12px', marginTop: '3px' }}>{errors[key]}</div>

  return (
    <div style={card}>
      <h2 style={h2}>{isNew ? '➕ Add a new job' : `✏️ Edit job`}</h2>
      {!isNew && <p style={{ ...muted, marginTop: 0 }}>
        <Link href={`/jobs/${job.id}`} target="_blank" style={{ color: 'var(--color-ink)' }}>Open this job page ↗</Link>
      </p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0 14px' }}>
        <div>
          <label style={label}>Category</label>
          <select style={input} value={form.category} onChange={e => set('category', e.target.value)}>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          {errText('category')}
        </div>
        <div>
          <label style={label}>Job type</label>
          <input style={input} list="admin-job-types" value={form.job_type} onChange={e => set('job_type', e.target.value)} />
          <datalist id="admin-job-types">{JOB_TYPES.map(t => <option key={t} value={t} />)}</datalist>
        </div>
        <div>
          <label style={label}>State</label>
          <select style={input} value={form.state} onChange={e => set('state', e.target.value)}>
            <option value="">(automatic / All India)</option>
            {STATES.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </div>
      </div>

      {BASIC_TEXT.filter(f => f.key in form || isNew).map(f => (
        <div key={f.key}>
          <label style={label}>{f.label}{f.required ? ' *' : ''}</label>
          <input style={{ ...input, borderColor: errors[f.key] ? 'var(--color-danger)' : undefined }} value={form[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
          {errText(f.key)}
          {f.key === 'last_date' && (
            <span style={{ ...muted, fontSize: '12px' }}>
              Pick a date to fill it in:{' '}
              <input type="date" aria-label="Pick last date" style={{ ...input, width: 'auto', padding: '4px 8px' }}
                onChange={e => e.target.value && set('last_date', isoToLong(e.target.value))} />
            </span>
          )}
        </div>
      ))}

      {extras.map(f => (
        <div key={f.key}>
          <label style={label}>{f.label}</label>
          {f.long
            ? <textarea style={{ ...input, minHeight: '120px', fontFamily: 'var(--font-body)' }} value={form[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
            : <input style={input} value={form[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />}
        </div>
      ))}

      {jsonFields.length > 0 && <h3 style={{ ...h2, fontSize: '14px', marginTop: '20px' }}>Tables (JSON)</h3>}
      {jsonFields.map(f => (
        <div key={f.key}>
          <label style={label}>{f.label} — leave empty for none</label>
          <textarea spellCheck={false} style={{ ...input, minHeight: '110px', fontFamily: 'monospace', fontSize: '12.5px', borderColor: errors[f.key] ? 'var(--color-danger)' : undefined }}
            value={form[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
          {errText(f.key)}
        </div>
      ))}

      <div style={{ display: 'flex', gap: '18px', margin: '14px 0 4px', flexWrap: 'wrap' }}>
        <label style={{ fontSize: '13px', fontWeight: 600 }}>
          <input type="checkbox" checked={!!form.is_active} onChange={e => set('is_active', e.target.checked)} /> Visible on the site (active)
        </label>
        <label style={{ fontSize: '13px', fontWeight: 600 }}>
          <input type="checkbox" checked={!!form.is_featured} onChange={e => set('is_featured', e.target.checked)} /> Featured
        </label>
      </div>

      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
        <button style={btn('primary')} onClick={save} disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create job' : 'Save changes'}</button>
        {onCancel && <button style={btn()} onClick={onCancel}>{isNew ? 'Clear' : 'Back to list'}</button>}
      </div>
    </div>
  )
}