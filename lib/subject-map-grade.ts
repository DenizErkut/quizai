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
// NOT: Konu başlıkları MEB Öğretim Programları sitesindeki (tymm.meb.gov.tr) ünite/tema/öğrenme alanı adlarıdır
// ("1. Ünite:" gibi sıra ön ekleri çıkarıldı). Sitede yer almayan dersler (Din Kültürü, Sosyoloji, 12. sınıf Felsefe)
// MEB-2026-2027 doğrulanmış müfredat kataloğundaki ya da önceki elle hazırlanmış başlıkları korur.

export const SUBJECT_MAP_BY_GRADE: Record<string, Record<string, string[]>> = {
  '1': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'Sayılar Ve Nicelikler (3)', 'İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Güzel Davranışlarımız', 'Mustafa Kemal’den Atatürk’e', 'Çevremizdeki Yaşam', 'Yol Arkadaşımız Kitaplar', 'Yeteneklerimizi Keşfediyoruz', 'Minik Kâşifler', 'Atalarımızın İzleri', 'Sorumluluklarımızın Farkındayız'],
    'Hayat Bilgisi': ['Ben Ve Okulum', 'Sağlığım Ve Güvenliğim', 'Ailem Ve Toplum', 'Yaşadığım Yer Ve Ülkem', 'Doğa Ve Çevre', 'Bilim, Teknoloji Ve Sanat'],
  },
  '2': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Değerlerimizle Varız', 'Atatürk Ve Çocuk', 'Doğada Neler Oluyor?', 'Okuma Serüvenimiz', 'Yeteneklerimizi Tanıyoruz', 'Mucit Çocuk', 'Kültür Hazinemiz', 'Haklarımızı Biliyoruz'],
    'Hayat Bilgisi': ['Ben Ve Okulum', 'Sağlığım Ve Güvenliğim', 'Ailem Ve Toplum', 'Yaşadığım Yer Ve Ülkem', 'Doğa Ve Çevre', 'Bilim, Teknoloji Ve Sanat'],
    'İngilizce': ['Theme 1: School Life', 'Theme 2: Classroom Life', 'Theme 3: Personal Life', 'Theme 4: Family Life', 'Theme 5: Homes & Houses & Neighbourhoods', 'Theme 6: Life In The City & The World'],
  },
  '3': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Veriye Dayalı Araştırma'],
    'Türkçe': ['Değerlerimizle Yaşıyoruz', 'Atatürk Ve Kahramanlarımız', 'Doğayı Tanıyoruz', 'Bilgi Hazinemiz', 'Yeteneklerimizi Kullanıyoruz', 'Bilim Yolculuğu', 'Millî Kültürümüz', 'Hak Ve Sorumluluklarımız'],
    'Hayat Bilgisi': ['Ben Ve Okulum', 'Sağlığım Ve Güvenliğim', 'Ailem Ve Toplum', 'Yaşadığım Yer Ve Ülkem', 'Doğa Ve Çevre', 'Bilim, Teknoloji Ve Sanat'],
    'Fen Bilimleri': ['Bilimsel Keşif Yolculuğu', 'Canlılar Dünyasına Yolculuk', 'Yer Bilimciler İş Başında', 'Maddeyi Tanıyalım, Karıştırıp Ayıralım', 'Hareketi Keşfediyorum', 'Yaşamımızı Kolaylaştıran Elektrik', 'Toprağı Tanıyorum, Tarımı Keşfediyorum', 'Canlıların Yaşam Alanlarına Yolculuk'],
    'İngilizce': ['Theme 1: School Life', 'Theme 2: Classroom Life', 'Theme 3: Personal Life', 'Theme 4: Family Life', 'Theme 5: Homes & Houses & The Neighbourhood', 'Theme 6: Life In The City & The World'],
  },
  '4': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerden Cebirsel Düşünmeye', 'Nesnelerin Geometrisi (1)', 'Nesnelerin Geometrisi (2)', 'Nesnelerin Geometrisi (3)', 'Olayların Olasılığı Ve Veriye Dayalı Araştırma'],
    'Türkçe': ['Erdemler', 'Millî Mücadele Ve Atatürk', 'Doğa Ve İnsan', 'Kütüphanemiz', 'Kendimizi Geliştiriyoruz', 'Bilim Ve Teknoloji', 'Geçmişten Geleceğe Mirasımız', 'Demokratik Yaşam'],
    'Fen Bilimleri': ['Bilime Yolculuk', 'Sağlıklı Besleniyorum', 'Dünya’mızı Keşfedelim', 'Maddenin Değişimi', 'Mıknatısı Keşfediyorum', 'Elektrik Ve Enerji Kaynakları', 'Işığı Tanıyalım', 'Sürdürülebilir Yaşam Alanları'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Ortak Mirasımız', 'Yaşayan Demokrasimiz', 'Hayatımızdaki Ekonomi', 'Teknoloji Ve Sosyal Bilimler'],
    'Din Kültürü ve Ahlak Bilgisi': ['Ahlaki Değerlerimiz', 'Allah Sevgisi', 'Günlük Hayat ve Din', 'Haklar ve Sorumluluklar', 'Peygamberlerin Sevgisi'],
    'İngilizce': ['Theme 1: School Life', 'Theme 2: Classroom Life', 'Theme 3: Personal Life', 'Theme 4: Family Life', 'Theme 5: Homes & Houses & The Neighbourhood', 'Theme 6: Life In The City & The World'],
  },
  '5': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerle Cebirsel Düşünme', 'Geometrik Şekiller', 'Geometrik Nicelikler', 'İstatistiksel Araştırma Süreci', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Gökyüzündeki Komşularımız Ve Biz', 'Kuvveti Tanıyalım', 'Canlıların Yapısına Yolculuk', 'Işığın Dünyası', 'Maddenin Doğası', 'Yaşamımızdaki Elektrik', 'Sürdürülebilir Yaşam Ve Geri Dönüşüm'],
    'Türkçe': ['Oyun Dünyası', 'Atatürk’ü Tanımak', 'Duygularımı Tanıyorum', 'Geleneklerimiz', 'İletişim Ve Sosyal İlişkiler', 'Sağlıklı Yaşıyorum'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Ortak Mirasımız', 'Yaşayan Demokrasimiz', 'Hayatımızdaki Ekonomi', 'Teknoloji Ve Sosyal Bilimler'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Life In Nature', 'Life In The Neighbourhood & City', 'Life In The Universe & Future', 'Life In The World', 'Personal Life', 'School Life'],
    'Din Kültürü ve Ahlak Bilgisi': ['Allah İnancı', 'Kur\'an-ı Kerim', 'Mimarimizde Dinî Motifler', 'Namaz', 'Peygamber Kıssaları'],
  },
  '6': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerle Cebirsel Düşünme Ve Değişimler', 'Geometrik Şekiller', 'Geometrik Nicelikler', 'İstatistiksel Araştırma Süreci', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Güneş Sistemi Ve Tutulmalar', 'Kuvvetin Etkisinde Hareket', 'Canlılarda Sistemler', 'Işığın Yansıması Ve Renkler', 'Maddenin Ayırt Edici Özellikleri', 'Elektriğin İletimi Ve Direnç', 'Sürdürülebilir Yaşam Ve Etkileşim'],
    'Türkçe': ['Dilimizin Zenginliği', 'Bağımsızlık Yolu', 'Farklı Dünyalar', 'İletişim Ve Sosyal İlişkiler', 'Bilim Ve Teknoloji', 'Lider Ruhlar'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Ortak Mirasımız', 'Yaşayan Demokrasimiz', 'Hayatımızdaki Ekonomi', 'Teknoloji Ve Sosyal Bilimler'],
    'İngilizce': ['Classroom Life', 'Family Life', 'Life In Nature & Global Problems', 'Life In The Neighbourhood & City', 'Life In The Universe & Future', 'Life In The World & Culture', 'Personal Life', 'School Life'],
    'Din Kültürü ve Ahlak Bilgisi': ['Ahlaki Davranışlar', 'Kültürümüzdeki Dinî Motifler', 'Peygamber ve İlahi Kitap İnancı', 'Peygamberliğinden Önce Hz. Muhammed', 'Ramazan ve Oruç'],
  },
  '7': {
    'Matematik': ['Sayılar Ve Nicelikler (1)', 'Sayılar Ve Nicelikler (2)', 'İşlemlerle Cebirsel Düşünme Ve Değişimler', 'Dönüşüm', 'Geometrik Nicelikler (1)', 'Geometrik Nicelikler (2)', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Uzay Çağı', 'Kuvvet Ve Enerjiyi Keşfedelim', 'Vücudumuzdaki Sistemler', 'Işığın Kırılması Ve Mercekler', 'Maddenin Doğasına Yolculuk', 'Elektriklenme', 'Sürdürülebilir Yaşam Ve Enerji'],
    'Türkçe': ['Hayat Boyu Gelişim', 'Bir Hilal Uğruna', 'İletişim Ve Sosyal İlişkiler', 'Türk Sanatı', 'Okuma Kültürü', 'Hak Ve Sorumluluklar'],
    'Sosyal Bilgiler': ['Birlikte Yaşamak', 'Evimiz Dünya', 'Ortak Mirasımız', 'Yaşayan Demokrasimiz', 'Hayatımızdaki Ekonomi', 'Teknoloji Ve Sosyal Bilimler'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood & City And Social Life', 'Theme 6: Life In The World & Culture', 'Theme 7: Life In Nature', 'Theme 8: Life In The Universe & Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['Hac, Umre ve Kurban', 'İslam Düşüncesinde Yorumlar', 'Melek ve Ahiret İnancı', 'Peygamber Olarak Hz. Muhammed', 'Yaşayan Dünya Dinleri'],
  },
  '8': {
    'Matematik': ['Sayılar Ve Nicelikler', 'Cebirsel Düşünme Ve Değişimler', 'Geometrik Şekiller', 'Geometrik Nicelikler', 'Dönüşüm', 'İstatistiksel Araştırma Süreci', 'Veriden Olasılığa'],
    'Fen Bilimleri': ['Mevsimler Ve İklim', 'Yaşamı Kolaylaştıran Kuvvet', 'Yaşamın Gizemi', 'Sesin Dünyası', 'Periyodik Tablo Ve Maddenin Etkileşimi', 'Elektriğin Yolculuğu', 'Sürdürülebilir Yaşam Ve Madde Döngüleri'],
    'Türkçe': ['İletişim Ve Sosyal İlişkiler', 'Vatan Sevgisi', 'Doğa Ve İnsan', 'Türk Hikâye Geleneği Ve Destanları', 'Sanat Ve Estetik', 'Akademik Düşünme Dünyası'],
    'T.C. İnkılap Tarihi ve Atatürkçülük': ['Mustafa Kemal’in Hayatı', 'Birinci Dünya Savaşı', 'Millî Mücadele', 'Türkiye Cumhuriyeti’nin Kuruluşu Ve İnkılaplar'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood & City & Social Life', 'Theme 6: Life In The World And Culture', 'Theme 7: Life In Nature & Global Problems', 'Theme 8: Life In The Universe & Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['Din ve Sosyal Hayat', 'Kader İnancı', 'Kur\'an ve İnsan', 'Müslümanların Bilim ve Kültüre Katkısı', 'Zekât ve Sadaka'],
  },
  '9': {
    'Matematik': ['Sayılar', 'Nicelikler Ve Değişimler', 'Geometrik Şekiller', 'Eşlik Ve Benzerlik', 'Algoritma Ve Bilişim', 'İstatistiksel Araştırma Süreci', 'Veriden Olasılığa'],
    'Fizik': ['Fizik Bilimi Ve Kariyer Keşfi', 'Kuvvet Ve Hareket', 'Akışkanlar', 'Enerji'],
    'Kimya': ['Etkileşim', 'Çeşitlilik', 'Sürdürülebilirlik'],
    'Biyoloji': ['Yaşam', 'Organizasyon'],
    'Türk Dili ve Edebiyatı': ['Sözün İnceliği', 'Anlam Arayışı', 'Anlamın Yapı Taşları', 'Dilin Zenginliği'],
    'Tarih': ['Geçmişin İnşa Sürecinde Tarih', 'Eski Çağ Medeniyetleri', 'Orta Çağ Medeniyetleri'],
    'Coğrafya': ['Coğrafyanın Doğası', 'Mekânsal Bilgi Teknolojileri', 'Doğal Sistemler Ve Süreçler', 'Beşerî Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Afetler Ve Sürdürülebilir Çevre', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar'],
    'İngilizce': ['Theme 1: School Life', 'Theme 2: Classroom Life', 'Theme 3: Personal Life: Physical Appearance & Personality', 'Theme 4: Family Life', 'Theme 5: Life In The House & Neighbourhood', 'Theme 6: Life In The City & Country', 'Theme 7: Life In The World & Nature', 'Theme 8: Life In The Universe & Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['Allah-İnsan İlişkisi', 'İslam’da İnanç Esasları', 'İslam’da İbadetler', 'İslam’da Ahlak İlkeleri', 'Kur’an’a Göre Hz. Muhammed'],
  },
  '10': {
    'Matematik': ['Geometrik Şekiller', 'İstatistiksel Araştırma Süreci', 'Sayılar', 'Nicelikler Ve Değişimler', 'Sayma, Algoritma Ve Bilişim', 'Analitik İnceleme', 'Veriden Olasılığa'],
    'Fizik': ['Kuvvet Ve Hareket', 'Enerji', 'Elektrik', 'Dalgalar'],
    'Kimya': ['Etkileşim', 'Çeşitlilik', 'Sürdürülebilirlik'],
    'Biyoloji': ['Enerji', 'Ekoloji'],
    'Türk Dili ve Edebiyatı': ['Sözün Ezgisi', 'Kelimelerin Ritmi', 'Dünden Bugüne', 'Nesillerin Mirası'],
    'Tarih': ['Türkistan’dan Türkiye’ye (1040-1299)', 'Beylikten Devlete Osmanlı (1299-1453)', 'Cihan Devleti Osmanlı (1453-1683)'],
    'Coğrafya': ['Coğrafyanın Doğası', 'Mekânsal Bilgi Teknolojileri', 'Doğal Sistemler Ve Süreçler', 'Beşerî Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Afetler Ve Sürdürülebilir Çevre', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood, City & Social Life', 'Theme 6: Life In The World & Culture', 'Theme 7: Life In Nature & Global Problems', 'Theme 8: Life In The Universe & The Future'],
    'Din Kültürü ve Ahlak Bilgisi': ['İslam’da Varlık Ve Bilgi', 'Allah’ı Tanımak', 'İslam’ın Evrensel Mesajları', 'Din, Çevre Ve Teknoloji', 'İslam Düşüncesinde İtikadi-Siyasi Ve Fıkhi Yorumlar'],
    'Felsefe': ['Felsefenin Doğası', 'Felsefe, Mantık Ve Argümantasyon', 'Varlık Felsefesi', 'Bilgi Felsefesi', 'Ahlak Felsefesi', 'Estetik Ve Sanat Felsefesi', 'Siyaset Felsefesi', 'Din Felsefesi', 'Bilim Felsefesi'],
  },
  '11': {
    'Matematik': ['İstatistiksel Araştırma Süreci', 'Geometrik Şekiller', 'Nicelikler Ve Değişimler (1)', 'Nicelikler Ve Değişimler (2)', 'Nicelikler Ve Değişimler (3)'],
    'Fizik': ['Kuvvet Ve Hareket', 'Elektrik Ve Manyetizma', 'Optik'],
    'Kimya': ['Etkileşim', 'Çeşitlilik', 'Sürdürülebilirlik'],
    'Biyoloji': ['Tepki', 'Homeostazi'],
    'Türk Dili ve Edebiyatı': ['Bir Diyeceğim Var!', 'Kültür Yolculuğu', 'Yaşamın İzinde', 'Hayatın Aynası'],
    'Tarih': ['Değişen Dünyada Osmanlı Devleti (1683-1789)', 'Dönüşüm Sürecinde Osmanlı (1789-1908)', 'Savaşlar Sarmalında Osmanlı (1908- 1918)'],
    'Coğrafya': ['Coğrafyanın Doğası', 'Mekânsal Bilgi Teknolojileri', 'Doğal Sistemler Ve Süreçler', 'Beşerî Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Afetler Ve Sürdürülebilir Çevre', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar'],
    'Felsefe': ['Çevre Sorunları Ve Felsefe', 'Teknoloji Ve Hayat', 'Akıl Ve İnanç', 'Edebiyat Ve Felsefe', 'Hayatın Anlamı', 'Hukuk Ve Felsefe'],
    'Din Kültürü ve Ahlak Bilgisi': ['Kader, İrade Ve Sorumluluk', 'Din, Felsefe, Bilim Ve Sanat', 'İslam Medeniyeti Ve Gönül Coğrafyamız', 'İnançla İlgili Meseleler', 'Yahudilik Ve Hristiyanlık'],
    'İngilizce': ['Theme 1: School Life & Education', 'Theme 2: Classroom Life & Learning', 'Theme 3: Personal Life & Well-Being', 'Theme 4: Family Life & Home', 'Theme 5: Life In The Neighbourhood, City & Social Life', 'Theme 6: Life In The World & Culture', 'Theme 7: Life In Nature & Global Problems', 'Theme 8: Life In The Universe & Future'],
    'Sosyoloji': ['Sosyolojinin Doğuşu', 'Kültür ve Toplumsal Yapı', 'Toplumsal Kurumlar', 'Türkiye’de Modernleşme ve Sosyoloji', 'Güncel Sosyolojik Meseleler'],
    'Temel Matematik': ['Nicelikler Ve Değişimler', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci'],
  },
  '12': {
    'Matematik': ['Nicelikler Ve Değişimler (1)', 'Nicelikler Ve Değişimler (2)', 'Geometrik Şekiller', 'Geometrik Cisimler', 'Değişimin Matematiği (1)', 'Değişimin Matematiği (2)', 'Değişimin Matematiği (3)', 'Hazır Veriler Üzerinde Çalışma'],
    'Fizik': ['Kuvvet Ve Hareket', 'Enerji', 'Dalgalar', 'Madde Ve Doğası'],
    'Kimya': ['Etkileşim', 'Çeşitlilik', 'Sürdürülebilirlik'],
    'Biyoloji': ['Üreme', 'Gen'],
    'Türk Dili ve Edebiyatı': ['Benim Yolculuğum', 'Toplumun Ahengi', 'Hayatın Dengesi', 'Hayalimdeki Yarın'],
    'T.C. İnkılap Tarihi ve Atatürkçülük': ['Modern Türk Devletinin Doğuşu', 'Türk İnkılabı Ve Atatürkçülük', 'II. Dünya Savaşı’ndan Küreselleşme Sürecine Türkiye'],
    'Coğrafya': ['Coğrafyanın Doğası', 'Mekânsal Bilgi Teknolojileri', 'Doğal Sistemler Ve Süreçler', 'Beşerî Sistemler Ve Süreçler', 'Ekonomik Faaliyetler Ve Etkileri', 'Afetler Ve Sürdürülebilir Çevre', 'Bölgeler, Ülkeler Ve Küresel Bağlantılar'],
    'Felsefe': ['Ahlak felsefesi (etik)', 'Siyaset felsefesi', 'Estetik', 'Çağdaş felsefe'],
    'Din Kültürü ve Ahlak Bilgisi': ['Kur’an-ı Kerim', 'Din Ve Aile', 'Güncel Dinî Meseleler', 'İslam Düşüncesinde Tasavvufi Yorumlar', 'Hint Ve Çin Dinleri'],
    'İngilizce': ['Theme 1: School Life, Classroom Life & Education', 'Theme 2: Personal Life & Well-Being', 'Theme 3: Family Life & Home', 'Theme 4: City & Social Life', 'Theme 5: Life In The Cultural And Natural World', 'Theme 6: Life In The Universe & Future'],
    'Sosyoloji': ['Bilim Sosyolojisi', 'Örnek Sosyolojik Uygulamalar'],
    'Temel Matematik': ['Nicelikler Ve Değişimler', 'Geometrik Şekiller', 'İstatistiksel Araştırma Süreci'],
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
