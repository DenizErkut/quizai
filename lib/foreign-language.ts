const FOREIGN_LANGUAGE_SUBJECTS = new Set([
  'ingilizce', 'almanca', 'fransızca', 'fransizca', 'ispanyolca',
  'arapça', 'arapca', 'rusça', 'rusca', 'italyanca', 'çince', 'cince',
  'japonca', 'korece',
])

/**
 * Yabancı dil dersi mi? Bu derslerde soru/cevap hedef dilde olmalıdır.
 * .toLowerCase() (locale'siz) KULLANMA: 'İ'.toLowerCase() -> 'i̇' (2 kod noktası)
 * üretir ve "İngilizce" hiç eşleşmez; bu yüzden toLocaleLowerCase('tr').
 */
export function isForeignLanguageSubject(subject?: string | null): boolean {
  return FOREIGN_LANGUAGE_SUBJECTS.has((subject || '').trim().toLocaleLowerCase('tr'))
}
