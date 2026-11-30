// Sunucu tarafı bağlayıcı: veritabanı/e-posta bağımlılıklarını gerçek servislere bağlar. Akışın kendisi lib/parent-auto-account.ts içindedir.
import { createClient } from '@/lib/supabase/server-create-client'
import { createIdentity, deleteIdentity, updateIdentity } from '@/lib/identity/client'
import { checkRateLimit } from '@/lib/rate-limit'
import { sendResendEmail } from '@/lib/email'
import { provisionParentAccount, type ParentAccountDeps, type ParentAccountResult } from '@/lib/parent-auto-account'

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

function realDeps(): ParentAccountDeps {
  const db = admin()
  return {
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
      if (error) throw new Error('link')
    },
    async notifyStudent(studentId, maskedEmail, created) {
      await db.from('notifications').insert({
        user_id: studentId, type: 'system', read: false,
        title: '👨‍👩‍👧 Veli hesabı',
        body: created
          ? `${maskedEmail} adresine veli hesabı açıldı ve giriş bilgileri gönderildi. Adres yanlışsa profilinden veli bağlantısını kaldırmak için bize yaz.`
          : `${maskedEmail} adresi zaten kayıtlı. Veliye bilgilendirme e-postası gönderildi; hesabına bağlanması için veli kodunu paylaşabilirsin.`,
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
    return await provisionParentAccount(realDeps(), input)
  } catch (error) {
    console.error('[parent-auto-account] beklenmeyen hata:', error instanceof Error ? error.message : 'bilinmiyor')
    return { status: 'failed', emailSent: false }
  }
}
