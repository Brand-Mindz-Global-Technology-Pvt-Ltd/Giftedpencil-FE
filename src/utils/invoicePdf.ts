import logoImg from '../assets/Logo.jpg'
import { API_BASE_URL } from '../services/api'
import type { BackendOrder } from '../services/api'
import { resolveInvoiceGst, type GstSummary } from './gstInvoice'

/**
 * Optional tax/invoice fields if provided by backend in future responses.
 */
type OrderWithOptionalInvoiceFields = BackendOrder & {
  invoice_number?: string | null
  tax_amount?: number | string | null
  tax?: number | string | null
  gst_amount?: number | string | null
  amount_in_words?: string | null
  gst_summary?: GstSummary | null
  total_quantity?: number
  business?: {
    companyName?: string
    address?: string
    state?: string
    email?: string
    phone?: string
    logo?: string
    gstin?: string
    tax_enabled?: boolean
    authorizedSignatory?: string
    signatory_name?: string
    bankDetails?: {
      bankName?: string
      accountName?: string
      accountNumber?: string
      ifsc?: string
      branch?: string
    }
  }
  invoice_source?: 'online' | 'offline'
  shipping_discount_amount?: number | string | null
  customer_gstin?: string | null
  gstin?: string | null
  invoice_date?: string | null
  due_date?: string | null
}

interface EmbeddedJpeg {
  bytes: Uint8Array
  width: number
  height: number
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN_X = 42
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2

function sanitizePdfText(input: unknown): string {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapePdfLiteral(text: string): string {
  return sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function formatInr(amount: number | string | undefined | null): string {
  const num = Number(amount)
  if (!Number.isFinite(num)) return 'Rs. 0.00'
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatInvoiceDate(dateStr?: string): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return sanitizePdfText(dateStr)
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const clean = sanitizePdfText(text)
  if (!clean) return []
  const words = clean.split(' ')
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    if (!current) {
      if (word.length <= maxCharsPerLine) {
        current = word
      } else {
        for (let i = 0; i < word.length; i += maxCharsPerLine) {
          lines.push(word.slice(i, i + maxCharsPerLine))
        }
      }
      continue
    }

    if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ` ${word}`
    } else {
      lines.push(current)
      if (word.length <= maxCharsPerLine) {
        current = word
      } else {
        for (let i = 0; i < word.length; i += maxCharsPerLine) {
          const chunk = word.slice(i, i + maxCharsPerLine)
          if (i + maxCharsPerLine < word.length) {
            lines.push(chunk)
          } else {
            current = chunk
          }
        }
      }
    }
  }

  if (current) lines.push(current)
  return lines
}

function approximateTextWidth(text: string, fontSize: number, bold = false): number {
  const clean = sanitizePdfText(text)
  let units = 0
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]
    if ('ilI.,:;\'"!| '.includes(ch)) units += 0.28
    else if ('mwMW@%'.includes(ch)) units += 0.82
    else if (ch >= 'A' && ch <= 'Z') units += 0.66
    else units += 0.54
  }
  return units * fontSize * (bold ? 1.04 : 1)
}

function pdfY(topPt: number): number {
  return Number((PAGE_HEIGHT - topPt).toFixed(2))
}

/**
 * Loads Logo.jpg onto an offscreen canvas cropped tightly around the wordmark
 * on a warm cream backdrop matching the invoice header.
 */
async function loadBrandLogoJpeg(configuredLogo?: string | null): Promise<EmbeddedJpeg | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null
  }

  try {
    let usingBundledLogo = !configuredLogo
    let img: HTMLImageElement
    try {
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        if (configuredLogo) {
          el.crossOrigin = 'anonymous'
        }
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('Failed to load brand logo'))
        el.src = configuredLogo ? new URL(configuredLogo, API_BASE_URL).toString() : logoImg
      })
    } catch {
      if (!configuredLogo) return null
      usingBundledLogo = true
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('Failed to load fallback logo'))
        el.src = logoImg
      })
    }

    const srcW = img.naturalWidth || 4167
    const srcH = img.naturalHeight || 4167
    // Crop out excess outer white padding only for bundled Logo.jpg
    const cropX = usingBundledLogo ? Math.round(srcW * 0.22) : 0
    const cropY = usingBundledLogo ? Math.round(srcH * 0.355) : 0
    const cropW = usingBundledLogo ? Math.round(srcW * 0.56) : srcW
    const cropH = usingBundledLogo ? Math.round(srcH * 0.29) : srcH

    const targetW = 448
    const targetH = Math.max(120, Math.round((cropH / cropW) * targetW))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Match warm cream header background and multiply white JPEG pixels away
    ctx.fillStyle = '#FFF7F1'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH)
    ctx.globalCompositeOperation = 'source-over'

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    )
    if (!blob) return null

    const buffer = await blob.arrayBuffer()
    return {
      bytes: new Uint8Array(buffer),
      width: targetW,
      height: targetH,
    }
  } catch {
    return null
  }
}

class PdfPageBuilder {
  private ops: string[] = []

