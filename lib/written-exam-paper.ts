// "Yazılıya Hazırlanıyorum" kâğıt aktarımının ortak mantığı: öğrencinin kendi yüklemesi ve öğretmen toplu aktarımı AYNI okuyucu ve
// AYNI puanlayıcıyı kullanır. Görseller yalnızca transkripsiyon için modele gönderilir; saklanmaz.
import Anthropic from '@anthropic-ai/sdk'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CLAUDE_SONNET, SONNET_PARAMS, responseText, sonnetTokens } from '@/lib/claude-models'
import { logAnthropicUsage } from '@/lib/ai-usage'
import { gradeOpenEndedAnswer, stripForeignScripts } from '@/lib/open-ended-grading'
import { writtenSheetCode } from '@/lib/written-exam-print'
import { summarizeResults, type RubricCriterion } from '@/lib/written-exam'

const anthropic = new Anthropic()
const MAX_IMAGES = 8
const MAX_BASE64_CHARS = 5_000_000
const MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const GRADE_CHUNK = 4

export type PaperFail = { error: string; status: number }
export type SetLike = { id: string; subject: string; title: string; total_points: number }

export type QuestionRow = { id: string; position: number; title: string; scenario: string; question: string; max_points: number; rubric: RubricCriterion[]; answer_key: string | null }

type PaperImage = { mediaType?: string; data?: string; position?: number }
type Parsed = { sheetCode?: unknown; answers?: Array<{ question?: unknown; text?: unknown; legible?: unknown; note?: unknown }> }

