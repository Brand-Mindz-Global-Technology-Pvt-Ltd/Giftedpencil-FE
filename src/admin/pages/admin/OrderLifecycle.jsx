import React, { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';

const field = 'border border-[#E2D6CC] rounded-lg px-3 py-2 text-sm bg-white';
const emptyShipping = { order_id: '', courier_name: '', tracking_number: '', tracking_url: '', estimated_delivery_date: '' };

function isEligibleOnlineOrder(order) {
  const reference = String(order?.orderId || order?.order_reference || '').toUpperCase();
  const paymentStatus = String(order?.payment?.status || order?.payment_status || '').toLowerCase();
  const status = String(order?.orderStatus || order?.order_status || '').toLowerCase();
  return !reference.startsWith('TGP-OFF-') && ['paid', 'captured'].includes(paymentStatus) && ['confirmed', 'processing'].includes(status);
}

export default function OrderLifecycle() {
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [shipping, setShipping] = useState(emptyShipping);
  const [rejectionReasons, setRejectionReasons] = useState({});

  const eligibleOrders = useMemo(() => orders.filter(isEligibleOnlineOrder), [orders]);

  const load = async () => {
    setLoading(true);
    setMessage('');
    const results = await Promise.allSettled([
      api.get('/api/admin/orders', { params: { status: 'confirmed', limit: 100 } }),
      api.get('/api/admin/orders', { params: { status: 'processing', limit: 100 } }),
      api.get('/api/admin/returns'),
      api.get('/api/admin/refunds')
    ]);
    const errors = [];
    const [confirmed, processing, returnResult, refundResult] = results;
    if (confirmed.status === 'fulfilled' && processing.status === 'fulfilled') {
      setOrders([...(confirmed.value.data?.orders || []), ...(processing.value.data?.orders || [])]);
    } else {
      errors.push('Unable to load eligible online orders.');
    }
    if (returnResult.status === 'fulfilled') setReturns(returnResult.value.data?.returns || []);
    else errors.push('Unable to load return requests.');
    if (refundResult.status === 'fulfilled') setRefunds(refundResult.value.data?.refunds || []);
    else errors.push('Unable to load refund records.');
    setMessage(errors.join(' '));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const saveShipping = async (event) => {
    event.preventDefault();
    setMessage('');
    try {
      await api.post('/api/admin/shipping/create', shipping);
      setMessage('Shipping details saved and order marked Shipped.');
      setShipping(emptyShipping);
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save shipping details.');
    }
  };

  const updateReturn = async (id, status) => {
    const rejectionReason = String(rejectionReasons[id] || '').trim();
    if (status === 'Rejected' && !rejectionReason) {
      setMessage('Enter a rejection reason before rejecting the return.');
      return;
    }
    try {
      await api.patch(`/api/admin/returns/${id}`, { status, rejection_reason: status === 'Rejected' ? rejectionReason : '' });
      setRejectionReasons((current) => ({ ...current, [id]: '' }));
      await load();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to update return.');
    }
  };

  return <div className="p-3 sm:p-6 bg-[#FAF7F5] min-h-screen">
    <div className="max-w-7xl mx-auto space-y-5">
      <div><h1 className="text-xl font-bold text-[#252020]">Shipping, Returns & Refunds</h1><p className="text-sm text-[#6A5E57]">Lifecycle operations for captured online orders. Offline sales remain separate.</p></div>
      {message && <div className="p-3 rounded-lg bg-[#FFF7F1] text-[#7E3540]" role="alert">{message}</div>}
      <section className="bg-white rounded-xl border border-[#E8DCD5] p-4 space-y-3">
        <h2 className="font-semibold text-[#7E3540]">Create or update shipment</h2>
        {loading ? <p className="text-sm text-gray-500">Loading eligible online orders...</p> : eligibleOrders.length === 0 ? <p className="text-sm text-gray-500">No confirmed or processing online orders are eligible for shipping.</p> : <form onSubmit={saveShipping} className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <select className={field} required value={shipping.order_id} onChange={e => setShipping({ ...shipping, order_id: e.target.value })}><option value="">Select eligible order</option>{eligibleOrders.map(o => <option key={o.id} value={o.id}>#{o.orderId || o.id} — {o.customerId?.name || 'Customer'} — ₹{Number(o.totalAmount || 0).toFixed(2)} ({o.orderStatus})</option>)}</select>
          <input className={field} required maxLength={100} placeholder="Courier name" value={shipping.courier_name} onChange={e => setShipping({ ...shipping, courier_name: e.target.value })} />
          <input className={field} required maxLength={100} placeholder="Tracking number" value={shipping.tracking_number} onChange={e => setShipping({ ...shipping, tracking_number: e.target.value })} />
          <input className={field} type="url" maxLength={2048} placeholder="Tracking URL (optional)" value={shipping.tracking_url} onChange={e => setShipping({ ...shipping, tracking_url: e.target.value })} />
          <input className={field} type="date" value={shipping.estimated_delivery_date} onChange={e => setShipping({ ...shipping, estimated_delivery_date: e.target.value })} />
          <button className="bg-[#7E3540] text-white rounded-lg px-4 py-2 text-sm font-semibold md:col-span-5">Save and mark Shipped</button>
        </form>}
      </section>
      <section className="bg-white rounded-xl border border-[#E8DCD5] p-4"><h2 className="font-semibold text-[#7E3540] mb-3">Return requests</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th className="p-2">Order</th><th className="p-2">Customer</th><th className="p-2">Reason</th><th className="p-2">Status</th><th className="p-2">Actions</th></tr></thead><tbody>{returns.map(r => <tr key={r.id} className="border-b"><td className="p-2">{r.order_reference}</td><td className="p-2">{r.customer_name}</td><td className="p-2">{r.reason_code}{r.reason_text ? ` — ${r.reason_text}` : ''}</td><td className="p-2">{r.status}{r.rejection_reason ? ` — ${r.rejection_reason}` : ''}</td><td className="p-2"><div className="flex flex-wrap gap-2 items-center">{r.status === 'Requested' && <><button className="text-[#7E3540]" onClick={() => updateReturn(r.id, 'Approved')}>Approve</button><input className={field} placeholder="Rejection reason" value={rejectionReasons[r.id] || ''} onChange={e => setRejectionReasons({ ...rejectionReasons, [r.id]: e.target.value })} /><button className="text-red-600" onClick={() => updateReturn(r.id, 'Rejected')}>Reject</button></>}{r.status === 'Approved' && <button className="text-slate-600" onClick={() => updateReturn(r.id, 'Received')}>Received</button>}{r.status === 'Received' && <button className="text-[#7E3540]" onClick={() => updateReturn(r.id, 'Completed')}>Complete</button>}</div></td></tr>)}{!loading && returns.length === 0 && <tr><td colSpan="5" className="p-4 text-center text-gray-500">No return requests.</td></tr>}</tbody></table></div></section>
      <section className="bg-white rounded-xl border border-[#E8DCD5] p-4"><h2 className="font-semibold text-[#7E3540] mb-3">Refund records</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th className="p-2">Order</th><th className="p-2">Amount</th><th className="p-2">Source</th><th className="p-2">Status</th><th className="p-2">Action</th></tr></thead><tbody>{refunds.map(r => <tr key={r.id} className="border-b"><td className="p-2">{r.order_reference}</td><td className="p-2">₹{Number(r.amount || 0).toFixed(2)}</td><td className="p-2">{r.source_type}</td><td className="p-2">{r.status}</td><td className="p-2">{r.status === 'Initiated' && <span className="text-slate-500">Gateway unavailable; manual verification required</span>}</td></tr>)}{!loading && refunds.length === 0 && <tr><td colSpan="5" className="p-4 text-center text-gray-500">No refund records.</td></tr>}</tbody></table></div></section>
    </div>
  </div>;
}