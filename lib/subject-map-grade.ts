// lib/subject-map-grade.ts
import { SUBJECT_MAP } from './subject-map'

// Açık Uçlu Sorular (AUS) için SINIF BAZINDA (1-12, genel "seviye" değil)
// ders/konu haritası. lib/subject-map.ts'teki SUBJECT_MAP kasıtlı olarak
// DEĞİŞTİRİLMEDİ (quiz/generate-quiz/raporlarda hâlâ kullanılıyor, oraya
// dokunmak başka özellikleri bozabilirdi) — bu, sadece AUS'a özel, daha
// ince taneli (sınıf bazlı) bir kaynak.
//
// Amaç: 7. sınıf bir öğrencinin karşısına "Kimya" (lise dersi) ya da
// 8. sınıfa özel konular (ör. "Madde ve Endüstri", "T.C. İnkılap Tarihi")
// çıkmasın — sadece kendi sınıfının gerçek müfredatındaki ders ve alt
// başlıklar gelsin.
//
// NOT: Konu başlıkları MEB-2026-2027 doğrulanmış müfredat kataloğundaki (learning_objective_catalog)
// ünite adlarıyla birebir aynıdır. Katalogda karşılığı olmayan dersler (aşağıdaki listede) eski
// elle hazırlanmış konularını korur.