/** Görselleri (tüm kâğıt ya da tek bir sorunun sayfaları) verilen sorulara göre okur; yalnızca transkripsiyon. */
async function transcribePages(images: PaperImage[], qs: QuestionRow[], userId: string): Promise<Parsed | null> {
  const list = qs.map(q => `Soru ${q.position}: ${q.question.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n')
  const response = await anthropic.messages.create({
    model: CLAUDE_SONNET, ...SONNET_PARAMS, max_tokens: sonnetTokens(6000),
    messages: [{ role: 'user', content: [
      ...images.map(image => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: image.mediaType as 'image/jpeg' | 'image/png' | 'image/webp', data: image.data as string } })),
      { type: 'text' as const, text: `Bu görseller bir öğrencinin ELLE doldurduğu yazılı sınav kâğıdıdır. Kâğıtta ${qs.length} soru var:\n${list}\n\nGÖREVİN YALNIZCA TRANSKRİPSİYON: her sorunun cevap alanına yazılanı AYNEN, öğrencinin yazdığı gibi kopyala (alt maddeleri a), b), c) ile birlikte). Yazım hatalarını düzeltme, eksik cümleyi tamamlama, yorum yapma, puanlama yapma. Okunamayan sözcüğü [okunamadı] yaz. Sayıları ve rakamları (2/3/7/1 gibi karışabilenleri) tek tek dikkatle oku; emin değilsen yazıp ardına [?] ekle ve note alanında belirt. Soru metnindeki sayılara göre tahmin ETME; kâğıtta gördüğünü yaz. Cevabı soru numarasına göre eşle; cevap yazılmamışsa text boş olsun. Kâğıtta "Kâğıt kodu" yazıyorsa onu da oku (yoksa null).\nSADECE JSON: {"sheetCode":null,"answers":[{"question":1,"text":"...","legible":true,"note":""}]}` },
    ] }],
  })
  await logAnthropicUsage('written-paper-transcribe', CLAUDE_SONNET, response, { userId })
  const text = responseText(response)
  try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Parsed } catch { return null }
}

export async function transcribeWrittenPaper(rawImages: unknown, questions: QuestionRow[], set: SetLike, userId: string) {
  type Out = { answers: Array<{ questionId: string; position: number; maxPoints: number; text: string; legible: boolean; note: string }>; expectedCode: string; sheetCode: string | null; codeMatches: boolean | null; qrMatched: boolean }
  const result = await (async (): Promise<Out | PaperFail> => {
  const images = (Array.isArray(rawImages) ? rawImages : []) as PaperImage[]
  if (!images.length || images.length > MAX_IMAGES
    || images.some(image => !MEDIA_TYPES.has(String(image?.mediaType)) || typeof image?.data !== 'string')
    || images.reduce((sum, image) => sum + (image.data?.length || 0), 0) > MAX_BASE64_CHARS) {
    return { error: `1-${MAX_IMAGES} adet JPEG/PNG görsel yükleyin (fotoğraflar otomatik küçültülür).`, status: 400 }
  }
  const byPosition = new Map(questions.map(q => [q.position, q]))
  const tagged = images.some(image => Number.isInteger(image.position) && byPosition.has(Number(image.position)))
  let answers: Array<{ questionId: string; position: number; maxPoints: number; text: string; legible: boolean; note: string }>
  let parsedCode: unknown = null
  if (tagged) {
    // Sayfaların QR kodu soruyu belirlediği için her sorunun sayfaları AYRI okunur (numara tahmini yok).
    const groups = new Map<number, PaperImage[]>()
    for (const image of images) {
      const position = Number(image.position)
      if (byPosition.has(position)) groups.set(position, [...(groups.get(position) || []), image])
    }
    const entries = [...groups.entries()]
    const results = new Map<number, Parsed | null>()
    for (let start = 0; start < entries.length; start += 3) {
      await Promise.all(entries.slice(start, start + 3).map(async ([position, pages]) => { results.set(position, await transcribePages(pages, [byPosition.get(position)!], userId)) }))
    }
    if (entries.every(([position]) => !results.get(position))) return { error: 'Kâğıt okunamadı. Daha net ve düz bir fotoğrafla tekrar deneyin.', status: 422 }
    answers = questions.map(q => {
      if (!groups.has(q.position)) return { questionId: q.id, position: q.position, maxPoints: q.max_points, text: '', legible: true, note: 'Bu soru için sayfa yüklenmedi.' }
      const found = results.get(q.position)?.answers?.find(item => Number(item?.question) === q.position) ?? results.get(q.position)?.answers?.[0]
      return { questionId: q.id, position: q.position, maxPoints: q.max_points, text: String(found?.text || '').trim().slice(0, 4000), legible: found?.legible !== false, note: String(found?.note || '').slice(0, 200) }
    })
    parsedCode = writtenSheetCode(set.id)   // set kimliği QR'dan doğrulandı (istemci yalnızca bu setin sayfalarını gönderir)
  } else {
    const parsed = await transcribePages(images, questions, userId)
    if (!parsed || !Array.isArray(parsed.answers)) return { error: 'Kâğıt okunamadı. Daha net ve düz bir fotoğrafla tekrar deneyin.', status: 422 }
    answers = questions.map(q => {
      const found = parsed.answers!.find(item => Number(item?.question) === q.position)
      return { questionId: q.id, position: q.position, maxPoints: q.max_points, text: String(found?.text || '').trim().slice(0, 4000), legible: found?.legible !== false, note: String(found?.note || '').slice(0, 200) }
    })
    parsedCode = parsed.sheetCode
  }
  const expectedCode = writtenSheetCode(set.id)
  const sheetCode = typeof parsedCode === 'string' ? parsedCode.trim().toUpperCase() : null
  return { answers, expectedCode, sheetCode, codeMatches: sheetCode ? sheetCode === expectedCode : null, qrMatched: tagged }
  })()
  return result
}

export async function saveWrittenPaper(db: SupabaseClient, input: { userId: string; grade: string | null; set: SetLike; questions: QuestionRow[]; answers: unknown }) {
  const { userId, grade, set, questions, answers: rawAnswers } = input
  return (async () => {
  const submitted = new Map((Array.isArray(rawAnswers) ? rawAnswers : []).map(item => [String(item.questionId), String(item.text || '').trim().slice(0, 4000)]))
  const { data: attempt, error: attemptError } = await db.from('written_exam_attempts').insert({ user_id: userId, set_id: set.id, total_possible: set.total_points }).select('id').single()
  if (attemptError || !attempt) return { error: 'Deneme kaydedilemedi.', status: 500 }
  const results: Array<{ questionId: string; position: number; title: string; maxPoints: number; graded: true; earned: number; studentAnswer: string; criteriaResults: unknown; overallFeedback: string; question: string; rubric: RubricCriterion[]; answerKey: string }> = []
  for (let start = 0; start < questions.length; start += GRADE_CHUNK) {
    const chunk = questions.slice(start, start + GRADE_CHUNK)
    results.push(...await Promise.all(chunk.map(async q => {
      const answer = submitted.get(q.id) || ''
      const session = { grade: grade, subject: set.subject, scenario: q.scenario, question: q.question, rubric: q.rubric, total_possible: q.max_points }
      const graded = answer
        ? await gradeOpenEndedAnswer(session, answer, userId, 'written-paper-grade')
        : { criteriaResults: q.rubric.map(r => ({ criterion: stripForeignScripts(String(r.criterion || 'Kriter')), maxPoints: Number(r.maxPoints) || 0, earnedPoints: 0, feedback: 'Kâğıtta bu soru için cevap bulunamadı.' })), overallFeedback: 'Bu soru cevaplanmamış.', totalEarned: 0 }
      const { data: row, error } = await db.from('open_ended_sessions').insert({
        user_id: userId, grade: grade, subject: set.subject, topic: q.title || set.title, scenario: q.scenario, question: q.question,
        rubric: q.rubric, total_possible: q.max_points, student_answer: answer, criteria_results: graded.criteriaResults, total_earned: graded.totalEarned,
        overall_feedback: graded.overallFeedback, graded_at: new Date().toISOString(), source: 'paper',
      }).select('id').single()
      if (error || !row) throw new Error(`Soru ${q.position} kaydedilemedi.`)
      const { error: linkError } = await db.from('written_exam_attempt_items').insert({ attempt_id: attempt.id, question_id: q.id, session_id: row.id })
      if (linkError) throw new Error(`Soru ${q.position} bağlanamadı.`)
      return { questionId: q.id, position: q.position, title: q.title, maxPoints: q.max_points, graded: true as const, earned: graded.totalEarned, studentAnswer: answer, criteriaResults: graded.criteriaResults, overallFeedback: graded.overallFeedback, question: q.question, rubric: q.rubric, answerKey: q.answer_key || '' }
    })))
  }
  const summary = summarizeResults(results.map(r => ({ questionId: r.questionId, maxPoints: r.maxPoints, earned: r.earned })))
  await db.from('written_exam_attempts').update({ status: 'completed', total_earned: summary.totalEarned, total_possible: summary.totalPossible, completed_at: new Date().toISOString() }).eq('id', attempt.id)
  return { attemptId: attempt.id as string, questions: results, summary }
  })()
}