  rect(
    x: number,
    topPt: number,
    width: number,
    height: number,
    options: { fill?: string; stroke?: string; lineWidth?: number } = {}
  ) {
    const y = pdfY(topPt + height)
    this.ops.push('q')
    if (options.lineWidth) {
      this.ops.push(`${options.lineWidth.toFixed(2)} w`)
    }
    if (options.fill) {
      this.ops.push(`${options.fill} rg`)
    }
    if (options.stroke) {
      this.ops.push(`${options.stroke} RG`)
    }
    this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re`)
    if (options.fill && options.stroke) {
      this.ops.push('B')
    } else if (options.fill) {
      this.ops.push('f')
    } else if (options.stroke) {
      this.ops.push('S')
    }
    this.ops.push('Q')
  }

  line(x1: number, top1: number, x2: number, top2: number, color: string, lineWidth = 0.75) {
    this.ops.push('q')
    this.ops.push(`${lineWidth.toFixed(2)} w`)
    this.ops.push(`${color} RG`)
    this.ops.push(`${x1.toFixed(2)} ${pdfY(top1).toFixed(2)} m ${x2.toFixed(2)} ${pdfY(top2).toFixed(2)} l S`)
    this.ops.push('Q')
  }

  text(
    str: string,
    x: number,
    topBaselinePt: number,
    options: {
      font?: 'F1' | 'F2'
      size?: number
      color?: string
      align?: 'left' | 'right' | 'center'
    } = {}
  ) {
    const font = options.font || 'F1'
    const size = options.size || 10
    const color = options.color || '0.145 0.125 0.125'
    const clean = sanitizePdfText(str)
    let drawX = x
    if (options.align === 'right') {
      drawX = x - approximateTextWidth(clean, size, font === 'F2')
    } else if (options.align === 'center') {
      drawX = x - approximateTextWidth(clean, size, font === 'F2') / 2
    }

    this.ops.push('BT')
    this.ops.push(`/${font} ${size.toFixed(2)} Tf`)
    this.ops.push(`${color} rg`)
    this.ops.push(`1 0 0 1 ${drawX.toFixed(2)} ${pdfY(topBaselinePt).toFixed(2)} Tm`)
    this.ops.push(`(${escapePdfLiteral(clean)}) Tj`)
    this.ops.push('ET')
  }

  image(name: string, x: number, topPt: number, width: number, height: number) {
    const y = pdfY(topPt + height)
    this.ops.push('q')
    this.ops.push(`${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm`)
    this.ops.push(`/${name} Do`)
    this.ops.push('Q')
  }

  path(
    opsBuilder: (yFn: (topPt: number) => number) => string,
    options: { fill?: string; stroke?: string; lineWidth?: number } = {}
  ) {
    this.ops.push('q')
    if (options.lineWidth) this.ops.push(`${options.lineWidth.toFixed(2)} w`)
    if (options.fill) this.ops.push(`${options.fill} rg`)
    if (options.stroke) this.ops.push(`${options.stroke} RG`)
    this.ops.push('1 J 1 j')
    this.ops.push(opsBuilder(pdfY))
    if (options.fill && options.stroke) this.ops.push('B')
    else if (options.fill) this.ops.push('f')
    else if (options.stroke) this.ops.push('S')
    this.ops.push('Q')
  }

  toContentStream(): string {
    return this.ops.join('\n')
  }
}

/**
 * Compiles one or more PDF pages + optional embedded JPEG into a valid PDF 1.4 binary.
 */
function buildPdfBinary(pages: PdfPageBuilder[], logoJpeg: EmbeddedJpeg | null): Uint8Array {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = [0]
  let totalBytes = 0

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes)
    totalBytes += bytes.length
  }

  const pushText = (text: string) => {
    pushBytes(encoder.encode(text))
  }

  pushText('%PDF-1.4\n')
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))

  // Object 1: Catalog, Object 2: Pages, Object 3: Helvetica, Object 4: Helvetica-Bold
  const totalPageCount = pages.length
  const firstPageObjId = logoJpeg ? 6 : 5
  const pageObjIds = pages.map((_, idx) => firstPageObjId + idx * 2)

  // Obj 1: Catalog
  offsets.push(totalBytes)
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // Obj 2: Pages
  offsets.push(totalBytes)
  pushText(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPageCount} >>\nendobj\n`
  )

  // Obj 3: Helvetica
  offsets.push(totalBytes)
  pushText('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')

  // Obj 4: Helvetica-Bold
  offsets.push(totalBytes)
  pushText('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n')

  // Obj 5 (optional): Logo XObject
  if (logoJpeg) {
    offsets.push(totalBytes)
    pushText(
      `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logoJpeg.width} /Height ${logoJpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoJpeg.bytes.length} >>\nstream\n`
    )
    pushBytes(logoJpeg.bytes)
    pushText('\nendstream\nendobj\n')
  }

  // Page & Content objects
  const xObjectEntry = logoJpeg ? ' /XObject << /ImLogo 5 0 R >>' : ''
  pages.forEach((builder, idx) => {
    const pageObjId = firstPageObjId + idx * 2
    const contentObjId = pageObjId + 1
    const contentBytes = encoder.encode(builder.toContentStream())

    offsets.push(totalBytes)
    pushText(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjectEntry} >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    )

    offsets.push(totalBytes)
    pushText(`${contentObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`)
    pushBytes(contentBytes)
    pushText('\nendstream\nendobj\n')
  })

