// Öğrenci kaydında girilen veli e-postasına otomatik veli hesabı açma.
// - Yeni e-posta: sistem rastgele geçici şifre üretir, veli hesabı + kimlik + profil + öğrenci bağlantısı oluşturulur,
//   giriş bilgileri YALNIZCA o e-posta adresine gönderilir. İlk girişte şifre değişimi istenir (user_metadata.must_change_password).
// - E-posta zaten bir VELİ hesabına aitse: şifreye dokunulmadan çocuk o hesaba otomatik bağlanır, veli e-postayla bilgilendirilir.
// - E-posta veli olmayan bir hesaba (öğrenci/öğretmen/kurum) aitse: hesap/şifre/bağlantı DEĞİŞTİRİLMEZ; yalnızca bilgilendirme gider.
// Bağımlılıklar dışarıdan verilir: akış veritabanı olmadan test edilebilir.
import { randomInt } from 'node:crypto'

export type ParentAccountStatus = 'created' | 'linked_existing' | 'existing_notified' | 'skipped_invalid_email' | 'skipped_same_email' | 'failed'

export interface ParentAccountDeps {
  /** E-postası kayıtlı VELİ hesabının kullanıcı kimliği (yoksa null). */
  findParentByEmail: (email: string) => Promise<string | null>
  createAuthUser: (input: { email: string; password: string }) => Promise<{ userId: string } | { error: 'already_registered' | 'failed' }>
  deleteAuthUser: (userId: string) => Promise<void>
  createIdentity: (input: { userId: string; fullName: string; email: string }) => Promise<void>
  setPhone: (userId: string, phone: string) => Promise<void>
  upsertParentProfile: (userId: string) => Promise<void>
  linkChild: (parentId: string, childId: string) => Promise<void>
  notifyStudent: (studentId: string, maskedEmail: string, kind: 'created' | 'linked' | 'existing') => Promise<void>
  sendEmail: (input: { to: string; subject: string; html: string }) => Promise<boolean>
}

export interface ParentAccountInput {
  studentId: string
  studentName: string
  studentEmail?: string | null
  parentEmail: unknown
  parentPhone?: unknown
  loginUrl?: string
}

export interface ParentAccountResult { status: ParentAccountStatus; emailSent: boolean }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value)
}

/** 05xx / +90 5xx biçimlerini sadeleştirir; geçerli görünmüyorsa boş döner. */
export function normalizePhone(value: unknown): string {
  if (typeof value !== 'string') return ''
  const digits = value.replace(/[^\d+]/g, '')
  const plain = digits.replace(/^\+?90/, '').replace(/^0/, '')
  return /^5\d{9}$/.test(plain) ? `0${plain}` : ''
}

