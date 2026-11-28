// Öğrenci detaylı performans raporu (deneme analizi benzeri): ders/konu/kazanım bazında SS-D-Y-B-Net-Kayıp Puan-Başarı.
// Saf fonksiyonlar: veritabanı yok, test edilebilir. Kaynak: learning_events (her soru için sonuç) + kazanım kataloğu + LGS deneme oturumları.
// SS = soru sayısı, D = doğru, Y = yanlış, B = boş. Net = D − Y/3 (LGS kuralı).

export const WRONG_PER_CORRECT = 3
export const LGS_BASE_SCORE = 100
export const LGS_MAX_SCORE = 500

export interface ReportEvent { subject: string | null; grade: string | null; topic: string | null; learning_objective_id: string | null; result: string | null; occurred_at: string; source_id: string | null }
export interface CatalogEntry { id: string; objective_code: string; title: string; unit: string | null; topic: string | null }
export interface LgsExamRow { completed_at: string | null; section_nets: Record<string, { net?: number; correct?: number; wrong?: number; empty?: number }> | null; total_net: number | null; estimated_score: number | null }

export interface Tally { ss: number; d: number; y: number; b: number }
export interface TallyRow extends Tally { net: number; pct: number }
export interface SubjectRow extends TallyRow { subject: string; avgPerExam: number; earnedPoints: number | null; lostPoints: number | null }
export interface UnitRow extends TallyRow { subject: string; unit: string; kp: number; mapped: boolean }
export interface ObjectiveRow extends TallyRow { subject: string; unit: string; code: string; title: string; kp: number }
export interface SessionRow extends TallyRow { id: string; date: string; subject: string; topic: string }
export interface TrendPoint { label: string; pct: number; ss: number }

export interface DetailedReport {
  scoring: { pointsEnabled: boolean; kpUnit: 'puan' | 'net'; subjectsWithData: number; note: string }
  totals: TallyRow & { sessions: number; from: string | null; to: string | null }
  subjects: SubjectRow[]
  score: { current: number; priority1: number; priority2: number } | null
  sessions: SessionRow[]
  overallTrend: TrendPoint[]
  subjectTrends: Array<{ subject: string; points: TrendPoint[] }>
  units: UnitRow[]
  priority1: UnitRow[]
  priority2: UnitRow[]
  priority1Total: number
  priority2Total: number
  objectives: ObjectiveRow[]
  lgsExams: Array<{ date: string; nets: Record<string, number>; totalNet: number | null; score: number | null }>
  coverage: { events: number; withObjective: number }
}

const round2 = (value: number) => Math.round(value * 100) / 100

export function foldSubject(value: string | null | undefined): string {
  return (value || '').toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** LGS ağırlıkları: Türkçe/Matematik/Fen ×4 (20'şer soru), Sosyal/İnkılap, İngilizce, Din ×1 (10'ar soru). */
export function lgsWeight(subject: string): { coef: number; perExam: number } | null {
  const key = foldSubject(subject)
  if (key.startsWith('turkce')) return { coef: 4, perExam: 20 }
  if (key.startsWith('matematik')) return { coef: 4, perExam: 20 }
  if (key.startsWith('fen bilimleri')) return { coef: 4, perExam: 20 }
  if (key.startsWith('sosyal bilgiler') || key.includes('inkilap')) return { coef: 1, perExam: 10 }
  if (key.startsWith('ingilizce')) return { coef: 1, perExam: 10 }
  if (key.startsWith('din kulturu')) return { coef: 1, perExam: 10 }
  return null
}

export function netOf(tally: Tally): number { return round2(tally.d - tally.y / WRONG_PER_CORRECT) }
const finish = (tally: Tally): TallyRow => {
  const net = netOf(tally)
  return { ...tally, net, pct: tally.ss > 0 ? Math.round((Math.max(0, net) / tally.ss) * 100) : 0 }
}
const emptyTally = (): Tally => ({ ss: 0, d: 0, y: 0, b: 0 })
function add(tally: Tally, result: string | null) {
  tally.ss += 1
  if (result === 'correct') tally.d += 1
  else if (result === 'incorrect') tally.y += 1
  else tally.b += 1
}

function weekLabel(iso: string): string {
  const date = new Date(iso)
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7)) // pazartesi
  return start.toISOString().slice(0, 10)
}

