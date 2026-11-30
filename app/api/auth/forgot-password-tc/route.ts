// E-postasız (T.C. ile kayıtlı) öğrenci için şifre sıfırlama: bağlantı öğrencinin kayıtlı VELİ e-postasına gönderilir.
// Hesap varlığını belli etmemek için her durumda aynı yanıt döner.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { findSupabaseIdsByNationalId, getIdentityBySupabaseId } from '@/lib/identity/client'
import { validateTcKimlikNo, normalizeTcKimlikNo } from '@/lib/tc-kimlik'
import { allowByIp } from '@/lib/ip-throttle'
import { checkRateLimit } from '@/lib/rate-limit'
import { sendResendEmail } from '@/lib/email'
import { isInternalEmail } from '@/lib/tc-account'
import { isValidEmail, normalizeEmail } from '@/lib/parent-auto-account'

export const runtime = 'nodejs'

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const OK = { ok: true }

export async function POST(req: NextRequest) {
  if (!allowByIp(req, 'forgot-password-tc', 5, 60 * 60_000)) return NextResponse.json(OK)
  const body = await req.json().catch(() => null)
  const tc = normalizeTcKimlikNo(body?.nationalId)
  if (!validateTcKimlikNo(tc)) return NextResponse.json(OK)

  try {
    const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://pratium.com'
    const ids = (await findSupabaseIdsByNationalId(tc)).slice(0, 3)
    // Tanı günlüğü: yalnızca neden kodları; T.C., e-posta veya kimlik içermez.
    if (ids.length === 0) console.log('[forgot-password-tc] eşleşen hesap yok')
    for (const id of ids) {
      const { data } = await admin.auth.admin.getUserById(id)
      const authEmail = data?.user?.email
      if (!authEmail || !isInternalEmail(authEmail)) { console.log('[forgot-password-tc] atlandı: hesabın gerçek e-postası var'); continue } // e-postalı hesaplar normal "şifremi unuttum" akışını kullanır
      const parentEmail = normalizeEmail((await getIdentityBySupabaseId(id))?.parent_email)
      if (!isValidEmail(parentEmail)) { console.log('[forgot-password-tc] atlandı: kayıtlı veli e-postası yok'); continue }
      if (!(await checkRateLimit(id, { endpoint: 'forgot-password-tc', limit: 3 })).allowed) { console.log('[forgot-password-tc] atlandı: günlük sınır'); continue }
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'recovery', email: authEmail, options: { redirectTo: `${site}/auth/reset-password` } })
      const actionLink = link?.properties?.action_link
      if (!actionLink) { console.warn('[forgot-password-tc] bağlantı üretilemedi:', linkError?.code || 'hata'); continue }
      const sent = await sendResendEmail({
        to: parentEmail,
        subject: 'Pratium: çocuğunuzun şifre sıfırlama bağlantısı',
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#24314b"><h2 style="color:#6554c0">Şifre sıfırlama</h2><p>Çocuğunuzun Pratium hesabı için şifre sıfırlama istendi. Yeni şifreyi belirlemek için aşağıdaki bağlantıyı kullanın:</p><p><a href="${actionLink.replace(/"/g, '&quot;')}" style="display:inline-block;background:#6554c0;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Şifreyi sıfırla</a></p><p style="font-size:12px;color:#647089">Bu isteği siz veya çocuğunuz yapmadıysa bu e-postayı dikkate almayın.</p></div>`,
      })
      console.log('[forgot-password-tc] veli e-postası:', sent ? 'gönderildi' : 'GÖNDERİLEMEDİ')
    }
  } catch (error) {
    console.error('[forgot-password-tc] hata:', error instanceof Error ? error.message : 'bilinmiyor')
  }
  return NextResponse.json(OK)
}
