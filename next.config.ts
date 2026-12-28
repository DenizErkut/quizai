import type { NextConfig } from 'next'

// Güvenlik başlıkları. CSP iki katmanlıdır:
//  1) `Content-Security-Policy` (ZORUNLU): yalnızca uygulamayı kırma riski olmayan yönergeler (object-src, base-uri, frame-ancestors).
//  2) `Content-Security-Policy-Report-Only` (TAM politika): ihlaller /api/csp-report adresine gider ve Vercel günlüğünde
//     `[csp-report]` satırları olarak birikir. Günlük bir hafta boyunca temiz kaldığında tam politika zorunlu hale getirilir
//     (aşağıdaki `cspEnforced` içine taşınır). Üretimde Supabase özel alan adıyla (ör. auth.pratium.com) çalıştığı için
//     Supabase kaynağı NEXT_PUBLIC_SUPABASE_URL'den türetilir; yalnızca `*.supabase.co` yazmak çağrıları engellerdi.
const supabaseOrigin = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').origin } catch { return '' }
})()
const supabaseSources = supabaseOrigin ? [supabaseOrigin] : []
const supabaseWsSources = supabaseOrigin ? [supabaseOrigin.replace(/^http/, 'ws')] : []

const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.paytr.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  ["img-src 'self' data: blob: https://*.supabase.co", ...supabaseSources, 'https://lh3.googleusercontent.com https://www.googletagmanager.com https://*.google-analytics.com https://api.qrserver.com'].join(' '),
  ["media-src 'self' blob: https://*.supabase.co", ...supabaseSources].join(' '),
  ["connect-src 'self' https://*.supabase.co wss://*.supabase.co", ...supabaseSources, ...supabaseWsSources, 'https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com'].join(' '),
  "frame-src 'self' https://www.paytr.com",
  "form-action 'self' https://www.paytr.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  'report-uri /api/csp-report',
  'report-to csp-endpoint',
].join('; ')

// Zorunlu katman: yalnızca kırma riski olmayan yönergeler (X-Frame-Options ile aynı yönde, ek olarak object/base kısıtı).
const cspEnforced = ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"].join('; ')

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'Content-Security-Policy', value: cspEnforced },
  { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
  { key: 'Reporting-Endpoints', value: 'csp-endpoint="/api/csp-report"' },
]

const pdfFigureFiles = ['./node_modules/pdfjs-dist/legacy/build/**', './node_modules/pdfjs-dist/standard_fonts/**', './node_modules/@napi-rs/canvas*/**']

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  // www.pratium.com ve pratium.com aynı sayfaları sunuyordu; Search Console'da "kullanıcı tarafından seçilen standart sayfa olmadan kopya"
  // olarak görünüyordu. Tek adres: sitemap, robots ve yapılandırılmış veri apex alan adını (https://pratium.com) kullanır.
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'www.pratium.com' }], destination: 'https://pratium.com/:path*', permanent: true }]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '25mb',
    },
  },
  // Native Node bindings must stay external to Turbopack's ESM chunks.
  serverExternalPackages: ['pdf-parse', '@resvg/resvg-js', 'pdfjs-dist', '@napi-rs/canvas'],
  // pdfjs loads its worker and standard fonts from disk at runtime.
  // lib/booklet-figures.ts (şekil kırpma) çalışma anında pdf.worker.mjs'i dinamik import eder; izleme bunu göremediği için
  // şekil çıkaran HER route burada listelenmelidir, yoksa üretimde "Cannot find module .../pdf.worker.mjs" hatası alınır.
  outputFileTracingIncludes: {
    '/api/admin/exam-upload': pdfFigureFiles,
    '/api/admin/written-exam/parse': pdfFigureFiles,
    '/api/admin/open-ended-scenarios/parse': pdfFigureFiles,
  },
}

export default nextConfig
