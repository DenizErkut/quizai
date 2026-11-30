'use client'
// app/auth/complete-profile/page.tsx
//
// E-posta onay bağlantısının hedefi (bkz. register/page.tsx signUp
// emailRedirectTo). createBrowserClient sayfa yüklenirken URL'deki
// ?code=... parametresini otomatik değiştirip (exchange) session kurar
// (aynı mekanizma OAuth için register/teacher sayfasında da kullanılıyor).
//
// Bu sayfa TEK görevi: session kurulduktan sonra, kayıt formunda toplanmış
// olan veriyi (varsa localStorage'dan) okuyup TR-PG kimlik + profiles
// kaydını TAMAMLAMAK. Veri bulunamazsa (farklı cihaz/tarayıcıdan onay,
// localStorage temizlenmiş vb.) kısa bir "profilini tamamla" formu
// gösterilir — kullanıcı kaybolmaz, veri kaybı yerine zarif bozulma olur.
import { tcKimlikRequired, validateTcKimlikNo, normalizeTcKimlikNo } from '@/lib/tc-kimlik'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/lib/i18n/I18nProvider'
import { loadPendingRegistration, clearPendingRegistration, PendingRole } from '@/lib/pending-registration'
import DepartmentSelect, { resolveDepartmentValue } from '@/components/DepartmentSelect'
import { LocationFields } from '@/components/LocationSelect'
import { saveProfileLocation } from '@/lib/location/client'
import { validateLocationDetails, EMPTY_LOCATION_DETAILS, type LocationDetails } from '@/lib/location/validate'
import { safeNextPath } from '@/lib/safe-next'
import { lookupInstitutionName, joinInstitution } from '@/lib/institution-lookup-client'

const GRADES = [
  { value: 'ilkokul 1. sinif', label: 'İlkokul 1. Sınıf' },
  { value: 'ilkokul 2. sinif', label: 'İlkokul 2. Sınıf' },
  { value: 'ilkokul 3. sinif', label: 'İlkokul 3. Sınıf' },
  { value: 'ilkokul 4. sinif', label: 'İlkokul 4. Sınıf' },
  { value: 'ortaokul 5. sinif', label: 'Ortaokul 5. Sınıf' },
  { value: 'ortaokul 6. sinif', label: 'Ortaokul 6. Sınıf' },
  { value: 'ortaokul 7. sinif', label: 'Ortaokul 7. Sınıf' },
  { value: 'ortaokul 8. sinif', label: 'Ortaokul 8. Sınıf' },
  { value: 'lise 9. sinif', label: 'Lise 9. Sınıf' },
  { value: 'lise 10. sinif', label: 'Lise 10. Sınıf' },
  { value: 'lise 11. sinif', label: 'Lise 11. Sınıf' },
  { value: 'lise 12. sinif', label: 'Lise 12. Sınıf' },
  { value: 'universite 1. sinif', label: 'Üniversite 1. Sınıf' },
  { value: 'universite 2. sinif', label: 'Üniversite 2. Sınıf' },
  { value: 'universite 3. sinif', label: 'Üniversite 3. Sınıf' },
  { value: 'universite 4. sinif', label: 'Üniversite 4. Sınıf' },
]

type Phase = 'loading' | 'error' | 'teacher-apply' | 'teacher-done' | 'fallback-form' | 'done'

