'use client'
// Detaylı öğrenci raporu. Tek tıkla açılır; "Yazdır / PDF" ile kaydedilir. Tasarım: components/report/DetailedReportView.tsx
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { DetailedReportPayload } from '@/lib/student-detail-report'
import DetailedReportView from '@/components/report/DetailedReportView'

function DetailInner() {
  const router = useRouter()
  const params = useSearchParams()
  const studentId = params.get('studentId')
  const [data, setData] = useState<DetailedReportPayload | null>(null)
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

  return (
    <main style={{ minHeight: '100vh', background: '#e9edf4', padding: '12px 0 32px' }}>
      <div style={{ width: 'min(210mm, 100%)', margin: '0 auto 12px', padding: '0 12px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {studentId ? <button className="btn btn-sm" onClick={() => router.back()}>← Geri dön</button> : <Link href="/report" className="btn btn-sm">← Rapora dön</Link>}
        <button className="btn btn-sm btn-primary" onClick={() => window.print()}>🖨️ Yazdır / PDF olarak kaydet</button>
        <span style={{ fontSize: 12, color: '#647089' }}>Yazdırma penceresinde &quot;Üstbilgi ve altbilgi&quot; seçeneğini kapatın.</span>
      </div>
      <DetailedReportView data={data} />
    </main>
  )
}

export default function DetailedReportPage() {
  return <Suspense fallback={<main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><div className="spinner" /></main>}><DetailInner /></Suspense>
}
