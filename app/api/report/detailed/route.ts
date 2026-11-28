// Öğrenci detaylı performans raporu: GET /api/report/detailed[?studentId=...]
// Erişim: öğrencinin kendisi, bağlı veli veya öğrencinin sınıfının (onaylı) öğretmeni. Kimlik bilgisi TR-PG'den yalnızca rapor sahibine/yetkiliye gösterilir.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getIdentityBySupabaseId } from '@/lib/identity/client'
import { studentInTeacherClassrooms } from '@/lib/teacher-scope'
import { buildDetailedReport, type CatalogEntry, type LgsExamRow, type ReportEvent } from '@/lib/student-detail-report'

export const dynamic = 'force-dynamic'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const MAX_EVENTS = 20000

async function getAuthUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies: { get: (name) => cookieStore.get(name)?.value } })
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

async function canView(viewerId: string, studentId: string): Promise<boolean> {
  if (viewerId === studentId) return true
  const { data: link } = await db.from('parent_children').select('child_id').eq('parent_id', viewerId).eq('child_id', studentId).maybeSingle()
  if (link) return true
  const { data: teacher } = await db.from('teachers').select('id, approved').eq('user_id', viewerId).maybeSingle()
  if (teacher?.approved && await studentInTeacherClassrooms(db, teacher.id, studentId)) return true
  return false
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const studentId = new URL(req.url).searchParams.get('studentId') || user.id
  if (!(await canView(user.id, studentId))) return NextResponse.json({ error: 'Bu öğrencinin raporuna erişimin yok.' }, { status: 403 })

  const events: ReportEvent[] = []
  for (let from = 0; from < MAX_EVENTS; from += 1000) {
    const { data, error } = await db.from('learning_events')
      .select('subject,grade,topic,learning_objective_id,result,occurred_at,source_id')
      .eq('student_id', studentId).order('occurred_at', { ascending: true }).range(from, from + 999)
    if (error || !data) break
    events.push(...(data as ReportEvent[]))
    if (data.length < 1000) break
  }

  const objectiveIds = [...new Set(events.map(event => event.learning_objective_id).filter((id): id is string => Boolean(id)))]
  const catalog = new Map<string, CatalogEntry>()
  for (let i = 0; i < objectiveIds.length; i += 150) {
    const { data } = await db.from('learning_objective_catalog').select('id,objective_code,title,unit,topic').in('id', objectiveIds.slice(i, i + 150))
    for (const row of (data || []) as CatalogEntry[]) catalog.set(row.id, row)
  }

  const [{ data: profile }, { data: exams }, identity] = await Promise.all([
    db.from('profiles').select('grade,school,class_number,target_exam').eq('id', studentId).maybeSingle(),
    db.from('exam_sessions').select('completed_at,section_nets,total_net,estimated_score').eq('user_id', studentId).eq('completed', true).order('completed_at', { ascending: true }).limit(20),
    getIdentityBySupabaseId(studentId).catch(() => null),
  ])

  const dominantGrade = (() => {
    const counts = new Map<string, number>()
    for (const event of events) if (event.grade) counts.set(event.grade, (counts.get(event.grade) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null
  })()
  const grade = profile?.grade || dominantGrade
  const report = buildDetailedReport({ events, catalog, lgsExams: (exams || []) as LgsExamRow[], grade })

  return NextResponse.json({
    student: { name: identity?.full_name || null, school: profile?.school || identity?.institution_name || null, grade, classNumber: profile?.class_number || null, targetExam: profile?.target_exam || null },
    generatedAt: new Date().toISOString(),
    truncated: events.length >= MAX_EVENTS,
    report,
  })
}
