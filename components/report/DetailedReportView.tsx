// Detaylı öğrenci raporunun sunumu (renkli tasarım). Veri ve hesap lib/student-detail-report.ts içindedir; burada yalnızca gösterim vardır.
import type { ObjectiveRow, SubjectRow, UnitRow, WeekSlot } from '@/lib/student-detail-report'
import { expandWeeks, type DetailedReportPayload } from '@/lib/student-detail-report'
import './detailed-report.css'

const num = (value: number) => value.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const int = (value: number) => value.toLocaleString('tr-TR')
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }) : '—')
const missing = '—'

function gradeText(grade: string | null): string {
  if (!grade) return ''
  const match = grade.match(/(\d{1,2})\s*\.?\s*s[ıi]n[ıi]f/i)
  return match ? `${match[1]}. SINIF` : grade.toLocaleUpperCase('tr')
}

function cssString(value: string): string {
  return `"${value.replace(/[\u0000-\u001f"\\]/g, ' ')}"`
}

const SERIES = ['#6554c0', '#117c80', '#356ab5']

function WeeklyChart({ slots, color, title, metric, compact }: { slots: WeekSlot[]; color: string; title: string; metric: string; compact?: boolean }) {
  const width = compact ? 380 : 560
  const height = compact ? 220 : 250
  const left = 40
  const right = 12
  const top = 12
  const bottom = 34
  const plotW = width - left - right
  const plotH = height - top - bottom
  const x = (index: number) => left + (slots.length <= 1 ? plotW / 2 : (index * plotW) / (slots.length - 1))
  const y = (pct: number) => top + ((100 - pct) * plotH) / 100
  const withData = slots.filter(slot => slot.pct !== null)
  const segments: Array<Array<{ i: number; pct: number }>> = []
  slots.forEach((slot, i) => {
    if (slot.pct === null) { segments.push([]); return }
    const last = segments[segments.length - 1]
    if (last && (last.length === 0 || last[last.length - 1].i === i - 1)) last.push({ i, pct: slot.pct })
    else segments.push([{ i, pct: slot.pct }])
  })
  const real = segments.filter(segment => segment.length > 0)
  const every = Math.max(1, Math.ceil(slots.length / (compact ? 5 : 10)))
  const step = slots.length <= 1 ? plotW : plotW / (slots.length - 1)
  const from = slots[0]?.label
  const to = slots[slots.length - 1]?.label
  const dm = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`
  const range = from && to ? `${date(`${from}T12:00:00Z`)} – ${date(`${to}T12:00:00Z`)}` : ''
  return (
    <figure className="rp-chart" style={{ margin: 0 }}>
      <h3>{title}</h3>
      <p>{metric} · {range} · Eksen: 0–100 %</p>
      {withData.length < 2
        ? <p className="rp-note">Grafik için en az iki farklı haftada çözülmüş soru gerekir.</p>
        : <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}: ${metric}`}>
            {[0, 25, 50, 75, 100].map(v => <g key={v}><line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke="#e3e8f1" /><text x={left - 6} y={y(v) + 3} fontSize={10} fill="#647089" textAnchor="end">%{v}</text></g>)}
            {slots.map((slot, i) => slot.pct === null ? <rect key={`g${slot.label}`} x={x(i) - step / 2} y={top} width={step} height={plotH} fill="#f5f7fc" stroke="#e3e8f1" strokeDasharray="3 3" /> : null)}
            {real.map((segment, k) => segment.length > 1 ? <path key={k} d={segment.map((p, n) => `${n === 0 ? 'M' : 'L'}${x(p.i)},${y(p.pct)}`).join(' ')} fill="none" stroke={color} strokeWidth={2.4} strokeLinejoin="round" /> : null)}
            {slots.map((slot, i) => slot.pct === null ? null : <circle key={slot.label} cx={x(i)} cy={y(slot.pct)} r={3.4} fill={color}><title>{`${dm(slot.label)}: %${slot.pct} (${slot.ss} soru)`}</title></circle>)}
            {slots.map((slot, i) => i % every === 0 ? <text key={`l${slot.label}`} x={x(i)} y={height - 12} fontSize={10} fill="#647089" textAnchor="middle">{dm(slot.label)}</text> : null)}
            <text x={left + plotW / 2} y={height - 1} fontSize={9} fill="#647089" textAnchor="middle">Hafta başlangıcı (gün.ay)</text>
          </svg>}
      <div className="rp-legend"><span><i style={{ background: color }} />Haftalık başarı (%)</span>{slots.some(slot => slot.pct === null) && <span><i className="gap" />Veri yok (o hafta soru çözülmedi)</span>}</div>
    </figure>
  )
}

