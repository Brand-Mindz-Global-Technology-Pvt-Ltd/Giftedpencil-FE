import * as XLSX from 'xlsx';

export interface AccountSaleRow {
  id: number;
  order_reference: string;
  customer_name: string;
  products: string;
  quantity: number;
  amount: number;
  created_at: string;
  type: 'Online' | 'Offline';
  payment_method?: string;
}

export interface AccountSalesSummary {
  totalOrders: number;
  totalSales: number;
  onlineOrders?: number;
  onlineSales?: number;
  offlineOrders?: number;
  offlineSales?: number;
}

export interface AccountReportFilters {
  type: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

const formatDateTime = (value: string): string => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatInr = (value: number): string =>
  `Rs. ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function exportAccountReportExcel(
  rows: AccountSaleRow[],
  summary: AccountSalesSummary,
  filters: AccountReportFilters
): string {
  const totalOrders = Number(summary.totalOrders || 0);
  const totalSales = Number(Number(summary.totalSales || 0).toFixed(2));
  const onlineOrders = Number(summary.onlineOrders || 0);
  const onlineSales = Number(Number(summary.onlineSales || 0).toFixed(2));
  const offlineOrders = Number(summary.offlineOrders || 0);
  const offlineSales = Number(Number(summary.offlineSales || 0).toFixed(2));

  const aoa: Array<Array<string | number>> = [
    ['THE GIFTED PENCIL - ACCOUNT SALES REPORT', '', '', '', '', '', ''],
    [
      `Type: ${(filters.type || 'all').toUpperCase()}`,
      `From: ${filters.startDate || 'All'}`,
      `To: ${filters.endDate || 'All'}`,
      `Search: ${filters.search || '-'}`,
      '',
      '',
      '',
    ],
    [],
    ['TOTAL ORDERS', 'TOTAL SALES AMOUNT', 'ONLINE ORDERS', 'ONLINE SALES AMOUNT', 'OFFLINE ORDERS', 'OFFLINE SALES AMOUNT', ''],
    [
      totalOrders,
      totalSales,
      onlineOrders,
      onlineSales,
      offlineOrders,
      offlineSales,
      '',
    ],
    [],
    ['Order ID', 'Customer Name', 'Products', 'Quantity', 'Amount', 'Date & Time', 'Type'],
    ...rows.map((row) => [
      row.order_reference || String(row.id),
      row.customer_name || 'Customer',
      row.products || 'Order Item',
      Number(row.quantity || 0),
      Number(Number(row.amount || 0).toFixed(2)),
      formatDateTime(row.created_at),
      row.type,
    ]),
  ];

  const salesSheet = XLSX.utils.aoa_to_sheet(aoa);
  salesSheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];
  salesSheet['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 10 }, { hpt: 20 }, { hpt: 22 }, { hpt: 10 }, { hpt: 22 }];
  salesSheet['!cols'] = [
    { wch: 28 },
    { wch: 24 },
    { wch: 42 },
    { wch: 22 },
    { wch: 18 },
    { wch: 24 },
    { wch: 12 },
  ];

  // Apply currency number formatting on summary amounts and table Amount column
  const currencyFmt = '"₹"#,##0.00';
  ['B5', 'D5', 'F5'].forEach((addr) => {
    if (salesSheet[addr]) salesSheet[addr].z = currencyFmt;
  });
  for (let r = 8; r < 8 + rows.length; r++) {
    const cellAddr = XLSX.utils.encode_cell({ r, c: 4 });
    if (salesSheet[cellAddr]) salesSheet[cellAddr].z = currencyFmt;
  }

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metric: 'Total Orders', Value: totalOrders },
    { Metric: 'Total Sales Amount (INR)', Value: totalSales },
    { Metric: 'Online Orders', Value: onlineOrders },
    { Metric: 'Online Sales Amount (INR)', Value: onlineSales },
    { Metric: 'Offline Orders', Value: offlineOrders },
    { Metric: 'Offline Sales Amount (INR)', Value: offlineSales },
    { Metric: 'Filter Type', Value: (filters.type || 'all').toUpperCase() },
    { Metric: 'From Date', Value: filters.startDate || 'All' },
    { Metric: 'To Date', Value: filters.endDate || 'All' },
    { Metric: 'Search', Value: filters.search || '-' },
  ]);
  summarySheet['!cols'] = [{ wch: 26 }, { wch: 28 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, salesSheet, 'Sales Report');
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `TGP-Account-Sales-Report-${stamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

// --- A4 Landscape PDF builder (841.89 x 595.28 pt) ---
const PAGE_W = 841.89;
const PAGE_H = 595.28;
const MARGIN_X = 36;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const sanitizePdfText = (value: unknown): string =>
  String(value ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const escapePdfLiteral = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const wrapText = (text: string, maxChars: number): string[] => {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

class LandscapePdfPage {
  private ops: string[] = [];

  rect(x: number, top: number, w: number, h: number, opts: { fill?: string; stroke?: string; lineWidth?: number }) {
    const y = PAGE_H - top - h;
    if (opts.fill && opts.stroke) {
      this.ops.push(`q ${opts.fill} rg ${opts.stroke} RG ${opts.lineWidth ?? 0.75} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B Q`);
    } else if (opts.fill) {
      this.ops.push(`q ${opts.fill} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
    } else if (opts.stroke) {
      this.ops.push(`q ${opts.stroke} RG ${opts.lineWidth ?? 0.75} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`);
    }
  }

  line(x1: number, top1: number, x2: number, top2: number, color: string, width = 0.5) {
    const y1 = PAGE_H - top1;
    const y2 = PAGE_H - top2;
    this.ops.push(`q ${color} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
  }

  text(
    raw: unknown,
    x: number,
    baselineTop: number,
    opts: { font?: 'F1' | 'F2'; size?: number; color?: string; align?: 'left' | 'right' } = {}
  ) {
    const str = sanitizePdfText(raw);
    if (!str) return;
    const size = opts.size ?? 8.5;
    const font = opts.font ?? 'F1';
    const color = opts.color ?? '0.145 0.125 0.125';
    const approxW = str.length * size * 0.51;
    const drawX = opts.align === 'right' ? x - approxW : x;
    const y = PAGE_H - baselineTop;
    this.ops.push(`q ${color} rg BT /${font} ${size} Tf ${drawX.toFixed(2)} ${y.toFixed(2)} Td (${escapePdfLiteral(str)}) Tj ET Q`);
  }

  toStream(): string {
    return this.ops.join('\n');
  }
}

function buildLandscapePdfBytes(pages: LandscapePdfPage[]): Uint8Array {
  const objects: Array<{ id: number; body: string }> = [
    { id: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' },
    { id: 2, body: '' },
    { id: 3, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>' },
    { id: 4, body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>' },
  ];

  const pageIds: number[] = [];
  let nextId = 5;
  for (const p of pages) {
    const pageId = nextId++;
    const contentId = nextId++;
    pageIds.push(pageId);
    const stream = p.toStream();
    objects.push({
      id: pageId,
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
    });
    objects.push({
      id: contentId,
      body: `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    });
  }
  objects[1].body = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets[obj.id] = pdf.length;
    pdf += `${obj.id} 0 obj\n${obj.body}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

export function exportAccountReportPdf(
  rows: AccountSaleRow[],
  summary: AccountSalesSummary,
  filters: AccountReportFilters
): string {
  const BURGUNDY = '0.494 0.208 0.251';
  const CREAM_BG = '1.000 0.969 0.945';
  const ALT_BG = '1.000 0.984 0.973';
  const BORDER = '0.890 0.812 0.776';
  const CHARCOAL = '0.145 0.125 0.125';
  const MUTED = '0.416 0.369 0.341';
  const WHITE = '1.000 1.000 1.000';

  const pages: LandscapePdfPage[] = [];
  let page = new LandscapePdfPage();
  pages.push(page);

  // Header
  page.rect(0, 0, PAGE_W, 74, { fill: CREAM_BG });
  page.rect(0, 0, PAGE_W, 3.5, { fill: BURGUNDY });
  page.line(0, 74, PAGE_W, 74, BORDER, 1);

  page.text('THE GIFTED PENCIL - ACCOUNT SALES REPORT', MARGIN_X, 32, { font: 'F2', size: 15, color: BURGUNDY });
  const filterLabel = `Type: ${(filters.type || 'all').toUpperCase()}  |  Period: ${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}${filters.search ? `  |  Search: ${filters.search}` : ''}`;
  page.text(filterLabel, MARGIN_X, 52, { font: 'F1', size: 8.5, color: MUTED });
  page.text(`Generated: ${formatDateTime(new Date().toISOString())}`, PAGE_W - MARGIN_X, 32, { font: 'F1', size: 8.5, color: MUTED, align: 'right' });

  // Four aligned summary cards at top of PDF
  const boxTop = 86;
  const gap = 10;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const summaryBoxes = [
    {
      title: 'TOTAL ORDERS',
      primary: String(Number(summary.totalOrders || 0)),
      sub: 'All paid orders',
      fill: WHITE,
    },
    {
      title: 'TOTAL SALES AMOUNT',
      primary: formatInr(summary.totalSales || 0),
      sub: 'Online + Offline',
      fill: WHITE,
    },
    {
      title: 'ONLINE ORDERS',
      primary: String(Number(summary.onlineOrders || 0)),
      sub: `Sales: ${formatInr(summary.onlineSales || 0)}`,
      fill: CREAM_BG,
    },
    {
      title: 'OFFLINE ORDERS',
      primary: String(Number(summary.offlineOrders || 0)),
      sub: `Sales: ${formatInr(summary.offlineSales || 0)}`,
      fill: CREAM_BG,
    },
  ];

  summaryBoxes.forEach((box, idx) => {
    const bx = MARGIN_X + idx * (boxW + gap);
    page.rect(bx, boxTop, boxW, 52, { fill: box.fill, stroke: BORDER, lineWidth: 0.75 });
    page.text(box.title, bx + 10, boxTop + 14, { font: 'F2', size: 7.2, color: MUTED });
    page.text(box.primary, bx + 10, boxTop + 31, { font: 'F2', size: 12.5, color: BURGUNDY });
    page.text(box.sub, bx + 10, boxTop + 45, { font: 'F1', size: 7.5, color: CHARCOAL });
  });

  const drawHeader = (targetPage: LandscapePdfPage, topPt: number) => {
    targetPage.rect(MARGIN_X, topPt, CONTENT_W, 24, { fill: BURGUNDY });
    targetPage.text('ORDER ID', MARGIN_X + 8, topPt + 15.5, { font: 'F2', size: 8, color: WHITE });
    targetPage.text('CUSTOMER NAME', MARGIN_X + 152, topPt + 15.5, { font: 'F2', size: 8, color: WHITE });
    targetPage.text('PRODUCTS', MARGIN_X + 276, topPt + 15.5, { font: 'F2', size: 8, color: WHITE });
    targetPage.text('QTY', MARGIN_X + 528, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' });
    targetPage.text('AMOUNT', MARGIN_X + 610, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' });
    targetPage.text('DATE & TIME', MARGIN_X + 626, topPt + 15.5, { font: 'F2', size: 8, color: WHITE });
    targetPage.text('TYPE', PAGE_W - MARGIN_X - 8, topPt + 15.5, { font: 'F2', size: 8, color: WHITE, align: 'right' });
  };

  let cursorTop = 150;
  drawHeader(page, cursorTop);
  cursorTop += 24;

  rows.forEach((row, idx) => {
    const refLines = wrapText(row.order_reference || String(row.id), 24);
    const custLines = wrapText(row.customer_name || 'Customer', 20);
    const prodLines = wrapText(row.products || 'Order Item', 38);
    const maxLines = Math.max(refLines.length, custLines.length, prodLines.length, 1);
    const rowH = Math.max(22, 10 + maxLines * 10.5);

    if (cursorTop + rowH > PAGE_H - 42) {
      page = new LandscapePdfPage();
      pages.push(page);
      cursorTop = 36;
      drawHeader(page, cursorTop);
      cursorTop += 24;
    }

    if (idx % 2 === 1) {
      page.rect(MARGIN_X, cursorTop, CONTENT_W, rowH, { fill: ALT_BG });
    }
    page.line(MARGIN_X, cursorTop + rowH, PAGE_W - MARGIN_X, cursorTop + rowH, BORDER, 0.5);

    const baseY = cursorTop + 14;
    refLines.forEach((l, i) => page.text(l, MARGIN_X + 8, baseY + i * 10.5, { font: 'F2', size: 7.8, color: CHARCOAL }));
    custLines.forEach((l, i) => page.text(l, MARGIN_X + 152, baseY + i * 10.5, { font: 'F1', size: 8, color: CHARCOAL }));
    prodLines.forEach((l, i) => page.text(l, MARGIN_X + 276, baseY + i * 10.5, { font: 'F1', size: 7.8, color: CHARCOAL }));
    page.text(String(row.quantity || 0), MARGIN_X + 528, baseY, { font: 'F1', size: 8, color: CHARCOAL, align: 'right' });
    page.text(formatInr(row.amount || 0), MARGIN_X + 610, baseY, { font: 'F2', size: 8, color: BURGUNDY, align: 'right' });
    page.text(formatDateTime(row.created_at), MARGIN_X + 626, baseY, { font: 'F1', size: 7.5, color: MUTED });
    page.text(row.type, PAGE_W - MARGIN_X - 8, baseY, { font: 'F2', size: 8, color: CHARCOAL, align: 'right' });

    cursorTop += rowH;
  });

  pages.forEach((p, idx) => {
    p.line(MARGIN_X, PAGE_H - 28, PAGE_W - MARGIN_X, PAGE_H - 28, BORDER, 0.5);
    p.text('The Gifted Pencil — Consolidated Online & Offline Account Sales Report', MARGIN_X, PAGE_H - 14, { font: 'F1', size: 7.5, color: MUTED });
    p.text(`Page ${idx + 1} of ${pages.length}`, PAGE_W - MARGIN_X, PAGE_H - 14, { font: 'F1', size: 7.5, color: MUTED, align: 'right' });
  });

  const bytes = buildLandscapePdfBytes(pages);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `TGP-Account-Sales-Report-${stamp}.pdf`;
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
