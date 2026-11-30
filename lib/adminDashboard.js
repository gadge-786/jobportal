// Numbers for the admin dashboard. Pure functions, no React.
import { toISO } from './lastDateToday'
import { UPDATE_CATEGORIES } from './adminJobFields'

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// jobs: ACTIVE rows with at least id, title, category, job_type, last_date. today: 'YYYY-MM-DD' (IST).
export function summarize(jobs, today, soonDays = 7) {
  const byCategory = {}
  const closingSoon = [], expired = [], noDate = []
  const limit = addDays(today, soonDays)
  for (const j of jobs) {
    byCategory[j.category || 'none'] = (byCategory[j.category || 'none'] || 0) + 1
    if (UPDATE_CATEGORIES.includes(j.category) || j.category === 'private' || j.job_type === 'private') continue   // no deadline to track
    const iso = toISO(j.last_date)
    if (!iso) noDate.push(j)
    else if (iso < today) expired.push({ ...j, iso })
    else if (iso <= limit) closingSoon.push({ ...j, iso })
  }
  closingSoon.sort((a, b) => a.iso.localeCompare(b.iso))
  expired.sort((a, b) => b.iso.localeCompare(a.iso))
  return { total: jobs.length, byCategory, closingSoon, expired, noDate }
}