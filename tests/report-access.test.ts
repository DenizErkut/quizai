import test from 'node:test'
import assert from 'node:assert/strict'
import { canViewStudentReport } from '../lib/report-access'

type Row = Record<string, unknown>
// Tablo destekli, zincirlenebilir sahte veritabanı (eq/in/limit/maybeSingle).
function fakeDb(tables: Record<string, Row[]>) {
  return {
    from(name: string) {
      let rows = [...(tables[name] || [])]
      const api = {
        select: () => api,
        eq: (col: string, value: unknown) => { rows = rows.filter(r => r[col] === value); return api },
        in: (col: string, values: unknown[]) => { rows = rows.filter(r => values.includes(r[col])); return api },
        limit: () => api,
        maybeSingle: async () => ({ data: rows[0] ?? null }),
        then: (resolve: (v: { data: Row[] }) => unknown) => resolve({ data: rows }),
      }
      return api
    },
  }
}

const db = fakeDb({
  parent_children: [{ parent_id: 'parent1', child_id: 'stuA' }],
  teachers: [{ id: 't1', user_id: 'teacher1', approved: true }, { id: 't2', user_id: 'teacher2', approved: false }],
  classrooms: [{ id: 'c1', teacher_id: 't1' }],
  classroom_students: [{ classroom_id: 'c1', student_id: 'stuA' }],
  institution_users: [
    { user_id: 'adminX', institution_id: 'X', role: 'admin', is_active: true },
    { user_id: 'adminOld', institution_id: 'X', role: 'admin', is_active: false },
    { user_id: 'teachX', institution_id: 'X', role: 'teacher', is_active: true },
    { user_id: 'stuX', institution_id: 'X', role: 'student', is_active: true },
    { user_id: 'stuXinactive', institution_id: 'X', role: 'student', is_active: false },
    { user_id: 'adminY', institution_id: 'Y', role: 'admin', is_active: true },
    { user_id: 'stuY', institution_id: 'Y', role: 'student', is_active: true },
  ],
})

test('öğrenci yalnızca kendi raporunu görür', async () => {
  assert.equal(await canViewStudentReport(db, 'stuA', 'stuA'), true)
  assert.equal(await canViewStudentReport(db, 'stuA', 'stuX'), false)
})

test('veli yalnızca bağlı çocuğunu görür', async () => {
  assert.equal(await canViewStudentReport(db, 'parent1', 'stuA'), true)
  assert.equal(await canViewStudentReport(db, 'parent1', 'stuX'), false)
})

test('öğretmen yalnızca kendi sınıfındaki öğrenciyi görür; onaysız öğretmen göremez', async () => {
  assert.equal(await canViewStudentReport(db, 'teacher1', 'stuA'), true)
  assert.equal(await canViewStudentReport(db, 'teacher1', 'stuX'), false)
  assert.equal(await canViewStudentReport(db, 'teacher2', 'stuA'), false)
})

test('kurum yöneticisi yalnızca kendi kurumunun aktif öğrencilerini görür', async () => {
  assert.equal(await canViewStudentReport(db, 'adminX', 'stuX'), true)
  assert.equal(await canViewStudentReport(db, 'adminX', 'stuY'), false, 'başka kurum')
  assert.equal(await canViewStudentReport(db, 'adminX', 'stuA'), false, 'kurum dışı öğrenci')
  assert.equal(await canViewStudentReport(db, 'adminX', 'stuXinactive'), false, 'pasif öğrenci')
  assert.equal(await canViewStudentReport(db, 'adminY', 'stuX'), false)
  assert.equal(await canViewStudentReport(db, 'adminOld', 'stuX'), false, 'pasif yönetici')
  assert.equal(await canViewStudentReport(db, 'teachX', 'stuX'), false, 'kurum öğretmeni yönetici değil')
})

test('boş kimlik reddedilir', async () => {
  assert.equal(await canViewStudentReport(db, '', 'stuX'), false)
  assert.equal(await canViewStudentReport(db, 'adminX', ''), false)
})
