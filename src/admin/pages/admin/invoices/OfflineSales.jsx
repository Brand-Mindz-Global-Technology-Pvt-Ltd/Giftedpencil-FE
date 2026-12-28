import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Eye, Plus, RefreshCw, Search, X, CheckCircle2 } from 'lucide-react';
import api from '../../../api/axios.js';
import InvoicePreview from '../../../components/InvoicePreview';
import { downloadInvoice, fetchInvoice, printInvoice } from '../../../utils/invoice.js';

const money = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const newSubmissionKey = () => `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const INITIAL_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  discount_amount: '0',
  payment_method: 'Cash',
  payment_status: 'Paid',
};

export default function OfflineSales() {
  // Dashboard listing state
  const [orders, setOrders] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [search, setSearch] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [downloadingRef, setDownloadingRef] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);

  // Create Order modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [lines, setLines] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [submissionKey, setSubmissionKey] = useState(newSubmissionKey);

  const loadOfflineOrders = useCallback(
    async (targetPage = page, searchValue = committedSearch) => {
      setListLoading(true);
      setListError('');
      try {
        const { data } = await api.get('/api/admin/invoices', {
          params: {
            source: 'offline',
            search: searchValue || undefined,
            page: targetPage,
            limit: 10,
          },
        });
        setOrders(data.orders || []);
        setPage(data.page || targetPage);
        setTotalPages(data.totalPages || 1);
        setTotal(Number(data.total || 0));
      } catch (err) {
        setListError(err.response?.data?.message || err.message || 'Failed to load offline orders.');
      } finally {
        setListLoading(false);
      }
    },
    [page, committedSearch]
  );

  useEffect(() => {
    loadOfflineOrders(page, committedSearch);
  }, [loadOfflineOrders, page, committedSearch]);

  useEffect(() => {
    if (!createOpen || products.length > 0) return;
    api
      .get('/api/admin/products/product-list', { params: { limit: 100, status: 'active' } })
      .then((r) => setProducts(r.data.data || []))
      .catch((e) => setError(e.response?.data?.message || e.message));
  }, [createOpen, products.length]);

  useEffect(() => {
    if (!createOpen || customerSearch.trim().length < 2) {
      setCustomers([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get('/api/admin/customers', { params: { search: customerSearch.trim(), limit: 8 } })
        .then((r) => setCustomers(r.data.customers || r.data.data || []))
        .catch(() => setCustomers([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [createOpen, customerSearch]);

  const filteredOrders = useMemo(() => {
    return orders.filter((row) => {
      const methodOk =
        paymentMethodFilter === 'All' ||
        String(row.payment_method || '').toLowerCase() === paymentMethodFilter.toLowerCase();
      const statusOk =
        paymentStatusFilter === 'All' ||
        String(row.payment_status || '').toLowerCase() === paymentStatusFilter.toLowerCase();
      return methodOk && statusOk;
    });
  }, [orders, paymentMethodFilter, paymentStatusFilter]);

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + Number(l.product.price || 0) * Number(l.quantity || 0), 0),
    [lines]
  );
  const totalAmount = Math.max(0, subtotal - Number(form.discount_amount || 0));

  const resetCreateForm = () => {
    setSelectedCustomer(null);
    setCustomers([]);
    setCustomerSearch('');
    setLines([]);
    setForm(INITIAL_FORM);
    setResult(null);
    setError('');
    setSubmissionKey(newSubmissionKey());
  };

  const openCreateModal = () => {
    resetCreateForm();
    setCreateOpen(true);
  };

  const closeCreateModal = () => {
    if (saving) return;
    setCreateOpen(false);
  };

  const addProduct = (e) => {
    const id = Number(e.target.value);
    if (!id) return;
    const product = products.find((p) => Number(p.id) === id);
    if (product && !lines.some((l) => l.product.id === id)) {
      setLines((prev) => [...prev, { product, quantity: 1 }]);
    }
    e.target.value = '';
  };

  const chooseCustomer = (customer) => {
    setSelectedCustomer(customer);
    setCustomers([]);
    setCustomerSearch(customer.name || customer.full_name || '');
    setForm((prev) => ({
      ...prev,
      name: customer.name || customer.full_name || '',
      phone: customer.phone || '',
      email: customer.email || '',
    }));
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!lines.length) {
      setError('Add at least one product.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post(
        '/api/admin/invoices/offline-sales',
        {
          idempotency_key: submissionKey,
          customer: selectedCustomer ? { user_id: selectedCustomer.id } : undefined,
          items: lines.map((l) => ({ product_id: l.product.id, quantity: Number(l.quantity) })),
          billing: form,
          discount_amount: Number(form.discount_amount || 0),
          payment_method: form.payment_method,
          payment_status: form.payment_status,
        },
        { headers: { 'Idempotency-Key': submissionKey } }
      );
      setResult(data.invoice);
      setCommittedSearch('');
      setSearch('');
      setPage(1);
      loadOfflineOrders(1, '');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create offline sale.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async (orderRef) => {
    setListError('');
    try {
      const invoice = await fetchInvoice(orderRef);
      setPreviewInvoice(invoice);
    } catch (err) {
      setListError(err.response?.data?.message || err.message || 'Failed to load invoice preview.');
    }
  };

  const handleDownload = async (orderRef) => {
    if (downloadingRef) return;
    setDownloadingRef(orderRef);
    setListError('');
    try {
      const invoice = await fetchInvoice(orderRef);
      await downloadInvoice(invoice);
    } catch (err) {
      setListError(err.response?.data?.message || err.message || 'Failed to download invoice.');
    } finally {
      setDownloadingRef(null);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setCommittedSearch(search.trim());
  };

  return (
    <div className="p-3 sm:p-6 bg-[#FAF7F5] min-h-screen rounded-lg">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* PAGE HEADER */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#252020]">Offline Sales</h1>
            <p className="text-sm text-[#6A5E57] mt-0.5">
              {listLoading
                ? 'Loading offline orders...'
                : `${total} offline order${total !== 1 ? 's' : ''} recorded`}
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => loadOfflineOrders(page, committedSearch)}
              disabled={listLoading}
              className="admin-btn-secondary"
            >
              <RefreshCw size={14} className={listLoading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button type="button" onClick={openCreateModal} className="admin-btn-primary">
              <Plus size={15} />
              + Create Order
            </button>
          </div>
        </div>

        {/* SEARCH & FILTERS */}
        <div className="bg-white border border-[#E3CFC6] rounded-xl p-3.5 shadow-sm flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A7E76] pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Order ID, invoice, customer, or phone..."
                className="admin-input !pl-9"
              />
            </div>
            <button type="submit" className="admin-btn-primary">
              Search
            </button>
            {committedSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCommittedSearch('');
                  setPage(1);
                }}
                className="admin-btn-secondary"
              >
                Clear
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
              aria-label="Filter by payment method"
              className="admin-select !w-auto min-w-[140px]"
            >
              <option value="All">All Methods</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>

            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              aria-label="Filter by payment status"
              className="admin-select !w-auto min-w-[140px]"
            >
              <option value="All">All Payment Status</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        </div>

        {/* ERROR */}
        {listError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {listError}
          </div>
        )}

        {/* OFFLINE ORDERS TABLE */}
        <div className="bg-white border border-[#B9827F] rounded-xl shadow-[0_4px_16px_rgba(65,35,35,0.08)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#FFF7F1] border-b border-[#E3CFC6] text-[11px] font-semibold uppercase tracking-wide text-[#7E3540]">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE1DB] text-sm">
                {listLoading && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-[#7A6F68]">
                      Loading offline orders...
                    </td>
                  </tr>
                )}
                {!listLoading && filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-[#7A6F68]">
                      No offline orders found. Click <strong>+ Create Order</strong> to record a sale.
                    </td>
                  </tr>
                )}
                {!listLoading &&
                  filteredOrders.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FAF4F0]/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#252020]">{row.order_reference}</div>
                        <div className="text-xs text-[#7E3540]">{row.invoice_number}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#252020]">{row.customer_name || '—'}</div>
                        <div className="text-xs text-[#7A6F68]">
                          {[row.phone, row.email].filter(Boolean).join(' • ') || 'Walk-in'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4E4440] whitespace-nowrap">
                        {formatDate(row.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#252020]">{row.payment_method || '—'}</span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              String(row.payment_status || '').toLowerCase() === 'paid'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {row.payment_status || 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#7E3540] whitespace-nowrap">
                        {money(row.total_price)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handlePreview(row.order_reference)}
                            className="admin-btn-secondary !min-h-[34px] !px-3 !py-1.5"
                          >
                            <Eye size={13} />
                            Preview
                          </button>
                          <button
                            type="button"
                            disabled={downloadingRef === row.order_reference}
                            onClick={() => handleDownload(row.order_reference)}
                            className="admin-btn-primary !min-h-[34px] !px-3 !py-1.5"
                          >
                            <Download size={13} />
                            {downloadingRef === row.order_reference ? 'Downloading...' : 'Invoice'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={page <= 1 || listLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="admin-btn-secondary !min-h-[36px] !px-3.5 !py-1.5"
            >
              Previous
            </button>
            <span className="text-sm text-[#6A5E57]">
              Page <span className="font-semibold text-[#252020]">{page}</span> of{' '}
              <span className="font-semibold text-[#252020]">{totalPages}</span>
            </span>
            <button
              type="button"
              disabled={page >= totalPages || listLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="admin-btn-secondary !min-h-[36px] !px-3.5 !py-1.5"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* CREATE OFFLINE ORDER MODAL */}
      {createOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="admin-portal fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-3 sm:p-4"
            onClick={closeCreateModal}
          >
            <div
              className="bg-white border border-[#B9827F] w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-[#FFF7F1] border-b border-[#E3CFC6] shrink-0">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#252020]">
                    {result ? 'Offline Order Created' : 'Create Offline Sale'}
                  </h2>
                  <p className="text-xs text-[#6A5E57] mt-0.5">
                    {result
                      ? 'Order saved and invoice is ready to download.'
                      : 'The submission key prevents retries from creating duplicate orders.'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={closeCreateModal}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#E3CFC6] bg-white text-[#7E3540] hover:bg-[#FAECE0] transition-colors shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {result ? (
                /* SUCCESS CONFIRMATION VIEW */
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 text-center space-y-4 bg-white">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                      <CheckCircle2 size={26} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#7E3540]">Offline sale created</h3>
                      <p className="text-sm text-[#4E4440] mt-1">
                        Invoice: <strong className="text-[#252020]">{result.invoice_number}</strong>
                      </p>
                      <p className="text-xs text-[#7A6F68] mt-0.5">
                        Order Reference: {result.order_reference}
                      </p>
                    </div>
                    <div className="inline-block rounded-xl border border-[#E3CFC6] bg-[#FFF7F1] px-6 py-3">
                      <span className="text-xs text-[#6A5E57] block">Final Payable</span>
                      <span className="text-xl font-bold text-[#7E3540]">
                        {money(result.total_price)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5 bg-[#FFF7F1] border-t border-[#E3CFC6] shrink-0">
                    <button type="button" onClick={resetCreateForm} className="admin-btn-secondary">
                      Create Another Order
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadInvoice(result)}
                        className="admin-btn-primary"
                      >
                        <Download size={14} />
                        Download Invoice
                      </button>
                      <button
                        type="button"
                        onClick={closeCreateModal}
                        className="admin-btn-secondary"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* CREATE OFFLINE SALE FORM */
                <form onSubmit={save} className="flex flex-col flex-1 min-h-0">
                  <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 bg-white">
                    {error && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                        {error}
                      </div>
                    )}

                    <section className="bg-[#FAF4F0]/50 rounded-xl border border-[#E3CFC6] p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#7E3540] mb-3">
                        Products
                      </h3>
                      <select onChange={addProduct} className="admin-select">
                        <option value="">Add a product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {money(p.price)} · stock {p.stock}
                          </option>
                        ))}
                      </select>
                      <div className="mt-3 space-y-2">
                        {lines.map((l, i) => (
                          <div
                            key={l.product.id}
                            className="flex flex-wrap sm:flex-nowrap gap-3 items-center bg-white border border-[#E3CFC6] rounded-lg p-3"
                          >
                            <div className="flex-1 min-w-[160px]">
                              <div className="font-semibold text-sm text-[#252020]">
                                {l.product.name}
                              </div>
                              <div className="text-xs text-[#7A6F68]">
                                SKU: PROD-{l.product.id} · {money(l.product.price)} each
                              </div>
                            </div>
                            <input
                              type="number"
                              min="1"
                              max={l.product.stock}
                              value={l.quantity}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((x, n) =>
                                    n === i ? { ...x, quantity: e.target.value } : x
                                  )
                                )
                              }
                              className="admin-input !w-20"
                            />
                            <span className="w-24 text-right font-semibold text-sm text-[#252020]">
                              {money(l.product.price * l.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLines((prev) => prev.filter((_, n) => n !== i))}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="bg-[#FAF4F0]/50 rounded-xl border border-[#E3CFC6] p-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#7E3540] mb-3">
                        Customer &amp; Billing
                      </h3>
                      <div className="relative">
                        <input
                          value={customerSearch}
                          onChange={(e) => {
                            setCustomerSearch(e.target.value);
                            if (selectedCustomer) setSelectedCustomer(null);
                          }}
                          placeholder="Search existing customer, or leave blank for walk-in"
                          className="admin-input"
                        />
                        {customers.length > 0 && (
                          <div className="absolute z-10 w-full bg-white border border-[#E3CFC6] rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
                            {customers.map((c) => (
                              <button
                                type="button"
                                key={c.id}
                                onClick={() => chooseCustomer(c)}
                                className="block w-full text-left px-3 py-2 hover:bg-[#FFF7F1] text-sm text-[#252020]"
                              >
                                {c.name || c.full_name} · {c.phone || c.email || ''}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-[#7A6F68] mt-1">
                        Selected customer details are used only for this invoice.
                      </p>

                      <div className="grid sm:grid-cols-2 gap-3 mt-3">
                        {[
                          ['name', 'Name *'],
                          ['phone', 'Phone *'],
                          ['email', 'Email'],
                          ['address', 'Billing address *'],
                          ['city', 'City'],
                          ['state', 'State'],
                          ['pincode', 'Pincode'],
                        ].map(([key, label]) => (
                          <input
                            key={key}
                            required={key === 'name' || key === 'phone' || key === 'address'}
                            value={form[key]}
                            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                            placeholder={label}
                            className="admin-input"
                          />
                        ))}
                        <input
                          type="number"
                          min="0"
                          max={subtotal}
                          step="0.01"
                          value={form.discount_amount}
                          onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                          placeholder="Authorized discount"
                          className="admin-input"
                        />
                        <select
                          value={form.payment_method}
                          onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                          className="admin-select"
                        >
                          <option>Cash</option>
                          <option>UPI</option>
                          <option>Card</option>
                        </select>
                        <select
                          value={form.payment_status}
                          onChange={(e) => setForm({ ...form, payment_status: e.target.value })}
                          className="admin-select"
                        >
                          <option>Paid</option>
                          <option>Pending</option>
                        </select>
                      </div>
                    </section>

                    <section className="bg-[#FFF7F1] rounded-xl border border-[#E3CFC6] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                      <div className="space-y-0.5 text-[#4E4440]">
                        <div>Subtotal: {money(subtotal)}</div>
                        <div>Discount: -{money(form.discount_amount)}</div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-[#6A5E57] block">Final Payable</span>
                        <span className="text-lg font-bold text-[#7E3540]">{money(totalAmount)}</span>
                      </div>
                    </section>
                  </div>

                  {/* Modal Footer */}
                  <div className="flex flex-wrap items-center justify-end gap-2 px-5 sm:px-6 py-3.5 bg-[#FFF7F1] border-t border-[#E3CFC6] shrink-0">
                    <button
                      type="button"
                      onClick={closeCreateModal}
                      disabled={saving}
                      className="admin-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} className="admin-btn-primary">
                      {saving ? 'Saving...' : 'Create Offline Sale'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* INVOICE PREVIEW MODAL */}
      {previewInvoice &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="admin-portal fixed inset-0 z-[9999]">
            <InvoicePreview
              invoice={previewInvoice}
              onClose={() => setPreviewInvoice(null)}
              onDownload={() => downloadInvoice(previewInvoice)}
              onPrint={() => printInvoice(previewInvoice)}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
