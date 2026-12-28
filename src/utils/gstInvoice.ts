export interface GstLineItem {
  product_id?: number | string;
  product_name?: string;
  name?: string;
  quantity?: number;
  qty?: number;
  price?: number | string;
  unit_price?: number | string;
  total_price?: number | string;
  total?: number | string;
  hsn_code?: string;
  gst_rate?: number;
  taxable_value?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
  gst_amount?: number;
  net_total?: number;
}

export interface GstSummary {
  hsn_code: string;
  gst_rate: number;
  gst_inclusive: boolean;
  supply_type: 'intra_state' | 'inter_state' | 'unconfigured';
  state_warning?: string | null;
  business_state: string;
  place_of_supply: string;
  gross_subtotal: number;
  discount_amount: number;
  taxable_subtotal: number;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_gst: number;
  shipping_fee: number;
  grand_total: number;
}

const toPaise = (val: unknown): number => {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
const fromPaise = (p: number): number => Number((p / 100).toFixed(2));
const STATE_ALIASES: Record<string, string> = {
  tn: 'tamil nadu',
  tamilnadu: 'tamil nadu',
  ka: 'karnataka',
  mh: 'maharashtra',
  dl: 'delhi',
  kl: 'kerala',
  ap: 'andhra pradesh',
  ts: 'telangana',
  tg: 'telangana',
  gj: 'gujarat',
  rj: 'rajasthan',
  up: 'uttar pradesh',
  wb: 'west bengal',
  py: 'puducherry',
  pondicherry: 'puducherry',
};

const normState = (v: unknown): string => {
  const cleaned = String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return STATE_ALIASES[cleaned] || cleaned;
};

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function intWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const cr = Math.floor(num / 10000000);
  const lk = Math.floor((num % 10000000) / 100000);
  const th = Math.floor((num % 100000) / 1000);
  const hd = Math.floor((num % 1000) / 100);
  const rest = num % 100;
  if (cr) parts.push(`${intWords(cr)} Crore`);
  if (lk) parts.push(`${twoDigits(lk)} Lakh`);
  if (th) parts.push(`${twoDigits(th)} Thousand`);
  if (hd) parts.push(`${ONES[hd]} Hundred`);
  if (rest) parts.push(twoDigits(rest));
  return parts.join(' ');
}

export function amountInWords(amount: unknown): string {
  const p = Math.max(0, toPaise(amount));
  const rupees = Math.floor(p / 100);
  const paise = p % 100;
  const rPart = `${intWords(rupees)} Rupee${rupees === 1 ? '' : 's'}`;
  return paise > 0 ? `${rPart} and ${twoDigits(paise)} Paise Only` : `${rPart} Only`;
}

