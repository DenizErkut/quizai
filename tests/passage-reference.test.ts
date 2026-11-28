import test from 'node:test'
import assert from 'node:assert/strict'
import { stemReferencesPassage, shouldShowPassage } from '../lib/passage-reference'

test('metne atıf yapan sorularda kaynak metin gösterilir', () => {
  for (const q of [
    'Metinde geçen "dengeli beslenme" ifadesi neyi kastetmektedir?',
    'Yukarıdaki parçaya göre yazarın amacı nedir?',
    'Bu paragrafta anlatılmak istenen nedir?',
    'Parçadan çıkarılabilecek sonuç hangisidir?',
    'Metne göre hangisi söylenemez?',
    'Verilen metindeki ana düşünce nedir?',
    'Şiirde geçen "yalnızlık" imgesi neyi anlatır?',
    'Kaynağa göre aşağıdakilerden hangisi doğrudur?',
    'Yazara göre başarının sırrı nedir?',
  ]) assert.equal(stemReferencesPassage(q), true, q)
})

test('genel bilgi sorularında kaynak metin gizlenir', () => {
  for (const q of [
    'Bir öğrenci hazırlıksız konuşma yaparken hangi beceriyi kullanmalıdır?',
    'Hangi metin türü gerçek olayları anlatır?',
    'Kuvvetin birimi aşağıdakilerden hangisidir?',
    '12 ile 18 sayılarının en büyük ortak böleni kaçtır?',
    '',
  ]) assert.equal(stemReferencesPassage(q), false, q)
})

test('dosya kaynaklı pasaj her zaman, MEB pasajı yalnızca atıf varsa gösterilir', () => {
  const generic = 'Bir öğrenci hazırlıksız konuşma yaparken hangi beceriyi kullanmalıdır?'
  assert.equal(shouldShowPassage({ q: generic, passage: 'uzun metin', passageKind: 'meb' }), false)
  assert.equal(shouldShowPassage({ q: generic, passage: 'uzun metin' }), false)
  assert.equal(shouldShowPassage({ q: generic, passage: 'dosya metni', passageKind: 'file' }), true)
  assert.equal(shouldShowPassage({ q: 'Metinde geçen ifade neyi kastediyor?', passage: 'uzun metin', passageKind: 'meb' }), true)
  assert.equal(shouldShowPassage({ q: 'Metinde ne anlatılır?', passage: '' }), false)
})
