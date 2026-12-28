import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeNumberOf, normalizeParsedQuestions, summarizeResults, validateQuestions, validateSlot } from '../lib/written-exam'

const q = (over: Record<string, unknown> = {}) => ({
  question: 'Bileşke kuvveti bulunuz.', maxPoints: 8,
  rubric: [{ criterion: 'a) Doğu toplamı', maxPoints: 4, description: '18+7=25 N' }, { criterion: 'b) Bileşke', maxPoints: 4, description: '25-11=14 N' }], ...over,
})

test('validateSlot accepts valid slots and rejects bad ones', () => {
  assert.deepEqual(validateSlot({ gradeNumber: '6. sınıf', subject: ' Fen Bilimleri ', term: 1, examNumber: 2 }), { ok: true, value: { gradeNumber: 6, subject: 'Fen Bilimleri', term: 1, examNumber: 2 } })
  assert.equal(validateSlot({ gradeNumber: 13, subject: 'Fen', term: 1, examNumber: 1 }).ok, false)
  assert.equal(validateSlot({ gradeNumber: 6, subject: 'Fen', term: 3, examNumber: 1 }).ok, false)
  assert.equal(validateSlot({ gradeNumber: 6, subject: 'Fen', term: 1, examNumber: 5 }).ok, false)
})

test('gradeNumberOf', () => {
  assert.equal(gradeNumberOf('6. Sınıf'), 6)
  assert.equal(gradeNumberOf(8), 8)
  assert.equal(gradeNumberOf('x'), null)
})

test('validateQuestions requires rubric total to equal question points', () => {
  const good = validateQuestions([q(), q({ maxPoints: 4, rubric: [{ criterion: 'x', maxPoints: 4, description: '' }] })])
  assert.equal(good.ok && good.totalPoints, 12)
  const bad = validateQuestions([q({ maxPoints: 10 })])
  assert.equal(bad.ok, false)
  assert.equal(validateQuestions([]).ok, false)
  assert.equal(validateQuestions([q({ question: '' })]).ok, false)
  assert.equal(validateQuestions([q({ rubric: [] })]).ok, false)
})

test('normalizeParsedQuestions reports mismatches as warnings instead of throwing', () => {
  const { questions, warnings } = normalizeParsedQuestions([q({ maxPoints: 10 }), { question: 'x', rubric: [] }])
  assert.equal(questions.length, 2)
  assert.equal(warnings.length, 2)
  assert.deepEqual(normalizeParsedQuestions(null).questions, [])
})

test('summarizeResults treats unanswered as zero and caps at max', () => {
  const s = summarizeResults([{ questionId: 'a', maxPoints: 8, earned: 6 }, { questionId: 'b', maxPoints: 8, earned: null }, { questionId: 'c', maxPoints: 4, earned: 9 }])
  assert.deepEqual(s, { totalEarned: 10, totalPossible: 20, answered: 2, percent: 50 })
})

import { splitTextBlocks } from '../lib/written-exam'

test('splitTextBlocks turns pipe-separated lines into a table', () => {
  const blocks = splitTextBlocks('Giriş cümlesi.\nKart | Gezegen | Halka\nK | Venüs | Yok\nL | Satürn | Var\nSon cümle.')
  assert.equal(blocks.length, 3)
  assert.deepEqual(blocks[1], { type: 'table', rows: [['Kart', 'Gezegen', 'Halka'], ['K', 'Venüs', 'Yok'], ['L', 'Satürn', 'Var']] })
  assert.deepEqual(blocks[0], { type: 'text', text: 'Giriş cümlesi.' })
})

test('splitTextBlocks leaves a single pipe line and plain text untouched', () => {
  assert.deepEqual(splitTextBlocks('a | b'), [{ type: 'text', text: 'a | b' }])
  assert.deepEqual(splitTextBlocks('düz metin'), [{ type: 'text', text: 'düz metin' }])
})

import { answerLinesFor, richPrintHtml, writtenExamStudentSheetHtml, writtenSheetCode } from '../lib/written-exam-print'

