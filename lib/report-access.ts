// Detaylı öğrenci raporuna kimin erişebileceği. Servis rolüyle çalışan API'ler RLS'e güvenemez; her erişim burada açıkça doğrulanır.
import { studentInTeacherClassrooms } from './teacher-scope'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any }

/**
 * - öğrencinin kendisi
 * - bağlı veli (parent_children)
 * - öğrencinin sınıfının onaylı öğretmeni
 * - kurum yöneticisi: YALNIZCA kendi kurumunun aktif öğrencileri (başka kurum veya kurum dışı öğrenciye erişemez)
 */
export async function canViewStudentReport(db: Db, viewerId: string, studentId: string): Promise<boolean> {
  if (!viewerId || !studentId) return false
  if (viewerId === studentId) return true

  const { data: link } = await db.from('parent_children').select('child_id').eq('parent_id', viewerId).eq('child_id', studentId).maybeSingle()
  if (link) return true

  const { data: teacher } = await db.from('teachers').select('id, approved').eq('user_id', viewerId).maybeSingle()
  if (teacher?.approved && await studentInTeacherClassrooms(db, teacher.id, studentId)) return true

  const { data: adminRows } = await db.from('institution_users').select('institution_id').eq('user_id', viewerId).eq('role', 'admin').eq('is_active', true)
  const institutionIds = ((adminRows || []) as Array<{ institution_id: string }>).map(row => row.institution_id)
  if (institutionIds.length > 0) {
    const { data: member } = await db.from('institution_users').select('user_id').eq('user_id', studentId).eq('role', 'student').eq('is_active', true).in('institution_id', institutionIds).limit(1)
    if (Array.isArray(member) && member.length > 0) return true
  }
  return false
}
