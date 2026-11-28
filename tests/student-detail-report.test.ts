import test from 'node:test'
import assert from 'node:assert/strict'
import { buildDetailedReport, netOf, lgsWeight, type ReportEvent, type CatalogEntry } from '../lib/student-detail-report'

const ev = (subject: string, topic: string, result: string, objective: string | null = null, source = 's1', at = '2026-11-02T10:00:00Z'): ReportEvent =>
  ({ subject, grade: 'ortaokul 7. sinif', topic, learning_objective_id: objective, result, occurred_at: at, source_id: source })
const many = (subject: string, topic: string, d: number, y: number, b: number, objective: string | null = null): ReportEvent[] => [
  ...Array(d).fill(0).map(() => ev(subject, topic, 'correct', objective)),
  ...Array(y).fill(0).map(() => ev(subject, topic, 'incorrect', objective)),
  ...Array(b).fill(0).map(() => ev(subject, topic, 'skipped', objective)),
]

test('net = doğru − yanlış/3 (Derslig Matematik satırı: 69 D, 24 Y → 61)', () => {
  assert.equal(netOf({ ss: 100, d: 69, y: 24, b: 7 }), 61)
  assert.equal(netOf({ ss: 100, d: 82, y: 18, b: 0 }), 76)
})

test('lgs ağırlıkları dersleri tanır', () => {
  assert.deepEqual(lgsWeight('Matematik'), { coef: 4, perExam: 20 })
  assert.deepEqual(lgsWeight('Din Kültürü ve Ahlak Bilgisi'), { coef: 1, perExam: 10 })
  assert.deepEqual(lgsWeight('T.C. İnkılap Tarihi'), { coef: 1, perExam: 10 })
  assert.equal(lgsWeight('Beden Eğitimi'), null)
})

test('SS/D/Y/B ders ve konu bazında toplanır, kazanım katalogdan gelir', () => {
  const catalog = new Map<string, CatalogEntry>([['o1', { id: 'o1', objective_code: 'M.7.1.1', title: 'Rasyonel sayıları karşılaştırır', unit: 'Rasyonel Sayılar', topic: null }]])
  const events = [...many('Matematik', 'Kesirler', 6, 3, 1, 'o1'), ...many('Matematik', 'Tam Sayılar', 4, 1, 0)]
  const report = buildDetailedReport({ events, catalog, grade: '7. sınıf' })
  const math = report.subjects.find(s => s.subject === 'Matematik')!
  assert.deepEqual([math.ss, math.d, math.y, math.b], [15, 10, 4, 1])
  assert.equal(math.net, 8.67)
  const unit = report.units.find(u => u.unit === 'Rasyonel Sayılar')!
  assert.deepEqual([unit.ss, unit.d, unit.y, unit.b, unit.mapped], [10, 6, 3, 1, true])
  assert.equal(report.objectives.length, 1)
  assert.equal(report.objectives[0].code, 'M.7.1.1')
  assert.equal(report.coverage.withObjective, 10)
})

test('en az 3 LGS dersi yoksa puan tahmini yapılmaz, kayıp net cinsinden', () => {
  const report = buildDetailedReport({ events: many('Matematik', 'A', 8, 2, 0).concat(many('Fen Bilimleri', 'B', 5, 5, 0)), catalog: new Map(), grade: '7. sınıf' })
  assert.equal(report.score, null)
  assert.equal(report.scoring.kpUnit, 'net')
})

test('3 LGS dersiyle puan 100–500 arasında, öncelik listeleri toplam kaybı bölüştürür', () => {
  const events = [
    ...many('Matematik', 'Rasyonel Sayılar', 20, 15, 5), ...many('Matematik', 'Tam Sayılar', 30, 5, 5),
    ...many('Fen Bilimleri', 'Kuvvet ve Enerji', 10, 25, 5), ...many('Fen Bilimleri', 'Uzay', 30, 5, 5),
    ...many('Türkçe', 'Paragraf', 35, 5, 0),
  ]
  const report = buildDetailedReport({ events, catalog: new Map(), grade: '7. sınıf', targetExam: 'LGS' })
  assert.ok(report.score)
  assert.ok(report.score!.current >= 100 && report.score!.current <= 500)
  assert.ok(report.score!.priority1 > report.score!.current)
  assert.ok(report.score!.priority2 >= report.score!.priority1 && report.score!.priority2 <= 500)
  assert.ok(report.priority1.length >= 1)
  const all = report.priority1.length + report.priority2.length
  assert.equal(all, report.units.filter(u => u.kp > 0).length)
  assert.ok(report.priority1[0].kp >= report.priority1[report.priority1.length - 1].kp)
  assert.ok(Math.abs(report.priority1Total + report.priority2Total - report.units.reduce((s, u) => s + u.kp, 0)) < 0.05)
})

test('boş veri hata vermez', () => {
  const report = buildDetailedReport({ events: [], catalog: new Map() })
  assert.equal(report.totals.ss, 0)
  assert.equal(report.score, null)
  assert.deepEqual(report.priority1, [])
})

test('expandWeeks eksik haftaları sıfır yapmadan null bırakır', async () => {
  const { expandWeeks } = await import('../lib/student-detail-report')
  const slots = expandWeeks([{ label: '2026-09-07', pct: 40, ss: 10 }, { label: '2026-09-28', pct: 0, ss: 5 }])
  assert.deepEqual(slots.map(s => s.label), ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'])
  assert.deepEqual(slots.map(s => s.pct), [40, null, null, 0])
  assert.deepEqual(expandWeeks([]), [])
})

test('Sosyal Bilgiler ve İnkılap tek LGS sosyal yuvası sayılır (çift ağırlık yok)', () => {
  const events = [
    ...many('Matematik', 'A', 20, 0, 0), ...many('Fen Bilimleri', 'B', 20, 0, 0), ...many('Türkçe', 'C', 20, 0, 0),
    ...many('Sosyal Bilgiler', 'D', 6, 0, 0), ...many('T.C. İnkılap Tarihi ve Atatürkçülük', 'E', 6, 0, 0),
  ]
  const report = buildDetailedReport({ events, catalog: new Map(), grade: '7. sınıf', targetExam: 'LGS' })
  assert.equal(report.scoring.subjectsWithData, 4, '3 ders + 1 sosyal yuva')
  assert.equal(report.score!.current, 500, 'tam başarıda 500')
  // Matematik: 1 net = 400 × 4 / (4×20×3 + 10) = 400×4/250 puan; kayıp yok → 0
  const math = report.subjects.find(s => s.subject === 'Matematik')!
  assert.equal(math.lostPoints, 0)
})

test('LGS hedefi olmayan 5–7. sınıf öğrencisine puan/projeksiyon üretilmez; kayıp net cinsindendir', () => {
  const events = [...many('Matematik', 'A', 20, 5, 0), ...many('Fen Bilimleri', 'B', 20, 5, 0), ...many('Türkçe', 'C', 20, 5, 0)]
  for (const target of [null, 'yok', 'TYT_AYT']) {
    const report = buildDetailedReport({ events, catalog: new Map(), grade: 'ortaokul 6. sınıf', targetExam: target })
    assert.equal(report.score, null)
    assert.equal(report.scoring.kpUnit, 'net')
  }
  assert.ok(buildDetailedReport({ events, catalog: new Map(), grade: 'ortaokul 8. sinif' }).score, '8. sınıf için puan hesaplanır')
})
