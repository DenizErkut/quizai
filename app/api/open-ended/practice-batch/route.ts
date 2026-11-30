// Serbest Pratik (PDF kaynaklı): öğrencinin seçtiği ders + konu için yönetici PDF'inden, seçilen adet kadar açık uçlu soru üretir.
// Her soru ayrı bir open_ended_sessions kaydıdır; mevcut QR'lı döküm ve kâğıt okutma akışı (sessionId QR'ı) olduğu gibi çalışır.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { checkMinorConsentBlock } from '@/lib/identity/client'
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit'
import { errorResponse } from '@/lib/api-error'
import { generateWithRoutedProvider } from '@/lib/ai-gateway/quiz-provider-router'
import { pickMeasuredQuizEngine } from '@/lib/ai-gateway/measured-quiz-router'
import { stripForeignScripts } from '@/lib/open-ended-grading'
import { gradeNumberOf } from '@/lib/written-exam'
import { addToAusPool } from '@/lib/aus-pool'
import { clampQuestionCount, figureRequirement, normalizeKey, pickChunksForQuestions, splitSourceIntoChunks, validatePracticeItems, type PracticeItem } from '@/lib/open-ended-topic-source'

export const runtime = 'nodejs'
export const maxDuration = 120

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const DAILY_LIMIT: Record<string, number> = { free: 10, silver: 10 }
const MONTHLY_LIMIT: Record<string, number> = { free: 10, silver: 30 }
const BATCH = 5 // tek yapay zeka çağrısında en fazla soru

