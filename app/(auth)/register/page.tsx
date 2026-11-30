'use client'
import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { savePendingRegistration } from '@/lib/pending-registration'
import { translateAuthError } from '@/lib/auth-error-messages'
import { tcKimlikRequired, validateTcKimlikNo, normalizeTcKimlikNo } from '@/lib/tc-kimlik'
import DepartmentSelect, { resolveDepartmentValue } from '@/components/DepartmentSelect'
import { useT } from '@/lib/i18n/I18nProvider'
import { languageFromLocale } from '@/lib/i18n/core'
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

const ROLES = [
  {
    key: 'student',
    icon: '🎒',
    title: 'Öğrenci',
    desc: 'Test çöz, gelişimini takip et',
    color: '#29483d',
    bg: '#e5f0eb',
    border: '#c6ddd3',
  },
  {
    key: 'teacher',
    icon: '🎓',
    title: 'Öğretmen',
    desc: 'Sınıf yönet, ödev ata, analiz yap',
    color: '#78531b',
    bg: '#fff0c8',
    border: '#eddaa3',
  },
  {
    key: 'parent',
    icon: '👨‍👩‍👧',
    title: 'Veli',
    desc: 'Çocuğunun performansını takip et',
    color: '#a14b36',
    bg: '#fae4da',
    border: '#efc8b8',
  },
]

