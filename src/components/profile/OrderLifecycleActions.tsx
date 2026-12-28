import { useEffect, useState } from 'react'
import { lifecycleApi } from '../../services/api'

type Props = { order: any; onChanged?: () => void }

const ACTIVE_RETURN_STATUSES = new Set(['Requested', 'Approved', 'Received'])

export default function OrderLifecycleActions({ order, onChanged }: Props) {
  const status = String(order?.order_status || '').toLowerCase()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reason, setReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)
  const [showReturn, setShowReturn] = useState(false)
  const [returnReason, setReturnReason] = useState('')
  const [refunds, setRefunds] = useState<any[]>([])
  const [returns, setReturns] = useState<any[]>([])

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    Promise.allSettled([lifecycleApi.listRefunds(), lifecycleApi.listReturns()])
      .then(([refundResult, returnResult]) => {
        if (!active) return
        const errors: string[] = []
        if (refundResult.status === 'fulfilled') {
          setRefunds(refundResult.value.filter((item: any) => Number(item.order_id) === Number(order?.id)))
        } else {
          errors.push('Refund status could not be loaded.')
        }
        if (returnResult.status === 'fulfilled') {
          setReturns(returnResult.value.filter((item: any) => Number(item.order_id) === Number(order?.id)))
        } else {
          errors.push('Return status could not be loaded.')
        }
        setLoadError(errors.join(' '))
        setLoading(false)
      })
    return () => { active = false }
  }, [order?.id])

  const run = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true); setMessage('')
    try { await fn(); setMessage(success); onChanged?.() }
    catch (error: any) { setMessage(error?.message || 'Unable to complete this request.') }
    finally { setBusy(false) }
  }

  const hasActiveReturn = returns.some((returnRequest) => ACTIVE_RETURN_STATUSES.has(String(returnRequest.status)))

  return <div className="profile-order-lifecycle-actions">
    {(order?.courier_name || order?.tracking_number || order?.tracking_url) && <div className="profile-order-tracking">
      {order?.courier_name && <span>Courier: {order.courier_name}</span>}
      {order?.tracking_number && <span>Tracking: {order.tracking_number}</span>}
      {order?.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">Track shipment</a>}
      {order?.estimated_delivery_date && <span>Estimated delivery: {order.estimated_delivery_date}</span>}
    </div>}
    {status === 'pending' && !showCancel && <button type="button" className="profile-cancel-text-btn" disabled={busy} onClick={() => setShowCancel(true)}>Cancel Order</button>}
    {status === 'delivered' && !loading && !hasActiveReturn && !showReturn && <button type="button" className="profile-cancel-text-btn" disabled={busy} onClick={() => setShowReturn(true)}>Request Return</button>}
    {showCancel && <div className="profile-order-inline-form">
      <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cancellation reason" rows={2} />
      <button type="button" disabled={busy} onClick={() => run(() => lifecycleApi.cancelOrder(order.id, reason), 'Order cancelled.')}>Confirm cancellation</button>
      <button type="button" disabled={busy} onClick={() => setShowCancel(false)}>Close</button>
    </div>}
    {showReturn && <div className="profile-order-inline-form">
      <select value={returnReason} onChange={(e) => setReturnReason(e.target.value)}>
        <option value="">Select return reason</option><option value="damaged">Damaged product</option><option value="wrong_item">Wrong item</option><option value="not_as_described">Not as described</option><option value="other">Other</option>
      </select>
      <button type="button" disabled={busy || !returnReason} onClick={() => run(() => lifecycleApi.createReturn(order.id, returnReason), 'Return request submitted.')}>Submit return</button>
      <button type="button" disabled={busy} onClick={() => setShowReturn(false)}>Close</button>
    </div>}
    {loading && <small role="status">Loading return and refund status...</small>}
    {loadError && <small role="alert">{loadError}</small>}
    {returns.map((returnRequest) => <small key={returnRequest.id} role="status">Return: {returnRequest.status}{returnRequest.status === 'Rejected' && returnRequest.rejection_reason ? ` - ${returnRequest.rejection_reason}` : ''}</small>)}
    {refunds.map((refund) => <small key={refund.id} role="status">Refund: {refund.status}{refund.failure_reason ? ` - ${refund.failure_reason}` : ''}</small>)}
    {message && <small role="status">{message}</small>}
  </div>
}