export default function CompleteProfilePage() {
  const router = useRouter()
  const { t: tr } = useT()
  const supabase = createClient() as any

  const [phase, setPhase] = useState<Phase>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)

  // Öğretmen için başvuru adımı (school/subject/phone/doc) — pending veri
  // bulunsun ya da fallback formundan gelsin, teacher rolü için ortak.
  const [userId, setUserId] = useState('')
  const [nextUrl, setNextUrl] = useState('/home')
  const [school, setSchool] = useState('')
  const [teacherLoc, setTeacherLoc] = useState<LocationDetails>(EMPTY_LOCATION_DETAILS)
  const [subject, setSubject] = useState('')
  const [phone, setPhone] = useState('')
  const [docs, setDocs] = useState<File[]>([])
  const [teacherError, setTeacherError] = useState('')

  // Fallback form alanları (pending veri bulunamazsa)
  const [fbRole, setFbRole] = useState<PendingRole>('student')
  const [fbName, setFbName] = useState('')
  const [fbAge, setFbAge] = useState('')
  const [fbGrade, setFbGrade] = useState('')
  const [fbDepartment, setFbDepartment] = useState('')
  const [fbDepartmentOther, setFbDepartmentOther] = useState('')
  const [fbSchool, setFbSchool] = useState('') // öğretmen: serbest metin okul/kurum adı
  const [fbClassNumber, setFbClassNumber] = useState('')
  const [fbInstitutionCode, setFbInstitutionCode] = useState('')
  const [fbInstitutionName, setFbInstitutionName] = useState('') // öğrenci: kurum kaydından otomatik
  const [fbParentEmail, setFbParentEmail] = useState('')
  const [fbPhone, setFbPhone] = useState('')
  const [fbNationalId, setFbNationalId] = useState('')
  const [fbLoc, setFbLoc] = useState<LocationDetails>(EMPTY_LOCATION_DETAILS)
  const [fbKvkkAydinlatma, setFbKvkkAydinlatma] = useState(false)
  const [fbKvkkAcikRiza, setFbKvkkAcikRiza] = useState(false)
  const [fbVeliOnayi, setFbVeliOnayi] = useState(false)
  const [fbError, setFbError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function run() {
      try {
        // createBrowserClient ?code=...'u otomatik değiştirir (detectSessionInUrl).
        // Bu işlem async olduğu için getUser() birkaç deneme gerektirebilir.
        let user = null
        for (let i = 0; i < 6; i++) {
          const { data } = await supabase.auth.getUser()
          if (data?.user) { user = data.user; break }
          await new Promise(r => setTimeout(r, 500))
        }
        if (cancelled) return

        if (!user) {
          setErrorMsg(tr('Onay bağlantısı geçersiz veya süresi dolmuş olabilir. Lütfen tekrar kayıt olmayı deneyin ya da giriş yapmayı dene — hesabın zaten onaylanmış olabilir.'))
          setPhase('error')
          return
        }
        setUserId(user.id)

        const pending = loadPendingRegistration()

        if (pending) {
          await completeWithPendingData(user.id, pending)
          return
        }

        // localStorage'da veri yok (farklı cihaz/tarayıcı vb.) — user_metadata'daki
        // pending_role ipucuyla fallback formu göster.
        const metaRole = (user.user_metadata?.pending_role as PendingRole) || 'student'
        setFbRole(metaRole)
        setPhase('fallback-form')
      } catch (e) {
        // Hiçbir hata 'loading' ekranında sonsuza kadar takılı bırakmasın —
        // kullanıcı en azından tekrar deneme/giriş seçenekleri görsün.
        if (cancelled) return
        console.error('[complete-profile run] beklenmeyen hata:', e)
        setErrorMsg(tr('Beklenmeyen bir hata oluştu ({msg}). Lütfen tekrar dene.', { msg: e?.message || tr('bilinmeyen') }))
        setPhase('error')
      }
    }

    run()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function completeWithPendingData(uid: string, pending: NonNullable<ReturnType<typeof loadPendingRegistration>>) {
    const { data: { session } } = await supabase.auth.getSession()
    const accessToken = session?.access_token
    if (!accessToken) {
      setErrorMsg(tr('Oturum kurulamadı. Lütfen tekrar giriş yapmayı dene.'))
      setPhase('error')
      return
    }

    const idRes = await fetch('/api/auth/create-identity', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: pending.fullName,
        age: pending.age,
        role: pending.role,
        parentEmail: pending.parentEmail || undefined,
        parentPhone: pending.parentPhone || undefined,
        institutionName: pending.studentSchool || undefined,
        kvkkAydinlatma: pending.kvkkAydinlatma,
        kvkkAcikRiza: pending.kvkkAcikRiza,
        veliOnayi: pending.veliOnayi,
        nationalId: pending.nationalId || undefined,
        country: pending.role === 'student' ? pending.country : undefined,
      }),
    })
    if (!idRes.ok) {
      setErrorMsg(tr('Kimlik kaydı oluşturulamadı. Lütfen tekrar dene.'))
      setPhase('error')
      return
    }
    if (pending.phone) {
      await fetch('/api/profile/update-identity', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: pending.phone, role: pending.role }),
      }).catch(() => {})
    }

    const safeNext = safeNextPath(pending.next) ?? '/home'
    setNextUrl(safeNext)

    if (pending.role === 'student') {
      const { error: upsertError } = await supabase.from('profiles').upsert({
        id: uid,
        grade: pending.grade,
        department: pending.department || null,
        school: pending.studentSchool,
        class_number: pending.classNumber,
        language: 'Türkçe',
        role: 'student',
        seller_id: pending.sellerId || null,
      })
      if (upsertError) {
        setErrorMsg(tr('Profil oluşturulamadı: {msg}', { msg: upsertError.message }))
        setPhase('error')
        return
      }

      // Konum (bu sürümden önce kaydedilmiş bekleyen kayıtlarda yoktur; profil düzenlemeden tamamlanır)
      if (pending.country) {
        const locationRes = await fetch('/api/profile/location', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ country: pending.country, state: pending.state, city: pending.city, postalCode: pending.postalCode, addressLine: pending.addressLine }),
        }).catch(() => null)
        if (!locationRes?.ok) console.error('[complete-profile] konum kaydedilemedi; profil düzenlemeden tamamlanabilir')
      }

      if (pending.institutionCode) {
        const joined = await joinInstitution(accessToken, pending.institutionCode)
        if (!joined.ok) console.error('[complete-profile] kuruma bağlanılamadı:', joined.error)
      }

      if (pending.ref) {
        await fetch('/api/referral/attribute', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ referral_code: pending.ref }),
          }).catch(error => console.error('[complete-profile] referral attribution failed:', error))
      }

      clearPendingRegistration()
      setPhase('done')
      router.push(safeNext)
      return
    }

    if (pending.role === 'parent') {
      await supabase.from('profiles').upsert({ id: uid, language: 'Türkçe', role: 'parent', seller_id: pending.sellerId || null })
      clearPendingRegistration()
      setPhase('done')
      router.push('/parent')
      return
    }

    // teacher — profil oluştur, sonra okul/branş/belge adımını göster
    await supabase.from('profiles').upsert({ id: uid, language: 'Türkçe', role: 'teacher', seller_id: pending.sellerId || null })
    clearPendingRegistration()
    setPhase('teacher-apply')
  }

  async function handleTeacherApply() {
    if (!school.trim()) { setTeacherError(tr('Okul/Kurum zorunlu.')); return }
    const teacherLocCheck = validateLocationDetails(teacherLoc)
    if (teacherLocCheck.ok === false) { setTeacherError(tr(teacherLocCheck.field === 'postal' ? 'Geçerli bir posta kodu girin.' : 'Ülke, eyalet/il ve şehir/ilçe zorunludur.')); return }
    setTeacherError(''); setLoading(true)

    try {
      if (!(await saveProfileLocation(teacherLoc))) { setTeacherError(tr('Konum kaydedilemedi. Lütfen tekrar deneyin.')); return }
      const docUrls: string[] = []
      for (let i = 0; i < docs.length; i++) {
        const file = docs[i]
        const ext = file.name.split('.').pop()
        const path = `teacher-docs/${userId}/${Date.now()}-${i}.${ext}`
        const { error: uploadErr } = await supabase.storage.from('teacher-documents').upload(path, file, { upsert: true })
        if (uploadErr) { console.error('[complete-profile handleTeacherApply] belge yukleme hatasi:', file.name, uploadErr); continue }
        const { data: urlData } = supabase.storage.from('teacher-documents').getPublicUrl(path)
        docUrls.push(urlData.publicUrl)
      }

      await supabase.from('teachers').insert({
        user_id: userId,
        school: school.trim(),
        subject: subject.trim(),
        document_url: docUrls[0] || null,
        document_urls: docUrls.length > 0 ? docUrls : null,
        approved: false,
      })

      if (phone.trim()) {
        const { data: { session } } = await supabase.auth.getSession()
        await fetch('/api/profile/update-identity', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: phone.trim(), role: 'teacher' }),
        }).catch(() => {})
      }

      setPhase('teacher-done')
    } catch (e) {
      console.error('[complete-profile handleTeacherApply] beklenmeyen hata:', e)
      setTeacherError(tr('Beklenmeyen bir hata oluştu ({msg}). Lütfen tekrar dene.', { msg: e?.message || tr('bilinmeyen') }))
    } finally {
      setLoading(false)
    }
  }

  async function handleFallbackSubmit() {
    if (!fbName.trim()) { setFbError(tr('Ad soyad zorunludur.')); return }
    const fbTcNeeded = tcKimlikRequired(fbRole, fbLoc.country)
    if (fbTcNeeded && !validateTcKimlikNo(fbNationalId)) { setFbError(tr('Geçerli bir T.C. Kimlik No girin (11 haneli).')); return }
    if (!fbKvkkAydinlatma) { setFbError(tr('KVKK Aydınlatma Metnini onaylamalısın.')); return }
    if (!fbKvkkAcikRiza) { setFbError(tr('Açık rıza vermelisin.')); return }
    if (fbRole === 'student') {
      if (!fbAge || parseInt(fbAge) < 5 || parseInt(fbAge) > 35) { setFbError(tr('Geçerli bir yaş girin (5-35).')); return }
      if (!fbGrade) { setFbError(tr('Sınıf zorunludur.')); return }
      const fbLocCheck = validateLocationDetails(fbLoc)
      if (fbLocCheck.ok === false) { setFbError(tr(fbLocCheck.field === 'postal' ? 'Geçerli bir posta kodu girin.' : 'Ülke, eyalet/il ve şehir/ilçe zorunludur.')); return }
      const fbIsUniversity = fbGrade.toLowerCase().startsWith('universite')
      const fbResolvedDepartment = resolveDepartmentValue(fbDepartment, fbDepartmentOther)
      if (fbIsUniversity && !fbResolvedDepartment) { setFbError(tr('Bölüm seçimi zorunludur.')); return }
      // Okul adı/sınıf numarası SADECE kurum kodu doğrulandığında zorunlu —
      // internetten bireysel kayıtta hiç istenmiyor (bkz. register/page.tsx
      // ve profile/page.tsx'teki aynı mantık).
      if (fbInstitutionName && !fbClassNumber.trim()) { setFbError(tr('Sınıf numarası zorunludur.')); return }
      if (parseInt(fbAge) < 18 && !fbVeliOnayi) { setFbError(tr('18 yaş altı için veli onayı gereklidir.')); return }
    }
    if (fbRole === 'teacher' && !fbSchool.trim()) { setFbError(tr('Okul/Kurum zorunludur.')); return }

    setFbError(''); setLoading(true)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const accessToken = session?.access_token
      if (!accessToken) { setFbError(tr('Oturum bulunamadı.')); return }

      const idRes = await fetch('/api/auth/create-identity', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fbName.trim(),
          age: fbRole === 'student' && fbAge ? parseInt(fbAge) : undefined,
          role: fbRole,
          parentEmail: fbRole === 'student' ? (fbParentEmail.trim() || undefined) : undefined,
          institutionName: fbRole === 'student' ? (fbInstitutionName || undefined) : undefined,
          nationalId: fbTcNeeded ? normalizeTcKimlikNo(fbNationalId) : undefined,
          country: fbRole === 'student' ? fbLoc.country : undefined,
          kvkkAydinlatma: fbKvkkAydinlatma, kvkkAcikRiza: fbKvkkAcikRiza, veliOnayi: fbVeliOnayi,
        }),
      })
      if (!idRes.ok) { setFbError(tr('Kimlik kaydı oluşturulamadı.')); return }
      if (fbRole === 'student' && fbPhone.trim()) {
        await fetch('/api/profile/update-identity', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: fbPhone.trim(), role: 'student' }),
        }).catch(() => {})
      }

      if (fbRole === 'student') {
        // school SADECE kurum kodu doğrulandığında dolar (fbInstitutionName) —
        // elle yazılmış bir okul adı asla kabul edilmez.
        await supabase.from('profiles').upsert({
          id: userId, grade: fbGrade,
          department: resolveDepartmentValue(fbDepartment, fbDepartmentOther) || null,
          school: fbInstitutionName || null,
          class_number: fbInstitutionName ? fbClassNumber.trim() : null,
          language: 'Türkçe', role: 'student',
        })
        const locationRes = await fetch('/api/profile/location', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(fbLoc),
        }).catch(() => null)
        if (!locationRes?.ok) console.error('[complete-profile] konum kaydedilemedi; profil düzenlemeden tamamlanabilir')
        router.push('/home')
      } else if (fbRole === 'parent') {
        await supabase.from('profiles').upsert({ id: userId, language: 'Türkçe', role: 'parent' })
        router.push('/parent')
      } else {
        await supabase.from('profiles').upsert({ id: userId, language: 'Türkçe', role: 'teacher' })
        setPhase('teacher-apply')
      }
    } catch (e) {
      console.error('[handleFallbackSubmit] beklenmeyen hata:', e)
      setFbError(tr('Beklenmeyen bir hata oluştu ({msg}). Lütfen tekrar dene.', { msg: e?.message || tr('bilinmeyen') }))
    } finally {
      setLoading(false)
    }
  }

  async function verifyFbInstitutionCode(val: string) {
    if (val.length === 8) {
      setFbInstitutionName(await lookupInstitutionName(val))
    } else {
      setFbInstitutionName('')
    }
  }

  if (phase === 'loading') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
        <div className="spinner" style={{ width: 32, height: 32 }} />
        <p style={{ fontSize: '14px', color: 'var(--text3)' }}>{tr('Hesabın onaylanıyor...')}</p>
      </main>
    )
  }

  if (phase === 'error') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
        <div className="card" style={{ maxWidth: 440, textAlign: 'center', padding: '2.5rem 2rem' }}>
          <div style={{ fontSize: '48px', marginBottom: '1rem' }}>⚠️</div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 800, color: 'var(--primary)', marginBottom: '10px' }}>{tr('Bir sorun oluştu')}</h2>
          <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: 1.7, marginBottom: '1.5rem' }}>{errorMsg}</p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <a href="/login" className="btn btn-primary">{tr('Giriş yap')}</a>
            <a href="/register" className="btn">{tr('Tekrar kayıt ol')}</a>
          </div>
        </div>
      </main>
    )
  }

  if (phase === 'done') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="spinner" style={{ width: 32, height: 32 }} />
      </main>
    )
  }

  if (phase === 'teacher-done') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div className="card anim-up-1" style={{ textAlign: 'center', padding: '2.5rem 2rem' }}>
            <div style={{ fontSize: '56px', marginBottom: '1rem' }}>✅</div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)', marginBottom: '8px' }}>
              {tr('Başvurunuz Alındı!')}
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              {tr('Ekibimiz başvurunuzu inceleyecek ve e-posta ile bildirim gönderecek. Onay süreci genellikle 1-2 iş günü sürmektedir.')}
            </p>
            <button onClick={() => router.push('/teacher')} className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #7c3aed, #5b21b6)' }}>
              {tr('Devam Et')}
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (phase === 'teacher-apply') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '40px', marginBottom: '8px' }}>🎓</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)' }}>{tr('Hesabın onaylandı — son adım')}</h1>
            <p style={{ fontSize: '13px', color: 'var(--text3)', marginTop: '4px' }}>{tr('Admin onayından sonra panele erişebilirsin')}</p>
          </div>
          <div className="card">
            <label className="field-label">{tr('Okul / Kurum *')}</label>
            <input className="input" placeholder="Ankara Anadolu Lisesi" value={school} onChange={e => setSchool(e.target.value)} />
            <label className="field-label">{tr('Branş')}</label>
            <input className="input" placeholder={tr('Matematik, Fizik...')} value={subject} onChange={e => setSubject(e.target.value)} />
            <div style={{ margin: '4px 0 12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text2)', marginBottom: '8px' }}>{tr('Konum bilgileri')}</div>
              <LocationFields value={teacherLoc} onChange={setTeacherLoc} />
            </div>

            <label className="field-label">{tr('Telefon (Opsiyonel)')}</label>
            <input className="input" type="tel" placeholder="05xx xxx xx xx" value={phone} onChange={e => setPhone(e.target.value)} />
            <label className="field-label">{tr('Belge Yükle (Opsiyonel)')}</label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '9px 16px', borderRadius: '10px', border: '1.5px solid var(--border)', background: 'var(--bg2)', fontSize: '13px', cursor: 'pointer', color: 'var(--text2)', marginBottom: '4px' }}>
              📎 {docs.length > 0 ? tr('{n} belge seçildi', { n: docs.length }) : tr('Belge seç (PDF, JPG — birden fazla seçebilirsin)')}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" multiple style={{ display: 'none' }}
                onChange={e => setDocs(Array.from(e.target.files || []))} />
            </label>
            {docs.length > 0 && (
              <ul style={{ margin: '0 0 8px', paddingLeft: '18px', fontSize: '12px', color: 'var(--text3)' }}>
                {docs.map((f, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span>{f.name}</span>
                    <button type="button" onClick={() => setDocs(docs.filter((_, j) => j !== i))}
                      style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: '12px', fontFamily: 'var(--font-sans)' }}>
                      {tr('Kaldır')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '1rem' }}>{tr('Öğretmenlik belgesi, diploma vb.')}</div>
            {teacherError && <div style={{ padding: '10px 12px', background: 'var(--red-bg)', borderRadius: '9px', fontSize: '13px', color: 'var(--red)', marginBottom: '10px' }}>{teacherError}</div>}
            <button className="btn btn-primary" onClick={handleTeacherApply} disabled={loading}
              style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #7c3aed, #5b21b6)' }}>
              {loading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : tr('Başvuruyu Gönder →')}
            </button>
            <button onClick={() => router.push('/teacher')} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: 'var(--text3)', marginTop: '8px' }}>
              {tr('Daha sonra tamamla →')}
            </button>
          </div>
        </div>
      </main>
    )
  }

  // phase === 'fallback-form' — localStorage'da pending veri bulunamadı
  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)' }}>{tr('Hesabın onaylandı!')}</h1>
          <p style={{ fontSize: '13px', color: 'var(--text3)', marginTop: '4px' }}>
            {tr('Kayıt bilgilerini bu cihazda bulamadık (farklı bir cihaz/tarayıcıdan onaylamış olabilirsin) — profilini tamamlamak için birkaç bilgi daha alalım.')}
          </p>
        </div>
        <div className="card">
          <label className="field-label">{tr('Ad Soyad *')}</label>
          <input className="input" value={fbName} onChange={e => setFbName(e.target.value)} placeholder="Ahmet Yılmaz" />

          {tcKimlikRequired(fbRole, fbLoc.country) && (
            <>
              <label className="field-label">{tr('T.C. Kimlik No *')}</label>
              <input className="input" inputMode="numeric" autoComplete="off" maxLength={11} placeholder={tr('11 haneli T.C. Kimlik No')}
                value={fbNationalId} onChange={e => setFbNationalId(e.target.value.replace(/\D/g, '').slice(0, 11))} />
            </>
          )}

          {fbRole === 'student' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="field-label">{tr('Yaş *')}</label>
                  <input className="input" type="number" value={fbAge} onChange={e => setFbAge(e.target.value)} placeholder="16" />
                </div>
                <div>
                  <label className="field-label">{tr('Sınıf *')}</label>
                  <select className="input" value={fbGrade} onChange={e => setFbGrade(e.target.value)} style={{ cursor: 'pointer' }}>
                    <option value="">{tr('Seç...')}</option>
                    {GRADES.map(g => <option key={g.value} value={g.value}>{tr(g.label)}</option>)}
                  </select>
                </div>
              </div>

              {fbGrade.toLowerCase().startsWith('universite') && (
                <div style={{ marginTop: '10px' }}>
                  <DepartmentSelect
                    value={fbDepartment}
                    onChange={setFbDepartment}
                    otherValue={fbDepartmentOther}
                    onOtherChange={setFbDepartmentOther}
                  />
                </div>
              )}

              {/* Konum: ülke, eyalet/il, şehir/ilçe zorunlu; posta kodu ve açık adres opsiyonel */}
              <div style={{ marginTop: '10px', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text2)', marginBottom: '8px' }}>{tr('Konum bilgileri')}</div>
                <LocationFields value={fbLoc} onChange={setFbLoc} />
              </div>

              {/* Kurum kodu — okul adı BURADAN otomatik gelir, elle yazılmaz */}
              <div style={{ marginTop: '10px', padding: '12px 14px', borderRadius: '12px', background: 'rgba(217,119,6,0.04)', border: '1.5px solid rgba(217,119,6,0.15)' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#d97706', marginBottom: '6px' }}>{tr('🏛️ Kurum Kodu (Opsiyonel)')}</div>
                <input className="input" placeholder={tr('8 haneli kurum kodu')}
                  value={fbInstitutionCode}
                  onChange={async e => {
                    const val = e.target.value.toUpperCase()
                    setFbInstitutionCode(val)
                    await verifyFbInstitutionCode(val)
                  }}
                />
                {fbInstitutionName && (
                  <div style={{ fontSize: '12px', color: 'var(--green)', fontWeight: 600, marginTop: '4px' }}>
                    ✓ {tr('{name} kurumuna bağlanıyor', { name: fbInstitutionName })}
                  </div>
                )}
              </div>

              {/* Okul adı + sınıf numarası: SADECE kurum kodu doğrulandığında
                  görünür ve zorunludur. */}
              {fbInstitutionName && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                  <div>
                    <label className="field-label">{tr('Okul Adı')}</label>
                    <input className="input" value={fbInstitutionName} readOnly disabled
                      style={{ background: 'var(--bg2)', color: 'var(--text2)', cursor: 'not-allowed' }} />
                  </div>
                  <div>
                    <label className="field-label">{tr('Sınıf Numarası *')}</label>
                    <input className="input" value={fbClassNumber} onChange={e => setFbClassNumber(e.target.value)} placeholder={tr('Örn: 14')} />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                <div>
                  <label className="field-label">{tr('Veli E-postası (Opsiyonel)')}</label>
                  <input className="input" type="email" value={fbParentEmail} onChange={e => setFbParentEmail(e.target.value)} placeholder="veli@mail.com" />
                </div>
                <div>
                  <label className="field-label">{tr('Telefon (Opsiyonel)')}</label>
                  <input className="input" type="tel" value={fbPhone} onChange={e => setFbPhone(e.target.value)} placeholder="05xx xxx xx xx" />
                </div>
              </div>
            </>
          )}

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginTop: '10px', marginBottom: '8px' }}>
            <input type="checkbox" checked={fbKvkkAydinlatma} onChange={e => setFbKvkkAydinlatma(e.target.checked)} style={{ marginTop: '2px' }} />
            <span style={{ fontSize: '12px', color: 'var(--text3)', lineHeight: 1.5 }}>
              <a href="/kvkk/aydinlatma" target="_blank" style={{ color: 'var(--accent)', fontWeight: 600 }}>KVKK Aydınlatma Metni</a>&apos;ni okudum.
            </span>
          </label>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '8px' }}>
            <input type="checkbox" checked={fbKvkkAcikRiza} onChange={e => setFbKvkkAcikRiza(e.target.checked)} style={{ marginTop: '2px' }} />
            <span style={{ fontSize: '12px', color: 'var(--text3)', lineHeight: 1.5 }}>
              Performans verilerimin yapay zeka destekli analiz için işlenmesine <a href="/kvkk/acik-riza" target="_blank" style={{ color: 'var(--accent)', fontWeight: 600 }}>açık rıza</a> veriyorum.
            </span>
          </label>
          {fbRole === 'student' && fbAge && parseInt(fbAge) < 18 && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '1rem', padding: '10px', borderRadius: '10px', background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.2)' }}>
              <input type="checkbox" checked={fbVeliOnayi} onChange={e => setFbVeliOnayi(e.target.checked)} style={{ marginTop: '2px' }} />
              <span style={{ fontSize: '12px', color: 'var(--text2)', lineHeight: 1.5 }}>
                <b>18 yaşından küçüğüm:</b> velimin/vasimin bilgisi ve onayı vardır.
              </span>
            </label>
          )}

          {fbRole === 'teacher' && (
            <>
              <label className="field-label">{tr('Okul / Kurum *')}</label>
              <input className="input" value={fbSchool} onChange={e => setFbSchool(e.target.value)} placeholder="Ankara Anadolu Lisesi" />
            </>
          )}

          {fbError && <div style={{ padding: '10px 12px', background: 'var(--red-bg)', borderRadius: '9px', fontSize: '13px', color: 'var(--red)', marginBottom: '10px' }}>{fbError}</div>}

          <button className="btn btn-primary" onClick={handleFallbackSubmit} disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}>
            {loading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : tr('Kaydı Tamamla →')}
          </button>
        </div>
      </div>
    </main>
  )
}
