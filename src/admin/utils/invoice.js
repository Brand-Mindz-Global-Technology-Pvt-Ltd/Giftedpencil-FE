import api from '../api/axios.js';
import { API_BASE_URL } from '../../services/api';
import { downloadOrderInvoicePdf } from '../../utils/invoicePdf';
import { resolveInvoiceGst } from '../../utils/gstInvoice';
import defaultLogo from '../assets/Imgaes/Logo.jpg';

export async function fetchInvoice(id) {
  const { data } = await api.get(`/api/admin/invoices/${encodeURIComponent(id)}`);
  return data.invoice;
}

export async function downloadInvoice(invoice) {
  return downloadOrderInvoicePdf(invoice);
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const assetUrl = (value) => value ? new URL(value, API_BASE_URL).toString() : defaultLogo;

export function printInvoice(invoice) {
  const business = invoice.business || {};
  const address = invoice.delivery_address || invoice.delivery_address_snapshot || {};
  const { items, summary, words } = resolveInvoiceGst(invoice);
  const isIntra = summary.supply_type === 'intra_state';
  const isInter = summary.supply_type === 'inter_state';
  const taxModeLabel = isIntra ? 'Intra-State (CGST 9% + SGST 9%)' : isInter ? 'Inter-State (IGST 18%)' : 'Pending State Configuration';
  const bank = business.bankDetails || {};
  const hasBank = Boolean(bank.bankName || bank.accountNumber || bank.ifsc);
  const money = (value) => `Rs. ${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const gstColHeader = isIntra ? 'CGST (9%) + SGST (9%)' : isInter ? 'IGST (18%)' : 'GST (18%)';
  const rows = items.map((item, index) => {
    const gstCell = isIntra
      ? `CGST (9%): ${money(item.cgst_amount)}<br>SGST (9%): ${money(item.sgst_amount)}`
      : money(isInter ? item.igst_amount : item.gst_amount);
    return `<tr><td>${index + 1}</td><td>${escapeHtml(item.product_name || item.name || 'Product')}</td><td>${escapeHtml(item.hsn_code || '4820')}</td><td>${escapeHtml(item.quantity || item.qty)}</td><td>${money(item.price || item.unit_price)}</td><td>${money(item.taxable_value)}</td><td>${gstCell}</td><td><b>${money(item.net_total ?? item.total_price ?? item.total)}</b></td></tr>`;
  }).join('');
  const gstLines = isIntra
    ? `<div>CGST (9%) <span style="float:right">${money(summary.cgst_amount)}</span></div><div>SGST (9%) <span style="float:right">${money(summary.sgst_amount)}</span></div>`
    : isInter
      ? `<div>IGST (18%) <span style="float:right">${money(summary.igst_amount)}</span></div>`
      : `<div>GST (18% - State Pending) <span style="float:right">${money(summary.total_gst)}</span></div>`;
  const warningHtml = summary.state_warning ? `<div style="margin-top:6px;padding:6px 8px;background:#fffbeb;border:1px solid #fcd34d;border-radius:4px;color:#92400e;font-size:10.5px">${escapeHtml(summary.state_warning)}</div>` : '';
  const bankHtml = hasBank ? `<div class="cream" style="margin-top:12px"><b>BANK DETAILS</b><br>${bank.bankName ? `Bank: ${escapeHtml(bank.bankName)}${bank.branch ? ` (${escapeHtml(bank.branch)})` : ''}<br>` : ''}${bank.accountName ? `Account Name: ${escapeHtml(bank.accountName)}<br>` : ''}${bank.accountNumber ? `Account No.: ${escapeHtml(bank.accountNumber)}<br>` : ''}${bank.ifsc ? `IFSC: ${escapeHtml(bank.ifsc)}` : ''}</div>` : '';
  const logo = `<img src="${escapeHtml(assetUrl(business.logo))}" alt="${escapeHtml(business.companyName || 'The Gifted Pencil')}" style="max-width:140px;max-height:56px;object-fit:contain;margin-bottom:6px">`;
  const html = `<!doctype html><html><head><title>${escapeHtml(invoice.invoice_number)}</title><style>@page{size:A4;margin:12mm}body{font:11.5px Arial,sans-serif;color:#292323;margin:0}h1{color:#7E3540;margin:0;font-size:20px}.head{display:flex;justify-content:space-between;border-bottom:3px solid #7E3540;padding:8px 0 14px}.cream{background:#FFF7F1;padding:10px;border:1px solid #E3CFC6;border-radius:6px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}table{width:100%;border-collapse:collapse;margin-top:12px;font-size:11px}th{background:#7E3540;color:#fff;text-align:left}th,td{padding:7px;border-bottom:1px solid #eadbd4}td:nth-child(n+4),th:nth-child(n+4){text-align:right}.bottom{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;margin-top:14px;align-items:start}.totals{line-height:1.7}.total{background:#FFF7F1;border:1px solid #E3CFC6;color:#7E3540;font-size:14px;font-weight:bold;padding:10px;margin-top:6px;display:flex;justify-content:space-between}.muted{color:#6a5e57;line-height:1.45}.sig{margin-top:34px;text-align:right;font-size:11px;color:#4e4440}</style></head><body><div class="head"><div>${logo}<h1>${escapeHtml(business.companyName || 'The Gifted Pencil')}</h1><div class="muted">${escapeHtml(business.address)}${business.state ? `, ${escapeHtml(business.state)}` : ''}<br>${escapeHtml(business.email)} ${escapeHtml(business.phone)}${business.gstin ? `<br><b>GSTIN:</b> ${escapeHtml(business.gstin)}` : ''}</div></div><div style="text-align:right"><h1>TAX INVOICE</h1><div>Invoice No.: <b>${escapeHtml(invoice.invoice_number)}</b></div><div>Date: ${escapeHtml(new Date(invoice.invoice_date || invoice.created_at).toLocaleDateString('en-IN'))}</div><div>Order: ${escapeHtml(invoice.order_reference)}</div><div>Type: <b>${invoice.invoice_source === 'offline' ? 'OFFLINE SALE' : 'ONLINE ORDER'}</b></div></div></div><div class="grid"><div class="cream"><b>BILLED &amp; SHIPPED TO</b><br>${escapeHtml(address.customer_name || invoice.customer_name)}<br>${escapeHtml(address.addressLine || invoice.address)}${summary.place_of_supply ? `<br>Place of Supply: <b>${escapeHtml(summary.place_of_supply)}</b>` : ''}<br>${escapeHtml(address.phone || invoice.phone)} ${escapeHtml(address.email || invoice.email)}</div><div class="cream"><b>PAYMENT &amp; TAX</b><br>Method: ${escapeHtml(invoice.payment_method)}<br>Status: ${escapeHtml(invoice.payment_status)}<br>Tax Mode: ${taxModeLabel}<br><small>Prices are GST-inclusive (18%)</small>${warningHtml}</div></div><table><thead><tr><th>#</th><th>Product</th><th>HSN</th><th>Qty</th><th>Unit Price</th><th>Taxable</th><th>${gstColHeader}</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><div class="bottom"><div><div class="cream"><b>Amount in Words:</b><br>${escapeHtml(words)}</div>${bankHtml}</div><div class="totals"><div>Taxable Value <span style="float:right">${money(summary.taxable_subtotal)}</span></div>${gstLines}<div>Shipping <span style="float:right">${summary.shipping_fee === 0 ? 'Free' : money(summary.shipping_fee)}</span></div>${summary.discount_amount > 0 ? `<div>Discount (applied) <span style="float:right">-${money(summary.discount_amount)}</span></div>` : ''}<div class="total"><span>Grand Total</span><span>${money(summary.grand_total)}</span></div><div class="sig">For ${escapeHtml(business.companyName || 'The Gifted Pencil')}<br><br>Authorized Signatory</div></div></div></body></html>`;
  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (!win) throw new Error('Please allow pop-ups to print the invoice.');
  win.document.write(html); win.document.close(); win.focus(); win.print();
}