/** Karışabilecek karakterler (0/O, 1/l/I) yok; en az bir büyük, küçük harf ve rakam içerir. Kriptografik rastgelelik. */
export function generateTempPassword(length = 12): string {
  const upper = 'ABCDEFGHJKMNPQRSTUVWXYZ'
  const lower = 'abcdefghjkmnpqrstuvwxyz'
  const digits = '23456789'
  const all = upper + lower + digits
  const chars = [upper[randomInt(upper.length)], lower[randomInt(lower.length)], digits[randomInt(digits.length)]]
  while (chars.length < length) chars.push(all[randomInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
  return chars.join('')
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!domain) return '***'
  return `${local.slice(0, 1)}***@${domain}`
}

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const shell = (title: string, body: string) => `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#24314b">
  <h2 style="color:#6554c0;margin:0 0 16px">${esc(title)}</h2>${body}
  <p style="color:#647089;font-size:12px;margin-top:28px;border-top:1px solid #e3e8f1;padding-top:12px">Bu e-postayı beklemiyorsanız dikkate almayabilirsiniz. Sorularınız için info@pratium.com.tr adresine yazabilirsiniz. — Pratium</p></div>`

export function buildParentCredentialsEmail(input: { studentName: string; email: string; password: string; loginUrl: string }) {
  const subject = 'Pratium veli hesabınız oluşturuldu'
  const html = shell('Pratium veli hesabınız hazır', `
  <p><strong>${esc(input.studentName)}</strong>, Pratium'a kaydolurken sizi veli olarak belirtti. Çocuğunuzun gelişimini takip edebilmeniz için veli hesabınız açıldı ve çocuğunuzla eşleştirildi.</p>
  <div style="background:#f0edfc;border-radius:12px;padding:16px;margin:16px 0">
    <div style="font-size:13px;color:#647089">E-posta</div><div style="font-weight:700;margin-bottom:10px">${esc(input.email)}</div>
    <div style="font-size:13px;color:#647089">Geçici şifre</div><div style="font-weight:700;font-size:20px;letter-spacing:1px;font-family:monospace">${esc(input.password)}</div>
  </div>
  <p><a href="${esc(input.loginUrl)}" style="display:inline-block;background:#6554c0;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Veli paneline giriş yap</a></p>
  <p style="font-size:13px;color:#647089">Güvenliğiniz için ilk girişte bu şifreyi değiştirmeniz istenecek. Çocuğunuzu veli panelinizden istediğiniz zaman listenizden kaldırabilirsiniz.</p>`)
  return { subject, html }
}

export function buildParentLinkedEmail(input: { studentName: string; loginUrl: string }) {
  const subject = 'Pratium: çocuğunuz hesabınıza bağlandı'
  const html = shell('Çocuğunuz hesabınıza bağlandı', `
  <p><strong>${esc(input.studentName)}</strong>, Pratium'a kaydolurken e-posta adresinizi veli olarak girdi ve mevcut veli hesabınıza otomatik olarak bağlandı. Hesabınızın şifresi değişmedi.</p>
  <p>Veli panelinizden gelişimini takip edebilirsiniz. Bu bağlantıyı istemiyorsanız panelden listenizden kaldırabilirsiniz.</p>
  <p><a href="${esc(input.loginUrl)}" style="display:inline-block;background:#6554c0;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Veli paneline giriş yap</a></p>`)
  return { subject, html }
}

export function buildParentExistingAccountEmail(input: { studentName: string; loginUrl: string }) {
  const subject = 'Pratium: çocuğunuz sizi veli olarak belirtti'
  const html = shell('Veli olarak belirtildiniz', `
  <p><strong>${esc(input.studentName)}</strong>, Pratium'a kaydolurken e-posta adresinizi veli olarak girdi. Bu adresle zaten bir Pratium hesabı olduğu için hesabınızda hiçbir değişiklik yapılmadı.</p>
  <p>Çocuğunuzu takip etmek isterseniz hesabınıza girip <strong>Veli Paneli → Çocuk ekle</strong> bölümünden çocuğunuzun veli kodunu girebilirsiniz.</p>
  <p><a href="${esc(input.loginUrl)}" style="display:inline-block;background:#6554c0;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Giriş yap</a></p>`)
  return { subject, html }
}

export interface LinkStudentsDeps {
  findStudentsByParentEmail: (email: string) => Promise<string[]>
  linkChild: (parentId: string, childId: string) => Promise<void>
  notifyStudent: (studentId: string, maskedEmail: string, kind: 'created' | 'linked' | 'existing') => Promise<void>
}

/**
 * Veli kayıt olduğunda (e-postası doğrulanmış): kaydında bu e-postayı veli olarak girmiş TÜM öğrencileri bu veli hesabına bağlar.
 * Zaten bağlı olanlar sorun çıkarmaz (idempotent). Döner: bağlanan öğrenci sayısı.
 */
export async function linkStudentsToParent(deps: LinkStudentsDeps, input: { parentId: string; parentEmail: unknown }): Promise<number> {
  const email = normalizeEmail(input.parentEmail)
  if (!isValidEmail(email)) return 0
  let linked = 0
  for (const studentId of (await deps.findStudentsByParentEmail(email)).slice(0, 20)) {
    if (studentId === input.parentId) continue
    try {
      await deps.linkChild(input.parentId, studentId)
      linked += 1
      await deps.notifyStudent(studentId, maskEmail(email), 'linked').catch(() => {})
    } catch { /* tek öğrencinin hatası diğerlerini engellemesin */ }
  }
  return linked
}

export async function provisionParentAccount(deps: ParentAccountDeps, input: ParentAccountInput): Promise<ParentAccountResult> {
  const email = normalizeEmail(input.parentEmail)
  if (!isValidEmail(email)) return { status: 'skipped_invalid_email', emailSent: false }
  if (input.studentEmail && normalizeEmail(input.studentEmail) === email) return { status: 'skipped_same_email', emailSent: false }
  const loginUrl = input.loginUrl || 'https://pratium.com/login/parent'
  const studentName = (input.studentName || 'Öğrenciniz').trim().slice(0, 120)

  // E-posta zaten bir veli hesabına aitse: şifreye dokunmadan çocuğu o hesaba bağla ve bilgilendir.
  const existingParentId = await deps.findParentByEmail(email)
  if (existingParentId) {
    try { await deps.linkChild(existingParentId, input.studentId) } catch { return { status: 'failed', emailSent: false } }
    const mail = buildParentLinkedEmail({ studentName, loginUrl })
    const emailSent = await deps.sendEmail({ to: email, subject: mail.subject, html: mail.html }).catch(() => false)
    await deps.notifyStudent(input.studentId, maskEmail(email), 'linked').catch(() => {})
    return { status: 'linked_existing', emailSent }
  }

  const password = generateTempPassword()
  const created = await deps.createAuthUser({ email, password })

  if ('error' in created) {
    if (created.error !== 'already_registered') return { status: 'failed', emailSent: false }
    const mail = buildParentExistingAccountEmail({ studentName, loginUrl })
    const emailSent = await deps.sendEmail({ to: email, subject: mail.subject, html: mail.html }).catch(() => false)
    await deps.notifyStudent(input.studentId, maskEmail(email), 'existing').catch(() => {})
    return { status: 'existing_notified', emailSent }
  }

  const userId = created.userId
  try {
    await deps.createIdentity({ userId, fullName: `${studentName} Velisi`, email })
    const phone = normalizePhone(input.parentPhone)
    if (phone) await deps.setPhone(userId, phone)
    await deps.upsertParentProfile(userId)
    await deps.linkChild(userId, input.studentId)
  } catch {
    // Yarım kalmış hesap bırakma: geri al (aksi halde "e-posta kayıtlı ama hesap kullanılamaz" olur).
    await deps.deleteAuthUser(userId).catch(() => {})
    return { status: 'failed', emailSent: false }
  }

  const mail = buildParentCredentialsEmail({ studentName, email, password, loginUrl })
  const emailSent = await deps.sendEmail({ to: email, subject: mail.subject, html: mail.html }).catch(() => false)
  await deps.notifyStudent(input.studentId, maskEmail(email), 'created').catch(() => {})
  return { status: 'created', emailSent }
}
