'use client'
// Detaylı öğrenci raporu (deneme analizi raporuna benzer). Tek tıkla açılır; "Yazdır / PDF" ile kaydedilir.
// SS = soru sayısı, D = doğru, Y = yanlış, B = boş; Net = D − Y/3. Veriler learning_events + MEB kazanım kataloğundan hesaplanır.
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { printPage } from '@/lib/print-page'
import type { DetailedReport, ObjectiveRow, SubjectRow, TrendPoint, UnitRow } from '@/lib/student-detail-report'

type Payload = { student: { name: string | null; school: string | null; grade: string | null; classNumber: string | null; targetExam: string | null }; generatedAt: string; truncated: boolean; report: DetailedReport }

const fmt = (value: number) => value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('tr-TR') : '—')
const DARK = '#2f3b36'

const th: React.CSSProperties = { background: DARK, color: '#fff', padding: '6px 8px', fontSize: 12, textAlign: 'center' }
const td: React.CSSProperties = { padding: '5px 8px', fontSize: 12, textAlign: 'center', borderBottom: '1px solid #ddd' }
const tdLeft: React.CSSProperties = { ...td, textAlign: 'left' }

function LineChart({ points, height = 110 }: { points: TrendPoint[]; height?: number }) {
  if (points.length < 2) return <div style={{ fontSize: 12, color: '#777', padding: '1rem 0' }}>Grafik için en az iki haftalık veri gerekir.</div>
  const width = 320
  const x = (i: number) => 28 + (i * (width - 40)) / (points.length - 1)
  const y = (pct: number) => 10 + ((100 - pct) * (height - 30)) / 100
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.pct)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Haftalık başarı yüzdesi">
      {[0, 50, 100].map(v => <g key={v}><line x1={28} x2={width - 12} y1={y(v)} y2={y(v)} stroke="#ddd" /><text x={2} y={y(v) + 3} fontSize={9} fill="#777">%{v}</text></g>)}
      <path d={`${path} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="#9aa5a0" opacity={0.35} />
      <path d={path} fill="none" stroke={DARK} strokeWidth={2} />
      {points.map((p, i) => <g key={p.label}><circle cx={x(i)} cy={y(p.pct)} r={3} fill={DARK} /><text x={x(i)} y={height - 3} fontSize={8} textAnchor="middle" fill="#555">{p.label.slice(5)}</text></g>)}
    </svg>
  )
}

function SubjectBars({ subjects }: { subjects: SubjectRow[] }) {
  return (
    <div>
      {subjects.map(subject => (
        <div key={subject.subject} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{ width: 150, fontSize: 12 }}>{subject.subject}</div>
          <div style={{ flex: 1, height: 16, background: '#cfd6d2', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: `${subject.pct}%`, height: '100%', background: DARK }} />
          </div>
          <div style={{ width: 90, fontSize: 12, textAlign: 'right' }}>Net {fmt(subject.net)} / {subject.ss}</div>
        </div>
      ))}
    </div>
  )
}

function PriorityTable({ title, rows, total, unit }: { title: string; rows: UnitRow[]; total: number; unit: string }) {
  return (
    <div style={{ marginBottom: 14, breakInside: 'avoid' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th colSpan={9} style={{ ...th, textAlign: 'left' }}>{title}</th></tr>
          <tr>{['NO', 'DERS', 'KONU', 'SS', 'D', 'Y', 'B', 'NET', unit === 'puan' ? 'KP' : 'Kayıp net', 'Başarı'].map(h => <th key={h} style={th}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={10} style={td}>Bu listede konu yok.</td></tr>}
          {rows.map((row, i) => (
            <tr key={`${row.subject}-${row.unit}`} style={{ background: i % 2 ? '#f1f1f1' : '#fff' }}>
              <td style={td}>{i + 1}</td><td style={tdLeft}>{row.subject}</td><td style={tdLeft}>{row.unit}</td>
              <td style={td}>{row.ss}</td><td style={td}>{row.d}</td><td style={td}>{row.y}</td><td style={td}>{row.b}</td>
              <td style={td}>{fmt(row.net)}</td><td style={td}>{fmt(row.kp)}</td><td style={td}>%{row.pct}</td>
            </tr>
          ))}
          <tr><td colSpan={8} style={{ ...tdLeft, fontWeight: 700 }}>{unit === 'puan' ? 'Toplam Kayıp Puan (KP)' : 'Toplam kayıp net'}</td><td style={{ ...td, fontWeight: 700 }}>{fmt(total)}</td><td style={td} /></tr>
        </tbody>
      </table>
    </div>
  )
}

function DetailInner() {
  const router = useRouter()
  const params = useSearchParams()
  const studentId = params.get('studentId')
  const [data, setData] = useState<Payload | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/login'); return }
      const response = await fetch(`/api/report/detailed${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`, { headers: { Authorization: `Bearer ${session.access_token}` } })
      if (!active) return
      if (response.ok) setData(await response.json())
      else setError(response.status === 403 ? 'Bu raporu görme yetkin yok.' : 'Rapor hazırlanamadı. Lütfen tekrar dene.')
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [router, studentId])

  if (loading) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><div className="spinner" /></main>
  if (error || !data) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem' }}><div className="card" style={{ maxWidth: 420, textAlign: 'center' }}>{error || 'Rapor bulunamadı.'}<div style={{ marginTop: 12 }}><Link href="/report" className="btn btn-sm">Rapora dön</Link></div></div></main>

  const { student, report } = data
  const noData = report.totals.ss === 0
  const objectiveGroups = report.subjects.map(subject => ({ subject: subject.subject, rows: report.objectives.filter((o: ObjectiveRow) => o.subject === subject.subject) })).filter(group => group.rows.length > 0)

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)', padding: '1rem' }}>
      <div className="no-print" style={{ maxWidth: 900, margin: '0 auto 12px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {studentId ? <button className="btn btn-sm" onClick={() => router.back()}>← Geri dön</button> : <Link href="/report" className="btn btn-sm">← Rapora dön</Link>}
        <button className="btn btn-sm btn-primary" onClick={() => printPage({ orientation: 'portrait' })}>🖨️ Yazdır / PDF olarak kaydet</button>
      </div>
      <div data-print-content data-print-title="Pratium Detaylı Öğrenci Raporu" style={{ maxWidth: 900, margin: '0 auto', background: '#fff', color: '#222', padding: '1.25rem', borderRadius: 12 }}>
        <header style={{ borderBottom: '2px solid #222', paddingBottom: 8, marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: '#555', letterSpacing: '0.04em' }}>{(student.school || 'PRATİUM').toLocaleUpperCase('tr')} · PRATİUM DETAYLI ÖĞRENCİ RAPORU</div>
          <h1 style={{ fontSize: 26, margin: '2px 0 4px' }}>{student.name || 'Öğrenci'}</h1>
          <div style={{ fontSize: 12, color: '#444' }}>
            {student.grade ? `Sınıf: ${student.grade}` : ''}{student.classNumber ? ` · No: ${student.classNumber}` : ''} · {report.totals.sessions} çalışma · {report.totals.ss} soru
            {report.score ? <> · Tahmini puan: <strong>{fmt(report.score.current)}</strong></> : null} · Dönem: {fmtDate(report.totals.from)} – {fmtDate(report.totals.to)}
          </div>
        </header>

        {noData ? <p style={{ fontSize: 14 }}>Henüz rapor oluşturacak kadar çözülmüş soru yok. Birkaç test çözdükten sonra bu rapor otomatik olarak dolacak.</p> : <>
          <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>ORTALAMA NETLER</h2>
          <SubjectBars subjects={report.subjects} />

          <h2 style={{ fontSize: 15, margin: '18px 0 6px' }}>KONU GRUBU ANALİZİ</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
            <thead><tr>{['DERS', 'SS', 'D', 'Y', 'B', 'NET', report.scoring.pointsEnabled ? 'Alınan' : null, report.scoring.pointsEnabled ? 'Kayıp' : null, 'Başarı'].filter(Boolean).map(h => <th key={h as string} style={th}>{h}</th>)}</tr></thead>
            <tbody>
              {report.subjects.map((s, i) => (
                <tr key={s.subject} style={{ background: i % 2 ? '#f1f1f1' : '#fff' }}>
                  <td style={tdLeft}>{s.subject}</td><td style={td}>{s.ss}</td><td style={td}>{s.d}</td><td style={td}>{s.y}</td><td style={td}>{s.b}</td><td style={td}>{fmt(s.net)}</td>
                  {report.scoring.pointsEnabled && <><td style={td}>{s.earnedPoints === null ? '—' : fmt(s.earnedPoints)}</td><td style={td}>{s.lostPoints === null ? '—' : fmt(s.lostPoints)}</td></>}
                  <td style={td}>%{s.pct}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>HAFTALIK BAŞARI YÜZDESİ</h2>
          <LineChart points={report.overallTrend} />
          {report.subjectTrends.filter(t => t.points.length >= 2).length > 0 && <>
            <h2 style={{ fontSize: 15, margin: '14px 0 6px' }}>DERS NET KARŞILAŞTIRMASI (HAFTALIK %)</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
              {report.subjectTrends.filter(t => t.points.length >= 2).map(t => <div key={t.subject} style={{ breakInside: 'avoid' }}><div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center' }}>{t.subject}</div><LineChart points={t.points} height={95} /></div>)}
            </div>
          </>}

          {report.lgsExams.length > 0 && <>
            <h2 style={{ fontSize: 15, margin: '18px 0 6px' }}>DEĞERLENDİRİLEN LGS DENEMELERİ</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
              <thead><tr>{['TARİH', 'Türkçe', 'Matematik', 'Fen', 'İnkılap', 'İngilizce', 'Din', 'NET', 'PUAN'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {report.lgsExams.map((exam, i) => (
                  <tr key={exam.date} style={{ background: i % 2 ? '#f1f1f1' : '#fff' }}>
                    <td style={tdLeft}>{fmtDate(exam.date)}</td>
                    {['turkce', 'matematik', 'fen', 'inkilap', 'ingilizce', 'din'].map(key => <td key={key} style={td}>{key in exam.nets ? fmt(exam.nets[key]) : '—'}</td>)}
                    <td style={td}>{exam.totalNet === null ? '—' : fmt(exam.totalNet)}</td><td style={td}>{exam.score === null ? '—' : fmt(exam.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>}

          <h2 style={{ fontSize: 15, margin: '18px 0 6px' }}>ÖNCELİKLİ KONU LİSTESİ</h2>
          <p style={{ fontSize: 12, color: '#444', margin: '0 0 8px' }}>Kayıp {report.scoring.pointsEnabled ? 'puanı' : 'neti'} en yüksek konulardan başlanır; 1. öncelik toplam kaybın yaklaşık yarısını oluşturur.</p>
          <PriorityTable title="1. ÖNCELİKLİ KONU LİSTESİ" rows={report.priority1} total={report.priority1Total} unit={report.scoring.kpUnit} />
          <PriorityTable title="2. ÖNCELİKLİ KONU LİSTESİ" rows={report.priority2} total={report.priority2Total} unit={report.scoring.kpUnit} />
          {report.score && (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 6 }}>
              <thead><tr><th style={th}>MEVCUT DURUM</th><th style={th}>1. ÖNCELİK</th><th style={th}>2. ÖNCELİK</th></tr></thead>
              <tbody><tr><td style={td}>{fmt(report.score.current)}</td><td style={td}>{fmt(report.score.priority1)}</td><td style={td}>{fmt(report.score.priority2)}</td></tr></tbody>
            </table>
          )}
          <p style={{ fontSize: 11, color: '#555', margin: '0 0 14px' }}>{report.scoring.note} Projeksiyon, ilgili konularda tam başarıya ulaşıldığında erişilebilecek en yüksek (potansiyel) değeri gösterir.</p>

          <h2 style={{ fontSize: 15, margin: '18px 0 6px' }}>KONU BAŞARI ANALİZİ (KAZANIM BAZLI)</h2>
          {objectiveGroups.length === 0
            ? <p style={{ fontSize: 12, color: '#555' }}>Kazanımla eşleşmiş soru henüz yok. Kazanım eşleşmesi olan sorular çözüldükçe bu bölüm dolar.</p>
            : <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr>{['KONU / KAZANIM', 'SS', 'D', 'Y', 'B', 'NET', report.scoring.pointsEnabled ? 'KP' : 'Kayıp net', 'Başarı'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {objectiveGroups.map(group => [
                    <tr key={`h-${group.subject}`}><td colSpan={8} style={{ ...tdLeft, background: DARK, color: '#fff', fontWeight: 700 }}>{group.subject}</td></tr>,
                    ...group.rows.map((row, i) => (
                      <tr key={row.code} style={{ background: i % 2 ? '#f1f1f1' : '#fff', breakInside: 'avoid' }}>
                        <td style={tdLeft}><span style={{ color: '#666' }}>{row.code}</span> — {row.title}</td><td style={td}>{row.ss}</td><td style={td}>{row.d}</td><td style={td}>{row.y}</td><td style={td}>{row.b}</td><td style={td}>{fmt(row.net)}</td><td style={td}>{fmt(row.kp)}</td><td style={td}>%{row.pct}</td>
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>}
          <p style={{ fontSize: 11, color: '#555', marginTop: 8 }}>Kazanım eşleşmesi olan soru: {report.coverage.withObjective} / {report.coverage.events}. Eşleşmeyen sorular konu başlığıyla yukarıdaki konu listelerine dahildir.</p>
        </>}

        <footer style={{ marginTop: 16, paddingTop: 8, borderTop: '1px solid #ccc', fontSize: 10.5, color: '#666', lineHeight: 1.5 }}>
          SS: soru sayısı · D: doğru · Y: yanlış · B: boş · Net = D − Y/3 · KP: kayıp puan (ilgili konuda tam başarıyla kazanılabilecek tahmini puan).{data.truncated ? ' Rapor en son kayıtlarla sınırlandırıldı.' : ''} Hazırlanma: {fmtDate(data.generatedAt)} · Pratium
        </footer>
      </div>
    </main>
  )
}

export default function DetailedReportPage() {
  return <Suspense fallback={<main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><div className="spinner" /></main>}><DetailInner /></Suspense>
}