  // Xref table
  const xrefOffset = totalBytes
  const objectCount = offsets.length
  pushText(`xref\n0 ${objectCount}\n`)
  pushText('0000000000 65535 f \n')
  for (let i = 1; i < objectCount; i += 1) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }

  pushText(
    `trailer\n<< /Size ${objectCount} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  )

  const output = new Uint8Array(totalBytes)
  let cursor = 0
  for (const chunk of chunks) {
    output.set(chunk, cursor)
    cursor += chunk.length
  }
  return output
}

function buildAddressLines(order: OrderWithOptionalInvoiceFields): string[] {
  const snapshot = order.delivery_address || order.delivery_address_snapshot
  const lines: string[] = []

  if (snapshot?.addressLine) {
    lines.push(...wrapText(snapshot.addressLine, 40))
  } else if (snapshot && (snapshot.house_details || snapshot.street_area || snapshot.city)) {
    const line1 = [snapshot.house_details, snapshot.street_area].filter(Boolean).join(', ')
    const line2 = [
      snapshot.landmark ? `Near ${snapshot.landmark}` : '',
      snapshot.city,
      snapshot.state,
      snapshot.pincode,
    ]
      .filter(Boolean)
      .join(', ')
    if (line1) lines.push(...wrapText(line1, 40))
    if (line2) lines.push(...wrapText(line2, 40))
  } else if (order.address) {
    const cityStatePin = [order.city, order.state, order.pincode].filter(Boolean).join(', ')
    lines.push(...wrapText(order.address, 40))
    if (cityStatePin && !order.address.includes(cityStatePin)) {
      lines.push(...wrapText(cityStatePin, 40))
    }
  }

  const phone = snapshot?.phone || order.phone
  const email = snapshot?.email || order.email
  if (phone) lines.push(`Phone: ${sanitizePdfText(phone)}`)
  if (email) lines.push(...wrapText(`Email: ${email}`, 40))
  return lines
}

function drawFooter(page: PdfPageBuilder, pageNumber: number, totalPages: number) {
  const BURGUNDY = '0.494 0.208 0.251'
  const MUTED = '0.431 0.384 0.349'
  const BORDER = '0.910 0.816 0.780'

  page.line(MARGIN_X, 782, PAGE_WIDTH - MARGIN_X, 782, BORDER, 0.75)
  page.text('Thank you for shopping with The Gifted Pencil.', MARGIN_X, 798, {
    font: 'F2',
    size: 9,
    color: BURGUNDY,
  })
  page.text(
    'Generated from your recorded order details.',
    MARGIN_X,
    812,
    {
      font: 'F1',
      size: 8,
      color: MUTED,
    }
  )
  page.text(`Page ${pageNumber} of ${totalPages}`, PAGE_WIDTH - MARGIN_X, 812, {
    font: 'F1',
    size: 8,
    color: MUTED,
    align: 'right',
  })
}

function drawTableHeader(page: PdfPageBuilder, topPt: number) {
  const BURGUNDY = '0.494 0.208 0.251'
  const WHITE = '1.000 1.000 1.000'

  page.rect(MARGIN_X, topPt, CONTENT_WIDTH, 24, { fill: BURGUNDY })
  page.text('#', MARGIN_X + 8, topPt + 15.5, { font: 'F2', size: 8, color: WHITE })
  page.text('PRODUCT', MARGIN_X + 26, topPt + 15.5, { font: 'F2', size: 8, color: WHITE })
  page.text('HSN', MARGIN_X + 306, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('QTY', MARGIN_X + 354, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('RATE', MARGIN_X + 424, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('TOTAL', PAGE_WIDTH - MARGIN_X - 8, topPt + 15.5, {
    font: 'F2',
    size: 8,
    color: WHITE,
    align: 'right',
  })
}

export function getInvoiceFilename(order: BackendOrder): string {
  const fullOrder = order as OrderWithOptionalInvoiceFields
  const rawInvoiceNo = String(fullOrder.invoice_number || '').trim()
  const safeInvoiceNo = rawInvoiceNo.replace(/[^a-zA-Z0-9_-]/g, '')
  if (safeInvoiceNo) {
    return `Invoice-${safeInvoiceNo}.pdf`
  }

  const rawRef = String(order.order_reference || order.id || 'ORDER').trim()
  const safeRef = rawRef.replace(/[^a-zA-Z0-9_-]/g, '') || String(order.id)
  if (safeRef.toUpperCase().startsWith('TGP-')) {
    return `Invoice-${safeRef}.pdf`
  }
  return `Invoice-TGP-${safeRef}.pdf`
}

/**
 * Generates a branded PDF invoice from actual backend order data and downloads it.
 */
export async function downloadOrderInvoicePdf(order: BackendOrder): Promise<string> {
  const fullOrder = order as OrderWithOptionalInvoiceFields
  const business = fullOrder.business || {}
  const businessName = sanitizePdfText(business.companyName || 'Invoice')
  const logoJpeg = await loadBrandLogoJpeg(business.logo)

  const BURGUNDY = '0.494 0.208 0.251'
  const CREAM_BG = '1.000 0.969 0.945'
  const ROW_ALT_BG = '1.000 0.984 0.973'
  const BORDER = '0.910 0.816 0.780'
  const CHARCOAL = '0.145 0.125 0.125'
  const MUTED = '0.431 0.384 0.349'

  const pages: PdfPageBuilder[] = []
  let page = new PdfPageBuilder()
  pages.push(page)

  const PEACH_ACCENT = '0.965 0.875 0.835'
  const PEACH_STRIP = '0.996 0.945 0.918'
  const WHITE = '1.000 1.000 1.000'

  // 1. Top Branding Band (0 .. 74pt)
  const topBandH = 74
  page.rect(0, 0, PAGE_WIDTH, topBandH, { fill: CREAM_BG })
  page.rect(0, 0, PAGE_WIDTH, 3.5, { fill: BURGUNDY })

  // Right decorative peach under-curve + burgundy curve
  page.path(
    (y) =>
      `420.00 ${y(topBandH).toFixed(2)} m 472.00 ${y(topBandH).toFixed(2)} 504.00 ${y(28).toFixed(2)} 544.00 ${y(3.5).toFixed(2)} c ${PAGE_WIDTH.toFixed(2)} ${y(3.5).toFixed(2)} l ${PAGE_WIDTH.toFixed(2)} ${y(topBandH).toFixed(2)} l h`,
    { fill: PEACH_ACCENT }
  )
  page.path(
    (y) =>
      `444.00 ${y(topBandH).toFixed(2)} m 492.00 ${y(topBandH).toFixed(2)} 518.00 ${y(24).toFixed(2)} 556.00 ${y(3.5).toFixed(2)} c ${PAGE_WIDTH.toFixed(2)} ${y(3.5).toFixed(2)} l ${PAGE_WIDTH.toFixed(2)} ${y(topBandH).toFixed(2)} l h`,
    { fill: BURGUNDY }
  )

  // Minimal white open-book & pencil outline icon inside burgundy curve
  page.path(
    (y) =>
      `526.00 ${y(32).toFixed(2)} m 533.00 ${y(30).toFixed(2)} 540.00 ${y(32).toFixed(2)} 545.00 ${y(35).toFixed(2)} c 550.00 ${y(32).toFixed(2)} 557.00 ${y(30).toFixed(2)} 564.00 ${y(32).toFixed(2)} c 562.00 ${y(55).toFixed(2)} l 556.00 ${y(53).toFixed(2)} 550.00 ${y(54).toFixed(2)} 545.00 ${y(57).toFixed(2)} c 540.00 ${y(54).toFixed(2)} 534.00 ${y(53).toFixed(2)} 528.00 ${y(55).toFixed(2)} c h 545.00 ${y(35).toFixed(2)} m 545.00 ${y(57).toFixed(2)} l`,
    { stroke: WHITE, lineWidth: 1.35 }
  )
  page.path(
    (y) =>
      `548.00 ${y(42).toFixed(2)} m 559.00 ${y(23).toFixed(2)} l 562.00 ${y(25).toFixed(2)} l 551.00 ${y(44).toFixed(2)} l 547.00 ${y(46).toFixed(2)} l h`,
    { fill: BURGUNDY, stroke: WHITE, lineWidth: 1.25 }
  )
  page.path(
    (y) =>
      `541.00 ${y(24).toFixed(2)} m 539.50 ${y(20.5).toFixed(2)} l 545.00 ${y(23).toFixed(2)} m 545.00 ${y(19).toFixed(2)} l 549.00 ${y(24).toFixed(2)} m 550.50 ${y(20.5).toFixed(2)} l`,
    { stroke: WHITE, lineWidth: 1.1 }
  )

  if (logoJpeg) {
    const logoWidth = 96
    const logoHeight = Number(((logoJpeg.height / logoJpeg.width) * logoWidth).toFixed(2))
    const logoTop = Math.max(12, Math.round((topBandH - logoHeight) / 2))
    page.image('ImLogo', MARGIN_X, logoTop, logoWidth, logoHeight)
  } else {
    page.text('The Gifted', MARGIN_X, 34, { font: 'F2', size: 13.5, color: BURGUNDY })
    page.text('PENCIL', MARGIN_X + 16, 48, { font: 'F2', size: 10.5, color: CHARCOAL })
  }

  // Vertical divider + tagline beside logo
  page.line(MARGIN_X + 108, 17, MARGIN_X + 108, 57, BURGUNDY, 0.85)
  page.text('Journals, Planners &', MARGIN_X + 120, 32, { font: 'F1', size: 9.5, color: CHARCOAL })
  page.text('Creative Stationery', MARGIN_X + 120, 44, { font: 'F1', size: 9.5, color: CHARCOAL })
  page.line(MARGIN_X + 120, 52, MARGIN_X + 162, 52, BURGUNDY, 1.25)
  page.line(0, topBandH, PAGE_WIDTH, topBandH, BORDER, 0.8)

  // 2. Company Information Strip (74pt .. 108pt)
  const stripTop = topBandH
  const stripH = 34
  page.rect(0, stripTop, PAGE_WIDTH, stripH, { fill: WHITE })
  page.line(0, stripTop + stripH, PAGE_WIDTH, stripTop + stripH, BORDER, 0.8)

  const addrText = [business.address, business.state].filter(Boolean).join(', ') || '-'
  const addrLines = wrapText(addrText, 28).slice(0, 2)
  // Col 1: Location pin + Company Name & Address
  page.path(
    (y) => `${MARGIN_X + 4.5} ${y(stripTop + 17.5).toFixed(2)} m ${MARGIN_X + 1.5} ${y(stripTop + 13).toFixed(2)} ${MARGIN_X + 4.5} ${y(stripTop + 9.5).toFixed(2)} l ${MARGIN_X + 7.5} ${y(stripTop + 13).toFixed(2)} l ${MARGIN_X + 4.5} ${y(stripTop + 17.5).toFixed(2)} l h`,
    { stroke: BURGUNDY, lineWidth: 1.0 }
  )
  page.text(businessName, MARGIN_X + 13, stripTop + 13.5, { font: 'F2', size: 7.5, color: CHARCOAL })
  addrLines.forEach((ln, idx) => {
    page.text(ln, MARGIN_X + 13, stripTop + 22.5 + idx * 8.5, { font: 'F1', size: 6.8, color: MUTED })
  })

  // Divider 1
  const div1X = MARGIN_X + 162
  page.line(div1X, stripTop + 8, div1X, stripTop + stripH - 8, BORDER, 0.75)

  // Col 2: Phone
  const phoneX = div1X + 9
  page.path(
    (y) => `${phoneX + 1.5} ${y(stripTop + 11.5).toFixed(2)} m ${phoneX + 3.5} ${y(stripTop + 11.5).toFixed(2)} l ${phoneX + 4.2} ${y(stripTop + 14).toFixed(2)} l ${phoneX + 3} ${y(stripTop + 15).toFixed(2)} l ${phoneX + 5.5} ${y(stripTop + 17.5).toFixed(2)} l ${phoneX + 6.5} ${y(stripTop + 16.3).toFixed(2)} l ${phoneX + 8.8} ${y(stripTop + 17).toFixed(2)} l ${phoneX + 8.8} ${y(stripTop + 19).toFixed(2)} l ${phoneX + 5} ${y(stripTop + 19).toFixed(2)} ${phoneX + 1.5} ${y(stripTop + 15.5).toFixed(2)} ${phoneX + 1.5} ${y(stripTop + 11.5).toFixed(2)} c`,
    { stroke: BURGUNDY, lineWidth: 0.95 }
  )
  page.text(business.phone || '-', phoneX + 13, stripTop + 18.5, { font: 'F1', size: 7.4, color: CHARCOAL })

  // Divider 2
  const div2X = div1X + 92
  page.line(div2X, stripTop + 8, div2X, stripTop + stripH - 8, BORDER, 0.75)

  // Col 3: Email
  const mailX = div2X + 9
  page.rect(mailX + 0.5, stripTop + 12, 9.5, 6.8, { stroke: BURGUNDY, lineWidth: 0.9 })
  page.path(
    (y) => `${mailX + 0.8} ${y(stripTop + 12.5).toFixed(2)} m ${mailX + 5.25} ${y(stripTop + 16).toFixed(2)} l ${mailX + 9.7} ${y(stripTop + 12.5).toFixed(2)} l`,
    { stroke: BURGUNDY, lineWidth: 0.85 }
  )
  const emailStr = business.email || '-'
  const emailSize = emailStr.length > 26 ? 6.4 : 7.2
  page.text(emailStr, mailX + 13.5, stripTop + 18.5, { font: 'F1', size: emailSize, color: CHARCOAL })

  // Divider 3
  const div3X = div2X + 136
  page.line(div3X, stripTop + 8, div3X, stripTop + stripH - 8, BORDER, 0.75)

  // Col 4: GSTIN
  const gstinX = div3X + 9
  page.rect(gstinX + 1, stripTop + 11, 7.5, 9.5, { stroke: BURGUNDY, lineWidth: 0.9 })
  page.line(gstinX + 2.8, stripTop + 14.5, gstinX + 6.8, stripTop + 14.5, BURGUNDY, 0.75)
  page.line(gstinX + 2.8, stripTop + 17.5, gstinX + 6.8, stripTop + 17.5, BURGUNDY, 0.75)
  page.text(business.gstin ? `GSTIN: ${business.gstin}` : 'GSTIN: -', gstinX + 12, stripTop + 18.5, {
    font: 'F2',
    size: 7.2,
    color: CHARCOAL,
  })

  // 3. Centered Ribbon TAX INVOICE Title (116pt .. 138pt)
  const ribbonTop = stripTop + stripH + 9
  const ribbonH = 22
  const ribbonMidY = ribbonTop + ribbonH / 2
  const ribbonLeft = 226
  const ribbonRight = PAGE_WIDTH - 226
  page.line(MARGIN_X, ribbonMidY, ribbonLeft - 10, ribbonMidY, BURGUNDY, 1.1)
  page.line(ribbonRight + 10, ribbonMidY, PAGE_WIDTH - MARGIN_X, ribbonMidY, BURGUNDY, 1.1)
  page.path(
    (y) =>
      `${ribbonLeft + 8} ${y(ribbonTop).toFixed(2)} m ${ribbonRight - 8} ${y(ribbonTop).toFixed(2)} l ${ribbonRight} ${y(ribbonMidY).toFixed(2)} l ${ribbonRight - 8} ${y(ribbonTop + ribbonH).toFixed(2)} l ${ribbonLeft + 8} ${y(ribbonTop + ribbonH).toFixed(2)} l ${ribbonLeft} ${y(ribbonMidY).toFixed(2)} l h`,
    { fill: BURGUNDY }
  )
  page.text('TAX INVOICE', PAGE_WIDTH / 2, ribbonTop + 15, {
    font: 'F2',
    size: 11.5,
    color: WHITE,
    align: 'center',
  })

  // 4. Invoice Information Strip (146pt .. 182pt)
  const metaStripTop = ribbonTop + ribbonH + 9
  const metaStripH = 36
  page.rect(MARGIN_X, metaStripTop, CONTENT_WIDTH, metaStripH, {
    fill: PEACH_STRIP,
    stroke: BORDER,
    lineWidth: 0.75,
  })

  const headerInvoiceNumber = fullOrder.invoice_number ? String(fullOrder.invoice_number) : 'Not issued'
  const headerOrderReference = fullOrder.order_reference || String(fullOrder.id)
  const headerOrderId =
    fullOrder.order_reference && String(fullOrder.id) && fullOrder.order_reference !== String(fullOrder.id)
      ? `${fullOrder.order_reference} (#${fullOrder.id})`
      : headerOrderReference
  const invoiceDateDisplay = formatInvoiceDate(fullOrder.invoice_date || fullOrder.created_at)

  // Col 1: Invoice Date
  const c1X = MARGIN_X + 12
  page.rect(c1X, metaStripTop + 11, 13, 13, { stroke: BURGUNDY, lineWidth: 1.0 })
  page.line(c1X, metaStripTop + 15.5, c1X + 13, metaStripTop + 15.5, BURGUNDY, 0.9)
  page.line(c1X + 3.5, metaStripTop + 9, c1X + 3.5, metaStripTop + 12, BURGUNDY, 0.9)
  page.line(c1X + 9.5, metaStripTop + 9, c1X + 9.5, metaStripTop + 12, BURGUNDY, 0.9)
  page.text('Invoice Date', c1X + 19, metaStripTop + 14.5, { font: 'F1', size: 7.2, color: MUTED })
  page.text(invoiceDateDisplay, c1X + 19, metaStripTop + 26.5, { font: 'F2', size: 8.5, color: CHARCOAL })

  const mDiv1X = MARGIN_X + 152
  page.line(mDiv1X, metaStripTop + 7, mDiv1X, metaStripTop + metaStripH - 7, BORDER, 0.75)

  // Col 2: Invoice No.
  const c2X = mDiv1X + 12
  page.rect(c2X + 1, metaStripTop + 10.5, 10, 14, { stroke: BURGUNDY, lineWidth: 1.0 })
  page.line(c2X + 3.2, metaStripTop + 15, c2X + 8.8, metaStripTop + 15, BURGUNDY, 0.85)
  page.line(c2X + 3.2, metaStripTop + 18.5, c2X + 8.8, metaStripTop + 18.5, BURGUNDY, 0.85)
  page.text('Invoice No.', c2X + 17, metaStripTop + 14.5, { font: 'F1', size: 7.2, color: MUTED })
  const invSize = headerInvoiceNumber.length > 26 ? 6.8 : 8.0
  page.text(headerInvoiceNumber, c2X + 17, metaStripTop + 26.5, { font: 'F2', size: invSize, color: CHARCOAL })

  const mDiv2X = MARGIN_X + 344
  page.line(mDiv2X, metaStripTop + 7, mDiv2X, metaStripTop + metaStripH - 7, BORDER, 0.75)

  // Col 3: Order ID
  const c3X = mDiv2X + 12
  page.path(
    (y) => `${c3X} ${y(metaStripTop + 12).toFixed(2)} m ${c3X + 2.8} ${y(metaStripTop + 12).toFixed(2)} l ${c3X + 5} ${y(metaStripTop + 20.5).toFixed(2)} l ${c3X + 12} ${y(metaStripTop + 20.5).toFixed(2)} l ${c3X + 13.5} ${y(metaStripTop + 14.5).toFixed(2)} l ${c3X + 3.5} ${y(metaStripTop + 14.5).toFixed(2)} l`,
    { stroke: BURGUNDY, lineWidth: 1.0 }
  )
  page.text('Order ID', c3X + 19, metaStripTop + 14.5, { font: 'F1', size: 7.2, color: MUTED })
  const ordSize = headerOrderId.length > 24 ? 7.0 : 8.0
  page.text(headerOrderId, c3X + 19, metaStripTop + 26.5, { font: 'F2', size: ordSize, color: CHARCOAL })

  const headerHeight = metaStripTop + metaStripH

  // Customer & Order metadata cards
  const customerName =
    fullOrder.delivery_address?.customer_name ||
    fullOrder.delivery_address_snapshot?.customer_name ||
    fullOrder.customer_name ||
    'Customer'
  const addressLines = buildAddressLines(fullOrder)
  const billingGstin = (fullOrder.delivery_address as any)?.gstin || (fullOrder.delivery_address_snapshot as any)?.gstin || fullOrder.customer_gstin || fullOrder.gstin || ''
  const shippingDiscountAmount = Number(fullOrder.shipping_discount_amount || 0)
  if (billingGstin) addressLines.push(`GSTIN: ${billingGstin}`)
  const signatory = business.authorizedSignatory || business.signatory_name || ''

  const { items: gstItems, summary: gstSummary, words: amountWords } = resolveInvoiceGst(fullOrder)
  const deliveryAddress = fullOrder.delivery_address || fullOrder.delivery_address_snapshot || {}
  const itemQuantity = gstItems.reduce((total, item) => total + (Number(item.quantity ?? item.qty) || 0), 0) || 1
  const paymentStatus = String(fullOrder.payment_status || '').trim()
  const terms = ['paid', 'captured', 'success', 'successful'].includes(paymentStatus.toLowerCase())
    ? 'Paid in full'
    : paymentStatus || '-'
  const placeOfSupply = [
    gstSummary.place_of_supply,
    (deliveryAddress as any)?.country || (fullOrder as any).country,
  ].filter(Boolean).join(', ') || '-'
  const metaRows: Array<[string, string]> = [
    ['Order type:', fullOrder.invoice_source === 'offline' ? 'OFFLINE SALE' : 'ONLINE ORDER'],
  ]
  if (fullOrder.due_date) {
    metaRows.push(['Due date:', formatInvoiceDate(fullOrder.due_date)])
  }
  metaRows.push(
    ['Terms:', terms],
    ['Order status:', fullOrder.order_status || '-'],
    ['Items:', String(itemQuantity)],
    ['Grand total:', `INR ${Number(gstSummary.grand_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
  )

  const metaRowsWithLines = metaRows.map(([label, value]) => ({
    label,
    value,
    valueSize: label === 'Grand total:' ? 9.6 : 8.8,
    highlight: label === 'Grand total:',
  }))
  const cardTop = headerHeight + 14
  const leftCardH = 44 + Math.max(1, addressLines.length) * 13.5 + 10
  const rightCardH = 34 + metaRowsWithLines.length * 16 + 10
    const cardH = Math.max(leftCardH, rightCardH)

  page.rect(MARGIN_X, cardTop, 250, cardH, {
    fill: '1.000 1.000 1.000',
    stroke: BORDER,
    lineWidth: 0.75,
  })
  page.text('BILLED & SHIPPED TO', MARGIN_X + 12, cardTop + 19, {
    font: 'F2',
    size: 8,
    color: BURGUNDY,
  })
  page.text(customerName, MARGIN_X + 12, cardTop + 36, {
    font: 'F2',
    size: 10.5,
    color: CHARCOAL,
  })
  addressLines.forEach((line, idx) => {
    page.text(line, MARGIN_X + 12, cardTop + 52 + idx * 13.5, {
      font: 'F1',
      size: 8.8,
      color: MUTED,
    })
  })

  const rightCardX = MARGIN_X + 262
  const rightCardW = CONTENT_WIDTH - 262
  page.rect(rightCardX, cardTop, rightCardW, cardH, {
    fill: CREAM_BG,
    stroke: BORDER,
    lineWidth: 0.75,
  })
  page.text('INVOICE DETAILS', rightCardX + 12, cardTop + 19, {
    font: 'F2',
    size: 8,
    color: BURGUNDY,
  })
  let metaCursorY = cardTop + 38
  metaRowsWithLines.forEach(({ label, value, valueSize, highlight }) => {
    page.text(label, rightCardX + 12, metaCursorY, {
      font: 'F1',
      size: 8.8,
      color: MUTED,
    })
    page.text(value, rightCardX + rightCardW - 12, metaCursorY, {
      font: 'F2',
      size: valueSize,
      color: highlight ? BURGUNDY : CHARCOAL,
      align: 'right',
    })
    metaCursorY += 16
  })
  page.text(`Place of supply: ${placeOfSupply}`, rightCardX + 12, metaCursorY + 2, {
    font: 'F1',
    size: 8.2,
    color: MUTED,
  })
  const isIntraState = gstSummary.supply_type === 'intra_state'
  const isInterState = gstSummary.supply_type === 'inter_state'
  // Line items table
  let cursorTop = cardTop + cardH + 20
  drawTableHeader(page, cursorTop)
  cursorTop += 24

  const lineItems = gstItems.map((item) => ({
    name: item.product_name || item.name || 'Product',
    hsn: item.hsn_code || '4820',
    quantity: Number(item.quantity ?? item.qty) || 1,
    unitPrice: Number(item.price ?? item.unit_price) || 0,
    taxableValue: Number(item.taxable_value) || 0,
    cgstAmount: Number(item.cgst_amount) || 0,
    sgstAmount: Number(item.sgst_amount) || 0,
    igstAmount: Number(item.igst_amount) || 0,
    gstAmount: Number(item.gst_amount) || 0,
    lineTotal: Number(item.net_total ?? item.total_price ?? item.total) || 0,
  }))

  lineItems.forEach((item, index) => {
    const nameLines = wrapText(item.name, 48)
    const linesToDraw = nameLines.length > 0 ? nameLines : ['Product']
    const rowHeight = Math.max(24, 12 + linesToDraw.length * 11)

    if (cursorTop + rowHeight > 740) {
      page = new PdfPageBuilder()
      pages.push(page)
      cursorTop = 44
      drawTableHeader(page, cursorTop)
      cursorTop += 24
    }

    if (index % 2 === 1) {
      page.rect(MARGIN_X, cursorTop, CONTENT_WIDTH, rowHeight, { fill: ROW_ALT_BG })
    }
    page.line(MARGIN_X, cursorTop + rowHeight, PAGE_WIDTH - MARGIN_X, cursorTop + rowHeight, BORDER, 0.5)

    const baseTextTop = cursorTop + 15
    page.text(String(index + 1), MARGIN_X + 8, baseTextTop, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
    })

    linesToDraw.forEach((lineText, lineIdx) => {
      page.text(lineText, MARGIN_X + 26, baseTextTop + lineIdx * 11, {
        font: lineIdx === 0 ? 'F2' : 'F1',
        size: 8.5,
        color: CHARCOAL,
      })
    })

    page.text(item.hsn, MARGIN_X + 306, baseTextTop, { font: 'F1', size: 8, color: MUTED, align: 'right' })
    page.text(String(item.quantity), MARGIN_X + 354, baseTextTop, { font: 'F1', size: 8.5, color: CHARCOAL, align: 'right' })
    page.text(formatInr(item.unitPrice), MARGIN_X + 424, baseTextTop, { font: 'F1', size: 8, color: CHARCOAL, align: 'right' })
    page.text(formatInr(item.lineTotal), PAGE_WIDTH - MARGIN_X - 8, baseTextTop, { font: 'F2', size: 8.5, color: CHARCOAL, align: 'right' })

    cursorTop += rowHeight
  })

  // Totals & GST Breakup block
  const summaryRows: Array<{ label: string; value: string }> = [
    { label: 'Subtotal', value: formatInr(gstSummary.gross_subtotal) },
  ]

  if (gstSummary.discount_amount > 0) {
    summaryRows.push({ label: 'Product Discount', value: '-' + formatInr(gstSummary.discount_amount) })
  }

  summaryRows.push({ label: 'Taxable Value', value: formatInr(gstSummary.taxable_subtotal) })

  if (isIntraState) {
    summaryRows.push({ label: 'CGST (9%)', value: formatInr(gstSummary.cgst_amount) })
    summaryRows.push({ label: 'SGST (9%)', value: formatInr(gstSummary.sgst_amount) })
  } else if (isInterState) {
    summaryRows.push({ label: 'IGST (18%)', value: formatInr(gstSummary.igst_amount) })
  } else {
    summaryRows.push({ label: 'GST (18% - State Pending)', value: formatInr(gstSummary.total_gst) })
  }

  summaryRows.push({
    label: 'Shipping Charges',
    value: gstSummary.shipping_fee === 0 ? 'Free (Rs. 0.00)' : formatInr(gstSummary.shipping_fee),
  })

  if (shippingDiscountAmount > 0) {
    summaryRows.push({ label: 'Shipping Discount', value: '-' + formatInr(shippingDiscountAmount) })
  }
  const summaryBoxHeight = 16 + summaryRows.length * 16 + 30
  if (cursorTop + 18 + summaryBoxHeight + 52 > 775) {
    page = new PdfPageBuilder()
    pages.push(page)
    cursorTop = 44
  }

  const summaryTop = cursorTop + 16
  const leftBoxW = 258
  const wordLines = wrapText(amountWords, 46)
  const bank = business.bankDetails || {}
  const bankLines = [
    bank.bankName ? `Bank: ${bank.bankName}${bank.branch ? ` (${bank.branch})` : ''}` : '',
    bank.accountName ? `A/C Name: ${bank.accountName}` : '',
    bank.accountNumber ? `A/C No.: ${bank.accountNumber}` : '',
    bank.ifsc ? `IFSC: ${bank.ifsc}` : '',
  ].filter(Boolean)

  const wordsBoxH = 24 + Math.max(1, wordLines.length) * 12 + 8
  page.rect(MARGIN_X, summaryTop, leftBoxW, wordsBoxH, { fill: CREAM_BG, stroke: BORDER, lineWidth: 0.75 })
  page.text('AMOUNT IN WORDS', MARGIN_X + 10, summaryTop + 16, { font: 'F2', size: 7.5, color: BURGUNDY })
  wordLines.forEach((wl, wIdx) => {
    page.text(wl, MARGIN_X + 10, summaryTop + 30 + wIdx * 12, { font: 'F1', size: 8.5, color: CHARCOAL })
  })

  let leftCursorY = summaryTop + wordsBoxH + 8
  if (bankLines.length > 0) {
    const bankBoxH = 22 + bankLines.length * 11 + 6
    page.rect(MARGIN_X, leftCursorY, leftBoxW, bankBoxH, { fill: '1.000 1.000 1.000', stroke: BORDER, lineWidth: 0.75 })
    page.text('BANK DETAILS', MARGIN_X + 10, leftCursorY + 15, { font: 'F2', size: 7.5, color: BURGUNDY })
    bankLines.forEach((bl, bIdx) => {
      page.text(bl, MARGIN_X + 10, leftCursorY + 28 + bIdx * 11, { font: 'F1', size: 8, color: MUTED })
    })
    leftCursorY += bankBoxH + 8
  }

  if (gstSummary.state_warning) {
    const warnLines = wrapText(gstSummary.state_warning, 46)
    const warnBoxH = 22 + Math.max(1, warnLines.length) * 11 + 6
    page.rect(MARGIN_X, leftCursorY, leftBoxW, warnBoxH, { fill: CREAM_BG, stroke: BURGUNDY, lineWidth: 0.75 })
    page.text('TAX CLASSIFICATION NOTICE', MARGIN_X + 10, leftCursorY + 15, { font: 'F2', size: 7.5, color: BURGUNDY })
    warnLines.forEach((wl, wIdx) => {
      page.text(wl, MARGIN_X + 10, leftCursorY + 28 + wIdx * 11, { font: 'F1', size: 8, color: CHARCOAL })
    })
  }

  const summaryX = PAGE_WIDTH - MARGIN_X - 236
  const summaryW = 236

  page.rect(summaryX, summaryTop, summaryW, summaryBoxHeight, {
    fill: '1.000 1.000 1.000',
    stroke: BORDER,
    lineWidth: 0.75,
  })

  summaryRows.forEach((row, idx) => {
    const rowY = summaryTop + 18 + idx * 16
    page.text(row.label, summaryX + 12, rowY, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
    })
    page.text(row.value, summaryX + summaryW - 12, rowY, {
      font: 'F1',
      size: 8.5,
      color: CHARCOAL,
      align: 'right',
    })
  })

  const totalBarTop = summaryTop + 14 + summaryRows.length * 16 + 4
  page.rect(summaryX, totalBarTop, summaryW, 28, { fill: CREAM_BG })
  page.line(summaryX, totalBarTop, summaryX + summaryW, totalBarTop, BORDER, 0.75)
  page.text('Grand Total', summaryX + 12, totalBarTop + 18, {
    font: 'F2',
    size: 10,
    color: BURGUNDY,
  })
  page.text(formatInr(gstSummary.grand_total), summaryX + summaryW - 12, totalBarTop + 18, {
    font: 'F2',
    size: 10.5,
    color: BURGUNDY,
    align: 'right',
  })

  const sigTop = summaryTop + summaryBoxHeight + 28
  page.text(`For ${businessName}`, PAGE_WIDTH - MARGIN_X, sigTop, {
    font: 'F2',
    size: 8.5,
    color: CHARCOAL,
    align: 'right',
  })
  if (signatory) {
    page.text(signatory, PAGE_WIDTH - MARGIN_X, sigTop + 12, {
      font: 'F2',
      size: 8.5,
      color: CHARCOAL,
      align: 'right',
    })
  }
  page.text(signatory ? 'Authorized Signatory' : '', PAGE_WIDTH - MARGIN_X, sigTop + 26, {
    font: 'F1',
    size: 8,
    color: MUTED,
    align: 'right',
  })

  // Apply footers across all pages
  pages.forEach((p, idx) => {
    drawFooter(p, idx + 1, pages.length)
  })

  const pdfBytes = buildPdfBinary(pages, logoJpeg)
  const pdfBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer
  const blob = new Blob([pdfBuffer], { type: 'application/pdf' })
  const filename = getInvoiceFilename(order)

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1500)

  return filename
}
