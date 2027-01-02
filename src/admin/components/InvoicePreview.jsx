import { MapPin, Phone, Mail, FileText, Calendar, ShoppingCart } from 'lucide-react';
import { resolveInvoiceGst } from '../../utils/gstInvoice';
import defaultLogo from '../assets/Imgaes/Logo.jpg';
import { API_BASE_URL } from '../../services/api';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateText = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
const optionalShippingDiscount = (invoice) => {
  const value = Number(invoice?.shipping_discount_amount);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

export default function InvoicePreview({ invoice, onClose, onDownload, onPrint }) {
  const business = invoice?.business || {};
  const address = invoice?.delivery_address || invoice?.delivery_address_snapshot || {};
  const { items, summary, words } = resolveInvoiceGst(invoice);
  const bank = business.bankDetails || {};
  const hasBank = Object.values(bank).some((value) => String(value || '').trim());
  const logoSrc = business.logo ? new URL(business.logo, API_BASE_URL).toString() : defaultLogo;
  const isIntra = summary.supply_type === 'intra_state';
  const isInter = summary.supply_type === 'inter_state';
  const shippingDiscount = optionalShippingDiscount(invoice);
  const billingGstin = address.gstin || invoice?.customer_gstin || invoice?.gstin || '';
  const signatory = business.authorizedSignatory || business.signatory_name || '';
  const itemQuantity = items.reduce((total, item) => total + (Number(item.quantity ?? item.qty) || 0), 0) || 1;
  const paymentStatus = String(invoice?.payment_status || '').trim();
  const terms = ['paid', 'captured', 'success', 'successful'].includes(paymentStatus.toLowerCase()) ? 'Paid in full' : paymentStatus || '—';
  const placeOfSupply = [summary.place_of_supply, address.country || invoice?.country].filter(Boolean).join(', ') || '—';
  const orderIdDisplay = invoice?.order_reference && invoice?.id && String(invoice.order_reference) !== String(invoice.id) ? `${invoice.order_reference} (#${invoice.id})` : invoice?.order_reference || invoice?.id || '—';
  const taxTypeLabel = isIntra
    ? 'Intra-State · CGST 9% + SGST 9%'
    : isInter
      ? 'Inter-State · IGST 18%'
      : 'State classification pending';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#672933]/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-2xl border border-[#F1CBBE] bg-white shadow-2xl">
        {/* 1. Top Branding Section */}
        <div className="relative overflow-hidden border-b border-[#EBD2C8] bg-[#FFF7F1]">
          <div className="h-1.5 w-full bg-[#7E3540]" />
          <div className="relative flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-8 sm:py-5">
            <div className="relative z-10 flex flex-wrap items-center gap-4 sm:gap-5">
              <img
                src={logoSrc}
                alt={business.companyName || 'The Gifted Pencil'}
                className="h-14 w-auto max-w-[165px] object-contain mix-blend-multiply sm:h-16"
              />
              <div className="hidden h-11 w-px bg-[#7E3540]/60 sm:block" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium leading-snug text-[#252020] sm:text-base">
                  Journals, Planners &amp;
                  <br />
                  Creative Stationery
                </p>
                <div className="mt-2 h-0.5 w-12 bg-[#7E3540]" aria-hidden="true" />
              </div>
            </div>

            {/* Decorative right burgundy curve & white open-book + pencil icon */}
            <div className="pointer-events-none hidden sm:block" aria-hidden="true">
              <svg
                viewBox="0 0 260 110"
                className="absolute right-0 top-0 h-full w-[240px]"
                preserveAspectRatio="none"
              >
                <path d="M55,110 C125,105 160,35 210,0 L260,0 L260,110 Z" fill="#F6DFD5" />
                <path d="M80,110 C145,100 175,30 222,0 L260,0 L260,110 Z" fill="#7E3540" />
              </svg>
              <div className="relative z-10 mr-3 flex h-14 w-16 items-center justify-center">
                <svg viewBox="0 0 64 54" className="h-11 w-12 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 14 C16 11, 25 13, 32 18 C39 13, 48 11, 56 14 L54 43 C47 40, 38 41, 32 46 C26 41, 17 40, 10 43 Z" />
                  <path d="M32 18 L32 46" />
                  <path d="M35 27 L48 8 L52 11 L39 30 L34 32 Z" fill="#7E3540" />
                  <path d="M35 27 L48 8 L52 11 L39 30 L34 32 Z" />
                  <path d="M27 7 L25 3 M32 6 L32 2 M37 7 L39 3" strokeWidth="1.8" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Company Information Strip */}
        <div className="grid grid-cols-1 gap-3 border-b border-[#F1CBBE] bg-white px-5 py-3 text-xs text-[#4E4440] sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.5fr_auto_1fr_auto_1.2fr_auto_1.1fr] lg:items-center">
          <div className="flex items-start gap-2.5 min-w-0">
            <MapPin size={16} className="mt-0.5 shrink-0 text-[#7E3540]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold text-[#252020]">{business.companyName || 'The Gifted Pencil'}</p>
              <p className="break-words text-[#6A5E57]">{[business.address, business.state].filter(Boolean).join(', ') || '—'}</p>
            </div>
          </div>
          <div className="hidden h-7 w-px bg-[#EBD2C8] lg:block" aria-hidden="true" />
          <div className="flex items-center gap-2 min-w-0">
            <Phone size={15} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
            <span className="truncate font-medium text-[#252020]">{business.phone || '—'}</span>
          </div>
          <div className="hidden h-7 w-px bg-[#EBD2C8] lg:block" aria-hidden="true" />
          <div className="flex items-center gap-2 min-w-0">
            <Mail size={15} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
            <span className="break-all font-medium text-[#252020]">{business.email || '—'}</span>
          </div>
          <div className="hidden h-7 w-px bg-[#EBD2C8] lg:block" aria-hidden="true" />
          <div className="flex items-center gap-2 min-w-0">
            <FileText size={15} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
            <span className="truncate font-semibold text-[#252020]">
              {business.gstin ? `GSTIN: ${business.gstin}` : 'GSTIN: —'}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-8">
          {/* 3. Centered Ribbon TAX INVOICE Title */}
          <div className="mb-5 flex items-center gap-4">
            <div className="h-[1.5px] flex-1 bg-[#7E3540]/75" />
            <div
              className="bg-[#7E3540] px-8 py-2 text-center font-serif text-lg font-semibold tracking-[0.14em] text-white sm:px-10 sm:text-xl"
              style={{ clipPath: 'polygon(12px 0%, calc(100% - 12px) 0%, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0% 50%)' }}
            >
              TAX INVOICE
            </div>
            <div className="h-[1.5px] flex-1 bg-[#7E3540]/75" />
          </div>

          {/* 4. Invoice Information Strip */}
          <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-[#F1CBBE] bg-[#FEF1EA] px-4 py-3.5 sm:grid-cols-3 sm:divide-x sm:divide-[#EBD2C8]">
            <div className="flex items-center gap-3 sm:pr-4">
              <Calendar size={20} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#6A5E57]">Invoice Date</p>
                <p className="text-sm font-bold text-[#252020]">{dateText(invoice?.invoice_date || invoice?.created_at) || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:px-4">
              <FileText size={20} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#6A5E57]">Invoice No.</p>
                <p className="break-all text-sm font-bold text-[#252020]">{invoice?.invoice_number || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 sm:pl-4">
              <ShoppingCart size={20} className="shrink-0 text-[#7E3540]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#6A5E57]">Order ID</p>
                <p className="break-all text-sm font-bold text-[#252020]">{orderIdDisplay}</p>
              </div>
            </div>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-[#F1CBBE] bg-[#FFF7F1] p-4 text-sm text-[#4E4440]">
              <h3 className="mb-2 text-xs font-bold tracking-widest text-[#7E3540]">BILLED TO</h3>
              <p className="font-semibold text-[#252020]">{address.customer_name || invoice?.customer_name || '—'}</p>
              <p>{address.addressLine || invoice?.address || '—'}</p>
              <p>{[address.phone || invoice?.phone, address.email || invoice?.email].filter(Boolean).join(' · ')}</p>
              {billingGstin && <p>GSTIN: <b>{billingGstin}</b></p>}
            </section>
            <div>
              <h3 className="mb-2 text-sm font-bold tracking-widest text-[#7E3540]">INVOICE DETAILS</h3>
              <section className="rounded-xl border border-[#F1CBBE] bg-[#FFF7F1] p-4 text-sm text-[#4E4440]">
                <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2.5">
                  <span className="text-[#6A5E57]">Order Type</span><b className="text-right text-[#252020]">{invoice?.invoice_source === 'offline' ? 'OFFLINE SALE' : 'ONLINE ORDER'}</b>
                  {invoice?.due_date && <><span className="text-[#6A5E57]">Due date</span><b className="text-right text-[#252020]">{dateText(invoice.due_date)}</b></>}
                  <span className="text-[#6A5E57]">Terms</span><b className="text-right text-[#252020]">{terms}</b>
                  <span className="text-[#6A5E57]">Order status</span><b className="text-right text-[#252020]">{invoice?.order_status || '—'}</b>
                  <span className="text-[#6A5E57]">Items</span><b className="text-right text-[#252020]">{itemQuantity}</b>
                  <span className="text-[#6A5E57]">Grand total</span><b className="text-right text-lg text-[#7E3540]">{money(summary.grand_total)}</b>
                </div>
                <p className="mt-4 border-t border-[#F1CBBE] pt-3 text-[#6A5E57]">Place of supply: <b className="text-[#252020]">{placeOfSupply}</b></p>
              </section>
            </div>
          </div>

        <div className="mb-6 rounded-xl border border-[#F1CBBE] bg-white p-1">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs text-[#4E4440]">
              <thead className="bg-[#7E3540] text-left text-white">
                <tr>
                  <th className="w-10 p-3">#</th><th className="p-3">Product</th><th className="p-3 text-center">HSN</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Rate</th><th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1CBBE]">
                {items.map((item, index) => (
                  <tr key={`${item.product_id || item.product_name || 'item'}-${index}`} className={index % 2 ? 'bg-[#FFF7F1]' : ''}>
                    <td className="p-3 text-[#6A5E57]">{index + 1}</td>
                    <td className="p-3 font-semibold text-[#252020]">{item.product_name || item.name || 'Product'}</td>
                    <td className="p-3 text-center">{item.hsn_code || '4820'}</td>
                    <td className="p-3 text-right">{item.quantity || item.qty || 1}</td>
                    <td className="p-3 text-right">{money(item.price ?? item.unit_price)}</td>
                    <td className="p-3 text-right font-semibold">{money(item.net_total ?? item.total_price ?? item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid items-start gap-5 sm:grid-cols-[1fr_280px]">
          <div className="space-y-3 text-sm text-[#4E4440]">
            <div className="rounded-xl border border-[#F1CBBE] bg-[#FFF7F1] p-4"><span className="font-semibold text-[#7E3540]">Amount in Words: </span>{words}</div>
            {summary.state_warning && <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{summary.state_warning}</div>}
            {hasBank && <div className="rounded-xl border border-[#F1CBBE] p-4"><b className="text-[#7E3540]">Bank Details</b>{bank.bankName && <div>Bank: {bank.bankName}</div>}{bank.accountName && <div>Account Name: {bank.accountName}</div>}{bank.accountNumber && <div>Account No.: {bank.accountNumber}</div>}{bank.ifsc && <div>IFSC: {bank.ifsc}</div>}{bank.branch && <div>Branch: {bank.branch}</div>}</div>}
          </div>
          <div className="rounded-xl border border-[#F1CBBE] bg-[#FFF7F1] p-4 text-right text-sm text-[#4E4440]">
            <div className="mb-1 flex justify-between gap-4"><span>Subtotal</span><b>{money(summary.gross_subtotal)}</b></div>
            {summary.discount_amount > 0 && <div className="flex justify-between gap-4 text-[#8A9A7B]"><span>Product Discount</span><b>-{money(summary.discount_amount)}</b></div>}
            <div className="flex justify-between gap-4"><span>Taxable Value</span><b>{money(summary.taxable_subtotal)}</b></div>
            {isIntra ? <><div className="flex justify-between gap-4"><span>CGST (9%)</span><b>{money(summary.cgst_amount)}</b></div><div className="flex justify-between gap-4"><span>SGST (9%)</span><b>{money(summary.sgst_amount)}</b></div></> : isInter ? <div className="flex justify-between gap-4"><span>IGST (18%)</span><b>{money(summary.igst_amount)}</b></div> : <div className="flex justify-between gap-4"><span>GST (18%)</span><b>{money(summary.total_gst)}</b></div>}
            <div className="flex justify-between gap-4"><span>Shipping Charges</span><b>{summary.shipping_fee === 0 ? 'Free' : money(summary.shipping_fee)}</b></div>
            {shippingDiscount > 0 && <div className="flex justify-between gap-4 text-[#8A9A7B]"><span>Shipping Discount</span><b>-{money(shippingDiscount)}</b></div>}
            <div className="mt-3 flex justify-between gap-4 border-t-2 border-[#7E3540] pt-3 text-base font-bold text-[#672933]"><span>Grand Total</span><span>{money(summary.grand_total)}</span></div>
          </div>
        </div>

          <div className="mt-6 flex flex-col gap-1 border-t border-[#F1CBBE] pt-4 text-xs text-[#6A5E57] sm:flex-row sm:items-end sm:justify-between">
            <div><p>Thank you for shopping with The Gifted Pencil.</p>{signatory && <p className="mt-3 font-semibold text-[#672933]">For {business.companyName || 'The Gifted Pencil'} · {signatory}</p>}</div>
            <div className="flex gap-2"><button className="admin-btn-secondary" onClick={onClose}>Close</button><button className="admin-btn-primary" onClick={onPrint}>Print</button><button className="admin-btn-primary" onClick={onDownload}>Download PDF</button></div>
          </div>
        </div>
      </div>
    </div>
  );
}