// Yönetici: seçilen sınıf için MEB müfredatındaki (doğrulanmış, aktif) ders → ünite başlıkları.
// Serbest Pratik PDF yükleme ekranında konu önerileri bu listeden gelir; başlıklar MEB ünite adlarıyla birebir aynı olur.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { fetchAllRows } from '@/lib/paginate'

export const runtime = 'nodejs'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(req: NextRequest) {
  const user = await getAuthedUser(req)
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  const { data: profile } = await db.from('profiles').select('is_admin').eq('id', user.id).maybeSingle()
  if (!profile?.is_admin) return NextResponse.json({ error: 'Yönetici yetkisi gerekli.' }, { status: 403 })

  const grade = Number(req.nextUrl.searchParams.get('grade'))
  if (!Number.isInteger(grade) || grade < 1 || grade > 12) return NextResponse.json({ error: 'Geçerli sınıf gerekli.' }, { status: 400 })

  const { data: versions } = await db.from('curriculum_versions').select('id,code,country,state,city').eq('status', 'active')
  const version = (versions || []).find(row => row.country === 'TR' && !row.state && !row.city)
  if (!version) return NextResponse.json({ unitsBySubject: {} })

  try {
    const rows = await fetchAllRows((from, to) => db.from('learning_objective_catalog')
      .select('subject,unit,topic,objective_code')
      .eq('curriculum_version_id', version.id).eq('verification_status', 'verified').eq('lifecycle_status', 'active').eq('is_active', true)
      .eq('grade', `${grade}. sınıf`).not('current_revision_id', 'is', null)
      .order('subject').order('objective_code').order('id').range(from, to)) as Array<{ subject: string | null; unit: string | null; topic: string | null }>
    const unitsBySubject: Record<string, string[]> = {}
    for (const row of rows) {
      const subject = (row.subject || '').trim()
      const unit = (row.unit || row.topic || '').trim()
      if (!subject || !unit) continue
      const list = unitsBySubject[subject] ||= []
      if (!list.includes(unit)) list.push(unit)
    }
    return NextResponse.json({ curriculumVersion: version.code, unitsBySubject })
  } catch {
    return NextResponse.json({ error: 'Müfredat okunamadı.' }, { status: 500 })
  }
}