export function buildDetailedReport(input: { events: ReportEvent[]; catalog: Map<string, CatalogEntry>; lgsExams?: LgsExamRow[]; grade?: string | null; targetExam?: string | null }): DetailedReport {
  const events = input.events.filter(event => event.result === 'correct' || event.result === 'incorrect' || event.result === 'skipped')
  const subjectOf = (event: ReportEvent) => (event.subject || 'Diğer').trim() || 'Diğer'

  const totalsTally = emptyTally()
  const bySubject = new Map<string, Tally>()
  const byUnit = new Map<string, { subject: string; unit: string; tally: Tally; mapped: boolean }>()
  const byObjective = new Map<string, { subject: string; unit: string; code: string; title: string; tally: Tally }>()
  const bySession = new Map<string, { date: string; subject: string; topic: string; tally: Tally }>()
  const weekly = new Map<string, Tally>()
  const weeklyBySubject = new Map<string, Map<string, Tally>>()
  let withObjective = 0
  let from: string | null = null
  let to: string | null = null

  for (const event of events) {
    const subject = subjectOf(event)
    add(totalsTally, event.result)
    add(bySubject.get(subject) || (bySubject.set(subject, emptyTally()), bySubject.get(subject)!), event.result)
    if (!from || event.occurred_at < from) from = event.occurred_at
    if (!to || event.occurred_at > to) to = event.occurred_at

    const catalog = event.learning_objective_id ? input.catalog.get(event.learning_objective_id) : undefined
    const unitName = ((catalog?.unit || catalog?.topic || event.topic) || subject).trim()
    const unitKey = `${subject}|${unitName}`
    const unit = byUnit.get(unitKey) || (byUnit.set(unitKey, { subject, unit: unitName, tally: emptyTally(), mapped: Boolean(catalog) }), byUnit.get(unitKey)!)
    unit.mapped = unit.mapped || Boolean(catalog)
    add(unit.tally, event.result)

    if (catalog) {
      withObjective += 1
      const objective = byObjective.get(catalog.id) || (byObjective.set(catalog.id, { subject, unit: unitName, code: catalog.objective_code, title: catalog.title, tally: emptyTally() }), byObjective.get(catalog.id)!)
      add(objective.tally, event.result)
    }
    if (event.source_id) {
      const session = bySession.get(event.source_id) || (bySession.set(event.source_id, { date: event.occurred_at, subject, topic: event.topic || subject, tally: emptyTally() }), bySession.get(event.source_id)!)
      if (event.occurred_at < session.date) session.date = event.occurred_at
      add(session.tally, event.result)
    }
    const week = weekLabel(event.occurred_at)
    add(weekly.get(week) || (weekly.set(week, emptyTally()), weekly.get(week)!), event.result)
    const subjectWeeks = weeklyBySubject.get(subject) || (weeklyBySubject.set(subject, new Map()), weeklyBySubject.get(subject)!)
    add(subjectWeeks.get(week) || (subjectWeeks.set(week, emptyTally()), subjectWeeks.get(week)!), event.result)
  }

  // ── Puan: LGS ağırlıklı tahmin (yalnızca ortaokul 5–8 ve en az 3 LGS dersi verisi varsa) ──
  const gradeNumber = Number(((input.grade || '').match(/(\d{1,2})/) || [])[1])
  const middleSchool = gradeNumber >= 5 && gradeNumber <= 8
  // LGS'de tek bir sosyal ders yuvası vardır: Sosyal Bilgiler (5–7) ile İnkılap Tarihi aynı yuvada birleştirilir (çift ağırlık verilmez).
  const slotKey = (subject: string): string => {
    const key = foldSubject(subject)
    return key.startsWith('sosyal bilgiler') || key.includes('inkilap') ? 'sosyal' : key
  }
  const slots = new Map<string, { coef: number; perExam: number; tally: Tally }>()
  for (const [subject, tally] of bySubject.entries()) {
    const weight = lgsWeight(subject)
    if (!weight) continue
    const key = slotKey(subject)
    const slot = slots.get(key) || { coef: weight.coef, perExam: weight.perExam, tally: emptyTally() }
    slot.tally = { ss: slot.tally.ss + tally.ss, d: slot.tally.d + tally.d, y: slot.tally.y + tally.y, b: slot.tally.b + tally.b }
    slots.set(key, slot)
  }
  const weighted = [...slots.values()].filter(slot => slot.tally.ss >= 10)
  // Puan/projeksiyon yalnızca LGS'ye hazırlanan öğrenci için anlamlıdır: 8. sınıf veya hedef sınav olarak LGS seçilmiş olmalı.
  const lgsTrack = gradeNumber === 8 || foldSubject(input.targetExam) === 'lgs'
  const pointsEnabled = middleSchool && lgsTrack && weighted.length >= 3
  const totalWeight = weighted.reduce((sum, slot) => sum + slot.coef * slot.perExam, 0)
  const pointsPerNetOf = (subject: string): { perNet: number; exams: number } | null => {
    if (!pointsEnabled) return null
    const slot = slots.get(slotKey(subject))
    if (!slot || slot.tally.ss < 10) return null
    return { perNet: ((LGS_MAX_SCORE - LGS_BASE_SCORE) * slot.coef) / totalWeight, exams: slot.tally.ss / slot.perExam }
  }

  const subjects: SubjectRow[] = [...bySubject.entries()].map(([subject, tally]) => {
    const row = finish(tally)
    const points = pointsPerNetOf(subject)
    const perExamQuestions = lgsWeight(subject)?.perExam
    return {
      subject, ...row,
      avgPerExam: perExamQuestions ? round2(row.net / Math.max(1, tally.ss / perExamQuestions)) : row.net,
      earnedPoints: points ? round2((row.net / points.exams) * points.perNet) : null,
      lostPoints: points ? round2(((tally.ss - row.net) / points.exams) * points.perNet) : null,
    }
  }).sort((a, b) => b.ss - a.ss)

  const kpOf = (subject: string, tally: Tally): number => {
    const lostNet = tally.ss - netOf(tally)
    const points = pointsPerNetOf(subject)
    return round2(points ? (lostNet / points.exams) * points.perNet : lostNet)
  }

  const units: UnitRow[] = [...byUnit.values()].map(item => ({ subject: item.subject, unit: item.unit, mapped: item.mapped, ...finish(item.tally), kp: kpOf(item.subject, item.tally) })).sort((a, b) => b.kp - a.kp || b.ss - a.ss)
  const lossTotal = units.reduce((sum, unit) => sum + unit.kp, 0)
  const priority1: UnitRow[] = []
  let cumulative = 0
  for (const unit of units) {
    if (unit.kp <= 0) break
    if (priority1.length > 0 && cumulative >= lossTotal / 2) break
    priority1.push(unit)
    cumulative += unit.kp
  }
  const priority2 = units.filter(unit => unit.kp > 0 && !priority1.includes(unit))
  const priority1Total = round2(priority1.reduce((sum, unit) => sum + unit.kp, 0))
  const priority2Total = round2(priority2.reduce((sum, unit) => sum + unit.kp, 0))

  let score: DetailedReport['score'] = null
  if (pointsEnabled) {
    const weightedRate = weighted.reduce((sum, slot) => sum + slot.coef * slot.perExam * (Math.max(0, netOf(slot.tally)) / slot.tally.ss), 0) / totalWeight
    const current = round2(LGS_BASE_SCORE + (LGS_MAX_SCORE - LGS_BASE_SCORE) * weightedRate)
    score = { current, priority1: round2(Math.min(LGS_MAX_SCORE, current + priority1Total)), priority2: round2(Math.min(LGS_MAX_SCORE, current + priority1Total + priority2Total)) }
  }

  const objectives: ObjectiveRow[] = [...byObjective.values()].map(item => ({ subject: item.subject, unit: item.unit, code: item.code, title: item.title, ...finish(item.tally), kp: kpOf(item.subject, item.tally) })).sort((a, b) => a.subject.localeCompare(b.subject, 'tr') || b.kp - a.kp)

  const sessions: SessionRow[] = [...bySession.entries()].map(([id, item]) => ({ id, date: item.date, subject: item.subject, topic: item.topic, ...finish(item.tally) })).sort((a, b) => a.date.localeCompare(b.date))
  const toTrend = (map: Map<string, Tally>): TrendPoint[] => [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([label, tally]) => ({ label, ss: tally.ss, pct: finish(tally).pct }))

  const lgsExams = (input.lgsExams || []).filter(exam => exam.completed_at).map(exam => ({
    date: exam.completed_at as string,
    nets: Object.fromEntries(Object.entries(exam.section_nets || {}).map(([key, value]) => [key, Number(value?.net ?? 0)])),
    totalNet: exam.total_net === null ? null : Number(exam.total_net),
    score: exam.estimated_score === null ? null : Number(exam.estimated_score),
  })).sort((a, b) => a.date.localeCompare(b.date))

  const subjectsWithData = weighted.length
  return {
    scoring: {
      pointsEnabled, kpUnit: pointsEnabled ? 'puan' : 'net', subjectsWithData,
      note: pointsEnabled
        ? `Puanlar, çözdüğün sorulardan LGS ağırlıklarıyla (Türkçe/Matematik/Fen ×4, diğer dersler ×1) hesaplanan tahminidir; ${subjectsWithData}/6 ders verisiyle normalize edilmiştir. Resmî sınav puanı değildir.`
        : 'Puan tahmini yalnızca LGS hedefi olan veya 8. sınıf öğrencileri için, en az 3 LGS dersinde (ders başına ≥10 soru) veriyle hesaplanır; bu rapor için kayıp değerler net cinsindendir.',
    },
    totals: { ...finish(totalsTally), sessions: bySession.size, from, to },
    subjects, score, sessions,
    overallTrend: toTrend(weekly),
    subjectTrends: [...weeklyBySubject.entries()].map(([subject, map]) => ({ subject, points: toTrend(map) })).sort((a, b) => a.subject.localeCompare(b.subject, 'tr')),
    units, priority1, priority2, priority1Total, priority2Total, objectives, lgsExams,
    coverage: { events: events.length, withObjective },
  }
}

