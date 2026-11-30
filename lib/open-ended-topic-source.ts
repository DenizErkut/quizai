// Açık Uçlu Serbest Pratik (PDF kaynaklı): PDF metnini parçalara böler, her soru için farklı parça seçer,
// yapay zekanın döndürdüğü soru listesini doğrular. Saf fonksiyonlar (veritabanı/yapay zekâ yok) → test edilebilir.
import { normalizeRubricTo100, sanitizeFigureSvg, type ScenarioRubricItem } from './open-ended-scenarios'

export const MAX_PRACTICE_QUESTIONS = 10
export const MIN_SOURCE_CHARS = 200

export function normalizeKey(value: string | null | undefined): string {
  return (value || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()
}

export function clampQuestionCount(value: unknown): number {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) ? Math.min(MAX_PRACTICE_QUESTIONS, Math.max(1, n)) : 1
}

/** Metni paragraf sınırlarında yaklaşık `target` karakterlik parçalara böler; çok kısa parçalar komşusuna katılır. */
export function splitSourceIntoChunks(text: string, target = 1800): string[] {
  const paragraphs = text.replace(/\r/g, '').split(/\n{2,}/).map(p => p.replace(/[ \t]+/g, ' ').trim()).filter(Boolean)
  const chunks: string[] = []
  let current = ''
  for (const paragraph of paragraphs) {
    if (current && current.length + paragraph.length > target) { chunks.push(current); current = '' }
    current = current ? `${current}\n\n${paragraph}` : paragraph
    while (current.length > target * 1.6) { // tek devasa paragrafı böl
      const cut = current.lastIndexOf('. ', target)
      const at = cut > target * 0.5 ? cut + 1 : target
      chunks.push(current.slice(0, at).trim()); current = current.slice(at).trim()
    }
  }
  if (current) chunks.push(current)
  // 400 karakterden kısa parçaları bir öncekiyle birleştir
  const merged: string[] = []
  for (const chunk of chunks) {
    if (merged.length && chunk.length < 400) merged[merged.length - 1] += `\n\n${chunk}`
    else merged.push(chunk)
  }
  return merged
}

/** Her soru için ayrı bir parça seçer (parça sayısı soru sayısından azsa döngüyle yeniden kullanır). `seed` ile deterministik karıştırma. */
export function pickChunksForQuestions(chunks: string[], count: number, seed = 1): string[] {
  if (!chunks.length) return []
  const order = chunks.map((_, i) => i)
  let state = seed >>> 0 || 1
  for (let i = order.length - 1; i > 0; i--) { // xorshift tabanlı Fisher–Yates
    state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j], order[i]]
  }
  return Array.from({ length: count }, (_, k) => chunks[order[k % order.length]])
}

export type PracticeItem = { scenario: string; question: string; rubric: ScenarioRubricItem[]; figureSvg?: string | null }

/** Şekil zorunluluğu: matematik/geometri/coğrafya sorularında şekil şart; fen derslerinde gerekirse çizilir. */
export function figureRequirement(subject: string, topic = ''): 'required' | 'optional' {
  const text = normalizeKey(`${subject} ${topic}`)
  return /matematik|geometri|coğrafya|harita/.test(text) ? 'required' : 'optional'
}

/** AI çıktısını doğrular: senaryo+soru dolu, rubrik 1–6 kriter, toplam 100'e normalize. Geçersizler elenir. */
export function validatePracticeItems(raw: unknown, maxItems: number): PracticeItem[] {
  const list = Array.isArray(raw) ? raw : []
  const out: PracticeItem[] = []
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as { scenario?: unknown; question?: unknown; rubric?: unknown; figureSvg?: unknown }
    const scenario = typeof item.scenario === 'string' ? item.scenario.trim().slice(0, 1500) : ''
    const question = typeof item.question === 'string' ? item.question.trim().slice(0, 800) : ''
    const rubricRaw = Array.isArray(item.rubric) ? item.rubric.slice(0, 6) : []
    const rubric = rubricRaw.map(r => {
      const c = (r || {}) as { criterion?: unknown; maxPoints?: unknown; description?: unknown }
      return { criterion: String(c.criterion || '').trim().slice(0, 200), maxPoints: Math.max(1, Math.round(Number(c.maxPoints) || 1)), description: String(c.description || '').trim().slice(0, 600) }
    }).filter(r => r.criterion)
    if (scenario.length < 20 || question.length < 8 || rubric.length < 2) continue
    out.push({ scenario, question, rubric: normalizeRubricTo100(rubric), figureSvg: sanitizeFigureSvg(item.figureSvg) })
    if (out.length >= maxItems) break
  }
  return out
}
