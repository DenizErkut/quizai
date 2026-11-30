// Sunucu tarafı bağlayıcı: veritabanı/e-posta bağımlılıklarını gerçek servislere bağlar. Akışın kendisi lib/parent-auto-account.ts içindedir.
import { createClient } from '@/lib/supabase/server-create-client'
import { createIdentity, deleteIdentity, findParentIdByEmail, findStudentIdsByParentEmail, updateIdentity } from '@/lib/identity/client'
import { checkRateLimit } from '@/lib/rate-limit'
import { sendResendEmail } from '@/lib/email'
import { linkStudentsToParent, provisionParentAccount, type ParentAccountDeps, type ParentAccountResult } from '@/lib/parent-auto-account'

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

function realDeps(): ParentAccountDeps {
  const db = admin()
  return {
    findParentByEmail: (email) => findParentIdByEmail(email),
    async createAuthUser({ email, password }) {
      const { data, error } = await db.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { pending_role: 'parent', must_change_password: true },
      })
      if (error || !data?.user) {
        const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase()
        return { error: text.includes('email_exists') || text.includes('already') ? 'already_registered' : 'failed' }
      }
      return { userId: data.user.id }
    },
    async deleteAuthUser(userId) {
      await deleteIdentity(userId).catch(() => {})
      await db.auth.admin.deleteUser(userId)
    },
    async createIdentity({ userId, fullName, email }) {
      await createIdentity({ supabaseUserId: userId, fullName, email, role: 'parent' })
    },
    async setPhone(userId, phone) {
      await updateIdentity(userId, { phone })
    },
    async upsertParentProfile(userId) {
      const { error } = await db.from('profiles').upsert({ id: userId, language: 'Türkçe', role: 'parent' })
      if (error) throw new Error('profile')
    },
    async linkChild(parentId, childId) {
      const { error } = await db.from('parent_children').insert({ parent_id: parentId, child_id: childId })
      // Zaten bağlıysa (benzersiz kısıt) başarı sayılır.
      if (error && error.code !== '23505') throw new Error('link')
    },
    async notifyStudent(studentId, maskedEmail, kind) {
      await db.from('notifications').insert({
        user_id: studentId, type: 'system', read: false,
        title: '👨‍👩‍👧 Veli hesabı',
        body: kind === 'created'
          ? `${maskedEmail} adresine veli hesabı açıldı ve giriş bilgileri gönderildi. Adres yanlışsa bize yaz.`
          : kind === 'linked'
            ? `${maskedEmail} adresindeki veli hesabı sana bağlandı. Adres yanlışsa bize yaz.`
            : `${maskedEmail} adresi veli hesabı olmayan bir hesaba ait. Veliye bilgilendirme e-postası gönderildi; veli kodunu paylaşarak bağlanabilirsin.`,
        data: { href: '/home' },
      })
    },
    sendEmail: ({ to, subject, html }) => sendResendEmail({ to, subject, html }),
  }
}

/** Kayıt/öğrenci oluşturma akışını ASLA bozmaz: hata olursa 'failed' döner. */
export async function provisionParentForStudent(input: {
  studentId: string; studentName: string; studentEmail?: string | null; parentEmail: unknown; parentPhone?: unknown
}): Promise<ParentAccountResult> {
  try {
    const limit = await checkRateLimit(input.studentId, { endpoint: 'parent-auto-account', limit: 3 })
    if (!limit.allowed) return { status: 'failed', emailSent: false }
    const result = await provisionParentAccount(realDeps(), input)
    // Resend ile gönderim başarısız olduysa yedek: Supabase'in kendi e-postasıyla veliye şifre belirleme bağlantısı gider.
    if (result.status === 'created' && !result.emailSent) {
      try {
        const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
        const { error } = await anon.auth.resetPasswordForEmail(String(input.parentEmail).trim().toLowerCase(), { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://pratium.com'}/auth/reset-password` })
        if (!error) return { ...result, emailSent: true }
        console.warn('[parent-auto-account] yedek e-posta başarısız:', error.code || 'hata')
      } catch { /* yedek de başarısızsa hesap yine açık; veli "şifremi unuttum" kullanabilir */ }
    }
    return result
  } catch (error) {
    console.error('[parent-auto-account] beklenmeyen hata:', error instanceof Error ? error.message : 'bilinmiyor')
    return { status: 'failed', emailSent: false }
  }
}

/** Veli kaydı tamamlandığında: bu e-postayı veli olarak girmiş öğrencileri otomatik bağlar. Kayıt akışını ASLA bozmaz. */
export async function linkStudentsForNewParent(input: { parentId: string; parentEmail: unknown }): Promise<number> {
  try {
    const deps = realDeps()
    return await linkStudentsToParent({ findStudentsByParentEmail: findStudentIdsByParentEmail, linkChild: deps.linkChild, notifyStudent: deps.notifyStudent }, input)
  } catch (error) {
    console.error('[parent-auto-account] öğrenci bağlama hatası:', error instanceof Error ? error.message : 'bilinmiyor')
    return 0
  }
}
