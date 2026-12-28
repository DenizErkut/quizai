import { renderMathFormula, splitMathText } from './math-text'

export function escapePrintText(text: string): string {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!))
}

export function printableMath(text: string): string {
  return splitMathText(text).map(part => part.math
    ? renderMathFormula(part.text, part.display) ?? escapePrintText(part.text)
    : escapePrintText(part.text)).join('')
}

type PrintableQuestion = {
  svg?: string | null; correctAnswerText?: string; q?: string; question?: string; opts?: string[]; passage?: string; type?: string
  /** 'meb' = MEB kaynak/kazanım metni (kitapçığa varsayılan basılmaz); 'file' = kullanıcının dosyası (soru için gerekli, basılır). */
  passageKind?: 'meb' | 'file'
  learningObjectiveCode?: string | null
  pairs?: { left: string; right: string }[]; items?: string[]; statements?: { text: string }[]
  tableData?: { headers: string[]; rows: { cells: string[]; blanks?: number[] }[] }
}

/** Inline <svg> markup as an <img>: scripts inside an image never run. */
export function printableFigure(svg: string | null | undefined): string {
  if (typeof svg !== 'string' || !/<svg\b[\s\S]*<\/svg>/i.test(svg)) return ''
  return `<p><img alt="Soru görseli" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" style="max-width:100%;max-height:70mm"></p>`
}

/** MEB kaynak metni çoğu zaman "MAT.7.4.1. …" gibi kazanım listesidir; kitapçık sayfalarına basılmaz. */
export function looksLikeObjectiveList(text: string | undefined): boolean {
  return typeof text === 'string' && (text.match(/(?:^|\n)\s*[A-ZÇĞİÖŞÜ]{1,4}\.[A-ZÇĞİÖŞÜ0-9]{1,3}\.\d{1,2}(?:\.\d{1,2})?\./g) || []).length >= 2
}

/**
 * Kitapçık HTML'i. Varsayılan: MEB kaynak/kazanım metni basılmaz (yalnız soru için gereken dosya metni basılır).
 * `withObjectives: true` ("kazanımlı döküman"): kaynak metin de basılır ve her sorunun altına kazanım kodu eklenir.
 */
