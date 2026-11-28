// "Kaynak Metin" kutusu yalnızca soru gerçekten bir metne/parçaya atıf yapıyorsa gösterilir
// ("Metinde geçen ... ifadesi neyi kastediyor?", "Yukarıdaki parçaya göre ..."). Genel bilgi sorularında kutu gizlenir.

const NOUN = '(?:metin|parça|paragraf|pasaj|yazı|şiir|dizeler?|dörtlük)'
// "bu metin", "yukarıdaki parça", "verilen paragraf" ...
const DEIXIS = new RegExp(`(?:^|[^\\p{L}])(?:bu|yukarıdaki|verilen|okunan|okuduğun(?:uz)?|aşağıdaki)\\s+${NOUN}`, 'u')
// "metinde", "metne", "metnin", "parçadan", "paragrafta", "yazıdaki", "şiirde", "dizelerde" ...
const CASED = new RegExp(`(?:^|[^\\p{L}])(?:metn(?:e|i|in|ine|inde|inden)|${NOUN}(?:te|ta|de|da|ten|tan|den|dan|ye|ya|e|a|deki|daki|teki|taki|nin|nın|nun|nün))(?![\\p{L}])`, 'u')
// "kaynağa göre", "kaynakta", "yazara göre", "şaire göre"
const SOURCE_OR_AUTHOR = /(?:^|[^\p{L}])(?:kaynağa|kaynağın|kaynakta|kaynaktan|kaynak\s+metin|yazar\p{L}*|şair\p{L}*)(?![\p{L}])/u

export function stemReferencesPassage(stem: string | null | undefined): boolean {
  const text = String(stem || '').toLocaleLowerCase('tr')
  if (!text) return false
  return DEIXIS.test(text) || CASED.test(text) || SOURCE_OR_AUTHOR.test(text) || /(?:^|[^\p{L}])yukarıdaki(?![\p{L}])/u.test(text)
}

/** Öğrencinin yüklediği dosyadan gelen pasaj her zaman gösterilir; MEB kaynaklı pasaj yalnızca soru ona atıf yapıyorsa. */
export function shouldShowPassage(question: { q?: string | null; passage?: string | null; passageKind?: string | null }): boolean {
  if (!question.passage) return false
  if (question.passageKind === 'file') return true
  return stemReferencesPassage(question.q)
}
