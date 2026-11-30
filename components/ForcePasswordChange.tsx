'use client'
// Otomatik açılan veli hesaplarında (user_metadata.must_change_password) geçici şifreyle ilk girişte yeni şifre belirletir.
// Oturum yoksa veya bayrak yoksa hiçbir şey göstermez; şifre sunucuya değil doğrudan Supabase Auth'a gönderilir.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const MIN_LENGTH = 8

export default function ForcePasswordChange() {
  const [required, setRequired] = useState(false)
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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
    if (err) { setError('Şifre güncellenemedi. Lütfen farklı bir şifre deneyin.'); return }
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
        <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} disabled={saving} onClick={() => void save()}>{saving ? 'Kaydediliyor…' : 'Şifreyi kaydet'}</button>
      </div>
    </div>
  )
}
