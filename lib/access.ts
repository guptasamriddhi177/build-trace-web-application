import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE_PREFIX = 'trace_unlock_'
const UNLOCK_TTL_SECONDS = 60 * 60 * 12

function sign(investigationId: string, codeHash: string, userId: string) {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error('Server is missing BETTER_AUTH_SECRET')
  return createHmac('sha256', secret)
    .update(`${investigationId}:${userId}:${codeHash}`)
    .digest('base64url')
}

export async function isUnlocked(investigationId: string, codeHash: string | null, userId: string) {
  if (!codeHash) return true
  const store = await cookies()
  const value = store.get(`${COOKIE_PREFIX}${investigationId}`)?.value
  if (!value) return false
  const expected = sign(investigationId, codeHash, userId)
  const a = Buffer.from(value)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function grantUnlock(investigationId: string, codeHash: string, userId: string) {
  const store = await cookies()
  store.set(`${COOKIE_PREFIX}${investigationId}`, sign(investigationId, codeHash, userId), {
    httpOnly: true,
    secure: true,
    sameSite: process.env.NODE_ENV === 'development' ? 'none' : 'lax',
    path: '/',
    maxAge: UNLOCK_TTL_SECONDS,
  })
}

export async function revokeUnlock(investigationId: string) {
  const store = await cookies()
  store.delete(`${COOKIE_PREFIX}${investigationId}`)
}
