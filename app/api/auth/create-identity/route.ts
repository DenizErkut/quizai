// app/api/auth/create-identity/route.ts
// Kayıt (supabase.auth.signUp) sonrası, oturum açmış kullanıcı için TR-PG'de
// kimlik kaydı + KVKK rıza kayıtları oluşturur. Kimlik verisi (ad-soyad, yaş,
// veli e-postası) yalnızca TR-PG'de yaşar; Supabase Auth sadece oturum içindir.
//
// Güvenlik: yalnızca Bearer token ile doğrulanan kullanıcı, KENDİ kimliğini
// oluşturabilir (userId istemciden alınmaz, token'dan gelir).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { createIdentity, getIdentityBySupabaseId, recordConsent, updateIdentity, CURRENT_CONSENT_VERSIONS } from '@/lib/identity/client'
import { normalizeTcKimlikNo, tcKimlikRequired, validateTcKimlikNo } from '@/lib/tc-kimlik'
import { linkStudentsForNewParent, provisionParentForStudent } from '@/lib/parent-auto-account-server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Yetkisiz.' }, { status: 401 })
  }
  const token = authHeader.slice(7)

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  )

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Yetkisiz.' }, { status: 401 })

  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  }

  const {
    fullName, age, role,
    parentEmail, parentPhone, institutionName,
    kvkkAydinlatma, kvkkAcikRiza, veliOnayi,
    nationalId, country,
  } = body || {}

  if (!fullName || !role) {
    return NextResponse.json({ error: 'Eksik parametre.' }, { status: 400 })
  }
  // Kullanıcı kendine yönetici/kurum rolü veremez; yalnızca kayıt rolleri kabul edilir.
  if (typeof fullName !== 'string' || fullName.length > 200 || !['student', 'parent', 'teacher'].includes(role)) {
    return NextResponse.json({ error: 'Geçersiz parametre.' }, { status: 400 })
  }

  // T.C. Kimlik No: Türkiye'deki herkes için zorunlu (yurt dışındaki öğrenciler hariç). Değer günlüğe/hata iletisine ASLA yazılmaz.
  const tcRequired = tcKimlikRequired(role, typeof country === 'string' ? country : '')
  const tcValue = normalizeTcKimlikNo(nationalId)
  if (tcRequired && !validateTcKimlikNo(tcValue)) {
    return NextResponse.json({ error: 'Geçerli bir T.C. Kimlik No girin.', field: 'nationalId' }, { status: 400 })
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown'
  const numericAge = age != null && age !== '' ? parseInt(String(age)) : undefined

  try {
    // İdempotent: kimlik zaten varsa yeniden oluşturma
    let identity = await getIdentityBySupabaseId(user.id)
    if (!identity) {
      identity = await createIdentity({
        supabaseUserId: user.id,
        fullName,
        email: user.email || '',
        age: numericAge,
        role,
        parentEmail: numericAge != null && numericAge < 18 ? parentEmail : undefined,
        institutionName,
      })

      // KVKK rıza kayıtları — kimlikle birlikte TR-PG'de (ispat yükümlülüğü).
      // Versiyon artık CURRENT_CONSENT_VERSIONS'tan okunuyor (Madde 7) — sabit
      // 'v1.0' yerine TEK bir kaynaktan, yeniden-onay akışıyla (bkz.
      // app/api/auth/consent-status/route.ts) aynı sabitten besleniyor.
      if (kvkkAydinlatma !== undefined) {
        await recordConsent({ identityId: identity.id, consentType: 'aydinlatma', version: CURRENT_CONSENT_VERSIONS.aydinlatma, granted: !!kvkkAydinlatma, ipAddress: ip })
      }
      if (kvkkAcikRiza !== undefined) {
        await recordConsent({ identityId: identity.id, consentType: 'acik_riza_analiz', version: CURRENT_CONSENT_VERSIONS.acik_riza_analiz, granted: !!kvkkAcikRiza, ipAddress: ip })
      }
      if (numericAge != null && numericAge < 18 && veliOnayi !== undefined) {
        await recordConsent({ identityId: identity.id, consentType: 'veli_onayi', version: CURRENT_CONSENT_VERSIONS.veli_onayi, granted: !!veliOnayi, ipAddress: ip })
      }

      // Öğrenci kaydında veli e-postası girildiyse veli hesabı otomatik açılır; giriş bilgileri o adrese e-postayla gider.
      // Yalnızca kimlik İLK kez oluşturulurken çalışır; kayıt akışını hiçbir koşulda bozmaz.
      if (role === 'student' && parentEmail && (numericAge == null || numericAge < 18)) {
        const parentResult = await provisionParentForStudent({ studentId: user.id, studentName: fullName, studentEmail: user.email, parentEmail, parentPhone })
        console.log('[auth/create-identity] veli hesabı:', parentResult.status, parentResult.emailSent ? '(e-posta gönderildi)' : '')
      }

      // Veli kaydı: e-postası DOĞRULANMIŞSA (onay bağlantısı/OAuth), bu e-postayı veli olarak girmiş öğrencileri otomatik bağla.
      if (role === 'parent' && user.email && user.email_confirmed_at) {
        const linked = await linkStudentsForNewParent({ parentId: user.id, parentEmail: user.email })
        if (linked > 0) console.log('[auth/create-identity] veliye otomatik bağlanan öğrenci:', linked)
      }
    }

    // T.C. Kimlik No ayrı bir güncellemeyle yazılır: TR-PG'de sütun henüz yoksa (docs/TR-PG-tc-kimlik-no.sql uygulanmadan)
    // kayıt bozulmaz, yalnızca uyarı düşülür (konum alanlarındaki yaklaşımla aynı).
    if (tcValue && validateTcKimlikNo(tcValue)) {
      try { await updateIdentity(user.id, { national_id: tcValue }) }
      catch (e) { console.warn('[auth/create-identity] national_id yazılamadı (sütun yok olabilir):', (e as { code?: string })?.code || 'hata') }
    }

    return NextResponse.json({ success: true, identityId: identity.id })
  } catch (e) {
    console.error('[auth/create-identity] error:', e.message)
    return NextResponse.json({ error: 'Kimlik oluşturulamadı: ' + e.message }, { status: 500 })
  }
}
