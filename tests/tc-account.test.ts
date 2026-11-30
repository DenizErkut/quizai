import test from 'node:test'
import assert from 'node:assert/strict'
import { INTERNAL_EMAIL_DOMAIN, isInternalEmail, makeInternalEmail, validateTcRegistration } from '../lib/tc-account'

const VALID_TC = '10000000146' // sağlama basamakları geçerli test numarası
const ok = { nationalId: VALID_TC, password: 'sifre123', age: 12, parentEmail: 'Veli@Mail.com' }

test('dahili e-posta T.C. içermez, tanınır; gerçek adresler dahili sayılmaz', () => {
  const email = makeInternalEmail('abc-123')
  assert.equal(email, `tc-abc-123@${INTERNAL_EMAIL_DOMAIN}`)
  assert.ok(!email.includes(VALID_TC))
  assert.equal(isInternalEmail(email), true)
  assert.equal(isInternalEmail(email.toUpperCase()), true)
  assert.equal(isInternalEmail('veli@mail.com'), false)
  assert.equal(isInternalEmail(null), false)
})

test('geçerli e-postasız kayıt: normalleştirilmiş değerler döner', () => {
  const r = validateTcRegistration(ok)
  assert.ok(!('error' in r))
  if (!('error' in r)) { assert.equal(r.nationalId, VALID_TC); assert.equal(r.parentEmail, 'veli@mail.com'); assert.equal(r.age, 12) }
})

test('geçersiz T.C., kısa şifre, 18+ yaş ve eksik/geçersiz veli e-postası reddedilir', () => {
  const err = (patch: object) => { const r = validateTcRegistration({ ...ok, ...patch }); return 'error' in r ? r.error : 'ok' }
  assert.equal(err({ nationalId: '12345678901' }), 'invalid_tc')
  assert.equal(err({ nationalId: '' }), 'invalid_tc')
  assert.equal(err({ password: '123' }), 'weak_password')
  assert.equal(err({ password: undefined }), 'weak_password')
  assert.equal(err({ age: 18 }), 'invalid_age')
  assert.equal(err({ age: 4 }), 'invalid_age')
  assert.equal(err({ age: '' }), 'invalid_age')
  assert.equal(err({ parentEmail: '' }), 'parent_email_required')
  assert.equal(err({ parentEmail: 'bozuk' }), 'parent_email_required')
  assert.equal(err({ age: '15' }), 'ok')
})
