// Resend ile işlem e-postası gönderimi. Gönderen: doğrulanmış alan adı pratium.com (EMAIL_FROM ile değiştirilebilir). Anahtar yalnızca sunucuda okunur; gövde/şifre günlüğe yazılmaz.
/** Tüm işlem e-postalarının göndereni (doğrulanmış alan adı pratium.com). */
export const EMAIL_FROM = process.env.EMAIL_FROM || 'Pratium <noreply@pratium.com>'

export async function sendResendEmail(params: { from?: string; to: string; subject: string; html: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.warn('[email] RESEND_API_KEY tanımlı değil; e-posta gönderilmedi.')
    return false
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ from: params.from || EMAIL_FROM, to: [params.to], subject: params.subject, html: params.html }),
    })
    if (!res.ok) {
      // Resend'in hata gövdesi (ad + ileti) tanı için günlüğe yazılır; anahtar/alıcı içermez.
      const detail = await res.json().catch(() => null) as { name?: string; message?: string } | null
      console.warn('[email] gönderim başarısız, durum:', res.status, detail?.name || '', String(detail?.message || '').replace(/[^\w\s.,:'\-()]/g, ' ').slice(0, 220))
    }
    return res.ok
  } catch {
    console.warn('[email] gönderim hatası (ağ).')
    return false
  }
}