test('print helpers: table html, lines and code', () => {
  assert.match(richPrintHtml('Kart | Gezegen\nK | Venüs'), /<table class="wy-table">/)
  assert.equal(answerLinesFor(1), 5)
  assert.equal(answerLinesFor(100), 14)
  assert.equal(writtenSheetCode('1234abcd-0000-4000-8000-000000000000'), '1234ABCD')
  const html = writtenExamStudentSheetHtml([{ position: 1, title: '', scenario: '', question: 'Soru metni', maxPoints: 8 }], { code: 'ABCD1234', meta: '6. sınıf Fen' })
  assert.match(html, /Soru 1/)
  assert.match(html, /ABCD1234/)
})

test('yazılı öğrenci kâğıdı: PDF şekli (PNG) ve SVG şekli soru metninden önce basılır; şekilsiz soruda <img> yok', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo='
  const withPng = writtenExamStudentSheetHtml([{ position: 4, title: '', scenario: 'Bağlam', question: 'Soru metni', maxPoints: 14, figureImage: png }], { code: 'X', meta: 'm' })
  assert.match(withPng, /<img [^>]*src="data:image\/png;base64,iVBORw0KGgo="/)
  assert.ok(withPng.indexOf('<img') < withPng.indexOf('Soru metni'))
  const withSvg = writtenExamStudentSheetHtml([{ position: 1, title: '', scenario: '', question: 'S', maxPoints: 5, figureSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }], { code: 'X', meta: 'm' })
  assert.match(withSvg, /<img [^>]*src="data:image\/svg\+xml/)
  const none = writtenExamStudentSheetHtml([{ position: 1, title: '', scenario: '', question: 'S', maxPoints: 5 }], { code: 'X', meta: 'm' })
  assert.doesNotMatch(none, /<img/)
  // script içeren data URL kabul edilmez
  const bad = writtenExamStudentSheetHtml([{ position: 1, title: '', scenario: '', question: 'S', maxPoints: 5, figureImage: 'javascript:alert(1)' }], { code: 'X', meta: 'm' })
  assert.doesNotMatch(bad, /<img/)
})

import { stripMissingFigureNote } from '../lib/written-exam'

test('stripMissingFigureNote eksik görsel notunu temizler', () => {
  assert.equal(stripMissingFigureNote('Tabloya bakın. (Görsel metinde yer almamaktadır; şekil PDF\'te) Soru'), 'Tabloya bakın. Soru')
  assert.equal(stripMissingFigureNote('Normal metin'), 'Normal metin')
})

test('validateQuestions geçerli PNG şeklini korur, geçersizi atar', () => {
  const base = { title: 'S', question: 'Soru metni', maxPoints: 5, rubric: [{ criterion: 'a)', maxPoints: 5, description: 'd' }] }
  const good = validateQuestions([{ ...base, figureImage: 'data:image/png;base64,AAAA' }])
  assert.ok(good.ok && good.questions[0].figureImage?.startsWith('data:image/png'))
  const bad = validateQuestions([{ ...base, figureImage: 'javascript:alert(1)' }])
  assert.ok(bad.ok && !bad.questions[0].figureImage)
})

import { questionPrintHtml } from '../lib/learning-print'
import { printFigure } from '../lib/open-ended-print'

test('yazdırma yolları şekli korur: test kitapçığı (svg), açık uçlu (PNG/SVG)', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,AAAA"/></svg>'
  assert.match(questionPrintHtml([{ q: 'Şekle göre?', opts: ['A', 'B'], svg }]), /<img alt="Soru görseli" src="data:image\/svg\+xml/)
  assert.doesNotMatch(questionPrintHtml([{ q: 'Şekilsiz', opts: ['A', 'B'] }]), /alt="Soru görseli"/)
  assert.match(printFigure({ figureImage: 'data:image/jpeg;base64,/9j/' }), /<img/)
  assert.match(printFigure({ figureSvg: svg }), /<img/)
  assert.equal(printFigure({}), '')
})

