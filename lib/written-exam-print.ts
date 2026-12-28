// "Yazılıya Hazırlanıyorum" setinin tüm sorularını tek seferde yazdırmak için sayfa üretimi: öğrenci kâğıdı (cevap satırlı)
// ve öğretmen nüshası (puanlama anahtarı). Kâğıt kodu, öğrencinin fotoğrafladığı cevap kâğıdını sete eşlemek için basılır.
import { escapePrintText, printableMath } from './learning-print'
import { splitTextBlocks } from './written-exam'
import { printFigure } from './open-ended-print'

export type PrintableWrittenQuestion = { position: number; title: string; scenario: string; question: string; maxPoints: number; figureSvg?: string | null; figureImage?: string | null; qrDataUrl?: string }

export type PrintableWrittenKey = PrintableWrittenQuestion & { rubric: Array<{ criterion: string; maxPoints: number; description?: string }>; answerKey?: string }

/** Sayfaya özel QR: set + soru numarası (+ 'S' öğrenci kâğıdı / 'T' öğretmen nüshası) ve isteğe bağlı öğrenci kimliği
 *  (öğretmen sınıf dökümü). Yalnızca dahili kimlikler taşır; ad, T.C. vb. içermez. */
export const WY_QR_PREFIX = 'PRATIUM-WY:'
export function writtenQrPayload(setId: string, position: number, kind: 'S' | 'T' = 'S', studentId?: string): string { return `${WY_QR_PREFIX}${setId}:${position}:${kind}${studentId ? `:${studentId}` : ''}` }
export function parseWrittenQr(text: string | null | undefined): { setId: string; position: number; kind: 'S' | 'T'; studentId: string | null } | null {
  const match = /^PRATIUM-WY:([0-9a-f-]{36}):(\d{1,3}):([ST])(?::([0-9a-f-]{36}))?$/i.exec(text || '')
  return match ? { setId: match[1], position: Number(match[2]), kind: match[3].toUpperCase() as 'S' | 'T', studentId: match[4] || null } : null
}

/** Her soru için sayfaya özel QR üretir (öğrenci kâğıdı); öğretmen nüshası için kind='T'; öğretmen dökümünde studentId verilir. */
export async function attachWrittenQrs<T extends { position: number }>(questions: T[], setId: string, kind: 'S' | 'T' = 'S', studentId?: string): Promise<Array<T & { qrDataUrl: string }>> {
  const QRCode = (await import('qrcode')).default
  return Promise.all(questions.map(async q => ({ ...q, qrDataUrl: await QRCode.toDataURL(writtenQrPayload(setId, q.position, kind, studentId), { width: 240, margin: 1 }) })))
}

const STYLE = `<style>
.wy-meta{font-size:9.5pt;color:#555;margin:0 0 10pt}
.wy-question{margin:0;break-after:page;position:relative}
.wy-question:last-child{break-after:auto}
.wy-qr{position:absolute;top:0;right:0;width:26mm;height:26mm}
.wy-head{margin-right:30mm;min-height:26mm}
.wy-code{font-size:8.5pt;color:#555;margin:2pt 0 8pt}
.wy-question h2{margin:0 0 4pt}
.wy-lines{margin-top:8pt}
.wy-line{height:8.4mm;border-bottom:0.4mm solid #9aa}
.wy-table td,.wy-table th{font-size:10.5pt;padding:4pt 8pt}
.wy-table th{background:#eee}
.wy-break{break-before:page}
.wy-question img{break-inside:avoid}
</style>`

/** "A | B | C" satırlarını tabloya çeviren yazdırma HTML'i; diğer metin olduğu gibi (satır sonları korunur). */
export function richPrintHtml(text: string): string {
  return splitTextBlocks(text || '').map(block => block.type === 'table'
    ? `<table class="wy-table"><thead><tr>${block.rows[0].map(cell => `<th>${printableMath(cell)}</th>`).join('')}</tr></thead><tbody>${block.rows.slice(1).map(row => `<tr>${row.map(cell => `<td>${printableMath(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : `<p>${printableMath(block.text)}</p>`).join('')
}

/** Puana göre cevap satırı sayısı: kısa yanıtlı küçük sorulara az, çok puanlı sorulara daha çok yer. */
export function answerLinesFor(maxPoints: number): number {
  return Math.min(14, Math.max(5, Math.round(maxPoints * 0.8) + 3))
}

export function writtenSheetCode(setId: string): string {
  return setId.replace(/-/g, '').slice(0, 8).toUpperCase()
}

function qrImg(q: { qrDataUrl?: string }): string {
  return q.qrDataUrl && /^data:image\/png;base64,/.test(q.qrDataUrl) ? `<img class="wy-qr" alt="QR" src="${escapePrintText(q.qrDataUrl)}">` : ''
}

/** Her soru AYRI sayfada ve sayfaya özel QR ile basılır (fotoğraflanan sayfa QR'dan sete/soruya eşlenir). */
export function writtenExamStudentSheetHtml(questions: PrintableWrittenQuestion[], options: { code: string; meta: string; studentName?: string }): string {
  return `${STYLE}${questions.map((q, index) => `<section class="wy-question">${qrImg(q)}
<div class="wy-head">${index === 0 ? `${options.studentName ? `<p style="margin:0 0 4pt">Ad Soyad: <strong>${escapePrintText(options.studentName)}</strong></p>` : ''}<p class="wy-meta">${escapePrintText(options.meta)} · Her soruyu altındaki alana, soru numarasını belirterek yazınız.</p>` : ''}<p class="wy-code">Kâğıt kodu: <strong>${escapePrintText(options.code)}</strong> · Soru ${q.position}/${questions.length}</p></div>
<h2>Soru ${q.position}${q.title ? ` · ${printableMath(q.title)}` : ''} <span style="font-weight:400;font-size:10pt">(${q.maxPoints} puan)</span></h2>
<div class="print-passage" style="${q.scenario ? '' : 'display:none'}">${richPrintHtml(q.scenario)}</div>${printFigure(q)}<div style="font-weight:600">${richPrintHtml(q.question)}</div>
<div class="wy-lines">${Array.from({ length: answerLinesFor(q.maxPoints) }, () => '<div class="wy-line"></div>').join('')}</div></section>`).join('')}`
}

export function writtenExamTeacherKeyHtml(questions: PrintableWrittenKey[], options: { code: string }): string {
  return `${STYLE}<div class="wy-break"></div>${questions.map((q, index) => `<section class="wy-question">${qrImg(q)}
<div class="wy-head">${index === 0 ? '<h2 style="font-size:14pt">Öğretmen nüshası — puanlama anahtarı</h2>' : ''}<p class="wy-code">Kâğıt kodu: <strong>${escapePrintText(options.code)}</strong> · Soru ${q.position}/${questions.length}</p></div>
<h2>Soru ${q.position} (${q.maxPoints} puan)</h2>
<table class="wy-table"><thead><tr><th>Ölçüt</th><th>Puan</th><th>Beklenen yanıt</th></tr></thead><tbody>${q.rubric.map(r => `<tr><td>${printableMath(r.criterion)}</td><td>${Number(r.maxPoints) || 0}</td><td>${printableMath(r.description || '')}</td></tr>`).join('')}</tbody></table>
${q.answerKey ? `<p style="font-size:10pt;color:#444">${printableMath(q.answerKey)}</p>` : ''}</section>`).join('')}`
}
