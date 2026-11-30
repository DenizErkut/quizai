// T.C. Kimlik No ile (e-postasız) öğrenci hesabı: Supabase Auth bir e-posta ister; gerçek olmayan, rastgele bir DAHİLİ adres kullanılır.
// Dahili adres T.C. içermez (KVKK), hiçbir yere e-posta gönderilmez; kullanıcı T.C. + şifre ile girer, şifre sıfırlama veli e-postasına gider.
import { normalizeEmail, isValidEmail } from './parent-auto-account'
import { validateTcKimlikNo, normalizeTcKimlikNo } from './tc-kimlik'

export const INTERNAL_EMAIL_DOMAIN = 'tc.pratium.invalid'

export function makeInternalEmail(randomId: string): string {
  return `tc-${randomId}@${INTERNAL_EMAIL_DOMAIN}`
}

export function isInternalEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.toLowerCase().endsWith(`@${INTERNAL_EMAIL_DOMAIN}`)
}

export type TcRegistrationError = 'invalid_tc' | 'weak_password' | 'invalid_age' | 'parent_email_required'

/** E-postasız kayıt yalnızca 18 yaş altı öğrenci için, geçerli T.C. + şifre + veli e-postasıyla yapılabilir. */
export function validateTcRegistration(input: { nationalId: unknown; password: unknown; age: unknown; parentEmail: unknown }):
  { ok: true; nationalId: string; parentEmail: string; age: number } | { ok: false; error: TcRegistrationError } {
  const nationalId = normalizeTcKimlikNo(input.nationalId)
  if (!validateTcKimlikNo(nationalId)) return { ok: false, error: 'invalid_tc' }
  if (typeof input.password !== 'string' || input.password.length < 6 || input.password.length > 200) return { ok: false, error: 'weak_password' }
  const age = typeof input.age === 'number' ? input.age : parseInt(String(input.age ?? ''), 10)
  if (!Number.isInteger(age) || age < 5 || age > 17) return { ok: false, error: 'invalid_age' }
  const parentEmail = normalizeEmail(input.parentEmail)
  if (!isValidEmail(parentEmail)) return { ok: false, error: 'parent_email_required' }
  return { ok: true, nationalId, parentEmail, age }
}

export const TC_REGISTRATION_MESSAGES: Record<TcRegistrationError, string> = {
  invalid_tc: 'Geçerli bir T.C. Kimlik No girin (11 haneli).',
  weak_password: 'Şifre en az 6 karakter olmalıdır.',
  invalid_age: 'E-posta olmadan kayıt yalnızca 18 yaş altı öğrenciler içindir. Lütfen e-posta girin.',
  parent_email_required: 'E-posta girmezseniz geçerli bir veli e-postası zorunludur.',
}