export const SUBJECT_MAP_BY_GRADE: Record<string, Record<string, string[]>> = {
  '1': {
    'Matematik': ['İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)', 'Sayılar ve Nicelikler (3)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Hayat Bilgisi': ['Ailem ve Toplum', 'Ben ve Okulum', 'Bilim, Teknoloji ve Sanat', 'Doğa ve Çevre', 'Sağlığım ve Güvenliğim', 'Yaşadığım Yer ve Ülkem'],
  },
  '2': {
    'Matematik': ['İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Hayat Bilgisi': ['Ailem ve Toplum', 'Ben ve Okulum', 'Bilim, Teknoloji ve Sanat', 'Doğa ve Çevre', 'Sağlığım ve Güvenliğim', 'Yaşadığım Yer ve Ülkem'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Homes & Houses & Neighbourhoods', 'Life in the City & the World', 'Personal Life', 'School Life'],
  },
  '3': {
    'Matematik': ['İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Hayat Bilgisi': ['Ailem ve Toplum', 'Ben ve Okulum', 'Bilim, Teknoloji ve Sanat', 'Doğa ve Çevre', 'Sağlığım ve Güvenliğim', 'Yaşadığım Yer ve Ülkem'],
    'Fen Bilimleri': ['Bilimsel Keşif Yolculuğu', 'Canlılar Dünyasına Yolculuk', 'Canlıların Yaşam Alanlarına Yolculuk', 'Hareketi Keşfediyorum', 'Maddeyi Tanıyalım, Karıştırıp Ayıralım', 'Toprağı Tanıyorum, Tarımı Keşfediyorum', 'Yaşamımızı Kolaylaştıran Elektrik', 'Yer Bilimciler İş Başında'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Homes & Houses & The Neighbourhood', 'Life in the City & the World', 'Personal Life', 'School Life'],
  },
  '4': {
    'Matematik': ['İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Nesnelerin Geometrisi (3)', 'Olayların Olasılığı ve Veriye Dayalı Araştırma', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Fen Bilimleri': ['Bilime Yolculuk', 'Dünya\'mızı Keşfedelim', 'Elektrik Ve Enerji Kaynakları', 'Işığı Tanıyalım', 'Maddenin Değişimi', 'Mıknatısı Keşfediyorum', 'Sağlıklı Besleniyorum', 'Sürdürülebilir Yaşam Alanları'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Hayatımızdaki Ekonomi', 'Ortak Mirasımız', 'Teknoloji ve Sosyal Bilimler', 'Yaşayan Demokrasimiz'],
    'Din Kültürü ve Ahlak Bilgisi': ['Ahlaki Değerlerimiz', 'Allah Sevgisi', 'Günlük Hayat ve Din', 'Haklar ve Sorumluluklar', 'Peygamberlerin Sevgisi'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Homes & Houses & The Neighbourhood', 'Life in the City & the World', 'Personal Life', 'School Life'],
  },
  '5': {
    'Matematik': ['Geometrik Nicelikler', 'İstatistiksel Araştırma Süreci', 'Sayılar ve Nicelikler (1): Doğal Sayılar ve İşlemler', 'Sayılar ve Nicelikler (2): Kesirler'],
    'Fen Bilimleri': ['Canlıların Yapısına Yolculuk', 'Gökyüzündeki Komşularımız Ve Biz', 'Işığın Dünyası', 'Kuvveti Tanıyalım', 'Maddenin Doğası', 'Sürdürülebilir Yaşam Ve Geri Dönüşüm', 'Yaşamımızdaki Elektrik'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Hayatımızdaki Ekonomi', 'Ortak Mirasımız', 'Teknoloji ve Sosyal Bilimler', 'Yaşayan Demokrasimiz'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Life in Nature', 'Life in the Neighbourhood & City', 'Life in the Universe & Future', 'Life in the World', 'Personal Life', 'School Life'],
    'Din Kültürü ve Ahlak Bilgisi': ['Allah İnancı', 'Kur\'an-ı Kerim', 'Mimarimizde Dinî Motifler', 'Namaz', 'Peygamber Kıssaları'],
  },
  '6': {
    'Matematik': ['Geometrik Nicelikler', 'Geometrik Şekiller', 'İşlemlerle Cebirsel Düşünme ve Değişimler', 'İstatistiksel Araştırma Süreci', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Canlılarda Sistemler', 'Elektriğin İletimi Ve Direnç', 'Güneş Sistemi Ve Tutulmalar', 'Işığın Yansıması Ve Renkler', 'Kuvvetin Etkisinde Hareket', 'Maddenin Ayırt Edici Özellikleri', 'Sürdürülebilir Yaşam Ve Etkileşim'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Hayatımızdaki Ekonomi', 'Ortak Mirasımız', 'Teknoloji ve Sosyal Bilimler', 'Yaşayan Demokrasimiz'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Life in Nature & Global Problems', 'Life in the Neighbourhood & City', 'Life in the Universe & Future', 'Life in the World & Culture', 'Personal Life', 'School Life'],
    'Din Kültürü ve Ahlak Bilgisi': ['Ahlaki Davranışlar', 'Kültürümüzdeki Dinî Motifler', 'Peygamber ve İlahi Kitap İnancı', 'Peygamberliğinden Önce Hz. Muhammed', 'Ramazan ve Oruç'],
  },
  '7': {
    'Matematik': ['Dönüşüm', 'Geometrik Nicelikler (1)', 'Geometrik Nicelikler (2)', 'Geometrik Şekiller', 'İşlemlerle Cebirsel Düşünme ve Değişimler', 'İstatistiksel Araştırma Süreci', 'Sayılar ve Nicelikler (1)', 'Sayılar ve Nicelikler (2)', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Uzay Çağı', 'Kuvvet Ve Enerjiyi Keşfedelim', 'Vücudumuzdaki Sistemler', 'Işığın Kırılması Ve Mercekler', 'Maddenin Doğasına Yolculuk', 'Elektriklenme', 'Sürdürülebilir Yaşam Ve Enerji'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Hayatımızdaki Ekonomi', 'Ortak Mirasımız', 'Teknoloji ve Sosyal Bilimler', 'Yaşayan Demokrasimiz'],
    'İngilizce': ['Classroom Life & Learning', 'Family Life & Home', 'Life in Nature', 'Life in the Neighbourhood & City and Social Life', 'Life in the Universe & Future', 'Life in the World & Culture', 'Personal Life & Well-Being', 'School Life & Education'],
    'Din Kültürü ve Ahlak Bilgisi': ['Hac, Umre ve Kurban', 'İslam Düşüncesinde Yorumlar', 'Melek ve Ahiret İnancı', 'Peygamber Olarak Hz. Muhammed', 'Yaşayan Dünya Dinleri'],
  },
  '8': {
    'Matematik': ['Cebirsel Düşünme ve Değişimler', 'Dönüşüm', 'Geometrik Nicelikler', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci', 'Sayılar ve Nicelikler', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Yaşamın Gizemi', 'Mevsimler Ve İklim', 'Yaşamı Kolaylaştıran Kuvvet', 'Elektriğin Yolculuğu', 'Sesin Dünyası', 'Periyodik Tablo Ve Maddenin Etkileşimi', 'Sürdürülebilir Yaşam Ve Madde Döngüleri'],
    'Türkçe': ['Dinleme/İzleme', 'Konuşma', 'Okuma', 'Yazma'],
    'T.C. İnkılap Tarihi ve Atatürkçülük': ['Mustafa Kemal’in Hayatı', 'Birinci Dünya Savaşı', 'Millî Mücadele', 'Türkiye Cumhuriyeti’nin Kuruluşu ve İnkılaplar'],
    'İngilizce': ['Classroom Life & Learning', 'Family Life & Home', 'Life in Nature & Global Problems', 'Life in the Neighbourhood & City & Social Life', 'Life in the Universe & Future', 'Life in the World and Culture', 'Personal Life & Well-Being', 'School Life & Education'],
    'Din Kültürü ve Ahlak Bilgisi': ['Din ve Sosyal Hayat', 'Kader İnancı', 'Kur\'an ve İnsan', 'Müslümanların Bilim ve Kültüre Katkısı', 'Zekât ve Sadaka'],
  },
  '9': {
    'Matematik': ['Sayılar', 'Nicelikler Ve Değişimler', 'Geometrik Şekiller', 'Eşlik Ve Benzerlik', 'Veriden Olasılığa', 'İstatistiksel Araştırma Süreci', 'Algoritma Ve Bilişim'],
    'Fizik': ['Fizik Bilimi Ve Kariyer Keşfi', 'Kuvvet Ve Hareket', 'Akışkanlar', 'Enerji'],
    'Kimya': ['Çeşitlilik', 'Etkileşim', 'Sürdürülebilirlik'],
    'Biyoloji': ['Yaşam', 'Organizasyon'],
    'Türk Dili ve Edebiyatı': ['1. Tema: Sözün İnceliği', '2. Tema: Anlam Arayışı', '3. Tema: Anlamın Yapı Taşları', '4. Tema: Dilin Zenginliği'],
    'Tarih': ['Geçmişin İnşa Sürecinde Tarih', 'Eski Çağ Medeniyetleri', 'Orta Çağ Medeniyetleri'],
    'Coğrafya': ['Afetler Ve Sürdürülebilir Çevre', 'Beşerî Sistemler Ve Süreçler', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar', 'Coğrafyanın Doğası', 'Doğal Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Mekânsal Bilgi Teknolojileri'],
    'İngilizce': ['Theme 1: School Life', 'Theme 2: Classroom Life', 'Theme 3: Personal Life: Physical Appearance & Personality', 'Theme 4: Family Life', 'Theme 5: Life In The House & Neighbourhood', 'Theme 6: Life In The City & Country', 'Theme 7: Life In The World & Nature', 'Theme 8: Life In The Universe & Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['1. Ünite: Allah-İnsan İlişkisi', '2. Ünite: İslam’da İnanç Esasları', '3. Ünite: İslam’da İbadetler', '4. Ünite: İslam’da Ahlak İlkeleri', '5. Ünite: Kur’an’a Göre Hz. Muhammed'],
  },
  '10': {
    'Matematik': ['Sayılar', 'Nicelikler Ve Değişimler', 'Geometrik Şekiller', 'Analitik İnceleme', 'Veriden Olasılığa', 'İstatistiksel Araştırma Süreci', 'Sayma, Algoritma Ve Bilişim'],
    'Fizik': ['Kuvvet Ve Hareket', 'Enerji', 'Elektrik', 'Dalgalar'],
    'Kimya': ['Çeşitlilik', 'Etkileşim', 'Sürdürülebilirlik'],
    'Biyoloji': ['Enerji', 'Ekoloji'],
    'Türk Dili ve Edebiyatı': ['1. Tema: Sözün Ezgisi', '2. Tema: Kelimelerin Ritmi', '3. Tema: Dünden Bugüne', '4. Tema: Nesillerin Mirası'],
    'Tarih': ['Türkistan\'dan Türkiye\'ye (1040-1299)', 'Beylikten Devlete Osmanlı (1299-1453)', 'Cihan Devleti Osmanlı (1453-1683)'],
    'Coğrafya': ['Afetler Ve Sürdürülebilir Çevre', 'Beşerî Sistemler Ve Süreçler', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar', 'Coğrafyanın Doğası', 'Doğal Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Mekânsal Bilgi Teknolojileri'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood, City & Social Life', 'Theme 6: Life In The World & Culture', 'Theme 7: Life In Nature & Global Problems', 'Theme 8: Life In The Universe & The Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['1. Ünite: İslam’da Varlık Ve Bilgi', '2. Ünite: Allah’ı Tanımak', '3. Ünite: İslam’ın Evrensel Mesajları', '4. Ünite: Din, Çevre Ve Teknoloji', '5. Ünite: İslam Düşüncesinde İtikadi-Siyasi Ve Fıkhi Yorumlar'],
    'Felsefe': ['Felsefenin Doğası', 'Felsefe, Mantık ve Argümantasyon', 'Bilgi Felsefesi', 'Varlık Felsefesi', 'Ahlak Felsefesi', 'Din Felsefesi', 'Siyaset Felsefesi', 'Bilim Felsefesi', 'Estetik ve Sanat Felsefesi'],
  },
  '11': {
    'Matematik': ['Nicelikler Ve Değişimler (1)', 'Nicelikler Ve Değişimler (2)', 'Nicelikler Ve Değişimler (3)', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci'],
    'Fizik': ['Kuvvet Ve Hareket', 'Elektrik Ve Manyetizma', 'Optik'],
    'Kimya': ['Çeşitlilik', 'Etkileşim', 'Sürdürülebilirlik'],
    'Biyoloji': ['Homeostazi', 'Tepki'],
    'Türk Dili ve Edebiyatı': ['1. Tema: Bir Diyeceğim Var!', '2. Tema: Kültür Yolculuğu', '3. Tema: Yaşamın İzinde', '4. Tema: Hayatın Aynası'],
    'Tarih': ['Değişen Dünyada Osmanlı Devleti (1683-1789)', 'Dönüşüm Sürecinde Osmanlı (1789-1908)', 'Savaşlar Sarmalında Osmanlı (1908-1918)'],
    'Coğrafya': ['Afetler Ve Sürdürülebilir Çevre', 'Beşerî Sistemler Ve Süreçler', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar', 'Coğrafyanın Doğası', 'Doğal Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Mekânsal Bilgi Teknolojileri'],
    'Felsefe': ['Hayatın Anlamı', 'Akıl ve İnanç', 'Edebiyat ve Felsefe', 'Hukuk ve Felsefe', 'Teknoloji ve Hayat', 'Çevre Sorunları ve Felsefe'],
    'Din Kültürü ve Ahlak Bilgisi': ['1. Ünite: Kader, İrade Ve Sorumluluk', '2. Ünite: Din, Felsefe, Bilim Ve Sanat', '3. Ünite: İslam Medeniyeti Ve Gönül Coğrafyamız', '4. Ünite: İnançla İlgili Meseleler', '5. Ünite: Yahudilik Ve Hristiyanlık'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood, City & Social Life', 'Theme 6: Life In The World & Culture', 'Theme 7: Life In Nature & Global Problems', 'Theme 8: Life In The Universe & Future'],
    'Sosyoloji': ['Sosyolojinin Doğuşu', 'Kültür ve Toplumsal Yapı', 'Toplumsal Kurumlar', 'Türkiye’de Modernleşme ve Sosyoloji', 'Güncel Sosyolojik Meseleler'],
    'Temel Matematik': ['Nicelikler ve Değişimler', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci'],
  },
  '12': {
    'Matematik': ['Nicelikler Ve Değişimler (1)', 'Nicelikler Ve Değişimler (2)', 'Değişimin Matematiği (1)', 'Değişimin Matematiği (2)', 'Değişimin Matematiği (3)', 'Geometrik Şekiller', 'Geometrik Cisimler', 'Hazır Veriler Üzerinde Çalışma'],
    'Fizik': ['Kuvvet Ve Hareket', 'Enerji', 'Dalgalar', 'Madde Ve Doğası'],
    'Kimya': ['Çeşitlilik', 'Etkileşim', 'Sürdürülebilirlik'],
    'Biyoloji': ['Gen', 'Üreme'],
    'Türk Dili ve Edebiyatı': ['1. Tema: Benim Yolculuğum', '2. Tema: Toplumun Ahengi', '3. Tema: Hayatın Dengesi', '4. Tema: Hayalimdeki Yarın'],
    'T.C. İnkılap Tarihi ve Atatürkçülük': ['Modern Türk Devletinin Doğuşu', 'Türk İnkılabı ve Atatürkçülük', 'II. Dünya Savaşı’ndan Küreselleşme Sürecine Türkiye'],
    'Coğrafya': ['Afetler Ve Sürdürülebilir Çevre', 'Beşerî Sistemler Ve Süreçler', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar', 'Coğrafyanın Doğası', 'Doğal Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Mekânsal Bilgi Teknolojileri'],
    'Felsefe': ['Ahlak felsefesi (etik)', 'Siyaset felsefesi', 'Estetik', 'Çağdaş felsefe'],
    'Din Kültürü ve Ahlak Bilgisi': ['1. Ünite: Kur’an-ı Kerim', '2. Ünite: Din Ve Aile', '3. Ünite: Güncel Dinî Meseleler', '4. Ünite: İslam Düşüncesinde Tasavvufi Yorumlar', '5. Ünite: Hint Ve Çin Dinleri'],
    'İngilizce': ['Theme 1: School Life, Classroom Life & Education', 'Theme 2: Personal Life & Well-Being', 'Theme 3: Family Life & Home', 'Theme 4: City & Social Life', 'Theme 5: Life In The Cultural And Natural World', 'Theme 6: Life In The Universe & Future'],
    'Sosyoloji': ['Bilim Sosyolojisi', 'Örnek Sosyolojik Uygulamalar'],
    'Temel Matematik': ['Nicelikler ve Değişimler', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci'],
  },
}

// "ortaokul 7. sınıf", "7. Sınıf", "lise 10.sinif" gibi çeşitli yazımlardan
// sınıf NUMARASINI çıkarır. Bulamazsa null döner (fallback için).
//
// ÖNEMLİ: "universite 1. sinif" / "universite 2. sinif" gibi değerler de bu
// regex ile eşleşir (içlerinde "1. sinif" örüntüsü geçtiği için) — bu da bir
// üniversite 1. sınıf öğrencisinin yanlışlıkla İLKOKUL 1. sınıf dersleriyle
// (Matematik/Türkçe/Hayat Bilgisi) eşleşmesine yol açıyordu. Bu yüzden
// üniversite değerleri regex'e hiç girmeden en başta eleniyor.
export function extractGradeNumber(grade: string | null | undefined): number | null {
  if (!grade) return null
  const g = grade.toLowerCase()
  if (g.includes('universite') || g.includes('üniversite')) return null
  const m = grade.match(/(\d{1,2})\s*\.?\s*s[ıi]n[ıi]f/i)
  if (m) {
    const n = parseInt(m[1], 10)
    if (n >= 1 && n <= 12) return n
  }
  return null
}

// Sınıf numarası hiç çıkarılamazsa (ör. 'universite' gibi bir değer),
// en yakın makul varsayılana düşer.
export function getSubjectsForGrade(grade: string | null | undefined): Record<string, string[]> {
  const g = (grade || '').toLowerCase()

  // Üniversite: K-12 sınıf haritasına hiç girmeden, lib/subject-map.ts'teki
  // zaten hazır "universite" ders setine (Matematik, Fizik, İktisat, Bilişim
  // ve Yazılım, Hukuk, İşletme, Psikoloji vb.) yönlendirilir. Önceden buraya
  // hiç ulaşılamıyordu çünkü extractGradeNumber üniversite string'lerini de
  // yanlışlıkla bir K-12 sınıf numarası sanıyordu (yukarıdaki not).
  if (g.includes('universite') || g.includes('üniversite')) return SUBJECT_MAP.universite

  const n = extractGradeNumber(grade)
  if (n && SUBJECT_MAP_BY_GRADE[String(n)]) return SUBJECT_MAP_BY_GRADE[String(n)]

  if (g.includes('lise')) return SUBJECT_MAP_BY_GRADE['9']
  if (g.includes('ilkokul')) return SUBJECT_MAP_BY_GRADE['4']
  return SUBJECT_MAP_BY_GRADE['6'] // en genel/orta varsayılan
}
