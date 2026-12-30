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
      <div className="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-2xl border border-[#F1CBBE] bg-white p-5 shadow-2xl sm:p-8">
        <div className="mb-6 flex min-w-0 flex-col gap-5 border-b-2 border-[#7E3540] pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="shrink-0">
            <img src={logoSrc} alt={business.companyName || 'The Gifted Pencil'} className="h-16 w-auto max-w-[180px] rounded object-contain" />
          </div>
          <div className="min-w-0 flex-1 text-right text-sm text-[#6A5E57]">
            <p className="text-2xl font-bold tracking-wide text-[#7E3540]">TAX INVOICE</p>
            <p className="mt-1 whitespace-nowrap text-xs font-semibold text-[#252020]">Invoice No.: {invoice?.invoice_number || '—'}</p>
            <p className="whitespace-nowrap text-xs font-semibold text-[#252020]">Order ID: {orderIdDisplay}</p>
            <p className="mt-1 text-base font-bold text-[#672933]">{business.companyName || 'The Gifted Pencil'}</p>
            <p className="break-words">{[business.address, business.state].filter(Boolean).join(', ')}</p>
            <p className="break-words">{[business.phone, business.email].filter(Boolean).join(' · ')}</p>
            {business.gstin && <p className="break-words font-semibold text-[#252020]">GSTIN: {business.gstin}</p>}
            <p className="text-xs">{invoice?.invoice_source === 'offline' ? 'OFFLINE SALE' : 'ONLINE ORDER'}</p>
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
              <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-x-3 gap-y-3">
                <span className="text-[#6A5E57]">Invoice date</span><b className="text-right text-[#252020]">{dateText(invoice?.invoice_date || invoice?.created_at) || '—'}</b>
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
            <table className="w-full min-w-[760px] text-xs text-[#4E4440]">
              <thead className="bg-[#7E3540] text-left text-white">
                <tr>
                  <th className="p-3">Product / Item Description</th><th className="p-3 text-center">HSN</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-right">CGST</th><th className="p-3 text-right">SGST / IGST</th><th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1CBBE]">
                {items.map((item, index) => (
                  <tr key={`${item.product_id || item.product_name || 'item'}-${index}`} className={index % 2 ? 'bg-[#FFF7F1]' : ''}>
                    <td className="p-3 font-semibold text-[#252020]">{item.product_name || item.name || 'Product'}</td>
                    <td className="p-3 text-center">{item.hsn_code || '4820'}</td>
                    <td className="p-3 text-right">{item.quantity || item.qty || 1}</td>
                    <td className="p-3 text-right">{money(item.taxable_value)}</td>
                    <td className="p-3 text-right">{isIntra ? money(item.cgst_amount) : '—'}</td>
                    <td className="p-3 text-right">{isIntra ? money(item.sgst_amount) : isInter ? money(item.igst_amount) : money(item.gst_amount)}</td>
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
  );
}