function buildPrompt(input: { grade: string; subject: string; topic: string; excerpts: string[] }): string {
  const figureRule = figureRequirement(input.subject, input.topic) === 'required'
    ? 'ŞEKİL ZORUNLU: her soru için senaryoyla uyumlu bir şekil çiz (geometri: üçgen/dörtgen/çember + köşe harfleri ve verilen ölçüler; coğrafya: sade harita/kesit/grafik; matematik: sayı doğrusu, grafik, tablo-şema vb.).'
    : 'Soru bir görselle daha anlaşılır olacaksa (diyagram, devre, grafik, hücre/sistem şeması, kuvvet/ışın çizimi) şekil çiz; gerekmiyorsa figureSvg alanını boş string bırak.'
  return `Sen MEB Ölçme, Değerlendirme ve Sınav Hizmetleri tarzında soru hazırlayan bir uzmansın.
Aşağıda ${input.excerpts.length} adet KAYNAK PARÇA var. HER parça için bir tane SENARYO TABANLI AÇIK UÇLU soru hazırla (toplam ${input.excerpts.length} soru).

ŞEKİL (figureSvg): senaryoyu ve soruyu destekleyen, öğrencinin cevabı için gereken sade bir SVG çizimi üret. Kurallar: <svg viewBox="0 0 400 260"> ile başla; yalnızca line, polyline, polygon, path, rect, circle, ellipse, text ve g etiketlerini kullan; beyaz/şeffaf zemin, siyah/koyu çizgiler (stroke="#222", fill="none" veya açık dolgu), okunaklı text (font-size 14-16, font-family="sans-serif"); köşe/nokta harflerini ve senaryoda VERİLEN ölçüleri yaz; CEVABI veya hesaplanacak değeri şekle YAZMA; oranlar mümkün olduğunca gerçekçi olsun; script, image, style, href kullanma. ${figureRule}

Biçim: (1) 2-4 cümlelik kısa bir senaryo/durum, (2) senaryoya dayanan, öğrencinin kendi cümleleriyle cevaplayacağı açık uçlu soru (şık yok), (3) 3-4 kriterli dereceli puanlama anahtarı (rubrik), maxPoints toplamı 100.

KAYNAĞA SADAKAT — ZORUNLU:
- Her soru YALNIZCA kendi numaralı kaynak parçadaki bilgiyle cevaplanabilmeli; parçada olmayan bilgi, tarih, sayı veya terim UYDURMA.
- Sorular birbirinden farklı olsun; aynı bilgiyi iki kez sorma.
- Senaryo ve soru, kaynak parçanın diliyle aynı dilde yazılsın (Türkçe parça → Türkçe). Rubrik her zaman Türkçe olsun.

YAŞA UYGUN CEVAP STANDARDI:
- Beklenen cevap bir uzman cevabı değil, ${input.grade} öğrencisinin doğal cümleleriyle kurabileceği 1-3 (lise 2-4) cümle olmalı.
- Rubrik terimi birebir söylemeyi değil doğru düşünceyi ölçsün; yazım/noktalama hataları anlamı bozmuyorsa puan kırmasın.
- Her kriter tek, gözlenebilir ve somut bir beklenti içersin.

Ders: ${input.subject}
Konu: ${input.topic}

${input.excerpts.map((text, i) => `KAYNAK PARÇA ${i + 1}:\n"""\n${text.replace(/"""/g, "'''")}\n"""`).join('\n\n')}

SADECE şu JSON'u döndür (items dizisi tam ${input.excerpts.length} eleman, kaynak parça sırasıyla):
{"items":[{"scenario":"...","question":"...","figureSvg":"<svg ...>...</svg> veya boş string","rubric":[{"criterion":"Kısa kriter adı","maxPoints":30,"description":"Tek ve somut tam puan koşulu (1 cümle, Türkçe)"}]}]}`
}

async function generateItems(userId: string, prompt: string, expected: number): Promise<PracticeItem[]> {
  const decision = await pickMeasuredQuizEngine({ bucketKey: `open-ended-practice-v1:${userId}` })
  const run = (d: Parameters<typeof generateWithRoutedProvider>[0]) => generateWithRoutedProvider(d, { systemPrompt: '', userPrompt: prompt, maxTokens: 3200 * expected, operationTag: `open-ended-practice:${d.genEngineTag}`, userId })
  let text: string
  try { text = (await run(decision)).text }
  catch (primary) {
    if (decision.engine === 'claude-sonnet' || decision.engine === 'claude-haiku') throw primary
    text = (await run({ engine: 'claude-sonnet', experimentVariant: null, genEngineTag: 'claude-sonnet-fallback' })).text
  }
  const clean = text.replace(/```json|```/g, '').trim()
  let parsed: { items?: unknown } | null = null
  try { parsed = JSON.parse(clean) } catch { const match = clean.match(/\{[\s\S]*\}/); if (match) { try { parsed = JSON.parse(match[0]) } catch { parsed = null } } }
  return validatePracticeItems(parsed?.items, expected).map(item => ({
    scenario: stripForeignScripts(item.scenario), question: stripForeignScripts(item.question),
    rubric: item.rubric.map(r => ({ ...r, criterion: stripForeignScripts(r.criterion), description: stripForeignScripts(r.description) })),
    figureSvg: item.figureSvg,
  }))
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthedUser(req)
    if (!user) return NextResponse.json({ error: 'Yetkisiz.' }, { status: 401 })
    const consent = await checkMinorConsentBlock(user.id).catch(() => ({ blocked: false as const }))
    if (consent.blocked) return NextResponse.json({ error: consent.reason }, { status: 403 })
    const limit = await checkRateLimit(user.id, { endpoint: 'open-ended-practice-batch', limit: 12 })
    if (!limit.allowed) return rateLimitExceeded(limit)

    const body = await req.json().catch(() => null) as { subject?: unknown; topic?: unknown; count?: unknown } | null
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : ''
    const topic = typeof body?.topic === 'string' ? body.topic.trim() : ''
    const count = clampQuestionCount(body?.count)
    if (!subject || !topic) return NextResponse.json({ error: 'Ders ve konu zorunlu.' }, { status: 400 })

    const { data: profile } = await db.from('profiles').select('plan, monthly_test_count, daily_test_count, daily_test_date, grade').eq('id', user.id).maybeSingle()
    if (!profile) return NextResponse.json({ error: 'Profil bulunamadı.' }, { status: 404 })
    const grade = profile.grade || 'ortaokul 6. sınıf'
    const gradeNumber = gradeNumberOf(grade)
    if (!gradeNumber) return NextResponse.json({ error: 'Bu sınıf düzeyi için PDF kaynaklı soru henüz yok.' }, { status: 400 })

    // Kota: her soru bir "test hakkı" sayılır (premium/unlimited sınırsız).
    const plan = profile.plan || 'free'
    const today = new Date().toISOString().split('T')[0]
    const dailyCount = profile.daily_test_date === today ? (profile.daily_test_count || 0) : 0
    if (plan !== 'premium' && plan !== 'unlimited') {
      if (dailyCount + count > (DAILY_LIMIT[plan] ?? 0)) return NextResponse.json({ error: 'daily_limit_reached' }, { status: 429 })
      if ((profile.monthly_test_count || 0) + count > (MONTHLY_LIMIT[plan] ?? 0)) return NextResponse.json({ error: 'monthly_limit_reached' }, { status: 429 })
    }

    const { data: sources } = await db.from('open_ended_topic_sources').select('source_text,subject,topic')
      .eq('status', 'published').eq('grade_number', gradeNumber).eq('country', 'TR').ilike('subject', subject.replace(/[\\%_]/g, '\\$&')).limit(40)
    const matching = (sources || []).filter(row => normalizeKey(row.topic) === normalizeKey(topic) && normalizeKey(row.subject) === normalizeKey(subject))
    if (!matching.length) return NextResponse.json({ error: 'Bu ders ve konu için yüklenmiş bir PDF bulunamadı.' }, { status: 404 })

    const chunks = matching.flatMap(row => splitSourceIntoChunks(String(row.source_text)))
    const seed = Math.floor(Date.now() / 1000) ^ user.id.charCodeAt(0)
    const picked = pickChunksForQuestions(chunks, count, seed)

    const items: PracticeItem[] = []
    for (let start = 0; start < picked.length; start += BATCH) {
      const excerpts = picked.slice(start, start + BATCH)
      const generated = await generateItems(user.id, buildPrompt({ grade, subject, topic, excerpts }), excerpts.length)
      items.push(...generated)
    }
    if (!items.length) return NextResponse.json({ error: 'Sorular üretilemedi, lütfen tekrar deneyin.' }, { status: 502 })

    // question_index: aynı ders+konudaki önceki soruların devamı; "Çözülenler" listesine girer ve kâğıt okutmada QR eşleşmesi için gereklidir.
    const { data: previous } = await db.from('open_ended_sessions').select('question_index').eq('user_id', user.id).eq('subject', subject).eq('topic', topic).not('question_index', 'is', null).order('question_index', { ascending: false }).limit(1)
    const baseIndex = previous?.length ? Number(previous[0].question_index) + 1 : 0
    const rows = items.map((item, i) => ({
      user_id: user.id, grade, subject, topic, question_index: baseIndex + i, scenario: item.scenario, question: item.question, rubric: item.rubric, figure_svg: item.figureSvg || null,
      total_possible: item.rubric.reduce((sum, r) => sum + r.maxPoints, 0),
    }))
    const { data: created, error } = await db.from('open_ended_sessions').insert(rows).select('id,scenario,question,rubric,total_possible,figure_svg')
    if (error || !created?.length) return NextResponse.json({ error: 'Sorular kaydedilemedi.' }, { status: 500 })

    // Açık uçlu soru havuzuna (şekilleriyle birlikte) ekle; hata soru üretimini bozmaz.
    await Promise.all(items.map((item, i) => addToAusPool(db, {
      source: 'student_ai', sourceRef: created[i]?.id ?? null, grade, subject, topic,
      scenario: item.scenario, question: item.question, rubric: item.rubric, figureSvg: item.figureSvg,
    })))

    await db.from('profiles').update({
      monthly_test_count: (profile.monthly_test_count || 0) + created.length,
      daily_test_count: dailyCount + created.length,
      daily_test_date: today,
    }).eq('id', user.id)

    return NextResponse.json({
      requested: count,
      questions: created.map(row => ({ sessionId: row.id, scenario: row.scenario, question: row.question, rubric: row.rubric, totalPossible: row.total_possible, figureSvg: row.figure_svg || null })),
    })
  } catch (error) {
    return errorResponse('open-ended/practice-batch', error, 'Bir hata oluştu, tekrar dene.')
  }
}
