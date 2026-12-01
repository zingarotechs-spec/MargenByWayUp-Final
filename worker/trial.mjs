const trialEncoder = new TextEncoder()
const trialLeaseMs = 120_000

function canonicalTrialIp(header) {
  const ip = header?.trim()
  if (!ip || !/^[0-9a-f:.]+$/i.test(ip)) return null
  try {
    if (ip.includes(':')) {
      const canonical = new URL('http://[' + ip + ']/').hostname.slice(1, -1)
      const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(canonical)
      if (!mapped) return canonical
      const high = Number.parseInt(mapped[1], 16)
      const low = Number.parseInt(mapped[2], 16)
      return [high >> 8, high & 255, low >> 8, low & 255].join('.')
    }
    const parts = ip.split('.')
    if (parts.length !== 4 || !parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255)) return null
    return parts.map(Number).join('.')
  } catch {
    return null
  }
}

async function trialKeys(request, env) {
  const account = request.headers.get('oai-authenticated-user-id')
  const ip = canonicalTrialIp(request.headers.get('CF-Connecting-IP'))
  if (!account || !ip || !env.DB || !env.AI_TRIAL_HASH_SECRET) return null

  const secret = await crypto.subtle.importKey(
    'raw', trialEncoder.encode(env.AI_TRIAL_HASH_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const hash = async value => {
    const bytes = await crypto.subtle.sign('HMAC', secret, trialEncoder.encode(value))
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  return Promise.all([hash('account:' + account), hash('ip:' + ip)])
}

async function trialState(db, keys, now) {
  const row = await db.prepare(
    'SELECT MAX(used_at) AS used_at, COUNT(*) AS claims FROM ai_trial_claims ' +
    'WHERE (account_key = ? OR ip_key = ?) AND (used_at IS NOT NULL OR reserved_until > ?)',
  ).bind(...keys, now).first()
  if (row?.used_at != null) return 'used'
  return row?.claims ? 'pending' : 'available'
}

export async function getAiTrialState(request, env) {
  const keys = await trialKeys(request, env)
  if (!keys) return 'unavailable'
  return trialState(env.DB, keys, Date.now())
}

export async function reserveAiTrial(request, env) {
  const keys = await trialKeys(request, env)
  if (!keys) return { state: 'unavailable' }

  const now = Date.now()
  const id = crypto.randomUUID()
  const [, insert] = await env.DB.batch([
    env.DB.prepare(
      'DELETE FROM ai_trial_claims WHERE used_at IS NULL AND reserved_until <= ?',
    ).bind(now),
    env.DB.prepare(
      'INSERT INTO ai_trial_claims (account_key, ip_key, claim_id, reserved_until) VALUES (?, ?, ?, ?) ' +
      'ON CONFLICT DO NOTHING',
    ).bind(...keys, id, now + trialLeaseMs),
  ])
  if (!insert.meta.changes) return { state: await trialState(env.DB, keys, now) }
  return { state: 'reserved', id }
}

export async function finishAiTrial(db, id, used) {
  if (used) {
    const update = await db.prepare(
      'UPDATE ai_trial_claims SET used_at = ?, reserved_until = NULL WHERE claim_id = ? AND used_at IS NULL',
    ).bind(Date.now(), id).run()
    if (update.meta.changes !== 1) throw new Error('No se pudo confirmar la miniprueba.')
    return
  }
  await db.prepare('DELETE FROM ai_trial_claims WHERE claim_id = ? AND used_at IS NULL').bind(id).run()
}