function RegisterContent() {
  const router = useRouter()
  const { t, locale } = useT()
  const searchParams = useSearchParams()
  const ref = searchParams.get('ref') || ''
  const kurumParam = searchParams.get('kurum') || ''
  const saticiParam = searchParams.get('satici') || ''
  const next = searchParams.get('next') || ''
  const isSafeNext = (n: string) => safeNextPath(n) !== null
  const supabase = createClient() as any

  // Adım yönetimi
  const [step, setStep] = useState<'role' | 'info' | 'teacher_info' | 'teacher_done' | 'check-email'>('role')
  const [selectedRole, setSelectedRole] = useState<'student' | 'teacher' | 'parent' | null>(null)
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle')

  // Ortak alanlar
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [kvkk, setKvkk] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState(false)

  // Öğrenci alanları
  const [age, setAge] = useState('')
  const [grade, setGrade] = useState('')
  const [department, setDepartment] = useState('')
  const [departmentOther, setDepartmentOther] = useState('')
  const [classNumber, setClassNumber] = useState('')
  const [institutionCode, setInstitutionCode] = useState(kurumParam.toUpperCase())
  const [institutionName, setInstitutionName] = useState('')
  const [sellerId, setSellerId] = useState('') // ?satici=KOD ile geldiyse çözümlenen satıcı ID'si
  const [parentEmail, setParentEmail] = useState('')
  const [studentPhone, setStudentPhone] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [loc, setLoc] = useState<LocationDetails>(EMPTY_LOCATION_DETAILS)
  const [kvkkAydinlatma, setKvkkAydinlatma] = useState(false)
  const [kvkkAcikRiza, setKvkkAcikRiza] = useState(false)
  const [veliOnayi, setVeliOnayi] = useState(false)
  const [parentPhone, setParentPhone] = useState('')

  // Öğretmen alanları
  const [school, setSchool] = useState('')
  const [subject, setSubject] = useState('')
  const [phone, setPhone] = useState('')
  const [docs, setDocs] = useState<File[]>([])

  // Kurum davet kodunu doğrular (hem manuel giriş hem de QR/link ile gelen ?kurum= için ortak)
  async function verifyInstitutionCode(val: string) {
    if (val.length === 8) {
      setInstitutionName(await lookupInstitutionName(val))
    } else {
      setInstitutionName('')
    }
  }

  // QR kod / paylaşılan link (?kurum=KOD) ile gelindiyse: kodu doğrula ve
  // öğrenciyi doğrudan kayıt adımına götür (rol seçimini atla — davet zaten
  // "öğrenci kaydı" niyetini taşıyor).
  useEffect(() => {
    if (kurumParam.length === 8) {
      verifyInstitutionCode(kurumParam.toUpperCase())
      setSelectedRole('student')
      setStep('info')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ?satici=KOD ile gelindiyse — kurum kodundan farklı olarak rol/adım
  // ZORLANMAZ (bir satıcı öğrenci/öğretmen/veli herhangi birini getirebilir),
  // sadece hangi hesabın satıcıya ait olduğu arka planda çözülür.
  useEffect(() => {
    if (!saticiParam) return
    fetch(`/api/resolve-seller-code?code=${encodeURIComponent(saticiParam)}`)
      .then(r => r.json())
      .then(d => { if (d.seller_id) setSellerId(d.seller_id) })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Referral
  const [referrerName, setReferrerName] = useState('')
  useEffect(() => {
    if (!ref) return
    // İsim TR-PG'de olduğu için küçük genel endpoint üzerinden ilk adı çek
    fetch(`/api/referral/referrer-name?code=${encodeURIComponent(ref.toUpperCase())}`)
      .then(r => r.ok ? r.json() : { firstName: null })
      .then(({ firstName }) => { if (firstName) setReferrerName(firstName) })
      .catch(() => {})
  }, [ref])

  async function handleOAuth() {
    if (!selectedRole) return
    setOauthLoading(true)
    localStorage.setItem('pending_role', selectedRole)
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?role=${selectedRole}${ref ? `&ref=${ref}` : ''}${isSafeNext(next) ? `&next=${encodeURIComponent(next)}` : ''}` },
    })
  }

  async function handleRegister() {
    if (!name.trim()) { setError(t('Ad zorunludur.')); return }
    if (!surname.trim()) { setError(t('Soyad zorunludur.')); return }
    // 18 yaş altı öğrenci e-posta girmeden yalnızca T.C. Kimlik No + şifre ile kayıt olabilir (veli e-postası zorunlu).
    const tcOnly = selectedRole === 'student' && !!age && parseInt(age) < 18 && !email.trim()
    if (!email.trim() && !tcOnly) { setError(t('E-posta zorunludur.')); return }
    if (tcOnly && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(parentEmail.trim())) { setError(t('E-posta girmezseniz geçerli bir veli e-postası zorunludur.')); return }
    if (tcOnly && !validateTcKimlikNo(nationalId)) { setError(t('Geçerli bir T.C. Kimlik No girin (11 haneli).')); return }
    if (pass.length < 6) { setError(t('Şifre en az 6 karakter olmalıdır.')); return }
    const tcNeeded = !!selectedRole && tcKimlikRequired(selectedRole, loc.country)
    if (tcNeeded && !validateTcKimlikNo(nationalId)) { setError(t('Geçerli bir T.C. Kimlik No girin (11 haneli).')); return }
    if (!kvkkAydinlatma) { setError(t('KVKK Aydınlatma Metnini okuduğunuzu onaylamalısınız.')); return }
    if (!kvkkAcikRiza) { setError(t('Yapay zeka destekli analiz için açık rıza vermelisiniz.')); return }
    if (selectedRole === 'student' && age && parseInt(age) < 18 && !veliOnayi) { setError(t('18 yaş altı kayıtlar için veli onayı beyanı gereklidir.')); return }

    // Öğrenci için ek kontrol
    if (selectedRole === 'student') {
      if (!age || parseInt(age) < 5 || parseInt(age) > 35) { setError(t('Geçerli bir yaş girin (5-35).')); return }
      if (!grade) { setError(t('Sınıf / eğitim seviyesi zorunludur.')); return }
      const locCheck = validateLocationDetails(loc)
      if (locCheck.ok === false) { setError(t(locCheck.field === 'postal' ? 'Geçerli bir posta kodu girin.' : 'Ülke, eyalet/il ve şehir/ilçe zorunludur.')); return }
      // Üniversite öğrencisi için bölüm zorunlu ("Diğer" seçildiyse serbest metin dolu olmalı)
      const isUniversity = grade.toLowerCase().startsWith('universite')
      const resolvedDepartment = resolveDepartmentValue(department, departmentOther)
      if (isUniversity && !resolvedDepartment) { setError(t('Bölüm seçimi zorunludur.')); return }
      // Okul adı ve sınıf numarası SADECE kurum kodu üzerinden kayıt olan
      // (kuruma bağlı) öğrenciler için zorunlu. Kurum kodu yoksa/kod
      // geçersizse (internetten bireysel kayıt) bu alanlar hiç istenmez —
      // okul adı zaten kurum kaydından otomatik gelir, elle girilmez.
      if (institutionName) {
        if (!classNumber.trim()) { setError(t('Sınıf numarası zorunludur.')); return }
      }
    }

    setError(''); setLoading(true)
    const fullName = `${name.trim()} ${surname.trim()}`

    try {
      // Formu her göndermeden önce tarayıcıda kalmış ESKİ bir oturumu (örn.
      // bir önceki yarım kalmış deneme, farklı bir e-postayla) temizle.
      // Aksi halde signUp() sonrası accessToken kontrolü yanlışlıkla o eski
      // oturumu geçerli sanabilir ve yeni kullanıcının verisini eski
      // kullanıcının kimliğiyle yazmaya çalışır (RLS bunu reddeder, "Kayıt
      // oluşturulamadı" hatası görünür — ama e-posta zaten gönderilmiş olur,
      // kafa karıştırıcı bir görünüm).
      await supabase.auth.signOut().catch(() => {})

      // NOT: 'name' artık auth metadata'ya YAZILMIYOR — kimlik TR-PG'de (create-identity).
      // Bu değişiklik, handle_new_user trigger'ından name'in çıkarılmasıyla AYNI
      // deploy'da gitmeli (bkz. scripts/002_handle_new_user_drop_name.sql).
      // 'pending_role' İSTİSNA — PII değil, sadece rol string'i (student/teacher/parent).
      // E-posta onayı bekleyen ve localStorage'ı kaybeden kullanıcılar (farklı
      // cihaz/tarayıcı) için complete-profile'da hangi formun gösterileceğini
      // bilmek amacıyla auth metadata'sında tutulur.
      let data: Awaited<ReturnType<typeof supabase.auth.signUp>>['data']
      if (tcOnly) {
        // E-postasız kayıt: hesap sunucuda dahili bir adresle açılır, oturum belirteçleri döner (T.C. + şifre ile giriş yapılır).
        const tcRes = await fetch('/api/auth/register-student-tc', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nationalId: normalizeTcKimlikNo(nationalId), password: pass, age: parseInt(age), parentEmail: parentEmail.trim() }),
        })
        const tcJson = await tcRes.json().catch(() => ({}))
        if (!tcRes.ok || !tcJson.access_token) { setError(typeof tcJson.error === 'string' ? tcJson.error : t('Hesap oluşturulamadı. Lütfen tekrar deneyin.')); return }
        const { data: sess, error: sessErr } = await supabase.auth.setSession({ access_token: tcJson.access_token, refresh_token: tcJson.refresh_token })
        if (sessErr || !sess.session) { setError(t('Hesap oluşturulamadı. Lütfen tekrar deneyin.')); return }
        data = { user: sess.session.user, session: sess.session }
      } else {
        const { data: signUpData, error: err } = await supabase.auth.signUp({
          email,
          password: pass,
          options: {
            data: { pending_role: selectedRole },
            emailRedirectTo: `${window.location.origin}/auth/complete-profile`,
          },
        })
        if (err) { setError(translateAuthError(err.message)); return }
        data = signUpData
      }

      // ── BİLİNEN @supabase/supabase-js DAVRANIŞI ──
      // GoTrue, e-posta onayı zorunluyken (session yokken) signUp() yanıtında
      // kullanıcı objesini SARMALAMADAN düz döndürür ({id, email, ...} —
      // {user: {...}} değil). @supabase/supabase-js'in signUp() için kullandığı
      // dönüştürücü (_sessionResponse) bu düz şekli tanımıyor ve SADECE
      // data.user alanına bakıyor — o da bu durumda hep undefined olduğu için
      // `user` HER ZAMAN null dönüyor. (Kaynak: node_modules/@supabase/
      // auth-js/src/lib/fetch.ts — _userResponse'da bu fallback var ama
      // _sessionResponse'da yok.) Yani data.user'ın null olması BAŞARISIZLIK
      // anlamına gelmiyor — bu senaryoda her zaman böyle. Bu yüzden artık
      // SADECE `error` alanına güveniyoruz, data.user'a değil.

      // NOT: data.user null olabileceği için "zaten kayıtlı" (identities: [])
      // tespiti de bu durumda çalışmaz — bu bilinen bir sınırlama, kütüphane
      // düzeyinde çözülmesi gerekiyor (aşağıda ayrıca not edildi).
      if (data.user?.identities && data.user.identities.length === 0) {
        setError(t('Bu e-posta adresiyle zaten bir hesabın var. Giriş yapmayı dene ya da şifreni sıfırla.'))
        return
      }

      // ── Kimlik (ad-soyad, yaş) + KVKK rızaları TR-PG'de oluşturulur.
      // Supabase Auth sadece oturum içindir; profiles'a kimlik alanı yazılmaz.
      // ÖNEMLİ: SADECE bu signUp() çağrısının kendi döndürdüğü session'a
      // güveniyoruz — getSession() fallback'i KASITLI OLARAK yok, çünkü
      // tarayıcıda kalmış farklı bir kullanıcının oturumunu yanlışlıkla
      // "bu kullanıcının oturumu" sanabilirdi.
      const accessToken = data.session?.access_token
      if (!accessToken) {
        // E-posta onayı ZORUNLU ve henüz onaylanmadı — session yok.
        // Formda toplanan veriyi geçici olarak sakla, onay sonrası
        // /auth/complete-profile bu veriyi okuyup TR-PG kaydını tamamlayacak.
        // NOT: studentSchool artık kurum kaydından gelen `institutionName` —
        // kurum kodu yoksa/geçersizse boş kalır (okul bilgisi istenmiyor).
        savePendingRegistration({
          role: selectedRole!,
          email,
          fullName,
          age: age ? parseInt(age) : undefined,
          grade, studentSchool: institutionName, classNumber: institutionName ? classNumber.trim() : '',
          department: selectedRole === 'student' ? (resolveDepartmentValue(department, departmentOther) || undefined) : undefined,
          institutionCode: institutionCode.trim(),
          parentEmail: parentEmail.trim(), parentPhone: parentPhone.trim(), phone: studentPhone.trim(),
          nationalId: tcNeeded ? normalizeTcKimlikNo(nationalId) : undefined,
          ...(selectedRole === 'student' ? { country: loc.country, state: loc.state, city: loc.city, postalCode: loc.postalCode, addressLine: loc.addressLine } : {}),
          sellerId: sellerId || undefined,
          kvkkAydinlatma, kvkkAcikRiza, veliOnayi,
          ref, next,
        })
        setStep('check-email')
        return
      }
      const idRes = await fetch('/api/auth/create-identity', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          age: age ? parseInt(age) : undefined,
          role: selectedRole,
          parentEmail: parentEmail.trim() || undefined,
          parentPhone: parentPhone.trim() || undefined,
          institutionName: institutionName || undefined,
          nationalId: tcNeeded || tcOnly ? normalizeTcKimlikNo(nationalId) : undefined,
          country: selectedRole === 'student' ? loc.country : undefined,
          kvkkAydinlatma, kvkkAcikRiza, veliOnayi,
        }),
      })
      if (!idRes.ok) {
        setError(t('Kimlik kaydı oluşturulamadı. Lütfen tekrar deneyin.'))
        return
      }
      // ÖNEMLİ: signUp()'tan hemen önce çağırdığımız signOut() (bkz. yukarısı,
      // stale-session düzeltmesi), tarayıcı istemcisinin oturum durumunu NADİREN
      // signUp()'ın döndürdüğü YENİ session ile tam senkronize bırakmayabiliyor —
      // bu da sonraki .from('profiles') çağrısının auth.uid()'i bulamayıp RLS'e
      // takılmasına yol açabiliyor ("new row violates row-level security policy").
      // Session'ı burada AÇIKÇA set ederek istemciyi kesin olarak doğru duruma
      // getiriyoruz; sonraki tüm .from() çağrıları bunu kullanır.
      if (data.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        })
      }
      // Telefon, create-identity'nin desteklemediği ayrı bir alan — kimlik
      // oluştuktan sonra ayrı bir güncelleme çağrısıyla yazılır.
      if (studentPhone.trim()) {
        await fetch('/api/profile/update-identity', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: studentPhone.trim(), role: selectedRole }),
        }).catch(() => {})
      }

      if (selectedRole === 'student') {
        // Öğrenci platform verisi (kimlik alanları TR-PG'de).
        // NOT: 'age' burada tutulmuyor — profiles'ta kolon yok, yaş TR-PG'de.
        // school/class_number SADECE kurum koduyla bağlanan öğrencilerde
        // dolar — okul adı kurum kaydından (institutionName), elle değil.
        const { error: upsertError } = await supabase.from('profiles').upsert({
          id: data.user.id,
          grade,
          department: resolveDepartmentValue(department, departmentOther) || null,
          school: institutionName || null,
          class_number: institutionName ? classNumber.trim() : null,
          language: languageFromLocale(locale),
          role: 'student',
          seller_id: sellerId || null,
        })
        if (upsertError) {
          console.error('profiles upsert hatasi (register):', upsertError)
          setError(t('Profil oluşturulamadı: ') + upsertError.message)
          return
        }

        // Konum (ülke/eyalet/şehir profiles'a, posta kodu/açık adres TR-PG'ye) — sunucuda doğrulanır
        const locationRes = await fetch('/api/profile/location', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(loc),
        }).catch(() => null)
        if (!locationRes?.ok) console.error('[register] konum kaydedilemedi; profil düzenlemeden tamamlanabilir')

        // Kurum kodu
        if (institutionCode.trim()) {
          const joined = await joinInstitution(accessToken, institutionCode)
          if (!joined.ok) console.error('[register] kuruma bağlanılamadı:', joined.error)
        }

        // Kayıt yalnızca davet ilişkisini kurar; ödül ücretli üyelik
        // PayTR tarafından etkinleştirildiğinde veritabanında tanınır.
        if (ref) {
          await fetch('/api/referral/attribute', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ referral_code: ref }),
          }).catch(error => console.error('[register] referral attribution failed:', error))
        }

        router.push(isSafeNext(next) ? next : '/home')

      } else if (selectedRole === 'parent') {
        // Veli platform verisi (ad TR-PG'de)
        await supabase.from('profiles').upsert({
          id: data.user.id,
          language: languageFromLocale(locale),
          role: 'parent',
          seller_id: sellerId || null,
        })
        router.push('/parent')

      } else if (selectedRole === 'teacher') {
        // Öğretmen platform verisi (ad TR-PG'de) + başvuru adımı
        await supabase.from('profiles').upsert({
          id: data.user.id,
          language: languageFromLocale(locale),
          role: 'teacher',
          seller_id: sellerId || null,
        })
        setStep('teacher_info')
      }
    } catch (e) {
      // Ne olursa olsun (ağ hatası, beklenmeyen exception...) ekran donmasın —
      // kullanıcı her zaman ya sonucu ya da anlaşılır bir hata mesajı görsün.
      console.error('[handleRegister] beklenmeyen hata:', e)
      setError(t('Beklenmeyen bir hata oluştu ({msg}). Lütfen tekrar dene; sorun devam ederse sayfayı yenile.', { msg: e?.message || t('bilinmeyen') }))
    } finally {
      setLoading(false)
    }
  }

  async function handleTeacherApply() {
    if (!school.trim()) { setError(t('Okul/Kurum zorunlu.')); return }
    const teacherLocCheck = validateLocationDetails(loc)
    if (teacherLocCheck.ok === false) { setError(t(teacherLocCheck.field === 'postal' ? 'Geçerli bir posta kodu girin.' : 'Ülke, eyalet/il ve şehir/ilçe zorunludur.')); return }
    setError(''); setLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setError(t('Oturum bulunamadı.')); return }
      if (!(await saveProfileLocation(loc))) { setError(t('Konum kaydedilemedi. Lütfen tekrar deneyin.')); return }

      const docUrls: string[] = []
      for (let i = 0; i < docs.length; i++) {
        const file = docs[i]
        const ext = file.name.split('.').pop()
        const path = `teacher-docs/${user.id}/${Date.now()}-${i}.${ext}`
        const { error: uploadErr } = await supabase.storage.from('teacher-documents').upload(path, file, { upsert: true })
        if (uploadErr) { console.error('[handleTeacherApply] belge yukleme hatasi:', file.name, uploadErr); continue }
        const { data: urlData } = supabase.storage.from('teacher-documents').getPublicUrl(path)
        docUrls.push(urlData.publicUrl)
      }

      // Öğretmenin ad-soyad/e-postası zaten TR-PG kimliğinde (kayıt adımında).
      // teachers tablosuna kimlik alanı yazılmaz; telefon TR-PG'ye güncellenir.
      await supabase.from('teachers').insert({
        user_id: user.id,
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

      // Öğretmen onay bekliyor — sessiz yönlendirme yerine net bir
      // "Başvurunuz Alındı" ekranı göster (bkz. register/teacher/page.tsx'teki
      // aynı desen).
      setStep('teacher_done')
    } catch (e) {
      console.error('[handleTeacherApply] beklenmeyen hata:', e)
      setError(t('Beklenmeyen bir hata oluştu ({msg}). Lütfen tekrar dene.', { msg: e?.message || t('bilinmeyen') }))
    } finally {
      setLoading(false)
    }
  }

  async function handleResendConfirmation() {
    setResendStatus('sending')
    await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/complete-profile` },
    }).catch(() => {})
    setResendStatus('sent')
    setTimeout(() => setResendStatus('idle'), 15000)
  }

  // ── ADIM: E-posta Onayı Bekleniyor ──
  if (step === 'check-email') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div className="card anim-up" style={{ textAlign: 'center', padding: '2.5rem 2rem' }}>
            <div style={{ fontSize: '56px', marginBottom: '1rem' }}>📬</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)', marginBottom: '8px' }}>
              {t('E-postanı kontrol et')}
            </h1>
            <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: 1.7, marginBottom: '4px' }}>
              <b>{email}</b> {t('adresine bir onay bağlantısı gönderdik.')}
            </p>
            <p style={{ fontSize: '13px', color: 'var(--text3)', lineHeight: 1.6, marginBottom: '1rem' }}>
              {t('Bağlantıya tıkladığında hesabın aktifleşecek ve kaydına kaldığı yerden devam edeceğiz.')}
            </p>
            {/* 19 Eylül 2026 — Deniz'in isteği: yeni kayıtlarda onay ekranına
                spam/gereksiz kutusu uyarısı — bazı sağlayıcılar onay
                e-postasını doğrudan gereksiz klasörüne düşürüyor, kullanıcı
                e-postayı hiç görmediğini sanıp kayıttan vazgeçebiliyor. */}
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: '8px', textAlign: 'left',
              background: 'rgba(253,211,29,0.12)', border: '1px solid rgba(253,211,29,0.35)',
              borderRadius: '12px', padding: '10px 12px', marginBottom: '1.5rem',
            }}>
              <span style={{ fontSize: '16px', lineHeight: 1 }}>⚠️</span>
              <span style={{ fontSize: '12.5px', color: 'var(--text2)', lineHeight: 1.55 }}>
                {t('E-postayı birkaç dakika içinde göremezsen lütfen spam / gereksiz klasörünü kontrol et — onay bağlantısı bazen oraya düşebiliyor.')}
              </span>
            </div>
            <button className="btn" onClick={handleResendConfirmation} disabled={resendStatus === 'sending'}
              style={{ width: '100%', justifyContent: 'center', marginBottom: '10px' }}>
              {resendStatus === 'sending' ? <span className="spinner" style={{ width: 18, height: 18 }} />
                : resendStatus === 'sent' ? t('Tekrar gönderildi ✓') : t('E-postayı tekrar gönder')}
            </button>
            <button onClick={() => setStep('role')} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: 'var(--text3)', fontFamily: 'var(--font-sans)' }}>
              {t('← Farklı bir e-posta ile kaydol')}
            </button>
          </div>
        </div>
      </main>
    )
  }

  // ── ADIM 1: Rol Seçimi ──
  if (step === 'role') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }} className="anim-up">
            <Link href="/" style={{ textDecoration: 'none', display: 'inline-block' }}>
              <img src="/pratium-logo-new.svg" alt="Pratium" style={{ height: '64px', width: 'auto' }} />
            </Link>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 800, color: 'var(--primary)', marginTop: '12px' }}>
              {t('Hesap oluştur')}
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text3)', marginTop: '4px' }}>
              {t('Kimsin? Sana uygun deneyim hazırlayalım.')}
            </p>
          </div>

          {referrerName && (
            <div style={{ marginBottom: '1rem', padding: '10px 14px', background: 'var(--accent-bg)', borderRadius: '10px', fontSize: '13px', color: 'var(--accent)', textAlign: 'center', fontWeight: 600 }}>
              {t('🎁 {name} seni davet etti!', { name: referrerName })}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '1.5rem' }} className="anim-up-1">
            {ROLES.map(role => (
              <button key={role.key} onClick={() => { setSelectedRole(role.key as any); setStep('info') }}
                style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px 20px', borderRadius: '16px', border: `1.5px solid ${role.border}`, background: role.bg, cursor: 'pointer', fontFamily: 'var(--font-sans)', transition: 'all 0.15s', textAlign: 'left' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)' }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '' }}>
                <div style={{ width: 48, height: 48, borderRadius: '14px', background: role.bg, border: `1.5px solid ${role.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', flexShrink: 0 }}>
                  {role.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '15px', color: role.color }}>{t(role.title)}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '2px' }}>{t(role.desc)}</div>
                </div>
                <span style={{ color: role.color, fontSize: '20px', opacity: 0.5 }}>›</span>
              </button>
            ))}
          </div>

          <div style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text3)' }} className="anim-up-2">
            {t('Zaten hesabın var mı?')}{' '}
            <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} style={{ color: 'var(--accent)', fontWeight: 600 }}>{t('Giriş yap')}</Link>
          </div>
        </div>
      </main>
    )
  }

  // ── ADIM: Öğretmen Başvurusu Alındı ──
  if (step === 'teacher_done') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div className="card anim-up-1" style={{ textAlign: 'center', padding: '2.5rem 2rem' }}>
            <div style={{ fontSize: '56px', marginBottom: '1rem' }}>✅</div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)', marginBottom: '8px' }}>
              {t('Başvurunuz Alındı!')}
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              {t('Ekibimiz başvurunuzu inceleyecek ve e-posta ile bildirim gönderecek. Onay süreci genellikle 1-2 iş günü sürmektedir.')}
            </p>
            <button onClick={() => router.push('/teacher')} className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #7c3aed, #5b21b6)' }}>
              {t('Devam Et')}
            </button>
          </div>
        </div>
      </main>
    )
  }

  // ── ADIM 2: Öğretmen başvuru bilgileri (kayıt sonrası) ──
  if (step === 'teacher_info') {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }} className="anim-up">
            <div style={{ fontSize: '40px', marginBottom: '8px' }}>🎓</div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)' }}>{t('Öğretmen Bilgileri')}</h1>
            <p style={{ fontSize: '13px', color: 'var(--text3)', marginTop: '4px' }}>{t('Admin onayından sonra panele erişebilirsiniz')}</p>
          </div>

          <div className="card anim-up-1">
            <label className="field-label">{t('Okul / Kurum *')}</label>
            <input className="input" placeholder="Ankara Anadolu Lisesi"
              value={school} onChange={e => setSchool(e.target.value)} />

            <label className="field-label">{t('Branş')}</label>
            <input className="input" placeholder="Matematik, Fizik..."
              value={subject} onChange={e => setSubject(e.target.value)} />

            <div style={{ margin: '4px 0 12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text2)', marginBottom: '8px' }}>{t('Konum bilgileri')}</div>
              <LocationFields value={loc} onChange={setLoc} />
            </div>

            <label className="field-label">{t('Telefon (Opsiyonel)')}</label>
            <input className="input" type="tel" placeholder="05xx xxx xx xx"
              value={phone} onChange={e => setPhone(e.target.value)} />

            <label className="field-label">{t('Belge Yükle (Opsiyonel)')}</label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '9px 16px', borderRadius: '10px', border: '1.5px solid var(--border)', background: 'var(--bg2)', fontSize: '13px', cursor: 'pointer', color: 'var(--text2)', fontFamily: 'var(--font-sans)', marginBottom: '4px' }}>
              📎 {docs.length > 0 ? t('{n} belge seçildi', { n: docs.length }) : t('Belge seç (PDF, JPG — birden fazla seçebilirsin)')}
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
                      {t('Kaldır')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '1rem' }}>{t('Öğretmenlik belgesi, diploma vb.')}</div>

            {error && <div style={{ padding: '10px 12px', background: 'var(--red-bg)', borderRadius: '9px', fontSize: '13px', color: 'var(--red)', marginBottom: '10px' }}>{error}</div>}

            <button className="btn btn-primary" onClick={handleTeacherApply} disabled={loading}
              style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #7c3aed, #5b21b6)' }}>
              {loading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : t('Başvuruyu Gönder →')}
            </button>

            <button onClick={() => router.push('/teacher')} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: 'var(--text3)', marginTop: '8px', fontFamily: 'var(--font-sans)', textAlign: 'center' }}>
              {t('Daha sonra tamamla →')}
            </button>
          </div>
        </div>
      </main>
    )
  }

  // ── ADIM 2: Kayıt Formu (Öğrenci / Veli / Öğretmen) ──
  const roleInfo = ROLES.find(r => r.key === selectedRole)!

  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>

        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }} className="anim-up">
          <button onClick={() => setStep('role')} style={{ fontSize: '13px', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-sans)', display: 'block', margin: '0 auto 12px' }}>← Geri</button>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '999px', background: roleInfo.bg, border: `1px solid ${roleInfo.border}`, fontSize: '13px', fontWeight: 700, color: roleInfo.color, marginBottom: '8px' }}>
            {roleInfo.icon} {t('{role} Kaydı', { role: t(roleInfo.title) })}
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 800, color: 'var(--primary)' }}>{t('Hesap Oluştur')}</h1>
        </div>

        <div className="card anim-up-1">
          {/* Google ile kayıt */}
          <button className="btn" onClick={handleOAuth} disabled={oauthLoading}
            style={{ width: '100%', justifyContent: 'center', gap: '10px', fontWeight: 500, marginBottom: '0.5rem' }}>
            {oauthLoading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : (
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            {t('Google ile kayıt ol')}
          </button>
          <div className="divider">{t('veya e-posta ile')}</div>

          {/* Ad / Soyad */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label className="field-label">{t('Ad *')}</label>
              <input className="input" placeholder="Ahmet" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label className="field-label">{t('Soyad *')}</label>
              <input className="input" placeholder="Yilmaz" value={surname} onChange={e => setSurname(e.target.value)} />
            </div>
          </div>

          {/* Öğrenci özel alanlar */}
          {selectedRole === 'student' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="field-label">{t('Yaş *')}</label>
                  <input className="input" type="number" placeholder="16" value={age} onChange={e => setAge(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t('Sınıf *')}</label>
                  <select className="input" value={grade} onChange={e => setGrade(e.target.value)}
                    style={{ cursor: 'pointer' }}>
                    <option value="">{t('Seç...')}</option>
                    {GRADES.map(g => <option key={g.value} value={g.value}>{t(g.label)}</option>)}
                  </select>
                </div>
              </div>

              {grade.toLowerCase().startsWith('universite') && (
                <div style={{ marginTop: '10px' }}>
                  <DepartmentSelect
                    value={department}
                    onChange={setDepartment}
                    otherValue={departmentOther}
                    onOtherChange={setDepartmentOther}
                  />
                </div>
              )}

              {/* Konum: ülke, eyalet/il, şehir/ilçe zorunlu; posta kodu ve açık adres opsiyonel */}
              <div style={{ marginTop: '10px', marginBottom: '0.75rem' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text2)', marginBottom: '8px' }}>{t('Konum bilgileri')}</div>
                <LocationFields value={loc} onChange={setLoc} />
              </div>

              {/* Kurum kodu — okul adı BURADAN otomatik gelir, elle yazılmaz */}
              <div style={{ marginTop: '10px', marginBottom: '0.75rem', padding: '12px 14px', borderRadius: '12px', background: 'rgba(217,119,6,0.04)', border: '1.5px solid rgba(217,119,6,0.15)' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#d97706', marginBottom: '6px' }}>{t('🏛️ Kurum Kodu (Opsiyonel)')}</div>
                <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '8px', lineHeight: 1.5 }}>
                  {t('Okulunuz Pratium ile anlaşmalıysa size verilen kodu girin — okul bilginiz otomatik eklenir.')}
                </div>
                <input className="input" placeholder={t('8 haneli kurum kodu')}
                  value={institutionCode}
                  onChange={async e => {
                    const val = e.target.value.toUpperCase()
                    setInstitutionCode(val)
                    await verifyInstitutionCode(val)
                  }}
                />
                {institutionName && <div style={{ fontSize: '12px', color: 'var(--green)', fontWeight: 600, marginTop: '4px' }}>{t('✓ {name} kurumuna bağlanıyor', { name: institutionName })}</div>}
              </div>

              {/* Okul adı + sınıf numarası: SADECE kurum kodu doğrulandığında
                  görünür ve zorunludur. Okul adı kurum kaydından otomatik
                  gelir (salt okunur) — elle değiştirilemez. Kurum kodu
                  yoksa (internetten bireysel kayıt) bu alanlar hiç sorulmaz. */}
              {institutionName && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="field-label">{t('Okul Adı')}</label>
                    <input className="input" value={institutionName} readOnly disabled
                      style={{ background: 'var(--bg2)', color: 'var(--text2)', cursor: 'not-allowed' }} />
                  </div>
                  <div>
                    <label className="field-label">{t('Sınıf Numarası *')}</label>
                    <input className="input" placeholder={t('Örn: 14')} value={classNumber} onChange={e => setClassNumber(e.target.value)} />
                  </div>
                </div>
              )}

              {/* Veli e-postası + telefon — her zaman opsiyonel */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                <div>
                  <label className="field-label">{t('Veli E-postası (Opsiyonel)')}</label>
                  <input className="input" type="email" placeholder="veli@mail.com" value={parentEmail} onChange={e => setParentEmail(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">{t('Telefon (Opsiyonel)')}</label>
                  <input className="input" type="tel" placeholder="05xx xxx xx xx" value={studentPhone} onChange={e => setStudentPhone(e.target.value)} />
                </div>
              </div>
              {/* Veli e-postası girilirse veli hesabı otomatik açılır ve giriş bilgileri o adrese gönderilir. */}
              <div style={{ marginTop: '10px' }}>
                <label className="field-label">{t('Veli Telefonu (Opsiyonel)')}</label>
                <input className="input" type="tel" placeholder="05xx xxx xx xx" value={parentPhone} onChange={e => setParentPhone(e.target.value)} />
                <p style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '6px', lineHeight: 1.5 }}>{t('Veli e-postası girerseniz veli hesabı otomatik açılır ve giriş bilgileri o adrese gönderilir. Adresi doğru yazdığınızdan emin olun.')}</p>
              </div>
            </>
          )}

          <label className="field-label">{selectedRole === 'student' && age && parseInt(age) < 18 ? t('E-posta (Opsiyonel)') : t('E-posta *')}</label>
          <input className="input" type="email" placeholder="ornek@mail.com"
            value={email} onChange={e => setEmail(e.target.value)} />
          {selectedRole === 'student' && age && parseInt(age) < 18 && (
            <p style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '6px', lineHeight: 1.5 }}>{t('E-posta girmezseniz T.C. Kimlik No ile giriş yaparsınız; bu durumda veli e-postası zorunludur.')}</p>
          )}

          {selectedRole && tcKimlikRequired(selectedRole, loc.country) && (
            <>
              <label className="field-label">{t('T.C. Kimlik No *')}</label>
              <input className="input" inputMode="numeric" autoComplete="off" maxLength={11} placeholder={t('11 haneli T.C. Kimlik No')}
                value={nationalId} onChange={e => setNationalId(e.target.value.replace(/\D/g, '').slice(0, 11))} />
              <div style={{ fontSize: '11.5px', color: 'var(--text3)', margin: '-4px 0 10px' }}>
                {t('Kimlik doğrulama için istenir; yalnızca Türkiye’deki güvenli kimlik veritabanında saklanır, kimseyle paylaşılmaz.')}
              </div>
            </>
          )}

          <label className="field-label">{t('Şifre *')}</label>
          <input className="input" type="password" placeholder={t('En az 6 karakter')}
            value={pass} onChange={e => setPass(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRegister()} />

          {/* Kurum kodu artık öğrenci alanları içinde (yukarıda) — burada tekrar yok */}

          {/* KVKK — Aydınlatma ve Açık Rıza AYRI metinler (KVKK Kurulu İlke Kararı 2026/347) */}
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '8px' }}>
            <input type="checkbox" checked={kvkkAydinlatma} onChange={e => { setKvkkAydinlatma(e.target.checked); setKvkk(e.target.checked && kvkkAcikRiza) }}
              style={{ marginTop: '2px', flexShrink: 0, width: 16, height: 16, accentColor: 'var(--accent)' }} />
            <span style={{ fontSize: '12px', color: 'var(--text3)', lineHeight: 1.5 }}>
              <Link href="/kvkk/aydinlatma" target="_blank" style={{ color: 'var(--accent)', fontWeight: 600 }}>KVKK Aydınlatma Metni</Link>&apos;ni okudum.
              (<Link href="/terms" target="_blank" style={{ color: 'var(--accent)' }}>Kullanım Koşulları</Link>)
            </span>
          </label>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '8px' }}>
            <input type="checkbox" checked={kvkkAcikRiza} onChange={e => { setKvkkAcikRiza(e.target.checked); setKvkk(kvkkAydinlatma && e.target.checked) }}
              style={{ marginTop: '2px', flexShrink: 0, width: 16, height: 16, accentColor: 'var(--accent)' }} />
            <span style={{ fontSize: '12px', color: 'var(--text3)', lineHeight: 1.5 }}>
              Performans verilerimin yapay zeka destekli analiz ve kişiselleştirilmiş öneriler için işlenmesine{' '}
              <Link href="/kvkk/acik-riza" target="_blank" style={{ color: 'var(--accent)', fontWeight: 600 }}>açık rıza</Link> veriyorum.
            </span>
          </label>

          {selectedRole === 'student' && age && parseInt(age) < 18 && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '1rem', padding: '10px', borderRadius: '10px', background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.2)' }}>
              <input type="checkbox" checked={veliOnayi} onChange={e => setVeliOnayi(e.target.checked)}
                style={{ marginTop: '2px', flexShrink: 0, width: 16, height: 16, accentColor: '#7c3aed' }} />
              <span style={{ fontSize: '12px', color: 'var(--text2)', lineHeight: 1.5 }}>
                <b>18 yaşından küçüğüm:</b> Bu platforma kaydım ve kişisel verilerimin işlenmesi konusunda
                velimin/vasimin bilgisi ve onayı vardır. Velim, Veli Paneli üzerinden hesabımı takip edebilir.
              </span>
            </label>
          )}

          {locale !== 'tr' && <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '10px' }}>{t('Bağlayıcı hukuki metinler Türkçedir.')}</div>}
          {error && (
            <div style={{ marginBottom: '12px', padding: '10px 12px', background: 'var(--red-bg)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: '9px', fontSize: '13px', color: 'var(--red)', lineHeight: 1.5 }}>
              {error}
            </div>
          )}

          <button className="btn btn-primary" onClick={handleRegister} disabled={loading || !kvkkAydinlatma || !kvkkAcikRiza}
            style={{ width: '100%', justifyContent: 'center', background: selectedRole === 'teacher' ? 'linear-gradient(135deg, #7c3aed, #5b21b6)' : selectedRole === 'parent' ? 'linear-gradient(135deg, #1ECFB8, #0a9e90)' : undefined }}>
            {loading ? <span className="spinner" style={{ width: 18, height: 18 }} /> : (
              selectedRole === 'teacher' ? t('Hesap Oluştur → Başvuruya Devam Et') :
              selectedRole === 'parent' ? t('Veli Hesabı Oluştur →') :
              t('Öğrenci Hesabı Oluştur →')
            )}
          </button>

          <div style={{ textAlign: 'center', marginTop: '0.75rem', fontSize: '13px', color: 'var(--text3)' }}>
            {t('Zaten hesabın var mı?')}{' '}
            <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} style={{ color: 'var(--accent)', fontWeight: 600 }}>{t('Giriş yap')}</Link>
          </div>
        </div>
      </div>
    </main>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner" /></main>}>
      <RegisterContent />
    </Suspense>
  )
}
