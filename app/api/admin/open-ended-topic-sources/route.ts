// Yönetici: Açık Uçlu Serbest Pratik için sınıf + ders + konu bazlı PDF kaynakları (listele, yükle, sil).
// PDF'ten metin çıkarılır ve saklanır; öğrenci soru üretirken bu metin kullanılır. Ham PDF dosyası saklanmaz.
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server-create-client'
import { getAuthedUser } from '@/lib/report-context'
import { extractPdfText } from '@/lib/pdf-extract'
import { MIN_SOURCE_CHARS } from '@/lib/open-ended-topic-source'

export const runtime = 'nodejs'
export const maxDuration = 120

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const MAX_TEXT = 120_000
const MAX_FILE = 15 * 1024 * 1024

async function requireAdmin(req: NextRequest) {
  const user = await getAuthedUser(req)
  if (!user) return { error: NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 }) }
  const { data } = await db.from('profiles').select('is_admin').eq('id', user.id).maybeSingle()
  if (!data?.is_admin) return { error: NextResponse.json({ error: 'Yönetici yetkisi gerekli.' }, { status: 403 }) }
  return { user }
}

export async function GET(req: NextRequest) {
  const access = await requireAdmin(req)
  if (access.error) return access.error
  const { data, error } = await db.from('open_ended_topic_sources')
    .select('id,grade_number,subject,topic,title,file_name,char_count,status,created_at')
    .order('grade_number').order('subject').order('topic').order('created_at', { ascending: false }).limit(500)
  if (error) return NextResponse.json({ error: 'Kaynaklar okunamadı.' }, { status: 500 })
  return NextResponse.json({ sources: data || [] })
}

export async function POST(req: NextRequest) {
  const access = await requireAdmin(req)
  if (access.error) return access.error
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  const gradeNumber = Number(form?.get('gradeNumber'))
  const subject = String(form?.get('subject') || '').trim()
  const topic = String(form?.get('topic') || '').trim()
  const title = String(form?.get('title') || '').trim().slice(0, 200)
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: 'PDF dosyası gerekli.' }, { status: 400 })
  if (file.size > MAX_FILE) return NextResponse.json({ error: 'Dosya 15 MB sınırını aşıyor.' }, { status: 413 })
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return NextResponse.json({ error: 'Yalnızca PDF yüklenebilir.' }, { status: 415 })
  if (!Number.isInteger(gradeNumber) || gradeNumber < 1 || gradeNumber > 12) return NextResponse.json({ error: 'Sınıf seçin.' }, { status: 400 })
  if (subject.length < 2 || subject.length > 120) return NextResponse.json({ error: 'Ders seçin.' }, { status: 400 })
  if (topic.length < 2 || topic.length > 160) return NextResponse.json({ error: 'Konu girin.' }, { status: 400 })

  try {
    const text = (await extractPdfText(Buffer.from(await file.arrayBuffer()))).text.trim()
    if (text.length < MIN_SOURCE_CHARS) return NextResponse.json({ error: 'PDF içinden yeterli metin okunamadı (taranmış görsel olabilir).' }, { status: 422 })
    const sourceText = text.slice(0, MAX_TEXT)
    const { data, error } = await db.from('open_ended_topic_sources').insert({
      grade_number: gradeNumber, subject, topic, title: title || file.name.replace(/\.pdf$/i, '').slice(0, 200),
      file_name: file.name.slice(0, 200), source_text: sourceText, char_count: sourceText.length, created_by: access.user.id,
    }).select('id,char_count').single()
    if (error || !data) return NextResponse.json({ error: 'Kaynak kaydedilemedi.' }, { status: 500 })
    return NextResponse.json({ id: data.id, charCount: data.char_count })
  } catch (error) {
    console.error('[open-ended-topic-sources] yükleme hatası:', error instanceof Error ? error.message : 'bilinmiyor')
    return NextResponse.json({ error: 'PDF işlenemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const access = await requireAdmin(req)
  if (access.error) return access.error
  const id = req.nextUrl.searchParams.get('id') || ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 })
  const { error } = await db.from('open_ended_topic_sources').delete().eq('id', id)
  if (error) return NextResponse.json({ error: 'Kaynak silinemedi.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