function Header({ label }: { label: string }) {
  return (
    <header className="rp-head">
      {/* Resmî Pratium logosu; oranları bozulmadan kullanılır. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="rp-logo" src="/pratium-logo-report.png" alt="Pratium" />
      <div className="rp-tag">ÖĞRENCİ GELİŞİM RAPORU<br /><span style={{ fontWeight: 400 }}>{label}</span></div>
    </header>
  )
}

function SubjectTable({ subjects, points }: { subjects: SubjectRow[]; points: boolean }) {
  return (
    <div className="rp-wrap">
      <table>
        <colgroup><col style={{ width: points ? '30%' : '40%' }} /><col style={{ width: '8%' }} /><col style={{ width: '7%' }} /><col style={{ width: '7%' }} /><col style={{ width: '6%' }} /><col style={{ width: '11%' }} />{points && <><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /></>}<col style={{ width: '11%' }} /></colgroup>
        <thead><tr><th>Ders</th>{['SS', 'D', 'Y', 'B', 'Net'].map(h => <th key={h} className="numeric">{h}</th>)}{points && <><th className="numeric">Alınan</th><th className="numeric">Kayıp</th></>}<th className="numeric">Başarı</th></tr></thead>
        <tbody>
          {subjects.map(s => (
            <tr key={s.subject}>
              <td className="topic">{s.subject}</td><td className="numeric">{int(s.ss)}</td><td className="numeric">{int(s.d)}</td><td className="numeric">{int(s.y)}</td><td className="numeric">{int(s.b)}</td><td className="numeric">{num(s.net)}</td>
              {points && <><td className="numeric">{s.earnedPoints === null ? missing : num(s.earnedPoints)}</td><td className="numeric">{s.lostPoints === null ? missing : num(s.lostPoints)}</td></>}
              <td className="numeric">%{s.pct}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function PriorityTable({ rows, total, unit, second }: { rows: UnitRow[]; total: number; unit: 'puan' | 'net'; second?: boolean }) {
  const kpLabel = unit === 'puan' ? 'KP' : 'Kayıp net'
  return (
    <section>
      <div className="rp-row">
        <span className={`rp-pill${second ? ' second' : ''}`}>{second ? '2. ÖNCELİK' : '1. ÖNCELİK'}</span>
        <span>{unit === 'puan' ? 'Toplam kayıp puan' : 'Toplam kayıp net'}: <strong style={second ? { color: '#356ab5' } : undefined}>{num(total)}</strong></span>
      </div>
      <div className="rp-wrap">
        <table>
          <colgroup><col style={{ width: '6%' }} /><col style={{ width: '43%' }} /><col style={{ width: '7%' }} /><col style={{ width: '6%' }} /><col style={{ width: '6%' }} /><col style={{ width: '5%' }} /><col style={{ width: '9%' }} /><col style={{ width: '9%' }} /><col style={{ width: '9%' }} /></colgroup>
          <thead><tr><th>No</th><th>Ders / konu</th>{['SS', 'D', 'Y', 'B', 'Net'].map(h => <th key={h} className="numeric">{h}</th>)}<th className="numeric">{kpLabel}</th><th className="numeric">Başarı</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={9}>Bu listede konu yok.</td></tr>}
            {rows.map((row, i) => (
              <tr key={`${row.subject}-${row.unit}`}>
                <td className="numeric">{i + 1}</td>
                <td className="topic"><b>{row.subject}</b><span>{row.unit}</span></td>
                <td className="numeric">{int(row.ss)}</td><td className="numeric">{int(row.d)}</td><td className="numeric">{int(row.y)}</td><td className="numeric">{int(row.b)}</td><td className="numeric">{num(row.net)}</td>
                <td className="numeric kp">{num(row.kp)}</td><td className="numeric">%{row.pct}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={7}>{unit === 'puan' ? 'Toplam Kayıp Puan (KP)' : 'Toplam kayıp net'}</td><td className="numeric kp">{num(total)}</td><td /></tr></tfoot>
        </table>
      </div>
    </section>
  )
}

function ObjectiveTable({ subject, rows, points }: { subject: string; rows: ObjectiveRow[]; points: boolean }) {
  return (
    <section>
      <div className="rp-row"><span className="rp-pill subject">{subject.toLocaleUpperCase('tr')}</span></div>
      <div className="rp-wrap">
        <table>
          <colgroup><col style={{ width: '52%' }} /><col style={{ width: '7%' }} /><col style={{ width: '6%' }} /><col style={{ width: '6%' }} /><col style={{ width: '5%' }} /><col style={{ width: '9%' }} /><col style={{ width: '8%' }} /><col style={{ width: '9%' }} /></colgroup>
          <thead><tr><th>Kazanım</th>{['SS', 'D', 'Y', 'B', 'Net'].map(h => <th key={h} className="numeric">{h}</th>)}<th className="numeric">{points ? 'KP' : 'Kayıp net'}</th><th className="numeric">Başarı</th></tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.code}>
                <td className="topic code-cell"><span className="code">{row.code}</span><span>{row.title}</span></td>
                <td className="numeric">{int(row.ss)}</td><td className="numeric">{int(row.d)}</td><td className="numeric">{int(row.y)}</td><td className="numeric">{int(row.b)}</td><td className="numeric">{num(row.net)}</td><td className="numeric kp">{num(row.kp)}</td><td className="numeric">%{row.pct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function DetailedReportView({ data }: { data: DetailedReportPayload }) {
  const { student, report } = data
  const points = report.scoring.pointsEnabled
  const noData = report.totals.ss === 0
  const reportDate = date(data.generatedAt)
  const name = student.name || 'Öğrenci'
  const eyebrow = [student.school, gradeText(student.grade)].filter(Boolean).join(' / ')
  const trendSlots = expandWeeks(report.overallTrend)
  const objectiveGroups = report.subjects.map(subject => ({ subject: subject.subject, rows: report.objectives.filter(o => o.subject === subject.subject) })).filter(group => group.rows.length > 0)
  const examKeys: Array<[string, string]> = [['turkce', 'Türkçe'], ['matematik', 'Matematik'], ['fen', 'Fen'], ['inkilap', 'İnkılap'], ['ingilizce', 'İngilizce'], ['din', 'Din']]

  return (
    <div className="rp">
      <style>{`@media print{@page{@bottom-left{content:${cssString(`${name} · ${reportDate}`)}}}}`}</style>

      <section className="rp-page">
        <Header label="Genel görünüm" />
        <div className="rp-top">
          <div>
            {eyebrow && <p className="rp-eyebrow">{eyebrow}</p>}
            <h1>{name}</h1>
            <p>Detaylı öğrenci raporu</p>
          </div>
          <div className="rp-period"><span>Dönem başı</span><b>{date(report.totals.from)}</b><span>Dönem sonu</span><b>{date(report.totals.to)}</b></div>
        </div>
        {noData ? <p className="rp-empty">Henüz rapor oluşturacak kadar çözülmüş soru yok. Birkaç test çözdükten sonra bu rapor otomatik olarak dolacak.</p> : <>
          <div className="rp-cards">
            <div className="rp-card"><span>Çalışma</span><strong>{int(report.totals.sessions)}</strong></div>
            <div className="rp-card"><span>Çözülen soru</span><strong>{int(report.totals.ss)}</strong></div>
            <div className="rp-card"><span>Tahmini puan</span><strong>{report.score ? num(report.score.current) : missing}</strong>{!report.score && <small>Puan yalnızca LGS hedefli öğrenciler için hesaplanır</small>}</div>
          </div>
          <h2>Derslere bir bakış</h2>
          <p>Her satırda net / çözülen soru ve başarı yüzdesi gösterilir. Başarı = net ÷ soru sayısı.</p>
          <div className="rp-bars">
            {report.subjects.map(s => (
              <div className="rp-bar-row" key={s.subject}>
                <span>{s.subject}</span><b>{num(s.net)} / {int(s.ss)}</b>
                <div className="rp-bar" role="img" aria-label={`${s.subject} başarı %${s.pct}`}><i style={{ width: `${Math.min(100, Math.max(0, s.pct))}%` }} /></div>
                <em>%{s.pct}</em>
              </div>
            ))}
          </div>
          <div className="rp-callout"><b>Bu rapor nasıl okunur?</b><p>Önce ders özetine, ardından kayıp puanı yüksek konulara bakın. Tahmini puan resmî sınav sonucu değildir; konu ve kazanım ayrıntıları sonraki sayfalardadır.</p></div>
        </>}
      </section>

      {!noData && <>
        <section className="rp-page">
          <Header label="Ders analizi" />
          <p className="rp-eyebrow">Ders analizi</p>
          <h1>Sonuçları birlikte okuyalım</h1>
          <p>Ders bazında soru dağılımı, netler{points ? ' ve puan bileşenleri' : ''}.</p>
          <SubjectTable subjects={report.subjects} points={points} />
          <p className="rp-note">SS: Soru sayısı · D: Doğru · Y: Yanlış · B: Boş · Net: D − Y/3 · Başarı: net ÷ SS · {missing}: veri yok{points ? ' · Alınan/Kayıp: tahmini LGS puan bileşeni' : ''}</p>
          {report.score ? <>
            <h2>Puan potansiyeli</h2>
            <div className="rp-cards">
              <div className="rp-card" style={{ background: '#eaf0fb', color: '#356ab5' }}><span>Mevcut tahmin</span><strong>{num(report.score.current)}</strong></div>
              <div className="rp-card" style={{ background: '#f0edfc', color: '#6554c0' }}><span>1. öncelik potansiyeli</span><strong>{num(report.score.priority1)}</strong></div>
              <div className="rp-card" style={{ background: '#e6f5f3', color: '#117c80' }}><span>2. öncelik potansiyeli</span><strong>{num(report.score.priority2)}</strong></div>
            </div>
            <p className="rp-note">Potansiyel değerler, ilgili konularda tam başarı varsayımına dayanır; beklenen sonuç veya puan garantisi değildir. {report.scoring.note}</p>
          </> : <p className="rp-note">{report.scoring.note}</p>}
        </section>

        <section className="rp-page">
          <Header label="Haftalık gelişim" />
          <p className="rp-eyebrow">Haftalık gelişim</p>
          <h1>Zaman içinde nasıl ilerledi?</h1>
          <WeeklyChart slots={trendSlots} color="#6554c0" title="Haftalık başarı yüzdesi" metric="Başarı (%) = net ÷ çözülen soru" />
          {report.subjectTrends.length > 0 && <>
            <h2>Ders bazında haftalık karşılaştırma</h2>
            <p className="rp-note">Tüm grafiklerde aynı ölçek (0–100 %) kullanılır; çizgi yalnızca soru çözülen haftaları birleştirir.</p>
            <div className="rp-grid">
              {report.subjectTrends.map((trend, i) => <WeeklyChart key={trend.subject} slots={expandWeeks(trend.points)} color={SERIES[i % SERIES.length]} title={trend.subject} metric="Haftalık başarı (%)" compact />)}
            </div>
          </>}
        </section>

        {report.lgsExams.length > 0 && (
          <section className="rp-page">
            <Header label="LGS denemeleri" />
            <p className="rp-eyebrow">Değerlendirilen LGS denemeleri</p>
            <h1>Deneme sonuçları</h1>
            <p>Ders sütunları net değerlerdir; Net ve Puan sistemde kayıtlı deneme sonucudur.</p>
            <div className="rp-wrap">
              <table>
                <colgroup><col style={{ width: '16%' }} /><col style={{ width: '10%' }} /><col style={{ width: '12%' }} /><col style={{ width: '8%' }} /><col style={{ width: '10%' }} /><col style={{ width: '12%' }} /><col style={{ width: '8%' }} /><col style={{ width: '12%' }} /><col style={{ width: '12%' }} /></colgroup>
                <thead><tr><th>Tarih</th>{examKeys.map(([, label]) => <th key={label} className="numeric">{label}</th>)}<th className="numeric">Net</th><th className="numeric">Puan</th></tr></thead>
                <tbody>
                  {report.lgsExams.map(exam => (
                    <tr key={exam.date}>
                      <td>{date(exam.date)}</td>
                      {examKeys.map(([key]) => <td key={key} className="numeric">{key in exam.nets ? num(exam.nets[key]) : missing}</td>)}
                      <td className="numeric">{exam.totalNet === null ? missing : num(exam.totalNet)}</td><td className="numeric">{exam.score === null ? missing : num(exam.score)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="rp-page">
          <Header label="Çalışma öncelikleri" />
          <p className="rp-eyebrow">Öncelikli konu listesi</p>
          <h1>Nereden başlamalı?</h1>
          <p>Kayıp {points ? 'puanı' : 'neti'} yüksek konular önce gösterilir; 1. öncelik toplam kaybın yaklaşık yarısını oluşturur.</p>
          <p className="rp-note">KP: {points ? 'Kayıp puan — ilgili konuda tam başarıyla kazanılabilecek tahmini puan.' : 'Kayıp net — ilgili konuda tam başarıyla kazanılabilecek net.'} Başarı: net ÷ SS. Sıralama kayıp {points ? 'puana' : 'nete'} göredir.</p>
          <PriorityTable rows={report.priority1} total={report.priority1Total} unit={report.scoring.kpUnit} />
          <PriorityTable rows={report.priority2} total={report.priority2Total} unit={report.scoring.kpUnit} second />
        </section>

        <section className="rp-page">
          <Header label="Kazanım analizi" />
          <p className="rp-eyebrow">Konu / kazanım analizi</p>
          <h1>Ayrıntılar da kolay okunsun</h1>
          <p>Kazanım metinleri geniş alanda, sayısal değerler sabit genişlikte gösterilir.</p>
          {objectiveGroups.length === 0
            ? <p className="rp-note">Kazanımla eşleşmiş soru henüz yok. Kazanım eşleşmesi olan sorular çözüldükçe bu bölüm dolar.</p>
            : objectiveGroups.map(group => <ObjectiveTable key={group.subject} subject={group.subject} rows={group.rows} points={points} />)}
          <p className="rp-note">Kazanım eşleşmesi olan soru: {int(report.coverage.withObjective)} / {int(report.coverage.events)}. Eşleşmeyen sorular, konu başlığıyla öncelikli konu listelerine dahildir.{data.truncated ? ' Rapor en son kayıtlarla sınırlandırıldı.' : ''}</p>
          <div className="rp-foot"><span>{name} · Rapor tarihi: {reportDate}</span><span>Pratium</span></div>
        </section>
      </>}
    </div>
  )
}
