'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import PageHeader from '@/components/PageHeader'
import { createClient } from '@/lib/supabase/client'
import { compressImage } from '@/lib/image-compress'
import { decodeQrFromFile } from '@/lib/qr-decode'
import { parseWrittenQr, type PrintableWrittenQuestion } from '@/lib/written-exam-print'

type Classroom = { id: string; name: string }
type Student = { id: string; schoolNo: string | null; fullName: string; classroomId?: string }
type SetRow = { id: string; title: string; grade_number: number; subject: string; term: number; exam_number: number; total_points: number }
type Image = { mediaType: 'image/jpeg'; data: string; position?: number }
type Answer = { questionId: string; position: number; maxPoints: number; text: string; legible: boolean; note: string }
type Entry = { key: string; studentId: string; pages: Image[]; answers: Answer[] | null; status: 'queued' | 'reading' | 'read' | 'saving' | 'saved' | 'error'; message: string; score?: string }

const CHUNK = 8  // tek okuma çağrısında en çok sayfa (API sınırı 8)

// Öğretmen: yazılıyı sınıf için ÖĞRENCİ BAŞINA yazdır (her sayfada set + soru + öğrenci QR'ı) ve doldurulmuş kâğıtları toplu aktar:
// her sayfa QR'ından öğrenciye ve soruya eşlenir, okunur, öğretmen kontrol eder, öğrencinin yazılı denemesi olarak puanlanır.
export default function TeacherWrittenPage() {
  const router = useRouter()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- diğer öğretmen sayfalarıyla aynı: tablo tipleri üretilmiş şemada yok
  const supabase = createClient() as any
  const [ready, setReady] = useState(false)
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [roster, setRoster] = useState<Student[]>([])
  const [sets, setSets] = useState<SetRow[]>([])
  const [classroomId, setClassroomId] = useState('')
  const [setId, setSetId] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [skipped, setSkipped] = useState<string[]>([])
  const [busy, setBusy] = useState('')
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  const students = roster.filter(s => s.classroomId === classroomId)
  const nameOf = (id: string) => { const s = roster.find(x => x.id === id); return s ? `${s.schoolNo ? `${s.schoolNo} — ` : ''}${s.fullName}` : id.slice(0, 8) }
  const headers = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }
  }
  async function call(body: Record<string, unknown>) {
    const res = await fetch('/api/teacher/written-papers', { method: 'POST', headers: await headers(), body: JSON.stringify(body) })
    return { ok: res.ok, data: await res.json().catch(() => null) }
  }
  const patch = (key: string, change: Partial<Entry>) => setEntries(list => list.map(e => e.key === key ? { ...e, ...change } : e))

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login/teacher'); return }
      const { data: teacher } = await supabase.from('teachers').select('*').eq('user_id', user.id).maybeSingle()
      if (!teacher?.approved) { router.push('/teacher'); return }
      const { data: cls } = await supabase.from('classrooms').select('id,name').eq('teacher_id', teacher.id).order('created_at', { ascending: false })
      setClassrooms(cls || [])
      if (cls?.[0]) setClassroomId(cls[0].id)
      const [rosterRes, setsRes] = await Promise.all([fetch('/api/teacher/students-roster', { headers: await headers() }), call({ action: 'sets' })])
      const rosterJson = await rosterRes.json().catch(() => null)
      setRoster(rosterJson?.students || [])
      setSets(setsRes.data?.sets || [])
      setReady(true)
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const chosenSet = sets.find(s => s.id === setId)

  async function printForClass() {
    if (!chosenSet || !students.length) return
    setBusy('print'); setError('')
    try {
      const { ok, data } = await call({ action: 'sheet', setId })
      if (!ok) { setError(data?.error || 'Yazılı açılamadı.'); return }
      const [{ writtenExamStudentSheetHtml, writtenSheetCode, attachWrittenQrs }, { printLearningDocument }] = await Promise.all([import('@/lib/written-exam-print'), import('@/lib/learning-print')])
      const meta = `${data.gradeNumber}. sınıf · ${data.subject} · ${data.term}. dönem · ${data.examNumber}. yazılı`
      const code = writtenSheetCode(setId)
      const sheets: string[] = []
      for (const student of students) {
        const items = await attachWrittenQrs(data.questions as PrintableWrittenQuestion[], setId, 'S', student.id)
        sheets.push(`<div>${writtenExamStudentSheetHtml(items, { code, meta, studentName: student.fullName })}</div>`)
      }
      await printLearningDocument(data.title, `${classrooms.find(c => c.id === classroomId)?.name || ''} · ${students.length} öğrenci`, sheets.join('<div style="break-after:page"></div>'), { studentLine: false })
    } catch { setError('Yazdırma görünümü açılamadı.') }
    finally { setBusy('') }
  }

  async function transcribeEntry(entry: Entry) {
    patch(entry.key, { status: 'reading', message: 'Okunuyor…' })
    const merged = new Map<number, Answer>()
    try {
      for (let start = 0; start < entry.pages.length; start += CHUNK) {
        const { ok, data } = await call({ action: 'transcribe', setId, studentId: entry.studentId, images: entry.pages.slice(start, start + CHUNK) })
        if (!ok) { patch(entry.key, { status: 'error', message: data?.error || 'Kâğıt okunamadı. Daha net ve düz bir fotoğrafla tekrar deneyin.' }); return }
        for (const a of data.answers as Answer[]) {
          const old = merged.get(a.position)
          if (!old || (!old.text.trim() && a.text.trim())) merged.set(a.position, a)
        }
      }
      patch(entry.key, { status: 'read', message: '', answers: [...merged.values()].sort((a, b) => a.position - b.position) })
    } catch { patch(entry.key, { status: 'error', message: 'Bağlantı hatası, tekrar deneyin.' }) }
  }

  async function readAll() {
    if (!files.length || !chosenSet) return
    setBusy('read'); setEntries([]); setSkipped([]); setError(''); setProgress('Sayfalar QR koduna göre eşleniyor…')
    const byStudent = new Map<string, Entry>()
    const list: Entry[] = []
    const unknown: string[] = []
    const rosterIds = new Set(students.map(s => s.id))
    let last: { entry: Entry; position: number } | null = null
    for (const file of files) {
      let qr: ReturnType<typeof parseWrittenQr> = null
      try { qr = parseWrittenQr(await decodeQrFromFile(file)) } catch { qr = null }
      if (qr && qr.setId !== setId) { unknown.push(`${file.name}: QR seçilen yazılıya ait değil`); continue }
      if (qr && qr.kind === 'T') { unknown.push(`${file.name}: öğretmen nüshası`); continue }
      if (qr && !qr.studentId) { unknown.push(`${file.name}: QR'da öğrenci yok (öğrencinin kendi çıktısı; Yazılı sayfasından yüklensin)`); continue }
      if (qr?.studentId && !rosterIds.has(qr.studentId)) { unknown.push(`${file.name}: öğrenci bu sınıfta değil`); continue }
      const image = await compressImage(file)
      if (qr?.studentId) {
        let entry = byStudent.get(qr.studentId)
        if (!entry) { entry = { key: qr.studentId, studentId: qr.studentId, pages: [], answers: null, status: 'queued', message: '' }; byStudent.set(qr.studentId, entry); list.push(entry) }
        entry.pages.push({ ...image, position: qr.position })
        last = { entry, position: qr.position }
      } else if (last) {
        last.entry.pages.push({ ...image, position: last.position })   // QR'sız sayfa (cevabın devamı) önceki sayfanın sorusuna eklenir
      } else {
        unknown.push(`${file.name}: QR okunamadı`)
      }
    }
    setEntries(list); setSkipped(unknown)
    let next = 0, done = 0
    const worker = async () => {
      while (next < list.length) {
        const entry = list[next++]
        await transcribeEntry(entry)
        done++; setProgress(`${done}/${list.length} öğrenci okundu`)
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, list.length) }, worker))
    setProgress(''); setBusy('')
  }

  async function saveEntry(entry: Entry) {
    if (!entry.answers) return
    patch(entry.key, { status: 'saving', message: 'Puanlanıyor…' })
    const { ok, data } = await call({ action: 'save', setId, studentId: entry.studentId, answers: entry.answers.map(a => ({ questionId: a.questionId, text: a.text })) })
    if (!ok) { patch(entry.key, { status: 'error', message: data?.error || 'Kaydedilemedi.' }); return }
    patch(entry.key, { status: 'saved', message: '', score: `${data.summary?.totalEarned ?? '?'}/${data.summary?.totalPossible ?? '?'}` })
  }

  async function saveAll() {
    setBusy('save')
    for (const entry of entries) if (entry.status === 'read') await saveEntry(entry)
    setBusy('')
  }

  if (!ready) return <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}><div className="spinner" /></main>
  const readyCount = entries.filter(e => e.status === 'read').length
  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <PageHeader icon="📝" title="Yazılı çıktısı ve kâğıt aktarımı" subtitle="Yazılıyı sınıfa öğrenci başına yazdır, doldurulan kâğıtları QR ile toplu aktar" backHref="/teacher" backLabel="Öğretmen paneli" />
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Sınıf
            <select value={classroomId} onChange={e => { setClassroomId(e.target.value); setEntries([]) }} style={{ display: 'block', width: '100%', marginTop: 4 }} disabled={!!busy}>
              {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Yazılı
            <select value={setId} onChange={e => { setSetId(e.target.value); setEntries([]) }} style={{ display: 'block', width: '100%', marginTop: 4 }} disabled={!!busy}>
              <option value="">Yazılı seç…</option>
              {sets.map(s => <option key={s.id} value={s.id}>{s.grade_number}. sınıf · {s.subject} · {s.term}. dönem {s.exam_number}. yazılı</option>)}
            </select>
          </label>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>{students.length} öğrenci · her öğrenciye ayrı kâğıt; her sayfada soruya ve öğrenciye özel QR.</div>
          <button className="btn btn-primary" disabled={!!busy || !chosenSet || !students.length} onClick={() => void printForClass()}>{busy === 'print' ? '⏳ Hazırlanıyor…' : '🖨️ Sınıf için yazdır (öğrenci başına)'}</button>
        </div>

        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: 13 }}>📥 Doldurulmuş kâğıtları toplu aktar — QR ile</strong>
          <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6 }}>Sınıfın kâğıtlarının fotoğraf/taramalarını birlikte seç; öğrenci seçmene gerek yok. Her sayfa QR kodundan öğrenciye ve soruya eşlenir. Okunan cevapları kontrol ettikten sonra öğrencinin yazılı denemesi olarak puanlanır.</div>
          <input type="file" accept="image/*" multiple disabled={!!busy} onChange={e => { setFiles(Array.from(e.target.files || [])); setEntries([]) }} aria-label="Cevap kâğıdı fotoğrafları" />
          <button className="btn btn-primary" disabled={!!busy || !files.length || !chosenSet} onClick={() => void readAll()}>{busy === 'read' ? '⏳ Okunuyor…' : 'Sayfaları oku'}</button>
          {!chosenSet && <div style={{ fontSize: 12, color: 'var(--text3)' }}>Önce yukarıdan yazılıyı seç.</div>}
          {progress && <div role="status" style={{ fontSize: 12, color: 'var(--text2)' }}>{progress}</div>}
          {error && <div role="alert" style={{ fontSize: 12.5, color: 'var(--red)' }}>{error}</div>}
          {skipped.length > 0 && <div role="alert" style={{ fontSize: 11.5, color: 'var(--amber, #b45309)' }}>⚠️ Eşlenemeyen sayfalar: {skipped.join(' · ')}</div>}
          {entries.map(entry => (
            <details key={entry.key} open style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 700 }}>
                {nameOf(entry.studentId)} · {entry.pages.length} sayfa
                {entry.status === 'saved' && <span style={{ color: 'var(--green)' }}> · ✓ {entry.score}</span>}
                {entry.status === 'read' && <span style={{ color: 'var(--text3)' }}> · kontrol bekliyor</span>}
                {entry.status === 'error' && <span style={{ color: 'var(--red)' }}> · ⚠️</span>}
                {(entry.status === 'reading' || entry.status === 'saving' || entry.status === 'queued') && <span style={{ color: 'var(--text3)' }}> · ⏳</span>}
              </summary>
              {entry.answers && entry.status !== 'saved' && entry.answers.map((a, i) => (
                <div key={a.questionId} style={{ marginTop: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>Soru {a.position} ({a.maxPoints} puan)</div>
                  <textarea value={a.text} rows={3} style={{ width: '100%', borderRadius: 4 }} aria-label={`Soru ${a.position} cevabı`}
                    onChange={e => setEntries(list => list.map(x => x.key === entry.key && x.answers ? { ...x, answers: x.answers.map((y, j) => j === i ? { ...y, text: e.target.value } : y) } : x))} />
                  {(!a.legible || a.note) && <div style={{ fontSize: 11, color: 'var(--amber, #b45309)' }}>⚠️ {a.note || 'Bazı kısımlar zor okundu; kontrol edin.'}</div>}
                  {!a.text.trim() && <div style={{ fontSize: 11, color: 'var(--text3)' }}>Cevap bulunamadı — 0 puan verilir.</div>}
                </div>
              ))}
              {entry.message && <div style={{ fontSize: 12, color: entry.status === 'error' ? 'var(--red)' : 'var(--text2)', marginTop: 6 }}>{entry.message}</div>}
              {entry.status === 'error' && <button className="btn btn-sm" style={{ marginTop: 6 }} disabled={!!busy} onClick={() => void (entry.answers ? saveEntry(entry) : transcribeEntry(entry))}>Yeniden dene</button>}
            </details>
          ))}
          {readyCount > 0 && <button className="btn btn-primary" disabled={!!busy} onClick={() => void saveAll()}>{busy === 'save' ? '⏳ Puanlanıyor…' : `Okunanları kontrol ettim, hepsini puanla (${readyCount})`}</button>}
        </div>
      </div>
    </main>
  )
}
