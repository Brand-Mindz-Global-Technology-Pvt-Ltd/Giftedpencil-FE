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
      align?: 'left' | 'right'
    } = {}
  ) {
    const font = options.font || 'F1'
    const size = options.size || 10
    const color = options.color || '0.145 0.125 0.125'
    const clean = sanitizePdfText(str)
    let drawX = x
    if (options.align === 'right') {
      drawX = x - approximateTextWidth(clean, size, font === 'F2')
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

function drawTableHeader(page: PdfPageBuilder, topPt: number, gstLabel = 'GST') {
  const BURGUNDY = '0.494 0.208 0.251'
  const WHITE = '1.000 1.000 1.000'

  page.rect(MARGIN_X, topPt, CONTENT_WIDTH, 24, { fill: BURGUNDY })
  page.text('#', MARGIN_X + 8, topPt + 15.5, { font: 'F2', size: 8, color: WHITE })
  page.text('PRODUCT', MARGIN_X + 26, topPt + 15.5, { font: 'F2', size: 8, color: WHITE })
  page.text('HSN', MARGIN_X + 214, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('QTY', MARGIN_X + 242, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('RATE', MARGIN_X + 294, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text('TAXABLE', MARGIN_X + 350, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
  page.text(gstLabel, MARGIN_X + 454, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' })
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

  // Header band. Keep company details in a wrapped right-side column so they cannot
  // extend into the logo/tagline area.
  const companyDetails = [
    [business.address, business.state].filter(Boolean).join(', '),
    business.phone,
    business.email,
    business.gstin ? `GSTIN: ${business.gstin}` : '',
  ].filter((detail): detail is string => Boolean(detail))
  const companyDetailLines = companyDetails.flatMap((detail) => wrapText(detail, 42))
  const headerInvoiceNumber = fullOrder.invoice_number ? String(fullOrder.invoice_number) : 'Not issued'
  const headerOrderReference = fullOrder.order_reference || String(fullOrder.id)
  const headerOrderId = fullOrder.order_reference && String(fullOrder.id) && fullOrder.order_reference !== String(fullOrder.id)
    ? `${fullOrder.order_reference} (#${fullOrder.id})`
    : headerOrderReference
  const headerHeight = Math.max(122, 100 + Math.max(1, companyDetailLines.length) * 10 + 12)
  page.rect(0, 0, PAGE_WIDTH, headerHeight, { fill: CREAM_BG })
  page.rect(0, 0, PAGE_WIDTH, 3.5, { fill: BURGUNDY })
  page.line(0, headerHeight, PAGE_WIDTH, headerHeight, BORDER, 1)

  if (logoJpeg) {
    const logoWidth = 104
    const logoHeight = Number(((logoJpeg.height / logoJpeg.width) * logoWidth).toFixed(2))
    page.image('ImLogo', MARGIN_X, 18, logoWidth, logoHeight)
    page.text('Journals, Planners & Creative Stationery', MARGIN_X, 86, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
    })
  } else {
    page.text('The Gifted Pencil', MARGIN_X, 48, {
      font: 'F2',
      size: 18,
      color: BURGUNDY,
    })
    page.text('Journals, Planners & Creative Stationery', MARGIN_X, 68, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
    })
  }

  page.text('TAX INVOICE', PAGE_WIDTH - MARGIN_X, 40, {
    font: 'F2',
    size: 19,
    color: BURGUNDY,
    align: 'right',
  })
  page.text(`Invoice No.: ${headerInvoiceNumber}`, PAGE_WIDTH - MARGIN_X, 56, {
    font: 'F2',
    size: 7.2,
    color: CHARCOAL,
    align: 'right',
  })
  page.text(`Order ID: ${headerOrderId}`, PAGE_WIDTH - MARGIN_X, 68, {
    font: 'F2',
    size: 7.2,
    color: CHARCOAL,
    align: 'right',
  })
  page.text(businessName, PAGE_WIDTH - MARGIN_X, 86, {
    font: 'F2',
    size: 9.5,
    color: CHARCOAL,
    align: 'right',
  })
  companyDetailLines.forEach((line, index) => {
    page.text(line, PAGE_WIDTH - MARGIN_X, 100 + index * 10, {
      font: 'F1',
      size: 8,
      color: MUTED,
      align: 'right',
    })
  })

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
    ['Invoice date:', formatInvoiceDate(fullOrder.invoice_date || fullOrder.created_at)],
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
  const cardTop = headerHeight + 18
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
  const gstHeaderLabel = isIntraState ? 'CGST / SGST' : isInterState ? 'IGST (18%)' : 'GST (18%)'

  // Line items table
  let cursorTop = cardTop + cardH + 20
  drawTableHeader(page, cursorTop, gstHeaderLabel)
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
    const nameLines = wrapText(item.name, 32)
    const linesToDraw = nameLines.length > 0 ? nameLines : ['Product']
    const gstLineCount = isIntraState ? 2 : 1
    const rowHeight = Math.max(24, 12 + Math.max(linesToDraw.length, gstLineCount) * 11)

    if (cursorTop + rowHeight > 740) {
      page = new PdfPageBuilder()
      pages.push(page)
      cursorTop = 44
      drawTableHeader(page, cursorTop, gstHeaderLabel)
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

    page.text(item.hsn, MARGIN_X + 214, baseTextTop, { font: 'F1', size: 8, color: MUTED, align: 'right' })
    page.text(String(item.quantity), MARGIN_X + 242, baseTextTop, { font: 'F1', size: 8.5, color: CHARCOAL, align: 'right' })
    page.text(formatInr(item.unitPrice), MARGIN_X + 294, baseTextTop, { font: 'F1', size: 8, color: CHARCOAL, align: 'right' })
    page.text(formatInr(item.taxableValue), MARGIN_X + 350, baseTextTop, { font: 'F1', size: 8, color: CHARCOAL, align: 'right' })
    if (isIntraState) {
      page.text(`CGST (9%): ${formatInr(item.cgstAmount)}`, MARGIN_X + 454, baseTextTop, { font: 'F1', size: 7.3, color: CHARCOAL, align: 'right' })
      page.text(`SGST (9%): ${formatInr(item.sgstAmount)}`, MARGIN_X + 454, baseTextTop + 10.5, { font: 'F1', size: 7.3, color: CHARCOAL, align: 'right' })
    } else {
      page.text(formatInr(isInterState ? item.igstAmount : item.gstAmount), MARGIN_X + 454, baseTextTop, { font: 'F1', size: 8, color: CHARCOAL, align: 'right' })
    }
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