import { attachWrittenQrs, parseWrittenQr, writtenQrPayload } from '../lib/written-exam-print'
import { documentCode, hasPerPageQr } from '../lib/learning-print'

test('yazılı QR: yük biçimi gidiş-dönüş, her soru ayrı sayfada ve kendi QR\'ı ile basılır', async () => {
  const setId = '1d9b3b33-0000-4000-8000-000000000000'
  assert.deepEqual(parseWrittenQr(writtenQrPayload(setId, 3, 'T')), { setId, position: 3, kind: 'T', studentId: null })
  const studentId = 'aaaaaaaa-1111-4222-8333-444444444444'
  assert.deepEqual(parseWrittenQr(writtenQrPayload(setId, 2, 'S', studentId)), { setId, position: 2, kind: 'S', studentId })
  assert.equal(parseWrittenQr(`PRATIUM-WY:${setId}:2:S:not-a-uuid`), null)
  const sheet = writtenExamStudentSheetHtml([{ position: 1, title: '', scenario: '', question: 'Q', maxPoints: 5 }], { code: 'X', meta: 'm', studentName: 'Ayşe Yılmaz' })
  assert.match(sheet, /Ad Soyad: <strong>Ayşe Yılmaz<\/strong>/)
  assert.equal(parseWrittenQr('PRATIUM-OE:x'), null)
  const qs = await attachWrittenQrs([{ position: 1, title: '', scenario: '', question: 'A', maxPoints: 5 }, { position: 2, title: '', scenario: '', question: 'B', maxPoints: 5 }], setId)
  assert.notEqual(qs[0].qrDataUrl, qs[1].qrDataUrl)
  const html = writtenExamStudentSheetHtml(qs, { code: 'X', meta: 'm' })
  assert.equal((html.match(/class="wy-qr"/g) || []).length, 2)
  assert.equal((html.match(/<section class="wy-question">/g) || []).length, 2)
  assert.equal(hasPerPageQr(html), true)
})

test('belge QR kodu deterministik; sayfaya özel QR taşıyan dökümde yinelenen başlık eklenmez', () => {
  assert.equal(documentCode('Test', 'a'), documentCode('Test', 'a'))
  assert.notEqual(documentCode('Test', 'a'), documentCode('Test', 'b'))
  assert.match(documentCode('Test', 'a'), /^[0-9A-F]{8}$/)
  assert.equal(hasPerPageQr('<p>düz</p>'), false)
})

import { answerKeyHtml, fillQuestionPageQrs, parseQuestionPageQr, questionPageQrPayload } from '../lib/learning-print'

test('test kitapçığı: her soru kendi sayfa bölümünde ve sayfaya özel QR yer tutucusu ile gelir; QR yükü gidiş-dönüş', async () => {
  const qs = [{ q: 'S1', opts: ['A', 'B'] }, { q: 'S2', opts: ['A', 'B'] }, { q: 'S3', opts: ['A', 'B'] }]
  const html = questionPrintHtml(qs) + answerKeyHtml(qs.map(q => ({ ...q, ans: 0 })))
  assert.equal((html.match(/class="print-question print-qpage"/g) || []).length, 3)
  assert.equal(hasPerPageQr(html), true)
  const filled = await fillQuestionPageQrs('Başlık', 'Alt', html)
  assert.equal((filled.match(/<img class="qp-qr" alt="QR" src="data:image\/png;base64,/g) || []).length, 4)   // 3 soru + anahtar
  assert.doesNotMatch(filled, /data-qn=/)
  const code = documentCode('Başlık', 'Alt')
  assert.deepEqual(parseQuestionPageQr(questionPageQrPayload(code, 2)), { code, page: '2' })
  assert.deepEqual(parseQuestionPageQr(questionPageQrPayload(code, 'K')), { code, page: 'K' })
  assert.equal(parseQuestionPageQr('PRATIUM-WY:x'), null)
})
