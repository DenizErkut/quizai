'use client'
// Yönetici: Serbest Pratik için ders + konu bazlı PDF yükleme. Öğrenci konuyu seçince sorular bu PDF'ten üretilir.
import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import SubjectSelect from '@/components/admin/SubjectSelect'
import { defaultOpenEndedSubjects, type OpenEndedGradeKey } from '@/lib/open-ended-practice-catalog'

type Source = { id: string; grade_number: number; subject: string; topic: string; title: string; file_name: string | null; char_count: number; created_at: string }

const field: React.CSSProperties = { width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg)', color: 'var(--text)', fontSize: 13 }

export default function OpenEndedTopicSourceManager() {
  const [sources, setSources] = useState<Source[]>([])
  const [meta, setMeta] = useState({ gradeNumber: 7, subject: '', topic: '', title: '' })
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [mebUnits, setMebUnits] = useState<Record<string, string[]>>({})

  const authHeader = useCallback(async () => {
    const { data: { session } } = await createClient().auth.getSession()
    return { Authorization: `Bearer ${session?.access_token}` }
  }, [])

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/open-ended-topic-sources', { headers: await authHeader(), cache: 'no-store' })
    if (response.ok) setSources((await response.json()).sources || [])
  }, [authHeader])

  useEffect(() => {
    let active = true
    ;(async () => {
      const response = await fetch('/api/admin/open-ended-topic-sources', { headers: await authHeader(), cache: 'no-store' })
      if (active && response.ok) setSources((await response.json()).sources || [])
    })()
    return () => { active = false }
  }, [authHeader])

  // MEB müfredatındaki ünite başlıkları (doğrulanmış katalog); yoksa eski varsayılan liste.
  useEffect(() => {
    let active = true
    ;(async () => {
      const response = await fetch(`/api/admin/curriculum-units?grade=${meta.gradeNumber}`, { headers: await authHeader(), cache: 'no-store' })
      const data = response.ok ? await response.json().catch(() => null) : null
      if (active) setMebUnits(data?.unitsBySubject || {})
    })()
    return () => { active = false }
  }, [authHeader, meta.gradeNumber])
  const subjectKey = meta.subject.trim().toLocaleLowerCase('tr')
  const mebMatch = Object.entries(mebUnits).find(([name]) => name.toLocaleLowerCase('tr') === subjectKey)?.[1]
  const suggestions = mebMatch?.length ? mebMatch : defaultOpenEndedSubjects(String(meta.gradeNumber) as OpenEndedGradeKey)[meta.subject] || []

  async function upload() {
    if (!file || !meta.subject.trim() || !meta.topic.trim()) { setMessage('Sınıf, ders, konu ve PDF zorunlu.'); return }
    setBusy(true); setMessage('PDF okunuyor ve kaydediliyor…')
    try {
      const body = new FormData()
      body.append('file', file); body.append('gradeNumber', String(meta.gradeNumber)); body.append('subject', meta.subject.trim())
      body.append('topic', meta.topic.trim()); body.append('title', meta.title.trim())
      const response = await fetch('/api/admin/open-ended-topic-sources', { method: 'POST', headers: await authHeader(), body })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'PDF yüklenemedi.')
      setMessage(`✓ Kaydedildi (${Number(data.charCount).toLocaleString('tr-TR')} karakter metin okundu).`)
      setFile(null); setMeta(m => ({ ...m, title: '' }))
      await load()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'PDF yüklenemedi.') }
    finally { setBusy(false) }
  }

  async function remove(source: Source) {
    if (!window.confirm(`"${source.subject} · ${source.topic}" kaynağı silinsin mi?`)) return
    const response = await fetch(`/api/admin/open-ended-topic-sources?id=${source.id}`, { method: 'DELETE', headers: await authHeader() })
    setMessage(response.ok ? 'Kaynak silindi.' : 'Kaynak silinemedi.')
    await load()
  }

  return (
    <section className="card" style={{ marginTop: 24 }}>
      <h2 style={{ fontSize: 20, marginBottom: 6 }}>📚 Serbest Pratik — Konu PDF&apos;leri</h2>
      <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 12, lineHeight: 1.6 }}>
        Ders ve konu seçip PDF yükleyin. Öğrenci Açık Uçlu Sorular ekranında o dersi/konuyu seçip soru adedini belirleyince sorular <b>bu PDF&apos;in içeriğinden</b> üretilir; QR&apos;lı olarak yazdırılabilir ve kâğıt cevap okutulabilir.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, marginBottom: 10 }}>
        <label style={{ fontSize: 12 }}>Sınıf
          <select style={field} value={meta.gradeNumber} onChange={e => setMeta({ ...meta, gradeNumber: Number(e.target.value), subject: '', topic: '' })}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}. sınıf</option>)}
          </select>
        </label>
        <label style={{ fontSize: 12 }}>Ders<SubjectSelect gradeNumber={meta.gradeNumber} value={meta.subject} onChange={subject => setMeta({ ...meta, subject, topic: '' })} /></label>
        <label style={{ fontSize: 12 }}>Konu
          <input style={field} list="oe-topic-suggestions" value={meta.topic} onChange={e => setMeta({ ...meta, topic: e.target.value })} placeholder="MEB ünite başlıklarından seçin" />
          <datalist id="oe-topic-suggestions">{suggestions.map(topic => <option key={topic} value={topic} />)}</datalist>
        </label>
        <label style={{ fontSize: 12 }}>Başlık (opsiyonel)<input style={field} value={meta.title} onChange={e => setMeta({ ...meta, title: e.target.value })} placeholder="Ör. 1. ünite konu anlatımı" /></label>
      </div>
      <input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
      <div style={{ marginTop: 10 }}><button className="btn btn-primary" disabled={busy || !file} onClick={() => void upload()}>📄 PDF&apos;i yükle</button></div>
      {message && <p role="status" style={{ fontSize: 13, marginTop: 10 }}>{message}</p>}

      <h3 style={{ fontSize: 15, margin: '18px 0 6px' }}>Yüklü kaynaklar ({sources.length})</h3>
      {sources.length === 0 ? <p style={{ fontSize: 13, color: 'var(--text3)' }}>Henüz konu PDF&apos;i yüklenmemiş.</p> : (
        <div style={{ display: 'grid', gap: 6 }}>
          {sources.map(source => (
            <div key={source.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', fontSize: 13 }}>
              <span><b>{source.grade_number}. sınıf · {source.subject} · {source.topic}</b><br /><span style={{ color: 'var(--text3)' }}>{source.title || source.file_name} · {source.char_count.toLocaleString('tr-TR')} karakter · {new Date(source.created_at).toLocaleDateString('tr-TR')}</span></span>
              <button className="btn btn-sm" onClick={() => void remove(source)}>Sil</button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
