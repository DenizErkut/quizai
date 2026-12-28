// Öğretmen: "Yazılıya Hazırlanıyorum" yazılısını sınıf için öğrenci başına yazdırma ve doldurulmuş kâğıtları QR ile toplu aktarma.
//   sets       → yayınlanmış yazılı setleri (yazdırma/aktarma için seçim)
//   sheet      → bir setin soruları (rubrik/cevap anahtarı olmadan)
//   transcribe → bir öğrencinin sayfaları (QR ile soruya eşlenmiş) okunur; yalnızca transkripsiyon
//   save       → cevaplar öğrencinin yazılı denemesi olarak (öğrencinin kendi yüklemesiyle AYNI puanlayıcı) puanlanıp kaydedilir
// Öğretmen yalnızca KENDİ sınıflarındaki öğrenciler adına işlem yapabilir; set o öğrencinin sınıf/konumuna açık olmalıdır.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { gateTeacherFeature } from '@/lib/teacher-access'
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit'
import { errorResponse } from '@/lib/api-error'
import { accessibleSet, loadProfile } from '@/lib/written-exam-server'
import { saveWrittenPaper, transcribeWrittenPaper, type QuestionRow } from '@/lib/written-exam-paper'

export const runtime = 'nodejs'
export const maxDuration = 300

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const UUID = /^[0-9a-f-]{36}$/i

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthedUser(req)
    if (!user) return NextResponse.json({ error: 'Yetkisiz.' }, { status: 401 })
    const { data: teacher } = await db.from('teachers').select('id, approved').eq('user_id', user.id).maybeSingle()
    if (!teacher?.approved) return NextResponse.json({ error: 'Onaylı öğretmen hesabı gerekir.' }, { status: 403 })
    const blocked = await gateTeacherFeature(user.id, 'export_import')
    if (blocked) return blocked
    const body = await req.json().catch(() => null) as { action?: string; setId?: string; studentId?: string; images?: unknown; answers?: unknown } | null
    if (!body?.action) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
    const limit = await checkRateLimit(user.id, { endpoint: `teacher-written-paper-${body.action}`, limit: 120 })
    if (!limit.allowed) return rateLimitExceeded(limit)

    if (body.action === 'sets') {
      const { data } = await db.from('written_exam_sets').select('id,title,grade_number,subject,term,exam_number,total_points').eq('status', 'published')
        .order('grade_number').order('subject').order('term').order('exam_number').limit(300)
      return NextResponse.json({ sets: data || [] })
    }

    if (typeof body.setId !== 'string' || !UUID.test(body.setId)) return NextResponse.json({ error: 'setId gerekli.' }, { status: 400 })

    if (body.action === 'sheet') {
      const { data: set } = await db.from('written_exam_sets').select('id,title,subject,grade_number,term,exam_number').eq('id', body.setId).eq('status', 'published').maybeSingle()
      if (!set) return NextResponse.json({ error: 'Yazılı bulunamadı.' }, { status: 404 })
      const { data: rows } = await db.from('written_exam_questions').select('position,title,scenario,question,max_points,figure_svg,figure_image').eq('set_id', set.id).order('position')
      return NextResponse.json({ title: set.title, subject: set.subject, gradeNumber: set.grade_number, term: set.term, examNumber: set.exam_number,
        questions: (rows || []).map(row => ({ position: row.position, title: row.title, scenario: row.scenario, question: row.question, maxPoints: row.max_points, figureSvg: row.figure_svg || null, figureImage: row.figure_image || null })) })
    }

    if (body.action !== 'transcribe' && body.action !== 'save') return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
    if (typeof body.studentId !== 'string' || !UUID.test(body.studentId)) return NextResponse.json({ error: 'Öğrenci seçin.' }, { status: 400 })

    // Öğrenci bu öğretmenin sınıflarından birinde olmalı.
    const { data: classrooms } = await db.from('classrooms').select('id').eq('teacher_id', teacher.id)
    const classroomIds = (classrooms || []).map(row => row.id as string)
    const { data: membership } = classroomIds.length
      ? await db.from('classroom_students').select('student_id').in('classroom_id', classroomIds).eq('student_id', body.studentId).limit(1).maybeSingle()
      : { data: null }
    if (!membership) return NextResponse.json({ error: 'Bu öğrenci sınıflarınızda değil.' }, { status: 403 })

    const profile = await loadProfile(db, body.studentId)
    const set = await accessibleSet(db, body.setId, profile)
    if (!set) return NextResponse.json({ error: 'Bu yazılı bu öğrencinin sınıfına/konumuna açık değil.' }, { status: 404 })
    const { data: questionData } = await db.from('written_exam_questions').select('id,position,title,scenario,question,max_points,rubric,answer_key').eq('set_id', set.id).order('position')
    const questions = (questionData || []) as QuestionRow[]
    if (!questions.length) return NextResponse.json({ error: 'Bu yazılıda soru yok.' }, { status: 404 })

    if (body.action === 'transcribe') {
      const out = await transcribeWrittenPaper(body.images, questions, set, user.id)
      return 'error' in out ? NextResponse.json({ error: out.error }, { status: out.status }) : NextResponse.json(out)
    }
    const out = await saveWrittenPaper(db, { userId: body.studentId, grade: profile.grade, set, questions, answers: body.answers })
    return 'error' in out ? NextResponse.json({ error: out.error }, { status: out.status }) : NextResponse.json(out)
  } catch (error) {
    return errorResponse('teacher/written-papers', error, 'Bir hata oluştu, tekrar dene.')
  }
}
