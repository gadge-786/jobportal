// Field definitions and helpers for the admin panel. Pure functions, no React.

export const CATEGORIES = [
  'government', 'banking', 'dcc-bank', 'railway', 'it-software', 'defence', 'teaching',
  'private', 'wfh', 'entrance-exams', 'admit-cards', 'results', 'answer-keys', 'syllabus',
]
export const UPDATE_CATEGORIES = ['results', 'admit-cards', 'answer-keys', 'syllabus']
export const JOB_TYPES = ['government', 'private', 'wfh', 'internship']

// Columns the admin never edits (managed by triggers / the scraper).
export const HIDDEN_COLUMNS = new Set([
  'id', 'created_at', 'updated_at', 'last_checked_at', 'scraped_snapshot', 'source_url',
])

// Single-line fields shown for every job.
export const BASIC_TEXT = [
  { key: 'title', label: 'Title', required: true },
  { key: 'company', label: 'Company / Organisation', required: true },
  { key: 'location', label: 'Location' },
  { key: 'salary', label: 'Salary' },
  { key: 'last_date', label: 'Last date (text, e.g. 21 November 2026)' },
  { key: 'apply_link', label: 'Apply link' },
  { key: 'notification_pdf', label: 'Notification PDF link' },
  { key: 'admit_card_link', label: 'Admit card link' },
]

// Tables / timeline stored as JSON. Edited as JSON text with a validity check.
export const JSON_FIELDS = [
  { key: 'details_table', label: 'Details table' },
  { key: 'eligibility_table', label: 'Eligibility table' },
  { key: 'vacancy_table', label: 'Vacancy table' },
  { key: 'salary_table', label: 'Salary table' },
  { key: 'exam_pattern_table', label: 'Exam pattern tables' },
  { key: 'how_to_apply_table', label: 'How to apply table' },
  { key: 'timeline', label: 'Timeline' },
]

const LONG_TEXT_FIXED = ['description', 'description_mr']

// Long-text and extra fields that exist as columns on this database (title_mr may not exist, so it is detected).
export function extraTextFields(columns) {
  const cols = new Set(columns || [])
  const out = []
  for (const key of LONG_TEXT_FIXED) if (cols.has(key)) out.push({ key, label: labelOf(key), long: true })
  for (const key of cols) {
    if (key.endsWith('_note')) out.push({ key, label: labelOf(key), long: true })
  }
  if (cols.has('title_mr')) out.push({ key: 'title_mr', label: 'Title (Marathi)', long: false })
  return out
}

function labelOf(key) {
  const s = key.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function jsonFieldsFor(columns) {
  const cols = new Set(columns || [])
  return JSON_FIELDS.filter(f => cols.has(f.key))
}

// '' -> null (empty). Otherwise must be valid JSON that is an object or array.
export function parseJsonField(text) {
  const raw = String(text ?? '').trim()
  if (!raw) return { ok: true, value: null }
  let value
  try { value = JSON.parse(raw) } catch (e) { return { ok: false, error: `Not valid JSON: ${e.message}` } }
  if (value === null) return { ok: true, value: null }
  if (typeof value !== 'object') return { ok: false, error: 'Must be an object { } or a list [ ]' }
  if (!Array.isArray(value) && ('columns' in value || 'rows' in value)) {
    if (!Array.isArray(value.columns) || !Array.isArray(value.rows)) {
      return { ok: false, error: 'A table needs both "columns" and "rows" as lists' }
    }
  }
  return { ok: true, value }
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
// '2026-11-21' -> '21 November 2026' (the style the site already shows)
export function isoToLong(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return ''
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`
}

export function blankJob() {
  return {
    title: '', company: '', category: 'government', job_type: 'government', state: '',
    location: '', salary: '', last_date: '', apply_link: '', notification_pdf: '', admit_card_link: '',
    description: '', is_active: true, is_featured: false,
  }
}

// Turn a job row into form values (everything a string, booleans stay booleans).
export function toFormValues(job, columns) {
  const form = {}
  const keys = new Set(['category', 'job_type', 'state', ...BASIC_TEXT.map(f => f.key), ...extraTextFields(columns).map(f => f.key)])
  for (const k of keys) form[k] = job?.[k] == null ? '' : String(job[k])
  for (const f of jsonFieldsFor(columns)) form[f.key] = job?.[f.key] == null ? '' : JSON.stringify(job[f.key], null, 2)
  form.is_active = job?.is_active !== false
  form.is_featured = !!job?.is_featured
  return form
}

const SINGLE_LINE = new Set([...BASIC_TEXT.map(f => f.key), 'title_mr'])

// Compare the form with the original row. Returns { payload, errors } where payload has only changed fields.
export function buildChanges(original, form, columns, { isNew = false } = {}) {
  const payload = {}
  const errors = {}
  const jsonKeys = new Set(jsonFieldsFor(columns).map(f => f.key))

  for (const [key, raw] of Object.entries(form)) {
    if (key === 'is_active' || key === 'is_featured') {
      const before = key === 'is_active' ? original?.[key] !== false : !!original?.[key]   // missing is_active counts as active
      if (isNew || before !== raw) payload[key] = raw
      continue
    }
    if (jsonKeys.has(key)) {
      const r = parseJsonField(raw)
      if (!r.ok) { errors[key] = r.error; continue }
      const before = original?.[key] ?? null
      if (isNew ? r.value !== null : JSON.stringify(before) !== JSON.stringify(r.value)) payload[key] = r.value
      continue
    }
    const val = SINGLE_LINE.has(key) ? String(raw).trim() : String(raw)
    const before = original?.[key] == null ? '' : String(original[key])
    if (val === before) continue
    if (val === '') {
      if (isNew) continue
      payload[key] = null
    } else payload[key] = val
  }

  if (isNew) {
    if (!String(form.title || '').trim()) errors.title = 'Title is required'
    if (!String(form.company || '').trim()) errors.company = 'Company is required'
    if (!form.category) errors.category = 'Category is required'
  } else {
    if ('title' in payload && payload.title === null) errors.title = 'Title cannot be empty'
    if ('company' in payload && payload.company === null) errors.company = 'Company cannot be empty'
  }
  return { payload, errors }
}