'use client'
import MathText from '@/components/MathText'
import BookletVisuals from '@/components/admin/BookletVisuals'
import BookletProcessing from '@/components/admin/BookletProcessing'
import { finishBookletProcessing, readBookletResponse } from '@/lib/booklet-processing'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import LocationSelect from '@/components/LocationSelect'
import { resolveIdentities } from '@/lib/identity/resolve-client'
import LearningCatalogReview from '@/components/admin/LearningCatalogReview'
import LearningObjectiveImport from '@/components/admin/LearningObjectiveImport'
import CurriculumLifecycleManager from '@/components/admin/CurriculumLifecycleManager'
import LearningGraphQuality from '@/components/admin/LearningGraphQuality'
import LearningGraphRelations from '@/components/admin/LearningGraphRelations'
import LearningGraphPrerequisitePackages from '@/components/admin/LearningGraphPrerequisitePackages'
import RecommendationImpact from '@/components/admin/RecommendationImpact'
import MasteryCalibration from '@/components/admin/MasteryCalibration'
import RetentionCalibration from '@/components/admin/RetentionCalibration'
import QuestionDifficultyCalibration from '@/components/admin/QuestionDifficultyCalibration'
import MasteryShadowEvaluation from '@/components/admin/MasteryShadowEvaluation'
import MisconceptionReview from '@/components/admin/MisconceptionReview'
import MisconceptionClusterReview from '@/components/admin/MisconceptionClusterReview'
import LearningChainAudit from '@/components/admin/LearningChainAudit'
import MisconceptionQuality from '@/components/admin/MisconceptionQuality'
import MisconceptionMicroContent from '@/components/admin/MisconceptionMicroContent'
import AgentQuality from '@/components/admin/AgentQuality'
import DataLifecycleRequests from '@/components/admin/DataLifecycleRequests'
import AdaptiveEvaluation from '@/components/admin/AdaptiveEvaluation'
import AdaptiveParticipants from '@/components/admin/AdaptiveParticipants'
import AdaptiveStatistics from '@/components/admin/AdaptiveStatistics'
import LearningRiskOverview from '@/components/LearningRiskOverview'
import PredictiveRiskCalibration from '@/components/admin/PredictiveRiskCalibration'
import PipelineHealth from '@/components/admin/PipelineHealth'
import CoachAnalytics from '@/components/admin/CoachAnalytics'
import CoachUsage from '@/components/admin/CoachUsage'
import OpenEndedCatalogManager from '@/components/admin/OpenEndedCatalogManager'
import CurriculumCoverage from '@/components/admin/CurriculumCoverage'
import UnitEconomics from '@/components/admin/UnitEconomics'
import QuestionBankEditor from '@/components/QuestionBankEditor'
import AusQuestionPool from '@/components/AusQuestionPool'
import DailyHabitMetrics from '@/components/admin/DailyHabitMetrics'
import EducationAISafetyScorecard from '@/components/admin/EducationAISafetyScorecard'
import ProviderObservability from '@/components/admin/ProviderObservability'
import EducationEvalBenchmark from '@/components/admin/EducationEvalBenchmark'
import EducationEvalRunner from '@/components/admin/EducationEvalRunner'
import ObjectiveMappingReview from '@/components/admin/ObjectiveMappingReview'
import ObjectiveSourcesBrowser from '@/components/admin/ObjectiveSourcesBrowser'
import QuestionBankSvgFit from '@/components/admin/QuestionBankSvgFit'
import PanelSidebar from '@/components/PanelSidebar'
import WrittenExamManager from '@/components/admin/WrittenExamManager'
import OpenEndedScenarioManager from '@/components/admin/OpenEndedScenarioManager'
import OpenEndedTopicSourceManager from '@/components/admin/OpenEndedTopicSourceManager'
import PilotAccountSetup from '@/components/admin/PilotAccountSetup'

interface User {
  id: string; name: string; grade: string; plan: string
  plan_expires_at: string | null; monthly_test_count: number
  is_admin: boolean; created_at: string; total_sessions?: number; avg_pct?: number
  institution_name?: string | null; institution_code?: string | null
}

interface Stats {
  total_users: number; premium_users: number; free_users: number
  total_sessions: number; sessions_today: number; avg_score: number
}

interface Teacher {
  id: string; user_id: string; name: string; email: string
  school: string | null; approved: boolean; created_at: string
  document_url?: string | null
  document_urls?: string[] | null
}

interface ErrorReport {
  id: string; user_id: string; question_text: string
  correct_answer: string; user_answer: string; topic: string
  reported_at: string; status: string; admin_note: string | null
  source?: string; issue_type?: string | null
  root_cause?: string | null; reporter_role?: string | null // Madde 2
  profiles?: { name: string }
}

