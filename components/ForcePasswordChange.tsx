'use client'
// Otomatik açılan veli hesaplarında (user_metadata.must_change_password) geçici şifreyle ilk girişte yeni şifre belirletir.
// Oturum yoksa veya bayrak yoksa hiçbir şey göstermez; şifre sunucuya değil doğrudan Supabase Auth'a gönderilir.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const MIN_LENGTH = 6 // kayıt formuyla aynı alt sınır; büyük/küçük harf veya rakam zorunluluğu istemcide yoktur

export default function ForcePasswordChange() {
  const [required, setRequired] = useState(false)
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [sessionLost, setSessionLost] = useState(false)

  useEffect(() => {
    let active = true
    createClient().auth.getUser().then(({ data }) => {
      if (active && data.user?.user_metadata?.must_change_password === true) setRequired(true)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  if (!required) return null

  async function save() {
    if (pass.length < MIN_LENGTH) { setError(`Şifre en az ${MIN_LENGTH} karakter olmalıdır.`); return }
    if (pass !== confirm) { setError('Şifreler aynı değil.'); return }
    setError(''); setSaving(true)
    const { error: err } = await createClient().auth.updateUser({ password: pass, data: { must_change_password: false } })
    setSaving(false)
    if (err) {
      // Hatanın GERÇEK nedeni gösterilir (yanıltıcı "farklı şifre deneyin" yerine).
      const code = (err as { code?: string }).code || ''
      if (code === 'session_not_found' || code === 'session_expired' || code === 'refresh_token_not_found' || /session/i.test(err.message)) {
        setSessionLost(true)
        setError('Oturumunuz sona ermiş veya geçersiz olmuş; şifre bu yüzden güncellenemedi. Lütfen çıkış yapıp e-postanızdaki geçici şifreyle yeniden giriş yapın.')
      } else if (code === 'same_password') {
        setError('Yeni şifre, geçici şifreyle aynı olamaz. Lütfen farklı bir şifre seçin.')
      } else if (code === 'weak_password') {
        const reasons = ((err as { reasons?: string[] }).reasons || []).map(r => (r === 'length' ? 'çok kısa' : r === 'characters' ? 'harf/rakam/özel karakter şartını sağlamıyor' : r === 'pwned' ? 'bilinen sızıntılarda yer alıyor' : r))
        setError(`Şifre sistem kuralına uymuyor${reasons.length ? ` (${reasons.join(', ')})` : ''}. Lütfen daha güçlü bir şifre deneyin.`)
      } else {
        setError(`Şifre güncellenemedi (${code || err.message.slice(0, 80)}). Lütfen tekrar deneyin.`)
      }
      return
    }
    setRequired(false)
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fpc-title" style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(8,36,101,.55)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div className="card" style={{ maxWidth: 420, width: '100%' }}>
        <h2 id="fpc-title" style={{ fontSize: 20, marginBottom: 8 }}>Yeni şifre belirleyin</h2>
        <p style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 14 }}>Hesabınız size e-postayla gönderilen geçici bir şifreyle açıldı. Güvenliğiniz için devam etmeden önce kendi şifrenizi belirleyin.</p>
        <label className="field-label" htmlFor="fpc-pass">Yeni şifre</label>
        <input id="fpc-pass" className="input" type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} />
        <label className="field-label" htmlFor="fpc-confirm" style={{ marginTop: 10 }}>Yeni şifre (tekrar)</label>
        <input id="fpc-confirm" className="input" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void save() }} />
        {error && <p role="alert" style={{ color: 'var(--red)', fontSize: 13, marginTop: 8 }}>{error}</p>}
        {sessionLost
          ? <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => { void createClient().auth.signOut().finally(() => { window.location.href = '/login/parent' }) }}>Çıkış yap ve yeniden giriş yap</button>
          : <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} disabled={saving} onClick={() => void save()}>{saving ? 'Kaydediliyor…' : 'Şifreyi kaydet'}</button>}
      </div>
    </div>
  )
}