export interface DetailedReportPayload {
  student: { name: string | null; school: string | null; grade: string | null; classNumber: string | null; targetExam: string | null }
  generatedAt: string
  truncated: boolean
  report: DetailedReport
}

export interface WeekSlot { label: string; pct: number | null; ss: number }

/** Haftalık noktaları kesintisiz hafta eksenine açar: veri olmayan haftalar `null` kalır (sıfır gibi çizilmez). */
export function expandWeeks(points: TrendPoint[], maxWeeks = 52): WeekSlot[] {
  if (points.length === 0) return []
  const day = 86_400_000
  const byLabel = new Map(points.map(point => [point.label, point]))
  const first = Date.parse(`${points[0].label}T00:00:00Z`)
  const last = Date.parse(`${points[points.length - 1].label}T00:00:00Z`)
  const span = Math.round((last - first) / (7 * day)) + 1
  if (!Number.isFinite(span) || span > maxWeeks) return points.map(point => ({ label: point.label, pct: point.pct, ss: point.ss }))
  const slots: WeekSlot[] = []
  for (let i = 0; i < span; i++) {
    const label = new Date(first + i * 7 * day).toISOString().slice(0, 10)
    const point = byLabel.get(label)
    slots.push({ label, pct: point ? point.pct : null, ss: point ? point.ss : 0 })
  }
  return slots
}
