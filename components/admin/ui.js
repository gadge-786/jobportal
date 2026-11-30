// Small shared style bits for the admin panel (inline styles + the site's CSS variables).
export const card = { background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '16px', marginBottom: '14px' }
export const h2 = { margin: '0 0 12px', fontSize: '16px', fontWeight: 700, color: 'var(--color-ink)', fontFamily: 'var(--font-heading)' }
export const input = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', border: '1px solid var(--color-border)', borderRadius: '8px', fontSize: '14px', fontFamily: 'var(--font-body)' }
export const label = { display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--color-muted)', margin: '10px 0 4px' }
export const muted = { color: 'var(--color-muted)', fontSize: '13px' }

export function btn(kind = 'ghost') {
  const base = { padding: '7px 13px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', border: '1px solid var(--color-border)', background: 'var(--color-card)', color: 'var(--color-ink)' }
  if (kind === 'primary') return { ...base, background: 'var(--color-ink)', color: 'white', border: '1px solid var(--color-ink)' }
  if (kind === 'danger') return { ...base, color: 'var(--color-danger)', border: '1px solid var(--color-danger)' }
  return base
}

export function Notice({ kind = 'info', children }) {
  const colors = { info: ['#eff6ff', '#1e40af'], ok: ['#dcfce7', '#166534'], error: ['#fef2f2', '#991b1b'] }[kind]
  return <div role={kind === 'error' ? 'alert' : 'status'} style={{ background: colors[0], color: colors[1], borderRadius: '8px', padding: '10px 12px', fontSize: '13px', margin: '10px 0' }}>{children}</div>
}