export function resolveInvoiceGst(invoice: any): { items: GstLineItem[]; summary: GstSummary; words: string } {
  const business = invoice?.business || {};
  const address = invoice?.delivery_address || invoice?.delivery_address_snapshot || {};
  const rawItems: GstLineItem[] = Array.isArray(invoice?.items) && invoice.items.length > 0
    ? invoice.items
    : [{
        product_name: 'Order Items',
        quantity: Number(invoice?.total_quantity) || 1,
        price: Number(invoice?.subtotal ?? invoice?.total_price ?? 0),
        total_price: Number(invoice?.subtotal ?? invoice?.total_price ?? 0),
      }];

  if (invoice?.gst_summary && rawItems.every((it) => it.taxable_value !== undefined)) {
    return {
      items: rawItems,
      summary: invoice.gst_summary as GstSummary,
      words: invoice.amount_in_words || amountInWords(invoice.gst_summary.grand_total ?? invoice.total_price),
    };
  }

  const gstRate = 18;
  const hsnCode = '4820';
  const bizState = normState(business.state);
  const custState = normState(address.state || invoice?.state);
  const hasBiz = Boolean(bizState);
  const hasCust = Boolean(custState);
  const isIntra = hasBiz && hasCust && bizState === custState;
  const isInter = hasBiz && hasCust && bizState !== custState;
  const supplyType: 'intra_state' | 'inter_state' | 'unconfigured' = isIntra
    ? 'intra_state'
    : isInter
      ? 'inter_state'
      : 'unconfigured';
  const stateWarning = !hasBiz && !hasCust
    ? 'Registered business state and customer delivery state are missing; CGST/SGST vs IGST classification requires both states.'
    : !hasBiz
      ? 'Registered business state is missing in Admin Company Settings; CGST/SGST vs IGST classification cannot be determined.'
      : !hasCust
        ? 'Customer delivery state is missing on this order; CGST/SGST vs IGST classification cannot be determined.'
        : null;

  const grossList = rawItems.map((it) => {
    const qty = Number(it.quantity ?? it.qty ?? 1) || 1;
    const unit = Number(it.price ?? it.unit_price ?? 0);
    const total = it.total_price != null ? Number(it.total_price) : it.total != null ? Number(it.total) : unit * qty;
    return toPaise(total);
  });

  const grossSubtotalPaise = grossList.reduce((s, v) => s + v, 0);
  const discountPaise = Math.min(grossSubtotalPaise, Math.max(0, toPaise(invoice?.discount_amount || 0)));

  let remDiscount = discountPaise;
  const items = rawItems.map((it, idx) => {
    const grossPaise = grossList[idx];
    let discPaise = 0;
    if (discountPaise > 0 && grossSubtotalPaise > 0) {
      if (idx === rawItems.length - 1) {
        discPaise = remDiscount;
      } else {
        discPaise = Math.min(remDiscount, Math.round((grossPaise / grossSubtotalPaise) * discountPaise));
        remDiscount -= discPaise;
      }
    }
    const netPaise = Math.max(0, grossPaise - discPaise);
    const taxablePaise = Math.round(netPaise / (1 + gstRate / 100));
    const gstPaise = netPaise - taxablePaise;
    const cgstPaise = isIntra ? Math.floor(gstPaise / 2) : 0;
    const sgstPaise = isIntra ? gstPaise - cgstPaise : 0;
    const igstPaise = isInter ? gstPaise : 0;
    return {
      ...it,
      hsn_code: it.hsn_code || hsnCode,
      gst_rate: gstRate,
      taxable_value: fromPaise(taxablePaise),
      cgst_amount: fromPaise(cgstPaise),
      sgst_amount: fromPaise(sgstPaise),
      igst_amount: fromPaise(igstPaise),
      gst_amount: fromPaise(gstPaise),
      net_total: fromPaise(netPaise),
    };
  });

  const taxableSub = items.reduce((s, i) => s + toPaise(i.taxable_value), 0);
  const cgstSum = items.reduce((s, i) => s + toPaise(i.cgst_amount), 0);
  const sgstSum = items.reduce((s, i) => s + toPaise(i.sgst_amount), 0);
  const igstSum = items.reduce((s, i) => s + toPaise(i.igst_amount), 0);
  const gstSum = items.reduce((s, i) => s + toPaise(i.gst_amount), 0);
  const shippingPaise = Math.max(0, toPaise(invoice?.shipping_fee || 0));
  const grandPaise = toPaise(invoice?.total_price ?? fromPaise(taxableSub + gstSum + shippingPaise));

  return {
    items,
    summary: {
      hsn_code: hsnCode,
      gst_rate: gstRate,
      gst_inclusive: true,
      supply_type: supplyType,
      state_warning: stateWarning,
      business_state: business.state || '',
      place_of_supply: address.state || invoice?.state || '',
      gross_subtotal: fromPaise(grossSubtotalPaise),
      discount_amount: fromPaise(discountPaise),
      taxable_subtotal: fromPaise(taxableSub),
      cgst_rate: isIntra ? 9 : 0,
      sgst_rate: isIntra ? 9 : 0,
      igst_rate: isInter ? 18 : 0,
      cgst_amount: fromPaise(cgstSum),
      sgst_amount: fromPaise(sgstSum),
      igst_amount: fromPaise(igstSum),
      total_gst: fromPaise(gstSum),
      shipping_fee: fromPaise(shippingPaise),
      grand_total: fromPaise(grandPaise),
    },
    words: amountInWords(fromPaise(grandPaise)),
  };
}
