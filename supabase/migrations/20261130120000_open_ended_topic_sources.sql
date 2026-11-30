-- Açık Uçlu Serbest Pratik: yönetici sınıf + ders + konu için PDF yükler; metin çıkarılıp saklanır.
-- Öğrenci o konuyu seçip soru adedini belirleyince sorular bu PDF metninden üretilir (QR'lı döküm alınabilir).
-- Tabloya yalnızca sunucu (service_role) erişir.
CREATE TABLE IF NOT EXISTS public.open_ended_topic_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grade_number integer NOT NULL CHECK (grade_number BETWEEN 1 AND 12),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 2 AND 120),
  topic text NOT NULL CHECK (char_length(btrim(topic)) BETWEEN 2 AND 160),
  title text NOT NULL DEFAULT '',
  file_name text,
  source_text text NOT NULL CHECK (char_length(source_text) >= 200),
  char_count integer NOT NULL,
  country text NOT NULL DEFAULT 'TR' CHECK (country ~ '^[A-Z]{2}$'),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS open_ended_topic_sources_lookup_idx
  ON public.open_ended_topic_sources (status, grade_number, country, lower(subject), lower(topic));

ALTER TABLE public.open_ended_topic_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.open_ended_topic_sources FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.open_ended_topic_sources TO service_role;
