// Resend ile işlem e-postası gönderimi. Anahtar yalnızca sunucuda okunur; gövde/şifre günlüğe yazılmaz.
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
      body: JSON.stringify({ from: params.from || 'Pratium <info@pratium.com.tr>', to: [params.to], subject: params.subject, html: params.html }),
    })
    if (!res.ok) console.warn('[email] gönderim başarısız, durum:', res.status)
    return res.ok
  } catch {
    console.warn('[email] gönderim hatası (ağ).')
    return false
  }
}