export default function AdminPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState<User[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [errorReports, setErrorReports] = useState<ErrorReport[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('all')
  const [updating, setUpdating] = useState<string | null>(null)
  const [tab, setTab] = useState<'users' | 'stats' | 'errors' | 'teachers' | 'institutions' | 'sellers' | 'meb' | 'country-sources' | 'objective-sources' | 'question-books' | 'exam-books' | 'question-bank' | 'written-exam' | 'open-ended-scenarios' | 'objective-mapping' | 'education-eval' | 'curriculum' | 'learning-graph' | 'kvkk' | 'adaptive' | 'risk' | 'coaching' | 'coach-usage' | 'unit-economics'>('users')
  const [identityMissing, setIdentityMissing] = useState<number | null>(null)
  const [identityScanning, setIdentityScanning] = useState(false)
  const [identityFixing, setIdentityFixing] = useState(false)
  const [identityReport, setIdentityReport] = useState<{ fixed: number; fixedUsers: { fullName: string }[]; failed: { id: string; reason: string }[] } | null>(null)
  // Kurum formu
  // Müfredat state
  const [curriculum, setCurriculum] = useState<any[]>([])
  const [coachingLeads, setCoachingLeads] = useState<any[]>([])
  const [coachingLoading, setCoachingLoading] = useState(false)
  const [currLoading, setCurrLoading] = useState(false)
  const [currFilter, setCurrFilter] = useState({ level: 'ortaokul', grade: '' })
  const [newItem, setNewItem] = useState({ level: 'ortaokul', grade: '6. sınıf', subject: '' })
  const [currMsg, setCurrMsg] = useState('')

  // Madde 3: Kazanım-taksonomisi (Learning Graph) yarı-otomatik pipeline
  const [lgSelectedCurriculumId, setLgSelectedCurriculumId] = useState('')
  const [lgSuggesting, setLgSuggesting] = useState(false)
  const [lgMsg, setLgMsg] = useState('')
  const [lgDrafts, setLgDrafts] = useState<any[]>([])
  const [lgDraftsLoading, setLgDraftsLoading] = useState(false)
  const [lgEdits, setLgEdits] = useState<Record<string, { topic: string; prerequisite_topic: string }>>({})

  // Sınav Kitapçıkları state
  const [examUploading, setExamUploading] = useState(false)
  const [examMsg, setExamMsg] = useState('')
  const [examFile, setExamFile] = useState<File | null>(null)
  const [examEvidenceFiles, setExamEvidenceFiles] = useState<File[]>([])
  const [examForm, setExamForm] = useState({ title: '', exam_type: 'LGS', year: new Date().getFullYear().toString(), subject: '', grade: '', subtopic: '', source_type: 'anonymous', answer_key: '', learningObjectiveCodes: '', country: 'TR', state: '', city: '' })
  const [examList, setExamList] = useState<any[]>([])
  const [examListLoading, setExamListLoading] = useState(false)
  const [examEditor, setExamEditor] = useState<{
    id: string; title: string; grade: string; subject: string; topic: string; purpose: string; learning_objective_codes: string
    source_type: string; file_url: string | null; raw_text: string
    publication_evidence: { path: string; url: string }[]; evidenceUploading: boolean
    mode: 'view' | 'edit'; loading: boolean; saving: boolean; error: string
  } | null>(null)

  // "Önce gör, sonra sil" kontrol listesi state'i (bkz.
  // pratium-bekleyen-isler-uygulama-plani.md Madde 5) — meb/exam
  // silmelerinin ikisi de bu tek modal'ı paylaşıyor.
  const [deletePreview, setDeletePreview] = useState<{
    kind: 'meb' | 'exam'; id: string; title: string; content: string; loading: boolean
  } | null>(null)
  const [deleteConfirming, setDeleteConfirming] = useState(false)
  const [resourceEditor, setResourceEditor] = useState<{
    id: string; title: string; grade: string; subject: string; unit: string; level: string
    source_type: string; file_url: string | null; raw_text: string
    mode: 'view' | 'edit'; loading: boolean; saving: boolean; error: string
  } | null>(null)
  const [objectiveExtractingId, setObjectiveExtractingId] = useState<string | null>(null)
  const [objectiveBatchToOpen, setObjectiveBatchToOpen] = useState<string | null>(null)
  const clearObjectiveBatchToOpen = useCallback(() => setObjectiveBatchToOpen(null), [])

  // Madde 6: MEB kaynakları geriye dönük sağlık taraması
  const [healthScan, setHealthScan] = useState<any | null>(null)
  const [healthScanLoading, setHealthScanLoading] = useState(false)

  // MEB Kaynakları state
  const [mebResources, setMebResources] = useState<any[]>([])
  const [mebLoading, setMebLoading] = useState(false)
  const [mebUploading, setMebUploading] = useState(false)
  const [mebForm, setMebForm] = useState({
    title: '', grade: '', subject: '', unit: '', level: 'ortaokul', raw_text: ''
  })
  const [mebFile, setMebFile] = useState<File | null>(null)
  const [mebMsg, setMebMsg] = useState('')
  const [mebFilter, setMebFilter] = useState({ level: '', subject: '' })
  // MEB sekmesi yalnızca Türkiye; "Ülke Kaynakları" sekmesinde ülke zorunlu, eyalet/şehir isteğe bağlı.
  const [mebScope, setMebScope] = useState({ country: '', state: '', city: '' })
  const mebUploadScope = tab === 'country-sources' ? mebScope : { country: 'TR', state: '', city: '' }
  const mebListScope = tab === 'country-sources' ? 'other' : 'tr'

  const [qbTab, setQbTab] = useState<'bank' | 'aus'>('bank')
  const [instForm, setInstForm] = useState({ name: '', email: '', password: '', code: '', discount: '0', seller_id: '', country: '', state: '', city: '', tax_office: '', tax_number: '', company_title: '' })
  const [instSaving, setInstSaving] = useState(false)
  const [instError, setInstError] = useState('')
  const [instSuccess, setInstSuccess] = useState('')
  const [institutions, setInstitutions] = useState<any[]>([])
  const [editingInst, setEditingInst] = useState<any>(null)
  const [editInstForm, setEditInstForm] = useState({ name: '', email: '', newPassword: '', discount: '0', active: true, seller_id: '', country: '', state: '', city: '' })
  const [editInstSaving, setEditInstSaving] = useState(false)
  const [instStudentCounts, setInstStudentCounts] = useState<Record<string, number>>({})
  const [expandedInstId, setExpandedInstId] = useState<string | null>(null)
  const [instStudentsReport, setInstStudentsReport] = useState<Record<string, any[]>>({})
  const [instReportLoading, setInstReportLoading] = useState(false)
  // Kurum filtreli genel ogrenci raporu (ust duzey, tum kurumlar arasi)
  const [reportFilterInstId, setReportFilterInstId] = useState<string>('')
  const [reportStudents, setReportStudents] = useState<any[]>([])
  const [reportLoading, setReportLoading] = useState(false)
  const [reportFetched, setReportFetched] = useState(false)
  const [adminNote, setAdminNote] = useState<Record<string, string>>({})
  const [rootCause, setRootCause] = useState<Record<string, string>>({}) // Madde 2
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [pendingTeachers, setPendingTeachers] = useState(0)
  const [teacherUpdating, setTeacherUpdating] = useState<string | null>(null)
  const supabase = createClient() as any

  const [isAdmin, setIsAdmin] = useState(false)

  async function openMebResource(id: string, mode: 'view' | 'edit') {
    setResourceEditor({ id, title: '', grade: '', subject: '', unit: '', level: 'ortaokul', source_type: '', file_url: null, raw_text: '', mode, loading: true, saving: false, error: '' })
    try {
      const response = await fetch(`/api/admin/meb-upload?id=${encodeURIComponent(id)}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kaynak açılamadı.')
      setResourceEditor({
        id: data.resource.id,
        title: data.resource.title || '',
        grade: data.resource.grade || '',
        subject: data.resource.subject || '',
        unit: data.resource.unit || '',
        level: data.resource.level || 'ortaokul',
        source_type: data.resource.source_type || '',
        file_url: data.resource.file_url || null,
        raw_text: data.resource.raw_text || '',
        mode, loading: false, saving: false, error: '',
      })
    } catch (error) {
      setResourceEditor(current => current ? { ...current, loading: false, error: error instanceof Error ? error.message : 'Kaynak açılamadı.' } : current)
    }
  }

  async function saveMebResource() {
    if (!resourceEditor || resourceEditor.mode !== 'edit') return
    setResourceEditor(current => current ? { ...current, saving: true, error: '' } : current)
    try {
      const response = await fetch('/api/admin/meb-upload', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: resourceEditor.id, title: resourceEditor.title, grade: resourceEditor.grade,
          subject: resourceEditor.subject, unit: resourceEditor.unit, level: resourceEditor.level,
          raw_text: resourceEditor.raw_text,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kaynak güncellenemedi.')
      setMebResources(current => current.map(item => item.id === resourceEditor.id
        ? { ...item, title: resourceEditor.title, grade: resourceEditor.grade, subject: resourceEditor.subject, unit: resourceEditor.unit, level: resourceEditor.level, preview: resourceEditor.raw_text.slice(0, 200), char_count: data.char_count }
        : item))
      setResourceEditor(current => current ? { ...current, mode: 'view', saving: false, error: '' } : current)
      setMebMsg(`✅ Kaynak güncellendi; ${data.chunks} arama parçası yenilendi. Orijinal PDF dosyası korunmuştur.`)
    } catch (error) {
      setResourceEditor(current => current ? { ...current, saving: false, error: error instanceof Error ? error.message : 'Kaynak güncellenemedi.' } : current)
    }
  }

  async function openExamResource(id: string, mode: 'view' | 'edit') {
    setExamEditor({ id, title: '', grade: '', subject: '', topic: '', purpose: '', learning_objective_codes: '', source_type: '', file_url: null, raw_text: '', publication_evidence: [], evidenceUploading: false, mode, loading: true, saving: false, error: '' })
    try {
      const response = await fetch(`/api/admin/exam-upload?id=${encodeURIComponent(id)}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kitapçık açılamadı.')
      const exam = data.exam || {}
      setExamEditor({
        id: exam.id, title: exam.title || '', grade: exam.grade || '', subject: exam.subject || '',
        topic: exam.topic || exam.subtopic || '', purpose: exam.purpose || '', learning_objective_codes: Array.isArray(exam.learning_objective_codes) ? exam.learning_objective_codes.join(', ') : '', source_type: exam.source_type || '', file_url: exam.file_url || null,
        raw_text: exam.raw_text || '', publication_evidence: exam.publication_evidence || [], evidenceUploading: false, mode, loading: false, saving: false, error: '',
      })
    } catch (error) {
      setExamEditor(current => current ? { ...current, loading: false, error: error instanceof Error ? error.message : 'Kitapçık açılamadı.' } : current)
    }
  }

  async function saveExamResource() {
    if (!examEditor || examEditor.mode !== 'edit') return
    setExamEditor(current => current ? { ...current, saving: true, error: '' } : current)
    try {
      const response = await fetch('/api/admin/exam-upload', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: examEditor.id, title: examEditor.title, grade: examEditor.grade,
          subject: examEditor.subject, topic: examEditor.topic, raw_text: examEditor.raw_text,
          learning_objective_codes: examEditor.learning_objective_codes,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kitapçık güncellenemedi.')
      setExamList(current => current.map(item => item.id === examEditor.id
        ? { ...item, title: examEditor.title, grade: examEditor.grade, subject: examEditor.subject, topic: examEditor.topic, subtopic: examEditor.topic, learning_objective_codes: data.learning_objective_codes || [], chunk_count: data.chunks }
        : item))
      setExamEditor(current => current ? { ...current, mode: 'view', saving: false, error: '' } : current)
      setExamMsg(`✅ Kitapçık güncellendi; ${data.chunks} arama parçası yenilendi. Orijinal PDF korundu.`)
    } catch (error) {
      setExamEditor(current => current ? { ...current, saving: false, error: error instanceof Error ? error.message : 'Kitapçık güncellenemedi.' } : current)
    }
  }

  async function uploadExamEvidence(resourceId: string, files: File[]) {
    if (!files.length) return []
    const form = new FormData()
    form.append('resource_id', resourceId)
    files.forEach(file => form.append('files', file))
    const response = await fetch('/api/admin/exam-upload/evidence', { method: 'POST', body: form })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Yayın izni kanıtı yüklenemedi.')
    return data.evidence || []
  }

  async function extractMebObjectives(resourceId: string) {
    setObjectiveExtractingId(resourceId)
    setMebMsg('')
    try {
      const response = await fetch('/api/admin/meb-objective-extract', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resourceId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kazanım taslağı çıkarılamadı.')
      setObjectiveBatchToOpen(data.batchId)
      setTab('curriculum')
      setMebMsg(`✅ ${data.extractedCount} kazanım satırı inceleme taslağına alındı. Öğrenciye açılmadı; onay bekliyor.`)
    } catch (error) {
      setMebMsg(`❌ ${error instanceof Error ? error.message : 'Kazanım taslağı çıkarılamadı.'}`)
    } finally {
      setObjectiveExtractingId(null)
    }
  }

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await supabase
        .from('profiles').select('is_admin').eq('id', user.id).single()

      if (!profile?.is_admin) { router.push('/quiz'); return }

      setIsAdmin(true)
      await fetchData()
      scanIdentityMismatch()
    }
    load()
  }, [])

  async function loadCoachingLeads() {
    setCoachingLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/coaching-leads', { headers: { Authorization: `Bearer ${session?.access_token}` } })
      const json = await res.json()
      if (res.ok) setCoachingLeads(json.leads ?? [])
    } catch { /* no-op */ }
    setCoachingLoading(false)
  }

  useEffect(() => {
    if (tab === 'coaching' && isAdmin) loadCoachingLeads()
  }, [tab, isAdmin])

  // ── Satıcılar ──
  const [sellers, setSellers] = useState<any[]>([])
  const [sellersLoading, setSellersLoading] = useState(false)
  const [showAddSeller, setShowAddSeller] = useState(false)
  const [sellerForm, setSellerForm] = useState({ full_name: '', title: '', email: '', phone: '', address: '', commission_rate: '', discount_rate: '' })
  const [sellerSaving, setSellerSaving] = useState(false)
  const [sellerError, setSellerError] = useState('')
  const [sellerCreated, setSellerCreated] = useState<any>(null)
  const [editingSeller, setEditingSeller] = useState<any>(null)
  const [editSellerForm, setEditSellerForm] = useState({ full_name: '', title: '', email: '', phone: '', address: '', commission_rate: '', discount_rate: '', active: true })

  async function loadSellers() {
    setSellersLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/sellers', { headers: { Authorization: `Bearer ${session?.access_token}` } })
      const json = await res.json()
      if (res.ok) setSellers(json.sellers ?? [])
    } catch { /* no-op */ }
    setSellersLoading(false)
  }

  useEffect(() => {
    if (tab === 'sellers' && isAdmin) loadSellers()
  }, [tab, isAdmin])

  // Kaynak listesi sekmeye girince yüklenir (Türkiye ve ülke kaynakları ayrı listelenir).
  useEffect(() => {
    if ((tab !== 'meb' && tab !== 'country-sources') || !isAdmin) return
    let cancelled = false
    setMebLoading(true)
    setMebResources([])
    setMebFilter({ level: '', subject: '' })
    fetch(`/api/admin/meb-upload?level=&subject=&scope=${tab === 'country-sources' ? 'other' : 'tr'}`)
      .then(res => res.json())
      .then(data => { if (!cancelled) setMebResources(data.resources || []) })
      .catch(() => { /* no-op */ })
      .finally(() => { if (!cancelled) setMebLoading(false) })
    return () => { cancelled = true }
  }, [tab, isAdmin])

  async function createSeller() {
    if (!sellerForm.full_name.trim()) { setSellerError('Ad soyad zorunlu.'); return }
    setSellerError(''); setSellerSaving(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/create-seller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(sellerForm),
      })
      const json = await res.json()
      if (!res.ok) { setSellerError(json.error || 'Satıcı oluşturulamadı.'); return }
      setSellerCreated(json.seller)
      setSellerForm({ full_name: '', title: '', email: '', phone: '', address: '', commission_rate: '', discount_rate: '' })
      loadSellers()
    } catch {
      setSellerError('Beklenmeyen bir hata oluştu.')
    } finally {
      setSellerSaving(false)
    }
  }

  async function saveSellerEdit() {
    if (!editingSeller) return
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/update-seller', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ seller_id: editingSeller.id, ...editSellerForm }),
    })
    if (res.ok) { setEditingSeller(null); loadSellers() }
  }

  async function updateLeadStatus(id: string, status: string) {
    setCoachingLeads(prev => prev.map(l => l.id === id ? { ...l, status } : l))
    const { data: { session } } = await supabase.auth.getSession()
    await fetch('/api/coaching-leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ id, status }),
    })
  }

  async function scanIdentityMismatch() {
    setIdentityScanning(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/reconcile-identities', {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json()
      if (res.ok) setIdentityMissing(json.missing)
    } catch {
      // sessiz geç — bu bilgilendirici bir tarama, kritik değil
    }
    setIdentityScanning(false)
  }

  async function fixIdentityMismatch() {
    setIdentityFixing(true)
    setIdentityReport(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/reconcile-identities', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json()
      if (res.ok) {
        setIdentityReport(json)
        setIdentityMissing(json.failed?.length ?? 0)
      }
    } catch {
      // no-op
    }
    setIdentityFixing(false)
  }

  async function generateInstCode() {
    return Math.random().toString(36).substring(2, 6).toUpperCase() +
           Math.random().toString(36).substring(2, 6).toUpperCase()
  }

  async function updateInstitution() {
    if (!editingInst) return
    setEditInstSaving(true)
    const { data: { session: s } } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/update-institution', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${s?.access_token}` },
      body: JSON.stringify({ institution_id: editingInst.id, ...editInstForm, ...(editInstForm.state.trim() && editInstForm.city.trim() ? {} : { country: undefined, state: undefined, city: undefined }) }),
    })
    const json = await res.json()
    if (json.error) { alert(json.error); setEditInstSaving(false); return }
    setEditingInst(null)
    await fetchData()
    setEditInstSaving(false)
  }

  async function toggleInstitutionActive(inst) {
    const { data: { session: s } } = await supabase.auth.getSession()
    await fetch('/api/admin/update-institution', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${s?.access_token}` },
      body: JSON.stringify({ institution_id: inst.id, name: inst.name, email: inst.admin_email, newPassword: '', discount: String(inst.discount_rate || 0), active: !inst.active, seller_id: inst.seller_id || '' }),
    })
    await fetchData()
  }

  async function toggleInstitutionReport(instId: string) {
    if (expandedInstId === instId) { setExpandedInstId(null); return }
    setExpandedInstId(instId)
    if (instStudentsReport[instId]) return // zaten cekilmis, tekrar sorgulama
    setInstReportLoading(true)
    try {
      const { data: { session: s } } = await supabase.auth.getSession()
      const res = await fetch(`/api/admin/institution-students-report?institution_id=${instId}`, {
        headers: { Authorization: `Bearer ${s?.access_token}` },
      })
      const json = await res.json()
      setInstStudentsReport(prev => ({ ...prev, [instId]: json.students || [] }))
    } catch (e) {
      console.error('[toggleInstitutionReport] hata:', e)
    } finally {
      setInstReportLoading(false)
    }
  }

  // Ust duzey, kurum filtreli genel rapor - filtre bos ise TUM kurumlar
  async function fetchStudentReport(instId: string) {
    setReportLoading(true); setReportFetched(true)
    try {
      const { data: { session: s } } = await supabase.auth.getSession()
      const url = instId
        ? `/api/admin/institution-students-report?institution_id=${instId}`
        : '/api/admin/institution-students-report'
      const res = await fetch(url, { headers: { Authorization: `Bearer ${s?.access_token}` } })
      const json = await res.json()
      setReportStudents(json.students || [])
    } catch (e) {
      console.error('[fetchStudentReport] hata:', e)
    } finally {
      setReportLoading(false)
    }
  }

  async function createInstitution() {
if (!instForm.name.trim() || !instForm.email.trim() || !instForm.password) {
      setInstError('Kurum adı, mail ve şifre zorunlu.')
      return
    }
    if (!instForm.country || !instForm.state.trim() || !instForm.city.trim()) {
      setInstError('Ülke, eyalet/il ve şehir/ilçe zorunlu.')
      return
    }
    if (!instForm.company_title.trim() || !instForm.tax_office.trim() || !/^\d{10}$/.test(instForm.tax_number.trim())) {
      setInstError('Şirket ünvanı, vergi dairesi ve 10 haneli vergi numarası zorunlu.')
      return
    }
    setInstSaving(true); setInstError(''); setInstSuccess('')

    // 1. Auth hesabı oluştur
    const { data: authData, error: authErr } = await supabase.auth.admin
      ? await fetch('/api/admin/create-institution', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          },
          body: JSON.stringify(instForm),
        }).then(r => r.json())
      : { error: 'Admin API yok' }

    if (authData?.error) { setInstError(authData.error); setInstSaving(false); return }

    const createdCode = authData?.institution?.code || instForm.code
    setInstSuccess(`Kurum "${instForm.name}" oluşturuldu! Kod: ${createdCode}`)
    setInstForm({ name: '', email: '', password: '', code: '', discount: '0', seller_id: '', country: '', state: '', city: '', tax_office: '', tax_number: '', company_title: '' })
    await fetchData()
    setInstSaving(false)
  }

  async function fetchData() {
    setLoading(true)
    // Kullanıcıları service role API üzerinden çek
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${session?.access_token}` }
    })
    const profileData = res.ok ? await res.json() : []

    // Her kullanıcının session istatistiklerini çek
    const { data: sessionData } = await supabase
      .from('quiz_sessions')
      .select('user_id, pct')
      .eq('completed', true)

    // auth.users'dan email çek (service role gerekir — şimdilik profiles'dan)
    const userMap: Record<string, { count: number; total_pct: number }> = {}
    sessionData?.forEach((s) => {
      if (!userMap[s.user_id]) userMap[s.user_id] = { count: 0, total_pct: 0 }
      userMap[s.user_id].count++
      userMap[s.user_id].total_pct += s.pct || 0
    })

    const enriched = (profileData || []).map((p) => ({
      ...p,
      total_sessions: userMap[p.id]?.count || 0,
      avg_pct: userMap[p.id]?.count
        ? Math.round(userMap[p.id].total_pct / userMap[p.id].count)
        : 0,
    }))
    setUsers(enriched)

    // Genel istatistikler
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const { count: todaySessions } = await supabase
      .from('quiz_sessions')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', today.toISOString())

    setStats({
      total_users: enriched.length,
      premium_users: enriched.filter((u: User) => u.plan === 'premium').length,
      free_users: enriched.filter((u: User) => u.plan === 'free').length,
      total_sessions: sessionData?.length || 0,
      sessions_today: todaySessions || 0,
      avg_score: sessionData?.length
        ? Math.round(sessionData.reduce((s: number, x) => s + (x.pct || 0), 0) / sessionData.length)
        : 0,
    })

    // Hata bildirimleri (raporlayanın adı TR-PG'den)
    const { data: reports } = await supabase
      .from('error_reports')
      .select('*')
      .order('reported_at', { ascending: false })
    const reportIdentities = await resolveIdentities(supabase, (reports || []).map((r) => r.user_id))
    const reportsWithNames = (reports || []).map((r) => ({ ...r, profiles: { name: reportIdentities[r.user_id]?.full_name || null } }))
    setErrorReports(reportsWithNames)
    setPendingCount(reportsWithNames.filter((r: ErrorReport) => r.status === 'pending').length)

    // Öğretmen başvurularını çek
    // service_role ile tüm öğretmenleri çek (RLS bypass)
    const { data: { session: adminSession } } = await supabase.auth.getSession()
    const teachersRes = await fetch('/api/admin/teachers', {
      headers: { 'Authorization': `Bearer ${adminSession?.access_token}` }
    })
    const teachersJson = await teachersRes.json()
    const teacherData = teachersJson.teachers || []
    setTeachers(teacherData)
    setPendingTeachers(teacherData.filter((t: Teacher) => !t.approved).length)

    // Kurumları çek (service_role ile)
    const instRes = await fetch('/api/admin/institutions', {
      headers: { 'Authorization': `Bearer ${adminSession?.access_token}` }
    })
    if (instRes.ok) {
      const instJson = await instRes.json()
      setInstitutions(instJson.institutions || [])
      setInstStudentCounts(instJson.counts || {})
    } else {
      // Fallback: direkt supabase'den çek
      const { data: instDirect } = await supabase
        .from('institutions').select('*').order('created_at', { ascending: false })
      setInstitutions(instDirect || [])
    }

    setLoading(false)
    loadSellers() // kurum formundaki "Satıcı" dropdown'ı için önceden yükle
  }

  async function updateReportStatus(id: string, status: string, note?: string, rootCauseText?: string) {
    await supabase.from('error_reports').update({ status, admin_note: note || null, root_cause: rootCauseText || null }).eq('id', id)
    setErrorReports(prev => prev.map(r => r.id === id ? { ...r, status, admin_note: note || null, root_cause: rootCauseText || null } : r))
    if (status !== 'pending') setPendingCount(prev => Math.max(0, prev - 1))

    // Madde 2 — öğretmen/öğrenci geri bildirim döngüsü: raporu açan kullanıcıya
    // (varsa) "bildirdiğin incelendi" bildirimi bırak. system_scan kaynaklı
    // (user_id yok) satırlarda kimseye bildirim gitmez.
    const report = errorReports.find(r => r.id === id)
    if (report?.user_id && status !== 'pending') {
      const title = status === 'confirmed' ? '✅ Bildirdiğin hata onaylandı' : '📋 Bildirdiğin bildirim incelendi'
      const body = status === 'confirmed'
        ? `"${report.topic}" ile ilgili bildirimin onaylandı${rootCauseText ? ` — kök neden: ${rootCauseText}` : ''}. Düzeltiliyor/düzeltildi, teşekkürler!`
        : `"${report.topic}" ile ilgili bildirimin incelendi, bir sorun bulunmadı.`
      await supabase.from('notifications').insert({
        user_id: report.user_id,
        type: 'error_report_status',
        title,
        body,
        read: false,
        data: { href: '/profile/edit' },
      })
    }
  }

  async function updatePlan(userId: string, plan: 'free' | 'premium', months?: number) {
    setUpdating(userId)
    try {
      // ✅ Service role ile güncelle — client-side RLS bypass için API route
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/update-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ userId, plan, months }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(`Hata: ${data.error}`)
        return
      }
      const expires = data.expires
      setUsers(prev => prev.map(u => u.id === userId
        ? { ...u, plan, plan_expires_at: expires }
        : u))
    } catch(e) {
      alert(`Bağlantı hatası: ${e.message}`)
    } finally {
      setUpdating(null)
    }
  }

  async function resetTestCount(userId: string) {
    setUpdating(userId)
    try {
      if (await profileAction({ action: 'reset-test-count', userId })) {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, monthly_test_count: 0 } : u))
      }
    } finally { setUpdating(null) }
  }

  async function profileAction(body: Record<string, unknown>): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const response = await fetch('/api/admin/profile-actions', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(body) })
      const result = await response.json()
      if (!response.ok) { alert(result.error || 'İşlem kaydedilemedi.'); return false }
      return true
    } catch { alert('Bağlantı hatası. İşlem doğrulanamadı.'); return false }
  }

  async function makeAllPremium(months: number) {
    if (!confirm(`Tüm free kullanıcıları ${months} ay Altın yapılsın mı?`)) return
    setLoading(true)
    try {
      if (await profileAction({ action: 'bulk-premium', months })) await fetchData()
    } finally { setLoading(false) }
  }

  async function toggleAdmin(userId: string, current: boolean) {
    if (!confirm(`Bu kullanıcıyı ${current ? 'admin\'den çıkar' : 'admin yap'}?`)) return
    if (await profileAction({ action: 'set-admin', userId, isAdmin: !current })) {
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_admin: !current } : u))
    }
  }

  const filtered = users.filter(u => {
    const matchSearch = !search ||
      (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (u.grade || '').toLowerCase().includes(search.toLowerCase())
    const matchPlan = planFilter === 'all' || u.plan === planFilter
    return matchSearch && matchPlan
  })

  async function approveTeacher(teacherId: string) {
    setTeacherUpdating(teacherId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/approve-teacher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
        body: JSON.stringify({ teacher_id: teacherId, action: 'approve' }),
      })
      if (res.ok) {
        setTeachers(prev => prev.map(t => t.id === teacherId ? { ...t, approved: true } : t))
        setPendingTeachers(prev => Math.max(0, prev - 1))
      }
    } catch (e) {
      alert('Hata oluştu')
    }
    setTeacherUpdating(null)
  }

  async function deleteTeacher(teacherId: string) {
    if (!confirm('Bu başvuruyu reddetmek istediğine emin misin? Öğretmene bildirim emaili gönderilecek.')) return
    setTeacherUpdating(teacherId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/admin/approve-teacher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
        body: JSON.stringify({ teacher_id: teacherId, action: 'reject' }),
      })
      if (res.ok) {
        const target = teachers.find(t => t.id === teacherId)
        setTeachers(prev => prev.filter(t => t.id !== teacherId))
        if (target && !target.approved) setPendingTeachers(prev => Math.max(0, prev - 1))
      }
    } catch (e) {
      alert('Hata oluştu')
    }
    setTeacherUpdating(null)
  }

  if (loading || !isAdmin) return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="spinner" />
    </main>
  )

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg)', padding: '1.5rem' }}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' }}>
          <div>
            <div className="badge badge-purple" style={{ marginBottom: '6px' }}>Admin Panel</div>
            <h1 className="serif" style={{ fontSize: '28px' }}>QuizAI Yönetim</h1>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-sm" onClick={fetchData}>↺ Yenile</button>
            <button className="btn btn-sm" onClick={() => router.push('/quiz')}>← Uygulamaya dön</button>
          </div>
        </div>

        {/* Yönetim sol menüsü */}
        <PanelSidebar
          title="Yönetim"
          onSignOut={() => { supabase.auth.signOut(); router.push('/login') }}
          items={([
            { key: 'users', label: '👥 Kullanıcılar', group: 'genel' },
            { key: 'stats', label: '📊 İstatistikler', group: 'genel' },
            { key: 'unit-economics', label: '💰 Birim Ekonomisi', group: 'genel' },
            { key: 'errors', label: `⚠️ Hata Bildirimleri${pendingCount > 0 ? ` (${pendingCount})` : ''}`, group: 'genel' },
            { key: 'teachers', label: `🎓 Öğretmen Başvuruları${pendingTeachers > 0 ? ` (${pendingTeachers})` : ''}`, group: 'hesaplar' },
            { key: 'institutions', label: '🏛️ Kurumlar', group: 'hesaplar' },
            { key: 'sellers', label: '🤝 Satıcılar', group: 'hesaplar' },
            { key: 'coaching', label: '🎯 Özel Koçluk Talepleri', group: 'hesaplar' },
            { key: 'coach-usage', label: '🎓 Koç Kullanımı', group: 'hesaplar' },
            { key: 'meb', label: '📚 MEB Kaynakları', group: 'icerik' },
            { key: 'country-sources', label: '🌍 Ülke Kaynakları', group: 'icerik' },
            { key: 'objective-sources', label: '📖 Kazanım Kaynakları', group: 'icerik' },
            { key: 'question-books', label: '📚 Soru Kitapçıkları', group: 'icerik' },
            { key: 'exam-books', label: '🎯 Sınav Kitapçıkları', group: 'icerik' },
            { key: 'question-bank', label: '📝 Soru Havuzu', group: 'icerik' },
            { key: 'written-exam', label: '✍️ Yazılıya Hazırlanıyorum', group: 'icerik' },
            { key: 'open-ended-scenarios', label: '🧩 Açık Uçlu Senaryolar', group: 'icerik' },
            { key: 'curriculum', label: '📋 Müfredat Yönetimi', group: 'kalite' },
            { key: 'objective-mapping', label: '🎯 Kazanım Eşleştirme', group: 'kalite' },
            { key: 'learning-graph', label: '🕸️ Learning Graph', group: 'kalite' },
            { key: 'education-eval', label: '🧭 Education Eval', group: 'kalite' },
            { key: 'adaptive', label: '🧪 Adaptive Pilot', group: 'kalite' },
            { key: 'risk', label: '⚠️ Erken Uyarılar', group: 'kalite' },
            { key: 'kvkk', label: '🔐 KVKK Talepleri', group: 'kalite' },
          ] as const).map(item => ({ ...item, active: tab === item.key, onClick: () => setTab(item.key) }))}
        />

        {tab === 'objective-mapping' && <ObjectiveMappingReview />}
        {tab === 'objective-sources' && <ObjectiveSourcesBrowser />}

        {/* Stats tab */}
        {tab === 'stats' && stats && (
          <div className="anim-up">
            <EducationAISafetyScorecard />
            <ProviderObservability />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '1.5rem' }}>
              {[
                { label: 'Toplam kullanıcı', value: stats.total_users, color: 'var(--accent)' },
                { label: 'Altın', value: stats.premium_users, color: 'var(--green)' },
                { label: 'Ücretsiz', value: stats.free_users, color: 'var(--text2)' },
                { label: 'Toplam test', value: stats.total_sessions, color: 'var(--accent)' },
                { label: 'Bugün test', value: stats.sessions_today, color: 'var(--amber)' },
                { label: 'Ort. skor', value: `%${stats.avg_score}`, color: stats.avg_score >= 70 ? 'var(--green)' : 'var(--red)' },
              ].map((s, i) => (
                <div key={i} className="card-sm" style={{ textAlign: 'center' }}>
                  <div className="serif" style={{ fontSize: '32px', color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Plan dağılımı */}
            <div className="card">
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text2)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Plan dağılımı</div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ flex: 1, height: '24px', borderRadius: '99px', overflow: 'hidden', background: 'var(--bg2)', display: 'flex' }}>
                  <div style={{ width: `${(stats.premium_users / Math.max(stats.total_users, 1)) * 100}%`, background: 'var(--accent)', transition: 'width 0.5s' }} />
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text2)', whiteSpace: 'nowrap' }}>
                  <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{stats.premium_users} Altın</span>
                  {' / '}
                  <span>{stats.free_users} Ücretsiz</span>
                </div>
              </div>
            </div>
            <DailyHabitMetrics />
          </div>
        )}

        {/* Birim Ekonomisi tab — 23 Eylül 2026, haber-analizi raporunun
            Tema 5 farkı: maliyet/kullanım/öğrenme-sonucu tek anlatıda */}
        {tab === 'unit-economics' && (
          <div className="anim-up">
            <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>💰 Birim Ekonomisi</h2>
            <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>
              Maliyet, kullanım ve öğrenme-sonucu verilerini tek bir anlatıda birleştirir — okul/yatırımcı sunumu için tek bakışta özet.
            </p>
            <UnitEconomics />
            <PipelineHealth />
          </div>
        )}

        {/* Users tab */}
        {tab === 'users' && (
          <div className="anim-up">
            <PilotAccountSetup users={users} />
            {/* Kimlik uzlaştırma banner'ı — Supabase profiles ↔ TR-PG identities
                arasında eksik kayıt varsa (örn. "İsimsiz" kullanıcı) burada
                görünür ve tek tıkla düzeltilebilir. Her gün 06:00'da (cron)
                otomatik de çalışıyor, bu sadece anlık durum + manuel tetik. */}
            {identityMissing !== null && identityMissing > 0 && (
              <div className="card-sm" style={{ marginBottom: '1rem', border: '1px solid rgba(220,38,38,0.25)', background: 'var(--red-bg)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', color: 'var(--red)', fontWeight: 600 }}>
                    ⚠️ {identityMissing} kullanıcının TR-PG&apos;de kimlik kaydı eksik (admin listesinde &quot;İsimsiz&quot; görünürler).
                  </span>
                  <button className="btn btn-sm" style={{ marginLeft: 'auto', color: 'var(--red)', borderColor: 'rgba(220,38,38,0.3)' }}
                    onClick={fixIdentityMismatch} disabled={identityFixing}>
                    {identityFixing ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Şimdi Düzelt'}
                  </button>
                </div>
                {identityReport && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text2)' }}>
                    ✅ {identityReport.fixed} kayıt otomatik dolduruldu
                    {identityReport.fixedUsers?.length > 0 && (
                      <> ({identityReport.fixedUsers.map(u => u.fullName).join(', ')})</>
                    )}
                    {identityReport.failed?.length > 0 && (
                      <div style={{ marginTop: '4px', color: 'var(--red)' }}>
                        ❌ {identityReport.failed.length} kayıt otomatik düzeltilemedi — manuel kontrol gerekli:
                        {identityReport.failed.map(f => (
                          <div key={f.id} style={{ marginLeft: '12px' }}>• {f.id}: {f.reason}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Araçlar */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input className="input" placeholder="İsim veya sınıf ara..." value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ maxWidth: '240px' }} />
              <select className="input" value={planFilter} onChange={e => setPlanFilter(e.target.value)}
                style={{ maxWidth: '140px' }}>
                <option value="all">Tüm planlar</option>
                <option value="none">Plan seçilmedi</option>
                <option value="free">Ücretsiz (eski)</option>
                <option value="silver">Gümüş</option>
                <option value="premium">Altın</option>
                <option value="unlimited">Platin</option>
              </select>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                <button className="btn btn-sm" style={{ color: 'var(--green)', borderColor: 'rgba(22,163,74,0.3)' }}
                  onClick={() => makeAllPremium(1)}>
                  ★ Hepsini 1 ay Altın yap
                </button>
                <button className="btn btn-sm" style={{ color: 'var(--accent)', borderColor: 'rgba(91,76,245,0.3)' }}
                  onClick={() => makeAllPremium(12)}>
                  ★ Hepsini 1 yıl Altın yap
                </button>
              </div>
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text3)', marginBottom: '0.75rem' }}>
              {filtered.length} kullanıcı gösteriliyor
            </div>

            {/* Tablo */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg2)' }}>
                      {['Kullanıcı', 'Sınıf', 'Kurum', 'Plan', 'Bu ay', 'Test / Ort.', 'Kayıt', 'İşlemler'].map(h => (
                        <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 600, color: 'var(--text2)', whiteSpace: 'nowrap', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((u, i) => (
                      <tr key={u.id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : undefined }}>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: 30, height: 30, borderRadius: '50%', background: u.is_admin ? 'rgba(220,38,38,0.1)' : 'var(--accent-bg)', border: `1.5px solid ${u.is_admin ? 'var(--red)' : 'var(--accent)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: u.is_admin ? 'var(--red)' : 'var(--accent)', fontWeight: 600, fontSize: '11px', flexShrink: 0 }}>
                              {(u.name || 'Kullanıcı').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: 500 }}>{u.name || 'İsimsiz'}</div>
                              {u.is_admin && <div style={{ fontSize: '10px', color: 'var(--red)' }}>Admin</div>}
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text2)' }}>{u.grade}</td>
                        <td style={{ padding: '10px 14px' }}>
                          {u.institution_name ? (
                            <div>
                              <div style={{ fontWeight: 500, color: 'var(--primary)', fontSize: '12px' }}>{u.institution_name}</div>
                              {u.institution_code && (
                                <div style={{ fontFamily: 'monospace', fontSize: '10px', color: 'var(--text3)', letterSpacing: '0.05em' }}>{u.institution_code}</div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text4)', fontSize: '12px' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span style={{
                            fontSize: '11px', padding: '3px 8px', borderRadius: '99px', fontWeight: 600,
                            background: u.plan === 'premium' ? 'var(--accent-bg)' : u.plan === 'unlimited' ? 'rgba(30,207,184,0.1)' : u.plan === 'silver' ? 'rgba(148,163,184,0.15)' : 'var(--bg2)',
                            color: u.plan === 'premium' ? 'var(--accent)' : u.plan === 'unlimited' ? '#0d9488' : u.plan === 'silver' ? '#64748b' : 'var(--text3)',
                            border: `1px solid ${u.plan === 'premium' ? 'rgba(91,76,245,0.2)' : u.plan === 'unlimited' ? 'rgba(30,207,184,0.3)' : 'var(--border)'}`,
                          }}>
                            {u.plan === 'premium' ? '★ Altın' : u.plan === 'unlimited' ? '⭐ Platin' : u.plan === 'silver' ? '🥈 Gümüş' : u.plan === 'free' ? 'Ücretsiz (eski)' : 'Plan seçilmedi'}
                          </span>
                          {u.plan_expires_at && (
                            <div style={{ fontSize: '10px', color: 'var(--text3)', marginTop: '2px' }}>
                              {new Date(u.plan_expires_at).toLocaleDateString('tr-TR')} kadar
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span style={{ fontSize: '12px', color: u.monthly_test_count >= 8 ? 'var(--red)' : 'var(--text2)' }}>
                            {(u.plan === 'premium' || u.plan === 'unlimited') ? `${u.monthly_test_count}/∞` : `${u.monthly_test_count}/${u.plan === 'silver' ? 30 : u.plan === 'free' ? 10 : 0}`}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text2)' }}>
                          {u.total_sessions} test
                          {u.total_sessions > 0 && <span style={{ color: u.avg_pct >= 70 ? 'var(--green)' : 'var(--red)', marginLeft: '4px' }}>%{u.avg_pct}</span>}
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text3)', fontSize: '11px' }}>
                          {new Date(u.created_at).toLocaleDateString('tr-TR')}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {u.plan === 'free' ? (
                              <>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 1)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +1 ay
                                </button>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 3)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +3 ay
                                </button>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 12)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +1 yıl
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 1)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +1 ay
                                </button>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 3)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +3 ay
                                </button>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'premium', 12)}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                  +1 yıl
                                </button>
                                <button
                                  disabled={updating === u.id}
                                  onClick={() => updatePlan(u.id, 'free')}
                                  style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', cursor: 'pointer' }}>
                                  Free&apos;ye al
                                </button>
                              </>
                            )}
                            <button
                              disabled={updating === u.id}
                              onClick={() => resetTestCount(u.id)}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer' }}
                              title="Test sayacını sıfırla">
                              ↺
                            </button>
                            <button
                              onClick={() => toggleAdmin(u.id, u.is_admin)}
                              style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: `1px solid ${u.is_admin ? 'rgba(220,38,38,0.3)' : 'var(--border)'}`, background: u.is_admin ? 'var(--red-bg)' : 'var(--bg2)', color: u.is_admin ? 'var(--red)' : 'var(--text3)', cursor: 'pointer' }}
                              title={u.is_admin ? 'Admin yetkisini kaldır' : 'Admin yap'}>
                              {u.is_admin ? '★' : '☆'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Teachers tab */}
        {tab === 'teachers' && (
          <div className="card anim-up">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>
                {pendingTeachers > 0
                  ? <span style={{ color: '#d97706' }}>⏳ {pendingTeachers} bekleyen başvuru</span>
                  : <span style={{ color: 'var(--green)' }}>✓ Bekleyen başvuru yok</span>}
              </div>
            </div>
            {teachers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text3)' }}>
                Henüz öğretmen başvurusu yok.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {teachers.map(t => (
                  <div key={t.id} style={{
                    padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border)',
                    borderLeft: `3px solid ${t.approved ? 'var(--green)' : '#fdd31d'}`,
                    background: t.approved ? 'var(--green-bg)' : 'rgba(253,211,29,0.05)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px',
                  }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: t.approved ? 'var(--gradient)' : 'rgba(253,211,29,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, color: t.approved ? '#fff' : '#082465', flexShrink: 0 }}>
                          {(t.name || 'Öğretmen').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '14px' }}>{t.name || 'İsimsiz'}</div>
                          <div style={{ fontSize: '12px', color: 'var(--text3)' }}>{t.email}</div>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text3)', marginLeft: '40px' }}>
                        {t.school && <span>🏫 {t.school} · </span>}
                        <span>📅 {new Date(t.created_at).toLocaleDateString('tr-TR')}</span>
                        {' · '}
                        <span style={{ fontWeight: 600, color: t.approved ? 'var(--green)' : '#d97706' }}>
                          {t.approved ? '✓ Onaylandı' : '⏳ Bekliyor'}
                        </span>
                      </div>
                      <div style={{ marginLeft: '40px', marginTop: '4px' }}>
                        {t.document_urls && t.document_urls.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                            {t.document_urls.map((url, i) => (
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                                style={{ fontSize: '12px', fontWeight: 600, color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                📄 Belge {t.document_urls!.length > 1 ? i + 1 : ''}
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: 'var(--red)', fontWeight: 600 }}>
                            ⚠️ Belge yüklenmemiş
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {!t.approved && (
                        <button
                          onClick={() => approveTeacher(t.id)}
                          disabled={teacherUpdating === t.id}
                          style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: 'var(--gradient)', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', opacity: teacherUpdating === t.id ? 0.6 : 1 }}>
                          {teacherUpdating === t.id ? '...' : '✓ Onayla'}
                        </button>
                      )}
                      <button
                        onClick={() => deleteTeacher(t.id)}
                        disabled={teacherUpdating === t.id}
                        style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid rgba(220,38,38,0.3)', background: 'var(--red-bg)', color: 'var(--red)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', opacity: teacherUpdating === t.id ? 0.6 : 1 }}>
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Institutions tab */}
        {tab === 'institutions' && (
          <div>
            {/* Kurum filtreli genel öğrenci raporu */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--primary)', marginBottom: '10px' }}>📋 Öğrenci Raporu</div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '10px' }}>
                <select value={reportFilterInstId} onChange={e => setReportFilterInstId(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', minWidth: '220px' }}>
                  <option value="">Tüm Kurumlar</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>{inst.name}</option>
                  ))}
                </select>
                <button onClick={() => fetchStudentReport(reportFilterInstId)} className="btn btn-sm" disabled={reportLoading}>
                  {reportLoading ? '⏳ Yükleniyor...' : '🔍 Raporu Getir'}
                </button>
                {reportFetched && !reportLoading && (
                  <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{reportStudents.length} öğrenci</span>
                )}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '10px' }}>
                🔒 Ad/soyad, e-posta ve telefon KVKK gereği maskelenerek gösterilir.
              </div>

              {reportFetched && (
                reportStudents.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text3)', fontSize: '13px' }}>
                    {reportLoading ? 'Yükleniyor...' : 'Sonuç bulunamadı.'}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                          {[
                            ...(!reportFilterInstId ? ['Kurum'] : []),
                            'Ad Soyad', 'E-posta', 'Telefon', 'Sınıf', 'No', 'Kayıt',
                          ].map(h => (
                            <th key={h} style={{ padding: '6px 10px', textAlign: 'left', color: 'var(--text3)', fontWeight: 600, fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportStudents.map((st, i: number) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                            {!reportFilterInstId && (
                              <td style={{ padding: '6px 10px', color: 'var(--primary)', fontWeight: 500 }}>{st.institution_name}</td>
                            )}
                            <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.name_masked}</td>
                            <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.email_masked}</td>
                            <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.phone_masked}</td>
                            <td style={{ padding: '6px 10px', color: 'var(--text2)' }}>{st.grade || '—'}</td>
                            <td style={{ padding: '6px 10px', color: 'var(--text2)' }}>{st.class_number || '—'}</td>
                            <td style={{ padding: '6px 10px', color: 'var(--text3)', fontSize: '11px' }}>{new Date(st.created_at).toLocaleDateString('tr-TR')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
            </div>

            {/* Kurum oluştur formu */}
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem' }}>🏛️ Yeni Kurum Oluştur</div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Şirket Ünvanı *</label>
                  <input className="input" placeholder="ABC Eğitim Hizmetleri A.Ş." value={instForm.company_title}
                    onChange={e => setInstForm(p => ({ ...p, company_title: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Vergi Dairesi *</label>
                  <input className="input" placeholder="Kadıköy" value={instForm.tax_office}
                    onChange={e => setInstForm(p => ({ ...p, tax_office: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Vergi Numarası * (10 hane, girişte kullanılır)</label>
                  <input className="input" inputMode="numeric" maxLength={10} placeholder="1234567890" value={instForm.tax_number}
                    onChange={e => setInstForm(p => ({ ...p, tax_number: e.target.value.replace(/\D/g, '') }))} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Kurum Adı *</label>
                  <input className="input" placeholder="ABC Koleji" value={instForm.name}
                    onChange={e => setInstForm(p => ({ ...p, name: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Kurum Kodu * (8 hane)</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input className="input" placeholder="ABC12345" value={instForm.code}
                      onChange={e => setInstForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                      style={{ fontFamily: 'monospace', letterSpacing: '0.1em' }} />
                    <button onClick={async () => {
                      const code = (Math.random().toString(36).substring(2, 6) + Math.random().toString(36).substring(2, 6)).toUpperCase()
                      setInstForm(p => ({ ...p, code }))
                    }} className="btn btn-sm" title="Otomatik üret" style={{ flexShrink: 0 }}>🎲</button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>E-posta Adresi *</label>
                  <input className="input" type="email" placeholder="kurum@mail.com" value={instForm.email}
                    onChange={e => setInstForm(p => ({ ...p, email: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Şifre *</label>
                  <input className="input" type="password" placeholder="En az 8 karakter" value={instForm.password}
                    onChange={e => setInstForm(p => ({ ...p, password: e.target.value }))} />
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Konum * (ülke, eyalet/il, şehir/ilçe)</label>
                <LocationSelect value={{ country: instForm.country, state: instForm.state, city: instForm.city }}
                  onChange={next => setInstForm(p => ({ ...p, ...next }))} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>İndirim Oranı (%)</label>
                  <input className="input" type="number" min={0} max={100} placeholder="0" value={instForm.discount}
                    onChange={e => setInstForm(p => ({ ...p, discount: e.target.value }))} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Satıcı (Opsiyonel)</label>
                  <select className="input" value={instForm.seller_id} onChange={e => setInstForm(p => ({ ...p, seller_id: e.target.value }))}>
                    <option value="">— Doğrudan/Satıcısız —</option>
                    {sellers.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.code})</option>)}
                  </select>
                </div>
              </div>

              {instError && <div style={{ padding: '10px 12px', background: 'var(--red-bg)', borderRadius: '8px', fontSize: '13px', color: 'var(--red)', marginBottom: '10px' }}>{instError}</div>}
              {instSuccess && <div style={{ padding: '10px 12px', background: 'var(--green-bg)', borderRadius: '8px', fontSize: '13px', color: 'var(--green)', marginBottom: '10px' }}>{instSuccess}</div>}

              <button onClick={createInstitution} disabled={instSaving} className="btn btn-primary"
                style={{ opacity: instSaving ? 0.6 : 1 }}>
                {instSaving ? '⏳ Oluşturuluyor...' : '🏛️ Kurumu Oluştur'}
              </button>
            </div>

            {/* Mevcut kurumlar */}
            {/* Düzenleme modalı */}
            {editingInst && (
              <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
                <div className="card" style={{ width: '100%', maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--primary)' }}>✏️ Kurumu Düzenle</div>
                    <button onClick={() => setEditingInst(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', color: 'var(--text3)' }}>×</button>
                  </div>

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Kurum Adı</label>
                  <input className="input" value={editInstForm.name} onChange={e => setEditInstForm(p => ({ ...p, name: e.target.value }))} style={{ marginBottom: '10px' }} />

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>E-posta</label>
                  <input className="input" type="email" value={editInstForm.email} onChange={e => setEditInstForm(p => ({ ...p, email: e.target.value }))} style={{ marginBottom: '10px' }} />

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Yeni Şifre (boş bırakırsan değişmez)</label>
                  <input className="input" type="password" placeholder="Yeni şifre..." value={editInstForm.newPassword} onChange={e => setEditInstForm(p => ({ ...p, newPassword: e.target.value }))} style={{ marginBottom: '10px' }} />

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>İndirim Oranı (%)</label>
                  <input className="input" type="number" min={0} max={100} value={editInstForm.discount} onChange={e => setEditInstForm(p => ({ ...p, discount: e.target.value }))} style={{ marginBottom: '10px' }} />

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Konum (ülke, eyalet/il, şehir/ilçe)</label>
                  <div style={{ marginBottom: '10px' }}>
                    <LocationSelect value={{ country: editInstForm.country, state: editInstForm.state, city: editInstForm.city }}
                      onChange={next => setEditInstForm(p => ({ ...p, ...next }))} />
                  </div>

                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Satıcı (Opsiyonel)</label>
                  <select className="input" value={editInstForm.seller_id} onChange={e => setEditInstForm(p => ({ ...p, seller_id: e.target.value }))} style={{ marginBottom: '10px' }}>
                    <option value="">— Doğrudan/Satıcısız —</option>
                    {sellers.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.code})</option>)}
                  </select>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={editInstForm.active} onChange={e => setEditInstForm(p => ({ ...p, active: e.target.checked }))} style={{ width: 16, height: 16, accentColor: 'var(--accent)' }} />
                    <span style={{ fontSize: '13px', color: 'var(--text2)' }}>Kurum aktif</span>
                  </label>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={updateInstitution} disabled={editInstSaving} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                      {editInstSaving ? '⏳ Kaydediliyor...' : '💾 Kaydet'}
                    </button>
                    <button onClick={() => setEditingInst(null)} className="btn" style={{ justifyContent: 'center' }}>İptal</button>
                  </div>
                </div>
              </div>
            )}

            {/* Kurum listesi */}
            <div className="card">
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem' }}>
                Mevcut Kurumlar ({institutions.length})
              </div>
              {institutions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text3)', fontSize: '13px' }}>Henüz kurum yok.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {institutions.map((inst) => (
                    <div key={inst.id} style={{ padding: '14px 16px', borderRadius: '12px', border: `1.5px solid ${inst.active ? 'var(--border)' : 'rgba(220,38,38,0.2)'}`, background: inst.active ? 'var(--bg)' : 'var(--red-bg)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)' }}>{inst.name}</span>
                            {!inst.active && <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--red)', background: 'var(--red-bg)', padding: '2px 8px', borderRadius: '999px' }}>PASİF</span>}
                          </div>
                          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text3)' }}>
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.08em' }}>#{inst.code}</span>
                            <span>📧 {inst.admin_email || '—'}</span>
                            <span>👥 {instStudentCounts[inst.id] ?? 0} öğrenci</span>
                            {inst.discount_rate > 0 && <span>🏷️ %{inst.discount_rate} indirim</span>}
                            {inst.sellers && (
                              <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
                                🤝 {inst.sellers.full_name} ({inst.sellers.code})
                              </span>
                            )}
                            <span>📅 {new Date(inst.created_at).toLocaleDateString('tr-TR')}</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                          <button onClick={() => toggleInstitutionReport(inst.id)} className="btn btn-sm" style={{ fontSize: '11px' }}>
                            {expandedInstId === inst.id ? '▲ Gizle' : '📋 Öğrenci Listesi'}
                          </button>
                          <button onClick={() => {
                            setEditingInst(inst)
                            setEditInstForm({ name: inst.name, email: inst.admin_email || '', newPassword: '', discount: String(inst.discount_rate || 0), active: inst.active, seller_id: inst.seller_id || '', country: inst.country || '', state: inst.state || '', city: inst.city || '' })
                          }} className="btn btn-sm" style={{ fontSize: '11px' }}>✏️ Düzenle</button>
                          <button onClick={() => toggleInstitutionActive(inst)}
                            className="btn btn-sm"
                            style={{ fontSize: '11px', color: inst.active ? 'var(--red)' : 'var(--green)', borderColor: inst.active ? 'rgba(220,38,38,0.3)' : 'rgba(22,163,74,0.3)', background: inst.active ? 'var(--red-bg)' : 'var(--green-bg)' }}>
                            {inst.active ? '🔴 Pasif Yap' : '🟢 Aktif Yap'}
                          </button>
                        </div>
                      </div>

                      {expandedInstId === inst.id && (
                        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                          <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '8px' }}>
                            🔒 Ad/soyad, e-posta ve telefon KVKK gereği maskelenerek gösterilir.
                          </div>
                          {instReportLoading ? (
                            <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text3)', fontSize: '12px' }}>Yükleniyor...</div>
                          ) : (instStudentsReport[inst.id]?.length ?? 0) === 0 ? (
                            <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text3)', fontSize: '12px' }}>Bu kuruma bağlı öğrenci yok.</div>
                          ) : (
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                <thead>
                                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                                    {['Ad Soyad', 'E-posta', 'Telefon', 'Sınıf', 'No', 'Kayıt'].map(h => (
                                      <th key={h} style={{ padding: '6px 10px', textAlign: 'left', color: 'var(--text3)', fontWeight: 600, fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {instStudentsReport[inst.id].map((st, i: number) => (
                                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                                      <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.name_masked}</td>
                                      <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.email_masked}</td>
                                      <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>{st.phone_masked}</td>
                                      <td style={{ padding: '6px 10px', color: 'var(--text2)' }}>{st.grade || '—'}</td>
                                      <td style={{ padding: '6px 10px', color: 'var(--text2)' }}>{st.class_number || '—'}</td>
                                      <td style={{ padding: '6px 10px', color: 'var(--text3)', fontSize: '11px' }}>{new Date(st.created_at).toLocaleDateString('tr-TR')}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error reports tab */}
        {tab === 'errors' && (
          <div className="anim-up">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontSize: '13px', color: 'var(--text2)' }}>
                {pendingCount > 0
                  ? <span style={{ color: 'var(--red)', fontWeight: 600 }}>⚠ {pendingCount} bekleyen bildirim</span>
                  : '✓ Tüm bildirimler işlendi'}
              </div>
              <button className="btn btn-sm" onClick={fetchData}>↺ Yenile</button>
            </div>

            {errorReports.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text2)' }}>
                Henüz hata bildirimi yok.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {errorReports.map(r => (
                  <div key={r.id} className="card" style={{
                    borderLeft: `3px solid ${r.status === 'pending' ? 'var(--red)' : r.status === 'confirmed' ? 'var(--amber)' : 'var(--green)'}`,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <div>
                        <span style={{
                          fontSize: '11px', padding: '2px 8px', borderRadius: '99px', fontWeight: 600, marginRight: '8px',
                          background: r.status === 'pending' ? 'var(--red-bg)' : r.status === 'confirmed' ? 'rgba(217,119,6,0.1)' : 'var(--green-bg)',
                          color: r.status === 'pending' ? 'var(--red)' : r.status === 'confirmed' ? 'var(--amber)' : 'var(--green)',
                        }}>
                          {r.status === 'pending' ? 'Bekliyor' : r.status === 'confirmed' ? 'Onaylandı' : 'Reddedildi'}
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text3)' }}>
                          {r.source === 'system_scan'
                            ? <span style={{ color: 'var(--primary)', fontWeight: 600 }}>🔍 Otomatik tarama</span>
                            : ((r as any).profiles?.name || 'Kullanıcı')} · {r.topic} · {new Date(r.reported_at).toLocaleDateString('tr-TR')}
                          {r.issue_type && <span style={{ marginLeft: '6px', padding: '1px 6px', borderRadius: '99px', background: 'var(--bg2)', fontSize: '10px' }}>{r.issue_type}</span>}
                          {r.reporter_role === 'teacher' && <span style={{ marginLeft: '6px', padding: '1px 6px', borderRadius: '99px', background: 'rgba(99,102,241,0.1)', color: '#6366f1', fontSize: '10px', fontWeight: 700 }}>👩‍🏫 Öğretmen</span>}
                        </span>
                      </div>
                    </div>

                    <div style={{ fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                      <MathText text={r.question_text} />
                    </div>
                    <div style={{ fontSize: '12px', marginBottom: '8px', display: 'flex', gap: '16px' }}>
                      {r.source === 'system_scan' ? (
                        <span style={{ color: 'var(--text2)' }}>💡 Beklenen/açıklama: {r.correct_answer || '—'}</span>
                      ) : (
                        <>
                          <span><span style={{ color: 'var(--red)' }}>✗ Kullanıcı:</span> {r.user_answer}</span>
                          <span><span style={{ color: 'var(--green)' }}>✓ Kayıtlı doğru:</span> {r.correct_answer}</span>
                        </>
                      )}
                    </div>

                    {r.admin_note && (
                      <div style={{ fontSize: '12px', color: 'var(--text2)', padding: '8px', background: 'var(--bg2)', borderRadius: '6px', marginBottom: '8px' }}>
                        Not: {r.admin_note}
                      </div>
                    )}
                    {r.root_cause && (
                      <div style={{ fontSize: '12px', color: 'var(--text2)', padding: '8px', background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: '6px', marginBottom: '8px' }}>
                        🔍 Kök neden: {r.root_cause} <span style={{ fontSize: '10px', color: 'var(--text3)' }}>(raporu açana bildirim olarak gönderildi)</span>
                      </div>
                    )}

                    {r.status === 'pending' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <input
                            placeholder="Admin notu (opsiyonel)"
                            value={adminNote[r.id] || ''}
                            onChange={e => setAdminNote(prev => ({ ...prev, [r.id]: e.target.value }))}
                            style={{ flex: 1, fontSize: '12px', padding: '5px 8px', border: '1px solid var(--border)', borderRadius: '6px', background: 'var(--bg)', color: 'var(--text)', fontFamily: 'var(--font-sans)', minWidth: '150px' }}
                          />
                          <input
                            placeholder="Kök neden (opsiyonel — raporu açana bildirim olarak gider)"
                            value={rootCause[r.id] || ''}
                            onChange={e => setRootCause(prev => ({ ...prev, [r.id]: e.target.value }))}
                            style={{ flex: 1, fontSize: '12px', padding: '5px 8px', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '6px', background: 'var(--bg)', color: 'var(--text)', fontFamily: 'var(--font-sans)', minWidth: '150px' }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <button onClick={() => updateReportStatus(r.id, 'confirmed', adminNote[r.id], rootCause[r.id])}
                            style={{ fontSize: '11px', padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(217,119,6,0.3)', background: 'rgba(217,119,6,0.1)', color: 'var(--amber)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            ✓ Hata onaylandı
                          </button>
                          <button onClick={() => updateReportStatus(r.id, 'rejected', adminNote[r.id], rootCause[r.id])}
                            style={{ fontSize: '11px', padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(22,163,74,0.3)', background: 'var(--green-bg)', color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            ✗ Ret (soru doğru)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      {/* MEB KAYNAKLARI */}
      {tab === 'curriculum' && (
        <div>
          <OpenEndedCatalogManager />
          <CurriculumCoverage />
          <div className="card" style={{ marginBottom: '1rem' }}>
            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)', marginBottom: '1rem' }}>
              📋 Müfredat Yönetimi — Sınıf Bazlı Ders Ekleme/Çıkarma
            </div>

            {/* Filtre */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '1rem', flexWrap: 'wrap' }}>
              {['ilkokul', 'ortaokul', 'lise', 'universite'].map(l => (
                <button key={l} onClick={() => { setCurrFilter(p => ({ ...p, level: l, grade: '' })); setCurriculum([]) }}
                  style={{ padding: '6px 14px', borderRadius: '99px', border: `1.5px solid ${currFilter.level === l ? 'var(--accent)' : 'var(--border)'}`, background: currFilter.level === l ? 'var(--accent)' : 'var(--bg)', color: currFilter.level === l ? '#fff' : 'var(--text2)', fontSize: '13px', cursor: 'pointer', fontFamily: 'var(--font-sans)', textTransform: 'capitalize' }}>
                  {l}
                </button>
              ))}
              <button onClick={async () => {
                setCurrLoading(true)
                const res = await fetch('/api/admin/curriculum')
                const data = await res.json()
                setCurriculum(data.curriculum || [])
                setCurrLoading(false)
              }} className="btn btn-sm" style={{ marginLeft: 'auto' }}>
                🔄 Yükle
              </button>
              <button onClick={async () => {
                setCurrLoading(true)
                const res = await fetch('/api/admin/curriculum', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'backfill-topics' }) })
                const data = await res.json()
                setCurrMsg(res.ok ? `✅ ${data.updated || 0} ders kaydı güncellendi; ${data.matchedRows || 0} kayıt için katalog eşleşmesi bulundu (${data.catalogCount || 0} katalog satırı tarandı).` : `❌ ${data.error || 'Konu eşleştirme başarısız.'}`)
                const refreshed = await fetch('/api/admin/curriculum')
                const refreshedData = await refreshed.json()
                setCurriculum(refreshedData.curriculum || [])
                setCurrLoading(false)
              }} className="btn btn-sm">
                🧩 Kazanımlardan konuları eşleştir
              </button>
            </div>

            {/* Yeni ders ekleme */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', padding: '12px', borderRadius: '12px', background: 'var(--bg2)', border: '1px solid var(--border)', marginBottom: '1rem' }}>
              <select value={newItem.level} onChange={e => setNewItem(p => ({ ...p, level: e.target.value }))}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)' }}>
                {['ilkokul', 'ortaokul', 'lise', 'universite'].map(l => <option key={l} value={l}>{l}</option>)}
              </select>
              <input value={newItem.grade} onChange={e => setNewItem(p => ({ ...p, grade: e.target.value }))}
                placeholder="Sınıf (örn: 6. sınıf)"
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', flex: 1, minWidth: '120px' }} />
              <input value={newItem.subject} onChange={e => setNewItem(p => ({ ...p, subject: e.target.value }))}
                placeholder="Ders adı (örn: Türkçe)"
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', flex: 2, minWidth: '150px' }} />
              <button onClick={async () => {
                if (!newItem.subject.trim()) return
                const res = await fetch('/api/admin/curriculum', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(newItem)
                })
                const data = await res.json()
                if (res.ok) {
                  setCurriculum(p => [...p, data.item])
                  setNewItem(p => ({ ...p, subject: '' }))
                  setCurrMsg('✅ Ders eklendi')
                  setTimeout(() => setCurrMsg(''), 2000)
                } else setCurrMsg('❌ ' + data.error)
              }} className="btn btn-primary" style={{ padding: '8px 16px' }}>
                + Ekle
              </button>
            </div>

            {currMsg && <div style={{ fontSize: '13px', color: currMsg.startsWith('✅') ? '#16a34a' : '#dc2626', marginBottom: '8px' }}>{currMsg}</div>}

            {/* Ders listesi — sınıf bazlı gruplandırma */}
            {currLoading ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text3)' }}>Yukleniyor...</div>
            ) : curriculum.length > 0 ? (() => {
              // Level filtrele ve grade'e gore grupla
              const filtered = curriculum.filter(c => c.level === currFilter.level)
              const grades = [...new Set(filtered.map(c => c.grade))].sort()
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {grades.map(grade => (
                    <div key={grade}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent)', marginBottom: '8px', padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                        📚 {grade}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {filtered.filter(c => c.grade === grade).map((item) => (
                          <div key={item.id} style={{
                            display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 12px',
                            borderRadius: '10px', border: `1.5px solid ${item.is_active ? 'var(--border)' : 'rgba(220,38,38,0.3)'}`,
                            background: item.is_active ? 'var(--bg2)' : 'rgba(220,38,38,0.05)',
                            opacity: item.is_active ? 1 : 0.6,
                          }}>
                            <span style={{ fontSize: '13px', fontWeight: 500, color: item.is_active ? 'var(--text)' : '#dc2626' }}>
                              {item.subject}
                            </span>
                            {/* Aktif/Pasif toggle */}
                            <button onClick={async () => {
                              const res = await fetch('/api/admin/curriculum', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ id: item.id, is_active: !item.is_active })
                              })
                              if (res.ok) setCurriculum(p => p.map(c => c.id === item.id ? { ...c, is_active: !c.is_active } : c))
                            }} title={item.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '0 2px', opacity: 0.7 }}>
                              {item.is_active ? '👁️' : '🚫'}
                            </button>
                            {/* Sil */}
                            <button onClick={async () => {
                              // Konu listesi (topics) burada zaten tam görünür olduğu için
                              // ayrı bir önizleme modal'ı gerekmiyor — ama açık onay (confirmed:true)
                              // yine de zorunlu, bkz. Madde 5.
                              const topicsPreview = Array.isArray(item.topics) && item.topics.length
                                ? `\n\nKonular:\n- ${item.topics.join('\n- ')}` : ''
                              if (!confirm(`"${item.subject}" dersini silmek istediğinize emin misiniz?${topicsPreview}`)) return
                              const res = await fetch('/api/admin/curriculum', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ id: item.id, confirmed: true })
                              })
                              if (res.ok) setCurriculum(p => p.filter(c => c.id !== item.id))
                              else alert('Silme başarısız')
                            }} title="Sil"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: '#dc2626', padding: '0 2px', opacity: 0.7 }}>
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )
            })() : (
              <div style={{ textAlign: 'center', color: 'var(--text3)', fontSize: '13px', padding: '1.5rem' }}>
                &quot;Yükle&quot; butonuna tıklayarak müfredatı görüntüleyin
              </div>
            )}
          </div>

          {/* Madde 3: Kazanım-taksonomisi (Learning Graph) yarı-otomatik
              pipeline — bkz. pratium-bekleyen-isler-uygulama-plani.md.
              lib/learning-graph.ts bugüne kadar sadece Kesirler/Ondalık
              Sayılar ile sınırlıydı; bu bölüm AI'dan seçili müfredat
              kaydındaki konular için ön koşul TASLAKLARI üretmesini ister
              — hiçbir şey admin onayı olmadan gerçek tabloya yazılmaz. */}
          <div className="card">
            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)', marginBottom: '4px' }}>
              🧠 Öğrenme Grafiği — Kazanım Ön Koşulları (Taslak Üretici)
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text3)', marginBottom: '1rem' }}>
              Seçtiğiniz müfredat kaydındaki konular arasında AI ön koşul ilişkileri önerir. Hiçbir öneri onaylanmadan gerçek ön koşul listesine eklenmez.
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}>
              <select value={lgSelectedCurriculumId} onChange={e => setLgSelectedCurriculumId(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', flex: 1, minWidth: '220px' }}>
                <option value="">— Müfredat kaydı seçin (önce yukarıda &quot;Yükle&quot; ile listeleyin) —</option>
                {curriculum.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.level} / {c.grade} / {c.subject} ({Array.isArray(c.topics) ? c.topics.length : 0} konu)
                  </option>
                ))}
              </select>
              <button disabled={!lgSelectedCurriculumId || lgSuggesting} onClick={async () => {
                setLgSuggesting(true)
                setLgMsg('')
                try {
                  const res = await fetch('/api/admin/learning-graph-suggest', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ curriculumId: lgSelectedCurriculumId })
                  })
                  const data = await res.json()
                  if (res.ok) {
                    setLgMsg(`✅ ${data.inserted} AI adayı uzman ön koşul paketine aktarıldı${data.dropped ? `; ${data.dropped} geçersiz öneri elendi` : ''}. Aşağıdaki “Uzman Ön Koşul Paketleri” alanından inceleyin.`)
                  } else setLgMsg('❌ ' + data.error)
                } catch (e) {
                  setLgMsg('❌ ' + (e?.message || 'Hata'))
                } finally {
                  setLgSuggesting(false)
                }
              }} className="btn btn-primary" style={{ padding: '8px 16px', opacity: (!lgSelectedCurriculumId || lgSuggesting) ? 0.5 : 1 }}>
                {lgSuggesting ? '⏳ Üretiliyor...' : '✨ AI Taslak Üret'}
              </button>
              <button onClick={async () => {
                setLgDraftsLoading(true)
                const res = await fetch('/api/admin/learning-graph-drafts?status=pending')
                const data = await res.json()
                setLgDrafts(data.drafts || [])
                setLgDraftsLoading(false)
              }} className="btn btn-sm">
                🔄 Bekleyen Taslakları Yükle
              </button>
            </div>

            {lgMsg && <div style={{ fontSize: '13px', color: lgMsg.startsWith('✅') ? '#16a34a' : '#dc2626', marginBottom: '1rem' }}>{lgMsg}</div>}

            {lgDraftsLoading ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text3)' }}>Yükleniyor...</div>
            ) : lgDrafts.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {lgDrafts.map((d) => {
                  const edit = lgEdits[d.id] || { topic: d.topic, prerequisite_topic: d.prerequisite_topic }
                  const confColor = d.confidence === 'high' ? '#16a34a' : d.confidence === 'low' ? '#dc2626' : '#d97706'
                  return (
                    <div key={d.id} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: confColor, textTransform: 'uppercase' }}>{d.confidence}</span>
                        <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{d.subject} · {d.grade}. sınıf</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <input value={edit.topic} onChange={e => setLgEdits(p => ({ ...p, [d.id]: { ...edit, topic: e.target.value } }))}
                          style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '12px', fontFamily: 'var(--font-sans)', flex: 1, minWidth: '160px' }} />
                        <span style={{ fontSize: '12px', color: 'var(--text3)' }}>← ön koşulu</span>
                        <input value={edit.prerequisite_topic} onChange={e => setLgEdits(p => ({ ...p, [d.id]: { ...edit, prerequisite_topic: e.target.value } }))}
                          style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--primary)', fontSize: '12px', fontFamily: 'var(--font-sans)', flex: 1, minWidth: '160px' }} />
                      </div>
                      {d.rationale && <div style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '8px' }}>💬 {d.rationale}</div>}
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={async () => {
                          const res = await fetch('/api/admin/learning-graph-drafts', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: d.id, action: 'approve', editedTopic: edit.topic, editedPrerequisiteTopic: edit.prerequisite_topic })
                          })
                          if (res.ok) setLgDrafts(p => p.filter(x => x.id !== d.id))
                          else alert('Onaylama başarısız')
                        }} className="btn btn-sm" style={{ background: '#16a34a', color: '#fff', border: 'none' }}>
                          ✓ Onayla
                        </button>
                        <button onClick={async () => {
                          const res = await fetch('/api/admin/learning-graph-drafts', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: d.id, action: 'reject' })
                          })
                          if (res.ok) setLgDrafts(p => p.filter(x => x.id !== d.id))
                          else alert('Reddetme başarısız')
                        }} className="btn btn-sm" style={{ background: 'none', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                          ✕ Reddet
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text3)', fontSize: '13px', padding: '1rem' }}>
                Bekleyen taslak yok. Bir müfredat kaydı seçip &quot;AI Taslak Üret&quot;e tıklayın ya da &quot;Bekleyen Taslakları Yükle&quot;yi deneyin.
              </div>
            )}
          </div>
          <LearningCatalogReview />
          <LearningObjectiveImport openBatchId={objectiveBatchToOpen} onBatchOpened={clearObjectiveBatchToOpen} />
          <CurriculumLifecycleManager />
        </div>
        )}

      {tab === 'learning-graph' && (
        <div className="anim-up">
          <LearningGraphQuality />
          <LearningChainAudit />
          <LearningGraphPrerequisitePackages />
          <LearningGraphRelations />
          <RecommendationImpact />
          <AgentQuality />
          <MasteryCalibration />
          <RetentionCalibration />
          <QuestionDifficultyCalibration />
          <MasteryShadowEvaluation />
          <MisconceptionReview />
          <MisconceptionClusterReview />
          <MisconceptionMicroContent />
          <MisconceptionQuality />
        </div>
      )}

      {tab === 'question-bank' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>📝 Soru Havuzu</h2>
          <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>Anlık testlerde kullanılacak soruları inceleyin, düzenleyin ve yeniden onaya gönderin.</p>
          <div style={{ display: 'flex', gap: 8, marginBottom: '1rem' }}>
            <button className={`btn btn-sm ${qbTab === 'bank' ? 'btn-primary' : ''}`} onClick={() => setQbTab('bank')}>📝 Soru havuzu</button>
            <button className={`btn btn-sm ${qbTab === 'aus' ? 'btn-primary' : ''}`} onClick={() => setQbTab('aus')}>🧩 AUS soruları</button>
          </div>
          {qbTab === 'aus' ? <AusQuestionPool /> : (<>
            <QuestionBankSvgFit />
            <QuestionBankEditor />
          </>)}
        </div>
      )}

      {tab === 'open-ended-scenarios' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>🧩 Açık Uçlu Senaryolar</h2>
          <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>Sınıf, ders, dönem ve senaryo numarası (1, 2, 3…) için örnek senaryo + soru + rubrik yükleyin. Öğrenci o senaryoyu seçince yapay zeka bu örneklere benzer yeni bir senaryo üretir ve cevabı rubriğe göre puanlar.</p>
          <OpenEndedScenarioManager />
          <OpenEndedTopicSourceManager />
        </div>
      )}

      {tab === 'written-exam' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>✍️ Yazılıya Hazırlanıyorum</h2>
          <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>Sınıf, ders, dönem ve kaçıncı yazılı olduğunu seçip hazır soruları yükleyin. Öğrenciler bu soruları sırayla çözer; cevapları yapay zeka rubriğe göre puanlar. Yapay zeka soru üretmez.</p>
          <WrittenExamManager />
        </div>
      )}

      {tab === 'kvkk' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>🔐 KVKK Talep İşleme</h2>
          <DataLifecycleRequests />
        </div>
      )}

      {tab === 'adaptive' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>🧪 Adaptive Learning v3 Pilotu</h2>
          <AdaptiveEvaluation />
          <AdaptiveParticipants />
          <AdaptiveStatistics />
        </div>
      )}

      {tab === 'risk' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>⚠️ Öğrenme Erken Uyarıları</h2>
          <LearningRiskOverview endpoint="/api/admin/learning-risk" title="Tüm sınıflarda erken uyarılar" />
          <PredictiveRiskCalibration />
        </div>
      )}

      {(tab === 'question-books' || tab === 'exam-books') && (
        <div>
          {/* Sınav kitapçığı yükleme formu */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem', fontSize: '14px' }}>
              {tab === 'exam-books' ? '🎯 Yeni Sınav Kitapçığı Yükle' : '📚 Yeni Soru Kitapçığı Yükle'}
            </div>
            <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '12px', padding: '12px 14px', marginBottom: '1.25rem', fontSize: '12px', color: '#6366f1' }}>
              📌 {tab === 'exam-books' ? 'LGS, TYT, AYT ve YDT simülasyonlarında kullanılacak sınav kitapçıklarını yönetin.' : 'Bu alan yalnızca anlık test havuzunu besler. Öğretmen imzalı ve AI kitapçığı soruları aynı metin ve seçeneklerle havuza alınır; ayrıca yeni soru üretiminde referans olabilir. Anonim sorular öğrenciye aynen gösterilmez; yalnızca benzer/özgün üretimde referans alınır.'}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Başlık *</label>
                <input value={examForm.title} onChange={e => setExamForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="2024 LGS Sosyal Bilgiler"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' as const }} />
              </div>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Kaynak imzası *</label>
                <select value={examForm.source_type} onChange={e => setExamForm(p => ({ ...p, source_type: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px' }}>
                  <option value="anonymous">Anonim — benzer/özgün üretim</option>
                  <option value="teacher">Öğretmen imzalı — birebir + yeni soru referansı</option>
                  <option value="ai">AI — birebir + yeni soru referansı</option>
                </select>
              </div>
              {tab === 'question-books' && <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Sınıf *</label>
                <input value={examForm.grade} onChange={e => setExamForm(p => ({ ...p, grade: e.target.value }))} placeholder="6" style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', boxSizing: 'border-box' as const }} />
              </div>}
              {tab === 'question-books' && <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>ÜNİTE/KONU</label>
                <input value={examForm.subtopic} onChange={e => setExamForm(p => ({ ...p, subtopic: e.target.value }))} placeholder="Hücre bölünmeleri" aria-label="ÜNİTE/KONU" style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', boxSizing: 'border-box' as const }} />
              </div>}
              {tab === 'question-books' && <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block' }}>
                Kazanım kodu
                <textarea value={examForm.learningObjectiveCodes} onChange={e => setExamForm(p => ({ ...p, learningObjectiveCodes: e.target.value }))}
                  placeholder={'Örn. MAT.7.1.1, MAT.7.1.2\nBirden fazla kodu virgül, noktalı virgül veya yeni satırla ayırın.'} rows={2}
                  style={{ display: 'block', width: '100%', marginTop: '6px', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', boxSizing: 'border-box' as const, resize: 'vertical' }} />
                <span style={{ display: 'block', marginTop: '5px', fontSize: '11px', color: 'var(--text3)' }}>Soru kitapçığıyla ilgili MEB kodlarını ekleyin. Sistem doğrulanmış kodları sorularla eşleştirmeye çalışır; emin olmadığı eşleşmeyi boş bırakır.</span>
              </label>}
              {tab === 'exam-books' && <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Sınav Türü *</label>
                <select value={examForm.exam_type} onChange={e => setExamForm(p => ({ ...p, exam_type: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)' }}>
                  {['LGS', 'TYT', 'AYT', 'KPSS', 'YKS', 'TEOG', 'Diğer'].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>}
              {tab === 'exam-books' && <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Yıl *</label>
                <select value={examForm.year} onChange={e => setExamForm(p => ({ ...p, year: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)' }}>
                  {Array.from({ length: 15 }, (_, i) => (new Date().getFullYear() - i).toString()).map(y => <option key={y}>{y}</option>)}
                </select>
              </div>}
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>{tab === 'exam-books' ? 'Ders / Alan' : 'Ders'}</label>
                <input value={examForm.subject} disabled={tab === 'question-books' && examForm.subject === 'Karışık'} onChange={e => setExamForm(p => ({ ...p, subject: e.target.value }))}
                  placeholder="Matematik, Türkçe, Tüm Dersler..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' as const }} />
                {tab === 'question-books' && <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '8px', fontSize: '12px', color: 'var(--text2)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={examForm.subject === 'Karışık'} onChange={e => setExamForm(p => ({ ...p, subject: e.target.checked ? 'Karışık' : '' }))} />
                  <span>Karışık (ders ve konu soru bazında belirlensin): her sınıf için çalışır, ders kutusu kilitlenir. Her sorunun dersi ve konusu, eşleştiği doğrulanmış MEB kazanımından belirlenir; eşleşmeyen sorular onay için “aday” kalır. Sınıf yine zorunludur.</span>
                </label>}
              </div>
            </div>

            {/* Cevap anahtarı */}
            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Konum * (ülke zorunlu; eyalet ve şehir isteğe bağlı, boşsa ülkenin tamamı)</label>
              <LocationSelect value={{ country: examForm.country, state: examForm.state, city: examForm.city }} onChange={next => setExamForm(p => ({ ...p, ...next }))} optionalPlaces />
            </div>
            {tab === 'exam-books' && <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Cevap Anahtarı (opsiyonel)</label>
              <textarea value={examForm.answer_key} onChange={e => setExamForm(p => ({ ...p, answer_key: e.target.value }))}
                placeholder="1-A, 2-B, 3-C... veya yapıştır"
                rows={3}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' as const, resize: 'vertical' as const }} />
            </div>}

            {/* PDF yükleme */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px' }}>Soru Kitapçığı PDF Dosyası *</label>
              <input type="file" accept=".pdf" onChange={e => setExamFile(e.target.files?.[0] || null)} />
              {examFile && <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '4px' }}>✓ {examFile.name} ({(examFile.size / 1024 / 1024).toFixed(1)} MB)</div>}
            </div>

            {tab === 'question-books' && examForm.source_type === 'teacher' && <div style={{ marginBottom: '14px', padding: '12px', borderRadius: '10px', border: '1px solid rgba(22,163,74,0.25)', background: 'rgba(22,163,74,0.05)' }}>
              <label style={{ fontSize: '12px', color: 'var(--text2)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>🛡️ Yayın izni görsel kanıtı (opsiyonel)</label>
              <div style={{ fontSize: '11px', color: 'var(--text3)', marginBottom: '8px' }}>Öğretmenin soruları Pratium’da yayınlamanıza izin verdiği e-posta veya WhatsApp ekran görüntülerini ekleyin. Görseller özel depoda tutulur ve yalnızca yöneticiler görüntüleyebilir.</div>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setExamEvidenceFiles(Array.from(e.target.files || []))} />
              {examEvidenceFiles.length > 0 && <div style={{ fontSize: '11px', color: '#15803d', marginTop: '5px' }}>✓ {examEvidenceFiles.length} kanıt görseli seçildi</div>}
            </div>}

            {examMsg && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', background: examMsg.startsWith('✅') ? 'rgba(22,163,74,0.08)' : examMsg.startsWith('❌') ? 'rgba(220,38,38,0.08)' : 'rgba(99,102,241,0.08)', border: `1px solid ${examMsg.startsWith('✅') ? '#16a34a' : examMsg.startsWith('❌') ? '#dc2626' : '#6366f1'}33`, fontSize: '13px', color: examMsg.startsWith('✅') ? '#15803d' : examMsg.startsWith('❌') ? '#dc2626' : '#6366f1', marginBottom: '12px' }}>
                {examMsg}
              </div>
            )}

            <button
              disabled={examUploading || !examFile || !examForm.title || !examForm.country || (tab === 'question-books' && (!examForm.grade.trim() || !examForm.subject.trim()))}
              onClick={async () => {
                if (!examFile || !examForm.title) return
                setExamUploading(true); setExamMsg('')
                try {
                  const { data: { session } } = await supabase.auth.getSession()

                  // Signed URL al
                  const normTR = (s: string) => s.replace(/[çÇ]/g, 'c').replace(/[şŞ]/g, 's').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i').replace(/[öÖ]/g, 'o').replace(/[üÜ]/g, 'u').replace(/[^a-zA-Z0-9_\-]/g, '_').replace(/_+/g, '_')
                  const storagePath = `${examForm.exam_type}/${examForm.year}/${normTR(examForm.subject || 'genel')}_${Date.now()}.pdf`

                  // Büyük dosya: signed URL ile
                  let fileUrl = ''
                  if (examFile.size > 4 * 1024 * 1024) {
                    setExamMsg("1/3 Storage yukleniyor...")
                    const signRes = await fetch(`/api/admin/meb-signed-upload?file_name=${encodeURIComponent(examFile.name)}&level=${examForm.exam_type}&subject=${encodeURIComponent(examForm.subject || 'genel')}&unit=${examForm.year}`)
                    const signData = await signRes.json()
                    if (!signRes.ok) { setExamMsg('❌ ' + signData.error); setExamUploading(false); return }
                    await fetch(signData.signed_url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: examFile })
                    fileUrl = signData.public_url
                    setExamMsg('2/3 Sorular isleniyor...')
                    const res = await fetch('/api/admin/exam-upload', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ storage_path: signData.storage_path, file_url: fileUrl, file_name: examFile.name, purpose: tab === 'exam-books' ? 'exam' : 'instant_test', ...examForm, topic: examForm.subtopic })
                    })
                    const data = await readBookletResponse(res)
                    if (res.ok) {
                      if (examEvidenceFiles.length && data.resource_id) await uploadExamEvidence(data.resource_id, examEvidenceFiles)
                      if (data.processingPending && data.resource_id) Object.assign(data, await finishBookletProcessing(data.resource_id, setExamMsg))
                      setExamMsg(tab === 'question-books' && examForm.source_type !== 'anonymous' ? `✅ Yüklendi; ${data.promoted || 0} soru birebir anlık test havuzuna aktarıldı${examEvidenceFiles.length ? ` ve ${examEvidenceFiles.length} yayın izni kanıtı saklandı` : ''}.` : `✅ Yüklendi! ${data.chunks} kaynak parçası işlendi.`)
                      setExamForm({ title: '', exam_type: 'LGS', year: new Date().getFullYear().toString(), subject: '', grade: '', subtopic: '', source_type: 'anonymous', answer_key: '', learningObjectiveCodes: '', country: 'TR', state: '', city: '' })
                      setExamFile(null)
                      setExamEvidenceFiles([])
                    } else setExamMsg('❌ ' + (data.error || 'Sunucu hatasi'))
                  } else {
                    setExamMsg('Dosya isleniyor...')
                    const fd = new FormData()
                    fd.append('file', examFile)
                    Object.entries(examForm).forEach(([k, v]) => fd.append(k, v))
                    fd.append('purpose', tab === 'exam-books' ? 'exam' : 'instant_test')
                    if (tab === 'question-books') fd.append('topic', examForm.subtopic)
                    const res = await fetch('/api/admin/exam-upload', { method: 'POST', body: fd })
                    const data = await readBookletResponse(res)
                    if (res.ok) {
                      if (examEvidenceFiles.length && data.resource_id) await uploadExamEvidence(data.resource_id, examEvidenceFiles)
                      if (data.processingPending && data.resource_id) Object.assign(data, await finishBookletProcessing(data.resource_id, setExamMsg))
                      setExamMsg(tab === 'question-books' && examForm.source_type !== 'anonymous' ? `✅ Yüklendi; ${data.promoted || 0} soru birebir anlık test havuzuna aktarıldı${examEvidenceFiles.length ? ` ve ${examEvidenceFiles.length} yayın izni kanıtı saklandı` : ''}.` : `✅ Yüklendi! ${data.chunks} kaynak parçası işlendi.`)
                      setExamForm({ title: '', exam_type: 'LGS', year: new Date().getFullYear().toString(), subject: '', grade: '', subtopic: '', source_type: 'anonymous', answer_key: '', learningObjectiveCodes: '', country: 'TR', state: '', city: '' })
                      setExamFile(null)
                      setExamEvidenceFiles([])
                    } else setExamMsg('❌ ' + (data.error || 'Sunucu hatasi'))
                  }
                } catch (e) {
                  setExamMsg('❌ ' + e.message)
                } finally {
                  setExamUploading(false)
                }
              }}
              style={{ padding: '11px 20px', borderRadius: '12px', border: 'none', background: examUploading || !examFile || !examForm.title ? 'var(--bg2)' : '#6366f1', color: examUploading || !examFile || !examForm.title ? 'var(--text3)' : '#fff', fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
              {examUploading ? '⏳ Yükleniyor...' : '🚀 Kitapçığı yükle ve kaydet'}
            </button>
          </div>

          {/* Yüklü kitapçıklar listesi */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '14px' }}>📋 Yüklü Soru Kitapçıkları</div>
              <button onClick={async () => {
                setExamListLoading(true)
                const res = await fetch(`/api/admin/exam-upload?purpose=${tab === 'exam-books' ? 'exam' : 'instant_test'}`)
                const data = await res.json()
                setExamList(data.exams || [])
                setExamListLoading(false)
              }} className="btn btn-sm">🔄 Yenile</button>
            </div>
            {examListLoading ? (
              <div style={{ textAlign: 'center', color: 'var(--text3)', padding: '2rem' }}>Yukleniyor...</div>
            ) : examList.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text3)', padding: '2rem', fontSize: '13px' }}>Henuz kitapcik yuklenmemis.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {examList.map((ex) => (
                  <div key={ex.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', borderRadius: '10px', background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(99,102,241,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', flexShrink: 0 }}>🎯</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--primary)' }}>{ex.title}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text3)' }}>🌍 {[ex.country || 'TR', ex.state, ex.city].filter(Boolean).join(' / ')}</div>
                      {tab === 'question-books' && ['teacher', 'ai'].includes(ex.source_type) && ex.review_status === 'approved' && <BookletVisuals resourceId={ex.id} />}
                      {tab === 'question-books' && ['teacher', 'ai'].includes(ex.source_type) && ex.review_status !== 'rejected' && <BookletProcessing resourceId={ex.id} />}
                      <div style={{ fontSize: '11px', color: 'var(--text3)' }}>Anlık test kaynağı · {ex.grade ? `${ex.grade}. sınıf · ` : ''}{ex.subject || 'Ders belirtilmedi'}{(ex.topic || ex.subtopic) ? ` · ${ex.topic || ex.subtopic}` : ''} · {ex.chunk_count || 0} parça{Array.isArray(ex.learning_objective_codes) && ex.learning_objective_codes.length ? ` · kazanım: ${ex.learning_objective_codes.join(', ')}` : ''}{ex.publication_evidence_count ? ` · ${ex.publication_evidence_count} izin kanıtı` : ''}</div>
                    </div>
                    <span style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '99px', background: ex.source_type === 'teacher' ? 'rgba(22,163,74,0.1)' : ex.source_type === 'ai' ? 'rgba(14,165,233,0.1)' : 'rgba(99,102,241,0.1)', color: ex.source_type === 'teacher' ? '#15803d' : ex.source_type === 'ai' ? '#0369a1' : '#6366f1', fontWeight: 600 }}>{ex.source_type === 'teacher' ? 'Öğretmen' : ex.source_type === 'ai' ? 'AI' : 'Anonim'} · {ex.review_status === 'approved' ? 'Onaylı' : 'Bekliyor'}</span>
                    <button onClick={() => void openExamResource(ex.id, 'view')} className="btn btn-sm" style={{ flexShrink: 0 }}>👁️ Görüntüle</button>
                    <button onClick={() => void openExamResource(ex.id, 'edit')} className="btn btn-sm" style={{ flexShrink: 0 }}>✏️ Düzelt</button>
                    {ex.review_status !== 'approved' && <button onClick={async () => {
                      try {
                      const res = await fetch('/api/admin/exam-upload', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: ex.id, review_status: 'approved' }) })
                      const data = await readBookletResponse(res)
                      if (data.processingPending) Object.assign(data, await finishBookletProcessing(ex.id, setExamMsg))
                      if (res.ok) {
                        setExamList(current => current.map(item => item.id === ex.id ? { ...item, review_status: 'approved' } : item))
                        setExamMsg(ex.source_type === 'teacher' || ex.source_type === 'ai'
                          ? `✅ Onaylandı; ${data.promoted || 0} soru anlık test havuzuna aktarıldı.`
                          : '✅ Anonim kitapçık onaylandı; yalnızca benzer/özgün soru üretiminde referans olarak kullanılacak.')
                      } else setExamMsg(`❌ ${data.error || 'Onay başarısız'}`)
                      } catch (error) { setExamMsg(`❌ ${error instanceof Error ? error.message : 'Onay başarısız'}`) }
                    }} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid rgba(22,163,74,0.3)', background: 'rgba(22,163,74,0.08)', color: '#15803d', fontSize: '11px', cursor: 'pointer', fontFamily: 'var(--font-sans)', flexShrink: 0 }}>{ex.source_type === 'teacher' || ex.source_type === 'ai' ? '✓ Onayla ve havuza aktar' : '✓ Onayla — referans kullan'}</button>}
                    <button onClick={async () => {
                      // "Önce gör, sonra sil" — exam_chunks için ilk defa buradan
                      // silinebiliyor (önceden repo dışı, elle SQL ile yapılıyordu).
                      setDeletePreview({ kind: 'exam', id: ex.id, title: ex.title, content: '', loading: true })
                      try {
                        const res = await fetch(`/api/admin/exam-upload?id=${ex.id}`)
                        const data = await res.json()
                        setDeletePreview({ kind: 'exam', id: ex.id, title: ex.title, content: res.ok ? (data.exam?.raw_text || '(içerik boş)') : `Hata: ${data.error}`, loading: false })
                      } catch (e) {
                        setDeletePreview({ kind: 'exam', id: ex.id, title: ex.title, content: `Hata: ${e.message}`, loading: false })
                      }
                    }} style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid rgba(220,38,38,0.3)', background: 'var(--red-bg)', color: 'var(--red)', fontSize: '11px', cursor: 'pointer', fontFamily: 'var(--font-sans)', flexShrink: 0 }}>
                      🗑️ Sil
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {(tab === 'meb' || tab === 'country-sources') && (
        <div>
          {/* Madde 6: Sistematik sağlık taraması — content-quality-playbook.md'nin
              pilot adımı için ("en riskli 2-3 dersi seç") nesnel bir girdi. */}
          <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid rgba(99,102,241,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: healthScan ? '12px' : 0 }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary)' }}>🩺 Sağlık Taraması</div>
                <div style={{ fontSize: '11px', color: 'var(--text3)', marginTop: '2px' }}>
                  TÜM mevcut MEB kaynaklarını geriye dönük tarar (Madde 8&apos;in health check&apos;i sadece yeni yüklemelerde çalışıyor) — en riskli kaynakları ve ders bazlı dağılımı gösterir.
                </div>
              </div>
              <button
                disabled={healthScanLoading}
                onClick={async () => {
                  setHealthScanLoading(true)
                  try {
                    const { data: { session } } = await supabase.auth.getSession()
                    const res = await fetch('/api/admin/meb-health-scan?limit=20', {
                      headers: { Authorization: `Bearer ${session?.access_token}` },
                    })
                    const data = await res.json()
                    setHealthScan(res.ok ? data : { error: data.error })
                  } catch (e) {
                    setHealthScan({ error: e.message })
                  } finally {
                    setHealthScanLoading(false)
                  }
                }}
                className="btn btn-sm" style={{ flexShrink: 0, marginLeft: '12px' }}>
                {healthScanLoading ? '⏳ Taranıyor...' : '🩺 Taramayı Çalıştır'}
              </button>
            </div>

            {healthScan?.error && (
              <div style={{ fontSize: '12px', color: 'var(--red)', marginTop: '10px' }}>Hata: {healthScan.error}</div>
            )}

            {healthScan && !healthScan.error && (
              <div style={{ marginTop: '12px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '10px' }}>
                  {healthScan.scanned}/{healthScan.totalInDb} kaynak tarandı{healthScan.truncated ? ' (tabloda daha fazlası var, üst sınıra takıldı)' : ''} —
                  {' '}<b>{healthScan.riskyCount}</b> kaynakta en az bir sinyal bulundu.
                </div>

                {Object.keys(healthScan.bySubject || {}).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                    {Object.entries(healthScan.bySubject).sort((a: unknown, b: unknown) => b[1] - a[1]).map(([subj, cnt]: any) => (
                      <span key={subj} style={{ fontSize: '11px', padding: '3px 9px', borderRadius: '99px', background: 'rgba(217,119,6,0.1)', color: '#d97706', fontWeight: 600 }}>
                        {subj}: {cnt}
                      </span>
                    ))}
                  </div>
                )}

                {healthScan.top?.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {healthScan.top.map((r) => (
                      <div key={r.id} style={{ fontSize: '12px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                        <b>{r.title}</b> — {r.subject} / {r.grade} · {(r.char_count / 1000).toFixed(1)}K karakter
                        <div style={{ color: '#d97706', marginTop: '2px' }}>⚠️ {r.flags.join(', ')}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Yükleme formu */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem' }}>
              {tab === 'country-sources' ? '🌍 Yeni Ülke Kaynağı Yükle' : '📤 Yeni Kaynak Yükle'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Başlık *</label>
                <input value={mebForm.title} onChange={e => setMebForm(p => ({ ...p, title: e.target.value }))}
                  placeholder="6. Sınıf Fen - Hücre Ünitesi"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Seviye *</label>
                <select value={mebForm.level} onChange={e => setMebForm(p => ({ ...p, level: e.target.value }))}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '13px', fontFamily: 'var(--font-sans)' }}>
                  <option value="ilkokul">İlkokul</option>
                  <option value="ortaokul">Ortaokul</option>
                  <option value="lise">Lise</option>
                  <option value="universite">Üniversite</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Sınıf *</label>
                <input value={mebForm.grade} onChange={e => setMebForm(p => ({ ...p, grade: e.target.value }))}
                  placeholder="ortaokul 6. sinif"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Ders *</label>
                <input value={mebForm.subject} onChange={e => setMebForm(p => ({ ...p, subject: e.target.value }))}
                  placeholder="Fen Bilimleri"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' }} />
              </div>
              {tab === 'country-sources' && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Konum * (ülke zorunlu; eyalet ve şehir boşsa kaynak ülkenin tamamında geçerlidir)</label>
                  <LocationSelect value={mebScope} onChange={setMebScope} optionalPlaces />
                </div>
              )}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Ünite *</label>
                <input value={mebForm.unit} onChange={e => setMebForm(p => ({ ...p, unit: e.target.value }))}
                  placeholder="Hücre ve Organeller"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '13px', fontFamily: 'var(--font-sans)', boxSizing: 'border-box' }} />
              </div>
            </div>

            {/* PDF veya metin */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>PDF Dosyası (opsiyonel)</label>
                <input type="file" accept=".pdf,.txt,.docx"
                  onChange={e => setMebFile(e.target.files?.[0] || null)}
                  style={{ width: '100%', fontSize: '12px', color: 'var(--text2)' }} />
                {mebFile && <div style={{ fontSize: '11px', color: 'var(--green)', marginTop: '4px' }}>✓ {mebFile.name} ({(mebFile.size / 1024 / 1024).toFixed(1)} MB)</div>}
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--text3)', display: 'block', marginBottom: '4px' }}>Veya Metin İçeriği</label>
                <textarea value={mebForm.raw_text} onChange={e => setMebForm(p => ({ ...p, raw_text: e.target.value }))}
                  placeholder="Konu metnini buraya yapıştır..."
                  rows={4}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '12px', fontFamily: 'var(--font-sans)', resize: 'vertical', boxSizing: 'border-box' }} />
              </div>
            </div>

            {mebMsg && (
              <div style={{ padding: '10px 14px', borderRadius: '8px', marginBottom: '10px', fontSize: '13px',
                background: mebMsg.startsWith('✅') ? 'var(--green-bg)' : 'var(--red-bg)',
                color: mebMsg.startsWith('✅') ? 'var(--green)' : 'var(--red)',
                border: `1px solid ${mebMsg.startsWith('✅') ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.2)'}` }}>
                {mebMsg}
              </div>
            )}

            <button
              disabled={mebUploading || !mebForm.title || !mebForm.grade || !mebForm.subject || !mebForm.unit || !mebUploadScope.country}
              onClick={async () => {
                setMebUploading(true)
                setMebMsg('')
                try {
                  // ── Duplicate kontrolü ──────────────────────────────
                  const { data: existing } = await supabase
                    .from('meb_resources')
                    .select('id, title, created_at')
                    .ilike('subject', mebForm.subject)
                    .ilike('unit', mebForm.unit)
                    .eq('grade', mebForm.grade)
                    .eq('country', mebUploadScope.country)
                    .limit(1)

                  if (existing && existing.length > 0) {
                    const ex = existing[0]
                    const tarih = new Date(ex.created_at).toLocaleDateString('tr-TR')
                    const devam = window.confirm(
                      `⚠️ Bu ders zaten yüklü!\n\n"${ex.title}"\nTarih: ${tarih}\n\nYine de yüklemek istiyor musun?`
                    )
                    if (!devam) { setMebUploading(false); return }
                  }
                  // ────────────────────────────────────────────────────

                  let res: Response
                  let data: any

                  // Buyuk dosya: signed URL ile direkt Storage upload
                  if (mebFile && mebFile.size > 4 * 1024 * 1024) {
                    setMebMsg("1/3 Yukleme URL'i aliniyor...")

                    // Signed URL al
                    const signedRes = await fetch(
                      `/api/admin/meb-signed-upload?file_name=${encodeURIComponent(mebFile.name)}&level=${encodeURIComponent(mebForm.level)}&subject=${encodeURIComponent(mebForm.subject)}&unit=${encodeURIComponent(mebForm.unit)}`
                    )
                    const signedData = await signedRes.json()
                    if (!signedRes.ok) {
                      setMebMsg(`Signed URL hatasi: ${signedData.error}`)
                      setMebUploading(false); return
                    }

                    setMebMsg("2/3 Dosya Storage'a yukleniyor...")

                    // Dosyayı direkt Storage'a yükle (signed URL ile)
                    const uploadRes = await fetch(signedData.signed_url, {
                      method: 'PUT',
                      headers: { 'Content-Type': mebFile.type },
                      body: mebFile,
                    })
                    if (!uploadRes.ok) {
                      setMebMsg("Storage upload hatasi: " + uploadRes.status)
                      setMebUploading(false); return
                    }

                    setMebMsg("3/3 PDF isleniyor ve chunklaniyor...")

                    // API'ye sadece path gönder — parse + chunk + embed
                    res = await fetch('/api/admin/meb-upload', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        storage_path: signedData.storage_path,
                        file_url: signedData.public_url,
                        title: mebForm.title,
                        grade: mebForm.grade,
                        subject: mebForm.subject,
                        unit: mebForm.unit,
                        level: mebForm.level,
                        country: mebUploadScope.country, state: mebUploadScope.state, city: mebUploadScope.city,
                      })
                    })
                  } else {
                    // Kucuk dosya veya metin
                    const fd = new FormData()
                    fd.append('title', mebForm.title)
                    fd.append('grade', mebForm.grade)
                    fd.append('subject', mebForm.subject)
                    fd.append('unit', mebForm.unit)
                    fd.append('level', mebForm.level)
                    fd.append('country', mebUploadScope.country)
                    fd.append('state', mebUploadScope.state)
                    fd.append('city', mebUploadScope.city)
                    fd.append('raw_text', mebForm.raw_text)
                    if (mebFile) fd.append('file', mebFile)
                    res = await fetch('/api/admin/meb-upload', { method: 'POST', body: fd })
                  }


                  data = await res.json()
                  if (res.ok) {
                    const warn = data.warning ? ` ⚠️ ${data.warning}` : ''
                    // Madde 8: yükleme sağlık kontrolü bir şey işaretlediyse hemen göster —
                    // "sonradan bulma" döngüsünü baştan kesmek buna hizmet ediyor.
                    const healthWarn = data.health_flags?.length ? ` ⚠️ Sağlık kontrolü: ${data.health_flags.join(', ')} — kaynağı kontrol et.` : ''
                    setMebMsg(`✅ Yüklendi! ${data.chunks} chunk, ${data.embedded} embedding, ${(data.chars/1000).toFixed(1)}K karakter${warn}${healthWarn}`)
                    setMebForm({ title: '', grade: '', subject: '', unit: '', level: mebForm.level, raw_text: '' })
                    setMebFile(null)
                    // Listeyi yenile
                    const r2 = await fetch(`/api/admin/meb-upload?level=${mebFilter.level}&subject=${mebFilter.subject}&scope=${mebListScope}`)
                    const d2 = await r2.json()
                    setMebResources(d2.resources || [])
                  } else {
                    setMebMsg(`❌ Hata: ${data.error}`)
                  }
                } catch (e) {
                  setMebMsg(`❌ ${e.message}`)
                } finally {
                  setMebUploading(false)
                }
              }}
              style={{ padding: '10px 20px', borderRadius: '10px', background: 'var(--primary)', color: '#fff', border: 'none', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-sans)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              {mebUploading ? <><span className="spinner" style={{ width: 16, height: 16, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#fff' }} /> Yükleniyor...</> : "📤 Yükle ve Chunkla"}
            </button>
          </div>

          {/* Kaynak listesi */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary)' }}>
                📚 Yüklü Kaynaklar ({mebResources.length})
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select value={mebFilter.level} onChange={async e => {
                  const level = e.target.value
                  setMebFilter(p => ({ ...p, level }))
                  setMebLoading(true)
                  const res = await fetch(`/api/admin/meb-upload?level=${level}&subject=${mebFilter.subject}&scope=${mebListScope}`)
                  const data = await res.json()
                  setMebResources(data.resources || [])
                  setMebLoading(false)
                }} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: '12px', fontFamily: 'var(--font-sans)' }}>
                  <option value="">Tüm Seviyeler</option>
                  <option value="ilkokul">İlkokul</option>
                  <option value="ortaokul">Ortaokul</option>
                  <option value="lise">Lise</option>
                  <option value="universite">Üniversite</option>
                </select>
                <button onClick={async () => {
                  setMebLoading(true)
                  const res = await fetch(`/api/admin/meb-upload?level=${mebFilter.level}&subject=${mebFilter.subject}&scope=${mebListScope}`)
                  const data = await res.json()
                  setMebResources(data.resources || [])
                  setMebLoading(false)
                }} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: '12px', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
                  🔄 Yenile
                </button>
              </div>
            </div>

            {mebLoading ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}><div className="spinner" /></div>
            ) : mebResources.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text3)' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>📭</div>
                <div>Henüz kaynak yüklenmemiş. Yükle butonuna tıkla.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {mebResources.map((r) => (
                  <div key={r.id} style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {r.title}
                          {r.health_flag && (
                            <span title={`Sağlık kontrolü uyarısı: ${r.health_flag}`} style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '99px', background: 'rgba(217,119,6,0.12)', color: '#d97706', fontWeight: 700 }}>
                              ⚠️ {r.health_flag.split(',').length} uyarı
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text3)', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <span>📚 {r.subject}</span>
                          <span>📖 {r.unit}</span>
                          <span>🎓 {r.grade}</span>
                          {tab === 'country-sources' && <span>🌍 {[r.country, r.state, r.city].filter(Boolean).join(' / ')}</span>}
                          <span>📄 {r.source_type === 'pdf' ? 'PDF' : 'Metin'}</span>
                          <span>💬 {(r.char_count / 1000).toFixed(1)}K karakter</span>
                          <span>🗓️ {new Date(r.created_at).toLocaleDateString('tr-TR')}</span>
                        </div>
                        {r.preview && (
                          <div style={{ fontSize: '11px', color: 'var(--text3)', marginTop: '6px', fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '500px' }}>
                            {r.preview}...
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end', marginLeft: '12px' }}>
                        <button onClick={() => openMebResource(r.id, 'view')} className="btn btn-sm" style={{ fontSize: '11px', padding: '5px 8px' }}>👁 Görüntüle</button>
                        <button onClick={() => openMebResource(r.id, 'edit')} className="btn btn-sm" style={{ fontSize: '11px', padding: '5px 8px' }}>✏️ Düzenle</button>
                        <button onClick={() => extractMebObjectives(r.id)} disabled={objectiveExtractingId === r.id} className="btn btn-sm" style={{ fontSize: '11px', padding: '5px 8px', background: '#e8f5ef', color: '#176b4d', borderColor: '#b9dfcc' }}>
                          {objectiveExtractingId === r.id ? '⏳ Çıkarılıyor…' : '🎯 Kazanım taslağı çıkar'}
                        </button>
                        <button onClick={async () => {
                          setDeletePreview({ kind: 'meb', id: r.id, title: r.title, content: '', loading: true })
                          try {
                            const res = await fetch(`/api/admin/meb-upload?id=${r.id}`)
                            const data = await res.json()
                            setDeletePreview({ kind: 'meb', id: r.id, title: r.title, content: res.ok ? (data.resource?.raw_text || '(içerik boş)') : `Hata: ${data.error}`, loading: false })
                          } catch (error) {
                            setDeletePreview({ kind: 'meb', id: r.id, title: r.title, content: `Hata: ${error instanceof Error ? error.message : 'Kaynak açılamadı.'}`, loading: false })
                          }
                        }} style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid rgba(220,38,38,0.3)', background: 'var(--red-bg)', color: 'var(--red)', fontSize: '11px', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
                          🗑️ Sil
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'sellers' && (
        <div>
          {/* Yeni satıcı formu */}
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: showAddSeller ? '1rem' : 0 }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--primary)' }}>🤝 Bağımsız Platform Satıcıları</div>
              <button className="btn btn-sm" onClick={() => { setShowAddSeller(v => !v); setSellerCreated(null); setSellerError('') }}>
                {showAddSeller ? '✕ Kapat' : '➕ Yeni Satıcı'}
              </button>
            </div>

            {showAddSeller && (
              sellerCreated ? (
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>✅</div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)', marginBottom: '10px' }}>
                    &quot;{sellerCreated.full_name}&quot; satıcı olarak eklendi
                  </div>
                  <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px', maxWidth: '420px', margin: '0 auto', textAlign: 'left' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text3)' }}>Satıcı Kodu</div>
                    <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '16px', color: 'var(--primary)', marginBottom: '10px' }}>{sellerCreated.code}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text3)' }}>Satıcı Linki (bireysel kayıtlar için)</div>
                    <div style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--accent)', wordBreak: 'break-all' }}>
                      https://pratium.com/register?satici={sellerCreated.code}
                    </div>
                  </div>
                  <button className="btn btn-sm" style={{ marginTop: '12px' }} onClick={() => setSellerCreated(null)}>+ Başka Satıcı Ekle</button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <input className="input" placeholder="Ad Soyad *" value={sellerForm.full_name} onChange={e => setSellerForm(p => ({ ...p, full_name: e.target.value }))} />
                  <input className="input" placeholder="Ünvan (opsiyonel)" value={sellerForm.title} onChange={e => setSellerForm(p => ({ ...p, title: e.target.value }))} />
                  <input className="input" type="email" placeholder="E-posta" value={sellerForm.email} onChange={e => setSellerForm(p => ({ ...p, email: e.target.value }))} />
                  <input className="input" placeholder="Telefon" value={sellerForm.phone} onChange={e => setSellerForm(p => ({ ...p, phone: e.target.value }))} />
                  <input className="input" placeholder="Adres" value={sellerForm.address} onChange={e => setSellerForm(p => ({ ...p, address: e.target.value }))} style={{ gridColumn: '1 / -1' }} />
                  <input className="input" type="number" step="0.1" placeholder="Komisyon Oranı (%)" value={sellerForm.commission_rate} onChange={e => setSellerForm(p => ({ ...p, commission_rate: e.target.value }))} />
                  <input className="input" type="number" step="0.1" min="0" max="100" placeholder="Müşteri İndirim Oranı (%)" value={sellerForm.discount_rate} onChange={e => setSellerForm(p => ({ ...p, discount_rate: e.target.value }))} />
                  <p style={{ gridColumn: '1 / -1', fontSize: '12px', color: 'var(--text3)', margin: '-4px 0 4px' }}>
                    Komisyon = Pratium&apos;un satıcıya ödediği pay. İndirim oranı = bu satıcının linkinden/koduyla gelen müşterilerin ödeme sırasında otomatik göreceği fiyat indirimi.
                  </p>
                  {sellerError && <div style={{ gridColumn: '1 / -1', padding: '10px 12px', background: 'var(--red-bg)', borderRadius: '9px', fontSize: '13px', color: 'var(--red)' }}>{sellerError}</div>}
                  <button className="btn btn-primary" style={{ gridColumn: '1 / -1' }} onClick={createSeller} disabled={sellerSaving}>
                    {sellerSaving ? 'Kaydediliyor...' : 'Satıcıyı Oluştur (Kod Otomatik Atanır)'}
                  </button>
                </div>
              )
            )}
          </div>

          {/* Satıcı listesi + rapor */}
          {sellersLoading ? (
            <div className="spinner" />
          ) : sellers.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text3)', fontSize: '13px' }}>
              Henüz satıcı eklenmemiş.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {sellers.map((s) => (
                <div key={s.id} className="card" style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)' }}>
                        {s.full_name} {s.title && <span style={{ fontWeight: 400, color: 'var(--text3)', fontSize: '12px' }}>· {s.title}</span>}
                        {!s.active && <span style={{ marginLeft: '8px', fontSize: '10px', padding: '2px 8px', borderRadius: '99px', background: 'var(--red-bg)', color: 'var(--red)', fontWeight: 700 }}>PASİF</span>}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '2px' }}>
                        {s.email && <span>✉️ {s.email} · </span>}
                        {s.phone && <span>📞 {s.phone} · </span>}
                        💰 Komisyon: %{s.commission_rate}
                        {s.discount_rate > 0 && <span> · 🎁 Müşteri indirimi: %{s.discount_rate}</span>}
                      </div>
                      <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'var(--accent)', marginTop: '4px' }}>
                        Kod: {s.code}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--primary)' }}>{s.institution_count}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text3)' }}>Kurum</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--primary)' }}>{s.individual_count}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text3)' }}>Bireysel</div>
                      </div>
                      <button className="btn btn-sm" onClick={() => {
                        setEditingSeller(s)
                        setEditSellerForm({ full_name: s.full_name, title: s.title || '', email: s.email || '', phone: s.phone || '', address: s.address || '', commission_rate: String(s.commission_rate), discount_rate: String(s.discount_rate ?? 0), active: s.active })
                      }}>✏️ Düzenle</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Düzenleme modalı */}
          {editingSeller && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
              <div className="card" style={{ maxWidth: '460px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--primary)', marginBottom: '1rem' }}>Satıcıyı Düzenle</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <input className="input" placeholder="Ad Soyad" value={editSellerForm.full_name} onChange={e => setEditSellerForm(p => ({ ...p, full_name: e.target.value }))} />
                  <input className="input" placeholder="Ünvan" value={editSellerForm.title} onChange={e => setEditSellerForm(p => ({ ...p, title: e.target.value }))} />
                  <input className="input" type="email" placeholder="E-posta" value={editSellerForm.email} onChange={e => setEditSellerForm(p => ({ ...p, email: e.target.value }))} />
                  <input className="input" placeholder="Telefon" value={editSellerForm.phone} onChange={e => setEditSellerForm(p => ({ ...p, phone: e.target.value }))} />
                  <input className="input" placeholder="Adres" value={editSellerForm.address} onChange={e => setEditSellerForm(p => ({ ...p, address: e.target.value }))} style={{ gridColumn: '1 / -1' }} />
                  <input className="input" type="number" step="0.1" placeholder="Komisyon Oranı (%)" value={editSellerForm.commission_rate} onChange={e => setEditSellerForm(p => ({ ...p, commission_rate: e.target.value }))} />
                  <input className="input" type="number" step="0.1" min="0" max="100" placeholder="Müşteri İndirim Oranı (%)" value={editSellerForm.discount_rate} onChange={e => setEditSellerForm(p => ({ ...p, discount_rate: e.target.value }))} />
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                    <input type="checkbox" checked={editSellerForm.active} onChange={e => setEditSellerForm(p => ({ ...p, active: e.target.checked }))} />
                    Aktif
                  </label>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={saveSellerEdit}>Kaydet</button>
                  <button className="btn" onClick={() => setEditingSeller(null)}>İptal</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'coaching' && (
        <div>
          <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--primary)', marginBottom: '1rem' }}>
            🎯 Özel Koçluk Talepleri
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--text3)', marginBottom: '1.25rem' }}>
            /ozel-kocluk sayfasındaki formdan gelen kurum ve bireysel talepler. Görüşme sonrası durumu güncelle.
          </p>
          {coachingLoading ? <div className="spinner" /> : coachingLeads.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text3)' }}>Henüz talep yok.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {coachingLeads.map((l) => (
                <div key={l.id} className="card-sm" style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <span className={`badge ${l.lead_type === 'kurum' ? 'badge-purple' : 'badge-accent'}`} style={{ marginRight: '8px' }}>
                        {l.lead_type === 'kurum' ? '🏫 Kurum' : '👨‍👩‍👧 Bireysel'}
                      </span>
                      <b>{l.name}</b>{l.institution_name ? ` — ${l.institution_name}` : ''}
                      {l.student_grade ? ` (${l.student_grade})` : ''}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{new Date(l.created_at).toLocaleDateString('tr-TR')}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '6px' }}>
                    📧 {l.email} {l.phone ? `· 📞 ${l.phone}` : ''}
                  </div>
                  {l.message && <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '4px', fontStyle: 'italic' }}>&quot;{l.message}&quot;</div>}
                  <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                    {(['yeni', 'gorusuldu', 'anlasma', 'reddedildi'] as const).map(s => (
                      <button key={s} onClick={() => updateLeadStatus(l.id, s)}
                        className="btn btn-sm"
                        style={l.status === s ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : {}}>
                        {{ yeni: 'Yeni', gorusuldu: 'Görüşüldü', anlasma: 'Anlaşma Yapıldı', reddedildi: 'Reddedildi' }[s]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'coach-usage' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>🎓 Koç Kullanımı</h2>
          <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>
            Profesör Prati&apos;nin kullanıcı, mesaj ve maliyet rakamları — sadece ücretli üyeler kullanabiliyor (free plan koça hiç erişemiyor).
          </p>
          <CoachUsage />
          <CoachAnalytics />
        </div>
      )}

      {/* "Önce gör, sonra sil" kontrol listesi — meb/exam ortak silme modalı.
          Bkz. pratium-bekleyen-isler-uygulama-plani.md Madde 5: hiçbir DELETE
          isteği, TAM içerik (sadece ilk 50-70 karakter değil) görülmeden ve
          açık onay verilmeden gönderilmez. */}
      {resourceEditor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1900, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '920px', width: '100%', maxHeight: '92vh', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--primary)' }}>{resourceEditor.mode === 'edit' ? '✏️ MEB Kaynağını Düzenle' : '📄 MEB Kaynağını Görüntüle'}</div>
                <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '4px' }}>Metin değişiklikleri arama parçalarına atomik olarak uygulanır; yüklenen orijinal PDF dosyası korunur.</div>
              </div>
              <button className="btn btn-sm" onClick={() => setResourceEditor(null)} disabled={resourceEditor.saving}>✕ Kapat</button>
            </div>
            {resourceEditor.file_url && <a href={resourceEditor.file_url} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--accent)' }}>Orijinal dosyayı yeni sekmede aç ↗</a>}
            {resourceEditor.loading ? <div className="spinner" /> : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                  {([
                    ['title', 'Başlık'], ['level', 'Seviye'], ['grade', 'Sınıf'], ['subject', 'Ders'], ['unit', 'Ünite'],
                  ] as const).map(([key, label]) => (
                    <label key={key} style={{ fontSize: '11px', color: 'var(--text3)' }}>
                      {label}
                      <input value={resourceEditor[key]} disabled={resourceEditor.mode === 'view' || resourceEditor.saving}
                        onChange={event => setResourceEditor(current => current ? { ...current, [key]: event.target.value } : current)}
                        style={{ display: 'block', width: '100%', marginTop: '4px', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', boxSizing: 'border-box' }} />
                    </label>
                  ))}
                </div>
                {examEditor.purpose === 'instant_test' && <label style={{ fontSize: '11px', color: 'var(--text3)' }}>
                  Kazanım kodu
                  <textarea value={examEditor.learning_objective_codes} disabled={examEditor.mode === 'view' || examEditor.saving}
                    onChange={event => setExamEditor(current => current ? { ...current, learning_objective_codes: event.target.value } : current)}
                    placeholder="MAT.7.1.1, MAT.7.1.2" rows={2}
                    style={{ display: 'block', width: '100%', marginTop: '4px', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', resize: 'vertical', boxSizing: 'border-box' }} />
                </label>}
                <label style={{ fontSize: '11px', color: 'var(--text3)' }}>
                  Kaynaktan çıkarılan / düzenlenebilir metin
                  <textarea value={resourceEditor.raw_text} disabled={resourceEditor.mode === 'view' || resourceEditor.saving}
                    onChange={event => setResourceEditor(current => current ? { ...current, raw_text: event.target.value } : current)}
                    rows={16} spellCheck={false}
                    style={{ display: 'block', width: '100%', marginTop: '4px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.5 }} />
                </label>
                <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{resourceEditor.raw_text.length.toLocaleString('tr-TR')} karakter · Kaynak tipi: {resourceEditor.source_type || 'belirtilmemiş'}</div>
              </>
            )}
            {resourceEditor.error && <div style={{ color: 'var(--red)', fontSize: '12px' }}>{resourceEditor.error}</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              {resourceEditor.mode === 'view' && !resourceEditor.loading && <button className="btn btn-sm" onClick={() => setResourceEditor(current => current ? { ...current, mode: 'edit', error: '' } : current)}>Düzenlemeyi aç</button>}
              {resourceEditor.mode === 'edit' && <button className="btn btn-sm" onClick={() => void saveMebResource()} disabled={resourceEditor.loading || resourceEditor.saving || !resourceEditor.raw_text.trim()}>{resourceEditor.saving ? 'Kaydediliyor…' : 'Kaydet ve aramayı yenile'}</button>}
              <button className="btn btn-sm" onClick={() => setResourceEditor(null)} disabled={resourceEditor.saving}>Kapat</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'education-eval' && (
        <div className="anim-up">
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', marginBottom: '1rem' }}>🧭 Education Eval</h2>
          <p style={{ color: 'var(--text2)', fontSize: '13px', marginBottom: '1rem' }}>Önce MEB benchmark’ını kaynak, onay kanıtı, kazanım ve cevap anahtarıyla doğrulanabilir biçimde kurun.</p>
          <EducationEvalRunner />
          <EducationEvalBenchmark />
        </div>
      )}
      {examEditor && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1950, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '920px', width: '100%', maxHeight: '92vh', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--primary)' }}>{examEditor.mode === 'edit' ? '✏️ Soru Kitapçığını Düzelt' : '📄 Soru Kitapçığını Görüntüle'}</div>
                <div style={{ fontSize: '12px', color: 'var(--text3)', marginTop: '4px' }}>Düzeltme, PDF’den çıkarılan metni ve arama parçalarını günceller; orijinal PDF korunur.</div>
              </div>
              <button className="btn btn-sm" onClick={() => setExamEditor(null)} disabled={examEditor.saving}>✕ Kapat</button>
            </div>
            {examEditor.file_url && <a href={examEditor.file_url} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: 'var(--accent)' }}>Orijinal PDF’yi yeni sekmede aç ↗</a>}
            {examEditor.source_type === 'teacher' && !examEditor.loading && <div style={{ padding: '10px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)', marginBottom: '8px' }}>🛡️ Yayın izni kanıtları ({examEditor.publication_evidence.length})</div>
              {examEditor.publication_evidence.length === 0 ? <div style={{ fontSize: '11px', color: 'var(--text3)' }}>Henüz görsel kanıt yüklenmemiş.</div> : (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  {examEditor.publication_evidence.map((evidence, index) => <div key={evidence.path} style={{ position: 'relative' }}>
                    <a href={evidence.url} target="_blank" rel="noreferrer"><img src={evidence.url} alt={`Yayın izni kanıtı ${index + 1}`} style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)' }} /></a>
                    {examEditor.mode === 'edit' && <button type="button" title="Kanıtı sil" onClick={async () => {
                      if (!confirm('Bu yayın izni kanıtı kalıcı olarak silinsin mi?')) return
                      const response = await fetch('/api/admin/exam-upload/evidence', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resource_id: examEditor.id, path: evidence.path }) })
                      const data = await response.json().catch(() => ({}))
                      if (!response.ok) return setExamEditor(current => current ? { ...current, error: data.error || 'Kanıt silinemedi.' } : current)
                      setExamEditor(current => current ? { ...current, publication_evidence: current.publication_evidence.filter(item => item.path !== evidence.path) } : current)
                    }} style={{ position: 'absolute', top: 3, right: 3, border: 0, borderRadius: '99px', background: '#dc2626', color: '#fff', width: 24, height: 24, cursor: 'pointer' }}>×</button>}
                  </div>)}
                </div>
              )}
              {examEditor.mode === 'edit' && <label style={{ fontSize: '11px', color: 'var(--text3)' }}>
                Yeni ekran görüntüsü ekle (JPG, PNG veya WEBP; en fazla 5 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={examEditor.evidenceUploading} onChange={async event => {
                  const files = Array.from(event.target.files || [])
                  if (!files.length) return
                  setExamEditor(current => current ? { ...current, evidenceUploading: true, error: '' } : current)
                  try {
                    const evidence = await uploadExamEvidence(examEditor.id, files)
                    setExamEditor(current => current ? { ...current, publication_evidence: evidence, evidenceUploading: false } : current)
                  } catch (error) {
                    setExamEditor(current => current ? { ...current, evidenceUploading: false, error: error instanceof Error ? error.message : 'Kanıt yüklenemedi.' } : current)
                  }
                  event.target.value = ''
                }} style={{ display: 'block', marginTop: '6px' }} />
              </label>}
            </div>}
            {examEditor.loading ? <div className="spinner" /> : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                  {([['title', 'Başlık'], ['grade', 'Sınıf'], ['subject', 'Ders'], ['topic', 'Ünite / Konu']] as const).map(([key, label]) => (
                    <label key={key} style={{ fontSize: '11px', color: 'var(--text3)' }}>
                      {label}
                      <input value={examEditor[key]} disabled={examEditor.mode === 'view' || examEditor.saving}
                        onChange={event => setExamEditor(current => current ? { ...current, [key]: event.target.value } : current)}
                        style={{ display: 'block', width: '100%', marginTop: '4px', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', boxSizing: 'border-box' }} />
                    </label>
                  ))}
                </div>
                <label style={{ fontSize: '11px', color: 'var(--text3)' }}>
                  PDF’den çıkarılan / düzenlenebilir metin
                  <textarea value={examEditor.raw_text} disabled={examEditor.mode === 'view' || examEditor.saving}
                    onChange={event => setExamEditor(current => current ? { ...current, raw_text: event.target.value } : current)}
                    rows={16} spellCheck={false}
                    style={{ display: 'block', width: '100%', marginTop: '4px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'monospace', fontSize: '12px', lineHeight: 1.5 }} />
                </label>
                <div style={{ fontSize: '11px', color: 'var(--text3)' }}>{examEditor.raw_text.length.toLocaleString('tr-TR')} karakter · Kaynak: {examEditor.source_type === 'teacher' ? 'Öğretmen imzalı' : examEditor.source_type === 'ai' ? 'AI kitapçığı' : 'Anonim'}</div>
              </>
            )}
            {examEditor.error && <div style={{ color: 'var(--red)', fontSize: '12px' }}>{examEditor.error}</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              {examEditor.mode === 'view' && !examEditor.loading && <button className="btn btn-sm" onClick={() => setExamEditor(current => current ? { ...current, mode: 'edit', error: '' } : current)}>Düzeltmeyi aç</button>}
              {examEditor.mode === 'edit' && <button className="btn btn-sm" onClick={() => void saveExamResource()} disabled={examEditor.loading || examEditor.saving || !examEditor.raw_text.trim()}>{examEditor.saving ? 'Kaydediliyor…' : 'Kaydet ve aramayı yenile'}</button>}
              <button className="btn btn-sm" onClick={() => setExamEditor(null)} disabled={examEditor.saving}>Kapat</button>
            </div>
          </div>
        </div>
      )}
      {deletePreview && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
          <div className="card" style={{ maxWidth: '640px', width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontWeight: 700, fontSize: '14px', color: '#dc2626', marginBottom: '4px' }}>
              🗑️ Silmeden önce tam içeriği kontrol et
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '10px' }}>
              &quot;{deletePreview.title}&quot; {deletePreview.kind === 'exam' ? '(sınav kitapçığı, tüm chunk\'ları dahil)' : '(kaynak, tüm chunk\'ları dahil)'} kalıcı olarak silinecek. Bu işlem geri alınamaz.
            </div>
            <div style={{
              flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: '10px', padding: '12px', fontSize: '12px', lineHeight: 1.6,
              whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'var(--text)', marginBottom: '14px', minHeight: '120px',
            }}>
              {deletePreview.loading ? 'Yükleniyor...' : deletePreview.content}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                disabled={deletePreview.loading || deleteConfirming}
                onClick={async () => {
                  setDeleteConfirming(true)
                  try {
                    const endpoint = deletePreview.kind === 'meb' ? '/api/admin/meb-upload' : '/api/admin/exam-upload'
                    const res = await fetch(endpoint, {
                      method: 'DELETE',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: deletePreview.id, confirmed: true }),
                    })
                    if (res.ok) {
                      if (deletePreview.kind === 'meb') setMebResources(prev => prev.filter((x) => x.id !== deletePreview.id))
                      else setExamList(prev => prev.filter((x) => x.id !== deletePreview.id))
                      setDeletePreview(null)
                    } else {
                      const data = await res.json().catch(() => ({}))
                      alert('Silme başarısız: ' + (data.error || res.status))
                    }
                  } catch (e) {
                    alert('Silme başarısız: ' + e.message)
                  } finally {
                    setDeleteConfirming(false)
                  }
                }}
                style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: deletePreview.loading || deleteConfirming ? 'var(--bg2)' : '#dc2626', color: deletePreview.loading || deleteConfirming ? 'var(--text3)' : '#fff', fontWeight: 700, fontSize: '13px', cursor: deletePreview.loading || deleteConfirming ? 'default' : 'pointer', fontFamily: 'var(--font-sans)' }}>
                {deleteConfirming ? 'Siliniyor...' : '✅ İçeriği gördüm, kalıcı olarak sil'}
              </button>
              <button onClick={() => setDeletePreview(null)} disabled={deleteConfirming}
                style={{ padding: '10px 18px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontWeight: 600, fontSize: '13px', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
                İptal
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </main>
  )
}
