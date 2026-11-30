import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildParentCredentialsEmail, generateTempPassword, isValidEmail, maskEmail, normalizeEmail, normalizePhone,
  provisionParentAccount, type ParentAccountDeps,
} from '../lib/parent-auto-account'

function fakeDeps(overrides: Partial<ParentAccountDeps> = {}) {
  const calls: Record<string, unknown[][]> = {}
  const rec = (name: string) => (...args: unknown[]) => { (calls[name] ||= []).push(args) }
  const deps: ParentAccountDeps = {
    createAuthUser: async (input) => { rec('createAuthUser')(input); return { userId: 'parent-1' } },
    deleteAuthUser: async (id) => { rec('deleteAuthUser')(id) },
    createIdentity: async (input) => { rec('createIdentity')(input) },
    setPhone: async (id, phone) => { rec('setPhone')(id, phone) },
    upsertParentProfile: async (id) => { rec('upsertParentProfile')(id) },
    linkChild: async (p, c) => { rec('linkChild')(p, c) },
    notifyStudent: async (...a) => { rec('notifyStudent')(...a) },
    sendEmail: async (input) => { rec('sendEmail')(input); return true },
    ...overrides,
  }
  return { deps, calls }
}

const base = { studentId: 'stu-1', studentName: 'Ece Yılmaz', studentEmail: 'ece@mail.com', parentEmail: 'Veli@Mail.com ', parentPhone: '0532 111 22 33' }

test('geçici şifre: uzunluk, karakter kümesi, her türden en az bir karakter, tekrarsız', () => {
  const seen = new Set<string>()
  for (let i = 0; i < 200; i++) {
    const p = generateTempPassword()
    assert.equal(p.length, 12)
    assert.match(p, /^[A-HJ-NP-Za-hj-np-z2-9]+$/, 'karışabilecek karakterler yok')
    assert.match(p, /[A-Z]/); assert.match(p, /[a-z]/); assert.match(p, /\d/)
    seen.add(p)
  }
  assert.ok(seen.size > 195, 'şifreler rastgele')
})

test('e-posta ve telefon normalleştirme', () => {
  assert.equal(normalizeEmail(' Veli@Mail.COM '), 'veli@mail.com')
  assert.equal(isValidEmail('veli@mail.com'), true)
  for (const bad of ['', 'veli', 'veli@', '@mail.com', 'a b@mail.com', 'veli@mail']) assert.equal(isValidEmail(bad), false, bad)
  assert.equal(normalizePhone('0532 111 22 33'), '05321112233')
  assert.equal(normalizePhone('+90 532 111 22 33'), '05321112233')
  assert.equal(normalizePhone('123'), '')
  assert.equal(maskEmail('veli@mail.com'), 'v***@mail.com')
})

test('yeni veli: hesap, kimlik, telefon, profil, bağlantı oluşur; şifre yalnızca velinin e-postasına gider', async () => {
  const { deps, calls } = fakeDeps()
  const result = await provisionParentAccount(deps, base)
  assert.deepEqual(result, { status: 'created', emailSent: true })
  const created = calls.createAuthUser[0][0] as { email: string; password: string }
  assert.equal(created.email, 'veli@mail.com')
  assert.equal(created.password.length, 12)
  assert.deepEqual(calls.createIdentity[0][0], { userId: 'parent-1', fullName: 'Ece Yılmaz Velisi', email: 'veli@mail.com' })
  assert.deepEqual(calls.setPhone[0], ['parent-1', '05321112233'])
  assert.deepEqual(calls.linkChild[0], ['parent-1', 'stu-1'])
  const mail = calls.sendEmail[0][0] as { to: string; html: string }
  assert.equal(mail.to, 'veli@mail.com')
  assert.ok(mail.html.includes(created.password), 'e-posta geçici şifreyi içerir')
  assert.equal(calls.notifyStudent[0][1], 'v***@mail.com')
  assert.equal(calls.notifyStudent[0][2], true)
  assert.equal(calls.deleteAuthUser, undefined)
})

test('telefon yoksa veya geçersizse telefon yazılmaz', async () => {
  const { deps, calls } = fakeDeps()
  await provisionParentAccount(deps, { ...base, parentPhone: 'abc' })
  assert.equal(calls.setPhone, undefined)
})

test('e-posta zaten kayıtlı: hesaba/şifreye/bağlantıya dokunulmaz, yalnızca bilgilendirme gider', async () => {
  const { deps, calls } = fakeDeps({ createAuthUser: async () => ({ error: 'already_registered' }) })
  const result = await provisionParentAccount(deps, base)
  assert.deepEqual(result, { status: 'existing_notified', emailSent: true })
  assert.equal(calls.createIdentity, undefined)
  assert.equal(calls.linkChild, undefined)
  const mail = calls.sendEmail[0][0] as { html: string }
  assert.ok(!/şifre:?\s*<\/div><div/i.test(mail.html) && !mail.html.includes('Geçici şifre'), 'bilgilendirme e-postasında şifre yok')
  assert.equal(calls.notifyStudent[0][2], false)
})

test('geçersiz veya öğrencinin kendi e-postası: hiçbir şey oluşturulmaz', async () => {
  const a = fakeDeps(); const b = fakeDeps()
  assert.equal((await provisionParentAccount(a.deps, { ...base, parentEmail: 'bozuk' })).status, 'skipped_invalid_email')
  assert.equal((await provisionParentAccount(b.deps, { ...base, parentEmail: 'ECE@mail.com' })).status, 'skipped_same_email')
  assert.equal(a.calls.createAuthUser, undefined); assert.equal(b.calls.createAuthUser, undefined)
})

test('yarım kalan kurulum geri alınır (auth kullanıcısı silinir, e-posta gönderilmez)', async () => {
  const { deps, calls } = fakeDeps({ linkChild: async () => { throw new Error('link') } })
  const result = await provisionParentAccount(deps, base)
  assert.deepEqual(result, { status: 'failed', emailSent: false })
  assert.deepEqual(calls.deleteAuthUser[0], ['parent-1'])
  assert.equal(calls.sendEmail, undefined)
})

test('e-posta gönderimi başarısız olsa da hesap kalır ve durum created', async () => {
  const { deps } = fakeDeps({ sendEmail: async () => false })
  assert.deepEqual(await provisionParentAccount(deps, base), { status: 'created', emailSent: false })
})

test('e-posta içeriği HTML kaçışlıdır', () => {
  const { html } = buildParentCredentialsEmail({ studentName: '<b>Ece</b>', email: 'a@b.com', password: 'Ab3<x>', loginUrl: 'https://pratium.com/login/parent' })
  assert.ok(!html.includes('<b>Ece</b>'))
  assert.ok(html.includes('&lt;b&gt;Ece&lt;/b&gt;'))
  assert.ok(html.includes('Ab3&lt;x&gt;'))
})
