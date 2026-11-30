import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildParentCredentialsEmail, buildParentLinkedEmail, generateTempPassword, isValidEmail, maskEmail, normalizeEmail, normalizePhone,
  provisionParentAccount, type ParentAccountDeps,
} from '../lib/parent-auto-account'

function fakeDeps(overrides: Partial<ParentAccountDeps> = {}) {
  const calls: Record<string, unknown[][]> = {}
  const rec = (name: string) => (...args: unknown[]) => { (calls[name] ||= []).push(args) }
  const deps: ParentAccountDeps = {
    findParentByEmail: async (email) => { rec('findParentByEmail')(email); return null },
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
  assert.equal(calls.notifyStudent[0][2], 'created')
  assert.equal(calls.deleteAuthUser, undefined)
})

test('telefon yoksa veya geçersizse telefon yazılmaz', async () => {
  const { deps, calls } = fakeDeps()
  await provisionParentAccount(deps, { ...base, parentPhone: 'abc' })
  assert.equal(calls.setPhone, undefined)
})

test('e-posta veli olmayan bir hesaba ait: hesaba/şifreye/bağlantıya dokunulmaz, yalnızca bilgilendirme gider', async () => {
  const { deps, calls } = fakeDeps({ createAuthUser: async () => ({ error: 'already_registered' }) })
  const result = await provisionParentAccount(deps, base)
  assert.deepEqual(result, { status: 'existing_notified', emailSent: true })
  assert.equal(calls.createIdentity, undefined)
  assert.equal(calls.linkChild, undefined)
  const mail = calls.sendEmail[0][0] as { html: string }
  assert.ok(!/şifre:?\s*<\/div><div/i.test(mail.html) && !mail.html.includes('Geçici şifre'), 'bilgilendirme e-postasında şifre yok')
  assert.equal(calls.notifyStudent[0][2], 'existing')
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

test('e-posta mevcut bir veli hesabına aitse: çocuk otomatik bağlanır, şifre/hesap değişmez, veli ve öğrenci bilgilendirilir', async () => {
  const { deps, calls } = fakeDeps({ findParentByEmail: async () => 'parent-existing' })
  const result = await provisionParentAccount(deps, base)
  assert.deepEqual(result, { status: 'linked_existing', emailSent: true })
  assert.deepEqual(calls.linkChild[0], ['parent-existing', 'stu-1'])
  assert.equal(calls.createAuthUser, undefined, 'yeni hesap açılmaz')
  assert.equal(calls.createIdentity, undefined)
  const mail = calls.sendEmail[0][0] as { to: string; html: string }
  assert.equal(mail.to, 'veli@mail.com')
  assert.ok(!mail.html.includes('Geçici şifre'), 'şifre gönderilmez')
  assert.equal(calls.notifyStudent[0][2], 'linked')
})

test('mevcut veliye bağlama başarısız olursa failed döner ve e-posta gitmez', async () => {
  const { deps, calls } = fakeDeps({ findParentByEmail: async () => 'parent-existing', linkChild: async () => { throw new Error('x') } })
  assert.deepEqual(await provisionParentAccount(deps, base), { status: 'failed', emailSent: false })
  assert.equal(calls.sendEmail, undefined)
})

test('bağlandı e-postası HTML kaçışlıdır', () => {
  const { html } = buildParentLinkedEmail({ studentName: '<i>Ece</i>', loginUrl: 'https://pratium.com/login/parent' })
  assert.ok(!html.includes('<i>Ece</i>'))
})

import { linkStudentsToParent } from '../lib/parent-auto-account'

test('veli kaydolunca e-postasını veli olarak girmiş öğrenciler otomatik bağlanır (tek hata diğerlerini engellemez)', async () => {
  const linked: string[] = []; const notified: string[] = []
  const count = await linkStudentsToParent({
    findStudentsByParentEmail: async (email) => { assert.equal(email, 'veli@mail.com'); return ['s1', 's2', 's3', 'parent-1'] },
    linkChild: async (_p, c) => { if (c === 's2') throw new Error('x'); linked.push(c) },
    notifyStudent: async (id, masked, kind) => { notified.push(`${id}:${masked}:${kind}`) },
  }, { parentId: 'parent-1', parentEmail: ' Veli@Mail.com ' })
  assert.equal(count, 2)
  assert.deepEqual(linked, ['s1', 's3'], 'kendisi ve hatalı öğrenci atlanır')
  assert.deepEqual(notified, ['s1:v***@mail.com:linked', 's3:v***@mail.com:linked'])
})

test('geçersiz veli e-postasıyla hiçbir öğrenci aranmaz/bağlanmaz', async () => {
  let called = false
  const count = await linkStudentsToParent({ findStudentsByParentEmail: async () => { called = true; return ['s1'] }, linkChild: async () => {}, notifyStudent: async () => {} }, { parentId: 'p', parentEmail: 'bozuk' })
  assert.equal(count, 0); assert.equal(called, false)
})
