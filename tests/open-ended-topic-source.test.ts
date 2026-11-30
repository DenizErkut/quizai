import test from 'node:test'
import assert from 'node:assert/strict'
import { clampQuestionCount, normalizeKey, pickChunksForQuestions, splitSourceIntoChunks, validatePracticeItems } from '../lib/open-ended-topic-source'

const para = (n: number, len = 600) => `Paragraf ${n}. ` + 'Bilgi cümlesi. '.repeat(Math.ceil(len / 15))

test('soru adedi 1–10 aralığına sıkıştırılır', () => {
  assert.equal(clampQuestionCount(0), 1); assert.equal(clampQuestionCount(-3), 1); assert.equal(clampQuestionCount(99), 10)
  assert.equal(clampQuestionCount('4'), 4); assert.equal(clampQuestionCount('x'), 1); assert.equal(clampQuestionCount(3.9), 3)
})

test('ders/konu eşleştirmesi büyük-küçük harf ve boşluktan bağımsızdır (Türkçe İ/ı)', () => {
  assert.equal(normalizeKey('  Işığın   Kırılması '), normalizeKey('ışığın kırılması'))
  assert.equal(normalizeKey('İNGİLİZCE'), normalizeKey('ingilizce'))
})

test('metin paragraf sınırlarında parçalanır; kısa parçalar birleşir; hiçbir içerik kaybolmaz', () => {
  const text = [para(1), para(2), para(3), 'Kısa not.', para(4), para(5)].join('\n\n')
  const chunks = splitSourceIntoChunks(text, 1800)
  assert.ok(chunks.length >= 2 && chunks.length <= 5)
  assert.ok(chunks.every(c => c.length >= 400 || chunks.length === 1))
  const joined = chunks.join(' ')
  for (const marker of ['Paragraf 1.', 'Paragraf 3.', 'Kısa not.', 'Paragraf 5.']) assert.ok(joined.includes(marker), marker)
})

test('tek devasa paragraf makul parçalara bölünür', () => {
  const chunks = splitSourceIntoChunks('Cümle bir. '.repeat(1000), 1800)
  assert.ok(chunks.length >= 4)
  assert.ok(chunks.every(c => c.length < 1800 * 1.7))
})

test('her soru için farklı parça seçilir; parça azsa döngüyle tekrar kullanılır; aynı seed aynı sonucu verir', () => {
  const chunks = ['a', 'b', 'c', 'd', 'e']
  const picked = pickChunksForQuestions(chunks, 5, 7)
  assert.equal(new Set(picked).size, 5)
  assert.deepEqual(pickChunksForQuestions(chunks, 5, 7), picked)
  assert.equal(pickChunksForQuestions(['x', 'y'], 5, 3).length, 5)
  assert.deepEqual(pickChunksForQuestions([], 3), [])
})

test('AI çıktısı doğrulanır: eksik/çok kısa/rubriksiz öğeler elenir, rubrik 100 puana normalize edilir, adet sınırlanır', () => {
  const good = { scenario: 'Ali okulda ışığın bir cisme çarpıp yön değiştirmesini gözlemledi.', question: 'Ali neyi gözlemlemiş olabilir? Açıkla.', rubric: [{ criterion: 'Kavram', maxPoints: 3, description: 'Yansımayı söyler.' }, { criterion: 'Açıklama', maxPoints: 1, description: 'Nedenini belirtir.' }] }
  const items = validatePracticeItems([good, { scenario: 'kısa', question: 'x', rubric: [] }, { ...good, rubric: [{ criterion: 'Tek', maxPoints: 100 }] }, null, 'x', good], 2)
  assert.equal(items.length, 2)
  assert.equal(items[0].rubric.reduce((s, r) => s + r.maxPoints, 0), 100)
  assert.deepEqual(validatePracticeItems('bozuk', 5), [])
  assert.equal(validatePracticeItems([good, good, good], 2).length, 2)
})

import { figureRequirement } from '../lib/open-ended-topic-source'

test('serbest çalışma: şekil zorunluluğu ve şekil doğrulaması', () => {
  assert.equal(figureRequirement('Matematik', 'Geometrik Şekiller'), 'required')
  assert.equal(figureRequirement('Coğrafya', ''), 'required')
  assert.equal(figureRequirement('Türkçe', 'Okuma'), 'optional')
  const items = validatePracticeItems([{
    scenario: 'AB=AC olan ikizkenar ABC üçgeninde BC=10 cm dir.', question: 'BT uzunluğunu bulunuz.',
    figureSvg: '<svg viewBox="0 0 10 10" onload="x()"><script>1</script><line x1="0" y1="0" x2="5" y2="5" stroke="#222"/></svg>',
    rubric: [{ criterion: 'Yöntem', maxPoints: 50, description: 'a' }, { criterion: 'Sonuç', maxPoints: 50, description: 'b' }],
  }], 5)
  assert.ok(items[0].figureSvg?.includes('<line'))
  assert.ok(!items[0].figureSvg?.includes('script'))
})
