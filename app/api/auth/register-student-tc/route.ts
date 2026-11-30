// E-postasız (yalnızca T.C. Kimlik No + şifre) öğrenci hesabı oluşturur ve oturum belirteçlerini döndürür.
// Yalnızca 18 yaş altı, geçerli veli e-postası olan öğrenciler için. Kimlik/profil kaydı, istemcinin bu oturumla
// çağırdığı mevcut /api/auth/create-identity akışında yapılır (T.C. orada TR-PG'ye yazılır).
import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { createClient } from '@/lib/supabase/server-create-client'
import { findSupabaseIdsByNationalId } from '@/lib/identity/client'
import { allowByIp } from '@/lib/ip-throttle'
import { makeInternalEmail, validateTcRegistration, TC_REGISTRATION_MESSAGES } from '@/lib/tc-account'

export const runtime = 'nodejs'

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function POST(req: NextRequest) {
  if (!allowByIp(req, 'register-student-tc', 6, 60 * 60_000)) {
    return NextResponse.json({ error: 'Çok fazla deneme. Lütfen daha sonra tekrar deneyin.' }, { status: 429 })
  }
  const body = await req.json().catch(() => null)
  const checked = validateTcRegistration({ nationalId: body?.nationalId, password: body?.password, age: body?.age, parentEmail: body?.parentEmail })
  if ('error' in checked) return NextResponse.json({ error: TC_REGISTRATION_MESSAGES[checked.error], field: checked.error }, { status: 400 })

  try {
    if ((await findSupabaseIdsByNationalId(checked.nationalId)).length > 0) {
      return NextResponse.json({ error: 'Bu T.C. Kimlik No ile zaten bir hesap var. Giriş yapmayı deneyin.' }, { status: 409 })
    }
    const email = makeInternalEmail(randomUUID())
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email, password: body.password, email_confirm: true,
      user_metadata: { pending_role: 'student', internal_email: true },
    })
    if (createErr || !created?.user) {
      console.error('[register-student-tc] hesap oluşturulamadı:', createErr?.code || 'bilinmiyor')
      return NextResponse.json({ error: 'Hesap oluşturulamadı. Lütfen e-posta ile kayıt olmayı deneyin.' }, { status: 502 })
    }
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: session, error: signErr } = await anon.auth.signInWithPassword({ email, password: body.password })
    if (signErr || !session.session) {
      await admin.auth.admin.deleteUser(created.user.id).catch(() => {})
      return NextResponse.json({ error: 'Hesap oluşturulamadı. Lütfen tekrar deneyin.' }, { status: 502 })
    }
    return NextResponse.json({ access_token: session.session.access_token, refresh_token: session.session.refresh_token })
  } catch (error) {
    console.error('[register-student-tc] beklenmeyen hata:', error instanceof Error ? error.message : 'bilinmiyor')
    return NextResponse.json({ error: 'Hesap oluşturulamadı. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
