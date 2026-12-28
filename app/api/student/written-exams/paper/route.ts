// "Yazılıya Hazırlanıyorum": basılı kâğıda elle yazılan cevapların yüklenmesi (Açık Uçlu kâğıt aktarımıyla aynı akış).
//   transcribe → görsel modeli el yazısını AYNEN kopyalar (puanlama yok); öğrenci inceleyip düzeltir
//   save       → her cevap, sorunun rubriğiyle çevrim içi cevaplarla AYNI puanlayıcıyla değerlendirilir ve yeni bir deneme olarak kaydedilir
// Fotoğraflar yalnızca transkripsiyon için modele gönderilir; saklanmaz.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit'
import { errorResponse } from '@/lib/api-error'
import { accessibleSet, loadProfile } from '@/lib/written-exam-server'
import { saveWrittenPaper, transcribeWrittenPaper, type QuestionRow } from '@/lib/written-exam-paper'

export const runtime = 'nodejs'
export const maxDuration = 300

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthedUser(req)
    if (!user) return NextResponse.json({ error: 'Yetkisiz.' }, { status: 401 })
    const body = await req.json().catch(() => null) as { action?: string; setId?: string; images?: unknown; answers?: Array<{ questionId?: string; text?: string }> } | null
    if (!body?.action || !body.setId) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
    const limit = await checkRateLimit(user.id, { endpoint: `written-paper-${body.action}`, limit: body.action === 'transcribe' ? 20 : 20 })
    if (!limit.allowed) return rateLimitExceeded(limit)
    const profile = await loadProfile(db, user.id)
    const set = await accessibleSet(db, body.setId, profile)
    if (!set) return NextResponse.json({ error: 'Bu yazılı sana açık değil.' }, { status: 404 })
    const { data: questionData } = await db.from('written_exam_questions').select('id,position,title,scenario,question,max_points,rubric,answer_key').eq('set_id', set.id).order('position')
    const questions = (questionData || []) as QuestionRow[]
    if (!questions.length) return NextResponse.json({ error: 'Bu yazılıda soru yok.' }, { status: 404 })

    if (body.action === 'transcribe') {
      const out = await transcribeWrittenPaper(body.images, questions, set, user.id)
      return 'error' in out ? NextResponse.json({ error: out.error }, { status: out.status }) : NextResponse.json(out)
    }

    if (body.action === 'save') {
      const out = await saveWrittenPaper(db, { userId: user.id, grade: profile.grade, set, questions, answers: body.answers })
      return 'error' in out ? NextResponse.json({ error: out.error }, { status: out.status }) : NextResponse.json(out)
    }
    return NextResponse.json({ error: 'Geçersiz işlem.' }, { status: 400 })
  } catch (error) {
    return errorResponse('student/written-exams/paper', error, 'Bir hata oluştu, tekrar dene.')
  }
}
