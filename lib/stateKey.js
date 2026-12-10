// One clean state key for every job. The same rules live in the database function canonical_state()
// (sql/supabase_state_cleanup.sql is generated from this file by scripts/gen_state_sql.mjs).
import { STATES } from './states'

export const ALL_INDIA = 'all-india'

// other spellings -> the slug used by the site (lib/states.js)
export const ALIASES = {
  'jammu-kashmir': ['jammu-and-kashmir', 'jammu-&-kashmir', 'jammu-&-kashmir-(union-territory)', 'jammu-and-kashmir-(union-territory)', 'j&k', 'jk'],
  'north-east': ['northeast', 'north-east-india', 'northeastern-states', 'manipur', 'meghalaya', 'tripura', 'nagaland', 'mizoram', 'arunachal-pradesh', 'sikkim'],
  odisha: ['orissa'],
  'tamil-nadu': ['tamilnadu', 'தமிழ்நாடு'],
  uttarakhand: ['uttaranchal'],
  delhi: ['new-delhi', 'nct-of-delhi', 'delhi-ncr'],
  chhattisgarh: ['chattisgarh', 'छत्तीसगढ़'],
}

const clean = (raw) => String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '-')

// every accepted spelling -> slug (includes the Marathi names from lib/states.js, spaces turned into hyphens)
export function aliasMap() {
  const map = {}
  for (const s of STATES) { map[s.slug] = s.slug; map[clean(s.mr)] = s.slug }
  for (const [slug, list] of Object.entries(ALIASES)) for (const a of list) map[clean(a)] = slug
  return map
}
const MAP = aliasMap()

// -> a state slug, or null for "no single state" (all India, several states, overseas, unknown)
export function stateKey(raw) {
  const k = clean(raw)
  return k ? (MAP[k] ?? null) : null
}

// the key used by the Jobs by State box and the /state pages
export const stateBucket = (raw) => stateKey(raw) ?? ALL_INDIA