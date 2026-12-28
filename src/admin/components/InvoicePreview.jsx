import { resolveInvoiceGst } from '../../utils/gstInvoice';
import defaultLogo from '../assets/Imgaes/Logo.jpg';
import { API_BASE_URL } from '../../services/api';

export default function InvoicePreview({ invoice, onClose, onDownload, onPrint }) {
  const business = invoice.business || {};
  const address = invoice.delivery_address || invoice.delivery_address_snapshot || {};
  const { items, summary, words } = resolveInvoiceGst(invoice);
  const bank = business.bankDetails || {};
  const hasBank = Boolean(bank.bankName || bank.accountNumber || bank.ifsc);
  const logoSrc = business.logo ? new URL(business.logo, API_BASE_URL).toString() : defaultLogo;
  const money = (value) => `Rs. ${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const isIntra = summary.supply_type === 'intra_state';
  const isInter = summary.supply_type === 'inter_state';
  const taxTypeLabel = isIntra
    ? 'Intra-State (CGST 9% + SGST 9%)'
    : isInter
      ? 'Inter-State (IGST 18%)'
      : 'Pending State Configuration';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-xl border border-[#B9827F] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b-2 border-[#7E3540] pb-4">
          <div className="flex items-start gap-3">
            <img src={logoSrc} alt={business.companyName || 'The Gifted Pencil'} className="h-12 w-auto object-contain rounded" />
            <div>
              <h2 className="text-xl font-bold text-[#7E3540]">{business.companyName || 'The Gifted Pencil'}</h2>
              <p className="text-xs text-gray-600">{business.address || ''}{business.state ? `, ${business.state}` : ''}</p>
              <p className="text-xs text-gray-600">{[business.email, business.phone].filter(Boolean).join(' • ')}</p>
              {business.gstin && <p className="text-xs font-semibold text-gray-700">GSTIN: {business.gstin}</p>}
            </div>
          </div>
          <div className="sm:text-right">
            <h3 className="text-xl font-bold text-[#7E3540]">TAX INVOICE</h3>
            <p className="text-xs font-semibold text-gray-800">{invoice.invoice_number}</p>
            <p className="text-xs text-gray-600">Date: {new Date(invoice.invoice_date || invoice.created_at).toLocaleDateString('en-IN')}</p>
            <p className="text-xs text-gray-600">Order: {invoice.order_reference || invoice.id}</p>
            <span className="mt-1 inline-block rounded-full bg-[#FFF7F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#7E3540] border border-[#E3CFC6]">
              {invoice.invoice_source === 'offline' ? 'OFFLINE SALE' : 'ONLINE ORDER'}
            </span>
          </div>
        </div>

        <div className="mb-5 grid gap-4 rounded-lg border border-[#E3CFC6] bg-[#FFF7F1] p-4 text-xs sm:grid-cols-2">
          <div>
            <div className="font-bold uppercase text-[#7E3540] mb-1">Billed &amp; Shipped To</div>
            <div className="font-semibold text-gray-900">{address.customer_name || invoice.customer_name}</div>
            <div className="text-gray-700">{address.addressLine || invoice.address}</div>
            {summary.place_of_supply && <div className="text-gray-700">Place of Supply: <b>{summary.place_of_supply}</b></div>}
            <div className="text-gray-700">{[address.phone || invoice.phone, address.email || invoice.email].filter(Boolean).join(' • ')}</div>
          </div>
          <div>
            <div className="font-bold uppercase text-[#7E3540] mb-1">Payment &amp; Tax Details</div>
            <div>Method: <b>{invoice.payment_method || '-'}</b></div>
            <div>Status: <b>{invoice.payment_status || '-'}</b></div>
            <div>Tax Type: <b>{taxTypeLabel}</b></div>
            {summary.state_warning && (
              <div className="mt-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900">
                {summary.state_warning}
              </div>
            )}
            <div className="text-[11px] text-gray-500 mt-0.5">All product prices are GST-inclusive (18%).</div>
          </div>
        </div>

        <div className="mb-5 overflow-x-auto rounded-lg border border-[#E3CFC6]">
          <table className="w-full text-xs">
            <thead className="bg-[#7E3540] text-left text-white">
              <tr>
                <th className="p-2">#</th>
                <th className="p-2">Product</th>
                <th className="p-2 text-center">HSN</th>
                <th className="p-2 text-right">Qty</th>
                <th className="p-2 text-right">Unit Price</th>
                <th className="p-2 text-right">Taxable</th>
                <th className="p-2 text-right">{isIntra ? 'CGST (9%) + SGST (9%)' : isInter ? 'IGST (18%)' : 'GST (18%)'}</th>
                <th className="p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE1DB]">
              {items.map((item, index) => (
                <tr key={`${item.product_id}-${index}`}>
                  <td className="p-2">{index + 1}</td>
                  <td className="p-2 font-medium text-gray-900">{item.product_name || item.name}</td>
                  <td className="p-2 text-center text-gray-600">{item.hsn_code || '4820'}</td>
                  <td className="p-2 text-right">{item.quantity || item.qty}</td>
                  <td className="p-2 text-right">{money(item.price || item.unit_price)}</td>
                  <td className="p-2 text-right">{money(item.taxable_value)}</td>
                  <td className="p-2 text-right">
                    {isIntra ? (
                      <div className="leading-tight">
                        <div>CGST (9%): {money(item.cgst_amount)}</div>
                        <div>SGST (9%): {money(item.sgst_amount)}</div>
                      </div>
                    ) : (
                      money(isInter ? item.igst_amount : item.gst_amount)
                    )}
                  </td>
                  <td className="p-2 text-right font-semibold">{money(item.net_total ?? item.total_price ?? item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 items-start">
          <div className="space-y-2 text-xs">
            <div className="rounded-lg border border-[#E3CFC6] bg-[#FAF4F0] p-3">
              <span className="font-semibold text-[#7E3540]">Amount in Words: </span>
              <span className="text-gray-800">{words}</span>
            </div>
            {hasBank && (
              <div className="rounded-lg border border-[#E3CFC6] p-3 text-gray-700">
                <div className="font-semibold text-[#7E3540] mb-1">Bank Details</div>
                {bank.bankName && <div>Bank: {bank.bankName}{bank.branch ? ` (${bank.branch})` : ''}</div>}
                {bank.accountName && <div>Account Name: {bank.accountName}</div>}
                {bank.accountNumber && <div>Account No.: {bank.accountNumber}</div>}
                {bank.ifsc && <div>IFSC: {bank.ifsc}</div>}
              </div>
            )}
          </div>

          <div className="ml-auto w-full max-w-xs space-y-1 text-right text-xs">
            <div>Taxable Value: <b>{money(summary.taxable_subtotal)}</b></div>
            {isIntra ? (
              <>
                <div>CGST (9%): <b>{money(summary.cgst_amount)}</b></div>
                <div>SGST (9%): <b>{money(summary.sgst_amount)}</b></div>
              </>
            ) : isInter ? (
              <div>IGST (18%): <b>{money(summary.igst_amount)}</b></div>
            ) : (
              <div>GST (18% - State Pending): <b>{money(summary.total_gst)}</b></div>
            )}
            <div>Shipping: <b>{summary.shipping_fee === 0 ? 'Free' : money(summary.shipping_fee)}</b></div>
            {summary.discount_amount > 0 && <div>Discount (applied): <b>-{money(summary.discount_amount)}</b></div>}
            <div className="mt-2 flex justify-between rounded bg-[#FFF7F1] border border-[#E3CFC6] p-3 text-sm font-bold text-[#7E3540]">
              <span>Grand Total</span>
              <span>{money(summary.grand_total)}</span>
            </div>
            <div className="pt-4 text-[11px] text-gray-500">For {business.companyName || 'The Gifted Pencil'} — Authorized Signatory</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button className="admin-btn-secondary" onClick={onClose}>Close</button>
          <button className="admin-btn-primary" onClick={onPrint}>Print</button>
          <button className="admin-btn-primary" onClick={onDownload}>Download PDF</button>
        </div>
      </div>
    </div>
  );
}