export function questionPrintHtml(questions: PrintableQuestion[], printOptions: { withObjectives?: boolean } = {}): string {
  return questions.map((rawQuestion, index) => {
    const hideSource = !printOptions.withObjectives && (rawQuestion.passageKind === 'meb' || looksLikeObjectiveList(rawQuestion.passage))
    const question = hideSource ? { ...rawQuestion, passage: undefined } : rawQuestion
    const options = (!question.type || question.type === 'multiple_choice') ? (question.opts || []).map((option, i) => `<li>${String.fromCharCode(65 + i)}) ${printableMath(option)}</li>`).join('') : ''
    const pairs = question.pairs?.map(pair => `<li>${printableMath(pair.left)} → ..............</li>`).join('') || ''
    const pairChoices = question.pairs?.length ? `<p>Eşleştirme seçenekleri:</p><ul>${[...question.pairs].reverse().map(pair => `<li>${printableMath(pair.right)}</li>`).join('')}</ul>` : ''
    const items = question.items?.map(item => `<li>${printableMath(item)}</li>`).join('') || ''
    const statements = question.statements?.map(statement => `<li>${printableMath(statement.text)} ☐ Doğru ☐ Yanlış</li>`).join('') || ''
    const table = question.tableData ? `<table><thead><tr>${question.tableData.headers.map(header => `<th>${printableMath(header)}</th>`).join('')}</tr></thead><tbody>${question.tableData.rows.map(row => `<tr>${row.cells.map((cell, i) => `<td>${row.blanks?.includes(i) ? '........................' : printableMath(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''
    const objectiveLine = printOptions.withObjectives && question.learningObjectiveCode ? `<p class="print-objective"><small>Kazanım: ${escapePrintText(String(question.learningObjectiveCode))}</small></p>` : ''
    return `<section class="print-question print-qpage"><img class="qp-qr" data-qn="${index + 1}" alt="QR">${question.passage ? `<div class="print-passage">${printableMath(question.passage)}</div>` : ''}<h2>${index + 1}. ${printableMath(question.q || question.question || '')}</h2>${printableFigure(question.svg)}${options ? `<ul>${options}</ul>` : question.type === 'true_false' ? '<p>☐ Doğru ☐ Yanlış</p>' : ''}${pairs || items || statements ? `<ul>${pairs}${items}${statements}</ul>` : ''}${pairChoices}${table}${['fill_blank', 'short_answer'].includes(question.type || '') ? '<p>................................................................................................</p>' : ''}${objectiveLine}</section>`
  }).join('')
}

// Browser printing preserves Turkish/Unicode, accessible text and the same KaTeX
// fonts as the screen. It avoids rasterizing formulas or silently deleting glyphs.
/** Belge kodu: başlık + alt başlıktan türetilen 8 haneli kod (aynı döküm = aynı kod). Sayfaya özel QR taşıyan dökümler (wy-qr/oe-qr) kendi QR'ını kullanır. */
export const DOC_QR_PREFIX = 'PRATIUM-DOC:'
export function documentCode(title: string, subtitle: string): string {
  let hash = 2166136261
  for (const char of `${title}|${subtitle}`) { hash ^= char.codePointAt(0) || 0; hash = Math.imul(hash, 16777619) >>> 0 }
  return hash.toString(16).padStart(8, '0').toUpperCase()
}
export function hasPerPageQr(content: string): boolean { return /class="(?:wy|oe|qp)-qr"/.test(content) }

/** Test kitapçığı: her soru AYRI sayfada; sayfa başındaki yer tutucu görsele sayfaya özel QR (`PRATIUM-QP:<belge kodu>:<soru no | K>`) basılır. */
export const QP_QR_PREFIX = 'PRATIUM-QP:'
export function questionPageQrPayload(code: string, page: string | number): string { return `${QP_QR_PREFIX}${code}:${page}` }
export function parseQuestionPageQr(text: string | null | undefined): { code: string; page: string } | null {
  const match = /^PRATIUM-QP:([0-9A-F]{8}):(\d{1,4}|K)$/.exec(text || '')
  return match ? { code: match[1], page: match[2] } : null
}
export async function fillQuestionPageQrs(title: string, subtitle: string, content: string): Promise<string> {
  const pages = [...new Set([...content.matchAll(/<img class="qp-qr" data-qn="(\d{1,4}|K)" alt="QR">/g)].map(match => match[1]))]
  if (!pages.length) return content
  const code = documentCode(title, subtitle)
  const QRCode = (await import('qrcode')).default
  const urls = new Map(await Promise.all(pages.map(async page => [page, await QRCode.toDataURL(questionPageQrPayload(code, page), { width: 200, margin: 1 })] as const)))
  return content.replace(/<img class="qp-qr" data-qn="(\d{1,4}|K)" alt="QR">/g, (_, page: string) => `<img class="qp-qr" alt="QR" src="${urls.get(page)}"><span class="qp-code">Belge: ${code} · ${page === 'K' ? 'Anahtar' : `Soru ${page}`}</span>`)
}

/** Her yazdırılan sayfanın üstünde yinelenen (tablo başlığı) belge QR'ı: kâğıt, sayfa fotoğrafından belgeye eşlenir. */
async function pageQrHeader(title: string, subtitle: string, content: string): Promise<{ css: string; head: string; open: string; close: string }> {
  if (hasPerPageQr(content)) return { css: '', head: '', open: '', close: '' }
  const code = documentCode(title, subtitle)
  const QRCode = (await import('qrcode')).default
  const dataUrl = await QRCode.toDataURL(`${DOC_QR_PREFIX}${code}`, { width: 200, margin: 1 })
  return {
    css: 'table.pq-wrap{width:100%;border-collapse:collapse}table.pq-wrap>thead>tr>td,table.pq-wrap>tbody>tr>td{padding:0;border:0}.pq-head{display:flex;justify-content:flex-end;align-items:center;gap:6pt;height:13mm;font-size:8pt;color:#555;margin-bottom:3mm}.pq-head img{width:13mm;height:13mm}',
    head: `<thead><tr><td><div class="pq-head"><span>Belge kodu: <strong>${code}</strong></span><img alt="QR" src="${dataUrl}"></div></td></tr></thead>`,
    open: '<table class="pq-wrap">', close: '</table>',
  }
}

export async function printLearningDocument(title: string, subtitle: string, content: string, options: { studentLine?: boolean } = {}): Promise<void> {
  const frame = document.createElement('iframe')
  frame.title = 'Pratium PDF yazdırma görünümü'
  frame.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0;bottom:0;left:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  const win = frame.contentWindow
  if (!doc || !win) { frame.remove(); throw new Error('Yazdırma görünümü açılamadı.') }
  try {
    content = await fillQuestionPageQrs(title, subtitle, content)
    const pageQr = await pageQrHeader(title, subtitle, content)
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map(node => node.outerHTML).join('')
    doc.open()
    doc.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><base href="${escapePrintText(location.origin + '/')}"><title>${escapePrintText(title)}</title>${styles}<style>@page{size:A4;margin:18mm}html,body{background:white!important;color:#172033!important;font:12pt Arial,sans-serif!important;margin:0!important;padding:0!important}h1{font-size:22pt;margin:0 0 8pt}h2,.print-question h2{font:600 12pt Arial,sans-serif!important;line-height:1.6!important;margin:0 0 4pt!important;white-space:pre-wrap}p,li{line-height:1.7;white-space:pre-wrap}ul{list-style:none;padding-left:12pt}li{margin:6pt 0}.print-question{margin:14pt 0;break-inside:avoid}footer{font-size:8pt;color:#666;margin-top:6pt}.print-passage{padding:10pt;border:1px solid #bbb;white-space:pre-wrap}table{border-collapse:collapse;width:100%;margin:10pt 0}td,th{border:1px solid #bbb;padding:8pt}.katex{color:#172033!important}.katex-display{margin:8pt 0}*{print-color-adjust:exact}.print-qpage{position:relative;break-inside:auto}.print-qpage+.print-qpage{break-before:page}.qp-qr{position:absolute;top:0;right:0;width:22mm;height:22mm}.qp-code{position:absolute;top:22.5mm;right:0;font-size:6.5pt;color:#555;white-space:nowrap}.print-qpage>.print-passage,.print-qpage>h2{margin-right:26mm}${pageQr.css}@media print{html body *{visibility:visible!important}html body{position:static!important}}</style></head><body>${pageQr.open}${pageQr.head}${pageQr.head ? '<tbody><tr><td>' : ''}<h1>${printableMath(title)}</h1><p>${printableMath(subtitle)}</p>${options.studentLine === false ? '' : '<p>Ad Soyad: ................................................. Tarih: ........................</p>'}${content}<footer>Pratium · pratium.com</footer>${pageQr.head ? '</td></tr></tbody>' : ''}${pageQr.close}</body></html>`)
    doc.close()
    await Promise.all(Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).map(link => link.sheet ? Promise.resolve() : new Promise<void>(resolve => { link.onload = () => resolve(); link.onerror = () => resolve(); setTimeout(resolve, 5000) })))
    await doc.fonts.ready
    win.addEventListener('afterprint', () => frame.remove(), { once: true })
    win.focus()
    win.print()
    // Some mobile browsers don't dispatch afterprint.
    setTimeout(() => frame.remove(), 300000)
  } catch (error) { frame.remove(); throw error }
}

type KeyQuestion = { q?: string; question?: string; type?: string; opts?: string[]; ans?: number; blank?: string; referenceAnswer?: string; exp?: string; explanation?: string; statement?: boolean; statements?: { text: string; correct: boolean }[]; pairs?: { left: string; right: string }[]; correctOrder?: number[]; items?: string[]; tableAnswers?: string[] }

/** Answer key text per question type; falls back to the explanation when the answer is not a single choice. */
export function answerKeyText(question: KeyQuestion): string {
  const options = question.opts || []
  if ((!question.type || question.type === 'multiple_choice') && Number.isInteger(question.ans) && options[question.ans as number] !== undefined) {
    return `${String.fromCharCode(65 + (question.ans as number))}) ${options[question.ans as number]}`
  }
  if (question.type === 'true_false') return question.statement === true || question.ans === 0 ? 'Doğru' : question.statement === false || question.ans === 1 ? 'Yanlış' : (question.exp || question.explanation || '')
  if (question.type === 'multi_true_false' && question.statements) return question.statements.map((statement, index) => `${index + 1}) ${statement.correct ? 'D' : 'Y'}`).join('  ')
  if (question.type === 'matching' && question.pairs) return question.pairs.map(pair => `${pair.left} → ${pair.right}`).join('; ')
  if (question.type === 'ordering' && question.items && question.correctOrder) return question.correctOrder.map(index => question.items![index]).join(' → ')
  if (question.type === 'table_fill' && question.tableAnswers) return question.tableAnswers.join(', ')
  const reference = question.blank || question.referenceAnswer || (options.length === 1 ? options[0] : '')
  return reference || question.exp || question.explanation || ''
}

export function answerKeyHtml(questions: KeyQuestion[]): string {
  return `<div style="break-before:page"></div><div class="print-qpage"><img class="qp-qr" data-qn="K" alt="QR"><h2 style="font-size:14pt">Cevap anahtarı (öğretmen nüshası)</h2><ol style="list-style:none;padding-left:0">${questions.map((question, index) => `<li style="margin:4pt 0"><strong>${index + 1}.</strong> ${printableMath(answerKeyText(question))}</li>`).join('')}</ol></div>`
}
