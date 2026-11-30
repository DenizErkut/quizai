import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { gradeKeyFromProfile, loadOpenEndedCatalog } from '@/lib/open-ended-practice-catalog'
import { gradeNumberOf } from '@/lib/written-exam'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

export async function GET(req: NextRequest) {
  const user = await getAuthedUser(req)
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })
  const { data: profile, error } = await db.from('profiles').select('grade').eq('id', user.id).maybeSingle()
  if (error || !profile) return NextResponse.json({ error: 'Öğrenci sınıfı alınamadı.' }, { status: 404 })
  const grade = gradeKeyFromProfile(profile.grade)
  try {
    const subjects = (await loadOpenEndedCatalog(db, grade)).filter(item => item.isActive && item.topics.length > 0)
    // PDF kaynağı yüklenmiş ders/konular: bu konularda sorular PDF'ten üretilir ve soru adedi seçilebilir.
    const sourceTopics: Record<string, string[]> = {}
    const gradeNumber = gradeNumberOf(profile.grade || '')
    if (gradeNumber) {
      const { data: sources } = await db.from('open_ended_topic_sources').select('subject,topic').eq('status', 'published').eq('grade_number', gradeNumber).eq('country', 'TR').limit(500)
      for (const row of sources || []) {
        const list = sourceTopics[row.subject] || (sourceTopics[row.subject] = [])
        if (!list.includes(row.topic)) list.push(row.topic)
      }
    }
    return NextResponse.json({ grade, subjects, sourceTopics })
  } catch {
    return NextResponse.json({ error: 'Ders ve konu listesi alınamadı.' }, { status: 500 })
  }
}
