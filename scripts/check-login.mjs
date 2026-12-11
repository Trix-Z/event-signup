// Checks sign-up, sign-in and the owner-only policies on `reservations`.
// Creates two test users each run: delete them afterwards. Never run against production.
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const password = process.env.CHECK_LOGIN_PASSWORD
if (!password) throw new Error('Set CHECK_LOGIN_PASSWORD to a throwaway password')

async function user(tag) {
  const backend = createClientFromEnv()
  const email = `check-${tag}-${Date.now()}@example.com`
  console.log('test user:', email)
  for (const r of [await backend.auth.signUp.email({ email, password, name: tag }), await backend.auth.signIn.email({ email, password })])
    if (r.error) throw new Error(r.error.message)
  return backend
}

const a = await user('a'), b = await user('b')
const ins = await a.from('reservations').insert({ full_name: 'Check A', guests: 2 }).select()
if (ins.error) throw new Error(`${ins.error.code} ${ins.error.message}`)
try {
  const dup = await a.from('reservations').insert({ full_name: 'Check A again' })
  const own = (await a.from('reservations').select('full_name')).data?.length
  const other = (await b.from('reservations').select('full_name')).data?.length
  const anon = (await createClientFromEnv().from('reservations').select('full_name')).data?.length ?? 0
  const delOther = await b.from('reservations').delete().eq('id', ins.data[0].id).select()
  const stillThere = (await a.from('reservations').select('id')).data?.length
  const ok = own === 1 && other === 0 && anon === 0 && dup.status === 409 && (delOther.data?.length ?? 0) === 0 && stillThere === 1
  console.log({ own, other, anon, duplicateBlocked: dup.status === 409, otherCannotDelete: stillThere === 1 }, ok ? 'OK' : 'FAIL')
  process.exitCode = ok ? 0 : 1
} finally {
  if (ins.data?.[0]) await a.from('reservations').delete().eq('id', ins.data[0].id)
}
