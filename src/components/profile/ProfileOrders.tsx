import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  ArrowRight,
  Loader2,
  AlertCircle,
  ShoppingBag,
  Star,
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  Ban,
} from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  ordersApi,

  reviewsApi,
  type BackendOrder,
  type CustomerReviewSummaryItem,
  type OrderReviewEligibilityResponse,
} from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { resolveProductImage } from '../../utils/productImages'
import { downloadOrderInvoicePdf } from '../../utils/invoicePdf'
import OrderLifecycleActions from './OrderLifecycleActions'

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

function getCustomerOrderPresentation(order: BackendOrder): {
  status: string
  paymentStatus: string
} {
  const paymentMethod = String(order.payment_method || '').trim().toUpperCase()
  const paymentStatus = String(order.payment_status || '').trim().toLowerCase()
  const orderStatus = String(order.order_status || '').trim().toLowerCase()

  let status = String(order.order_status || '').trim()
  if (orderStatus === 'cancelled' || orderStatus === 'canceled') {
    status = 'Cancelled'
  } else if (orderStatus === 'pending') {
    status = 'Order Received'
  } else if (!status) {
    status = 'Status Unavailable'
  }

  let customerPaymentStatus = 'Status unavailable'
  if (paymentStatus === 'paid' || paymentStatus === 'captured') {
    customerPaymentStatus = 'Paid'
  } else if (paymentStatus === 'failed') {
    customerPaymentStatus = 'Failed'
  } else if (paymentStatus === 'refunded') {
    customerPaymentStatus = 'Refunded'
  } else if (paymentStatus === 'pending') {
    customerPaymentStatus =
      paymentMethod === 'COD' || paymentMethod === 'CASH_ON_DELIVERY'
        ? 'Due on delivery'
        : 'Awaiting confirmation'
  } else if (paymentStatus) {
    customerPaymentStatus = paymentStatus
      .split(/[_\s]+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
  }

  return {
    status,
    paymentStatus: customerPaymentStatus
  }
}

const ProfileOrders: React.FC = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [orders, setOrders] = useState<BackendOrder[]>([])
  const visibleOrders = orders
  const [detailedOrders, setDetailedOrders] = useState<Record<string, BackendOrder>>({})
  const [eligibilityByOrderId, setEligibilityByOrderId] = useState<
    Record<string, OrderReviewEligibilityResponse>
  >({})
  const [reviewsByProductId, setReviewsByProductId] = useState<
    Record<number, CustomerReviewSummaryItem>
  >({})
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null)
  const orderRowRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const autoExpandedOrderRef = useRef<string | null>(null)

  const stateTargetOrderRef =
    (location.state as { targetOrderReference?: string } | null)?.targetOrderReference || ''
  const targetOrderParam = (
    searchParams.get('order') ||
    searchParams.get('order_reference') ||
    stateTargetOrderRef ||
    ''
  ).trim()

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [invoiceError, setInvoiceError] = useState<string | null>(null)
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null)
  const reloadOrders = useCallback(async () => {
    try { setOrders(await ordersApi.getMyOrders()) } catch { /* keep current view */ }
  }, [])

  // Inline Write Review form state (scoped inside expanded order details)
  const [activeComposer, setActiveComposer] = useState<{
    orderId: number
    productId: number
    productName: string
  } | null>(null)
  const [rating, setRating] = useState<number>(5)
  const [reviewText, setReviewText] = useState<string>('')
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false)
  const [reviewFeedback, setReviewFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const loadMyReviewsMap = useCallback(async () => {
    try {
      const list = await reviewsApi.getMyReviews()
      const map: Record<number, CustomerReviewSummaryItem> = {}
      for (const rev of list) {
        map[Number(rev.productId)] = rev
      }
      setReviewsByProductId(map)
    } catch {
      // Keep order history resilient if reviews table is not initialized yet
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) return

    let ignore = false

    const fetchOrders = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const [serverOrders, myReviews] = await Promise.all([
          ordersApi.getMyOrders(),
          reviewsApi.getMyReviews().catch(() => [] as CustomerReviewSummaryItem[]),
        ])
        if (ignore) return

        const map: Record<number, CustomerReviewSummaryItem> = {}
        for (const rev of myReviews) {
          map[Number(rev.productId)] = rev
        }
        setReviewsByProductId(map)
        setOrders(serverOrders)
      } catch (err: unknown) {
        if (ignore) return
        const msg = err instanceof Error ? err.message : 'Unable to load orders'
        setError(msg)
      } finally {
        if (!ignore) {
          setIsLoading(false)
        }
      }
    }

    fetchOrders()

    return () => {
      ignore = true
    }
  }, [isAuthenticated, isAuthLoading])

  const openOrderDetails = useCallback(
    async (order: BackendOrder) => {
      const orderKey = String(order.id)
      setExpandedOrderId(orderKey)
      setActiveComposer(null)
      setReviewFeedback(null)
      setLoadingOrderId(orderKey)

      try {
        const [detailRes, eligibilityRes] = await Promise.all([
          ordersApi.getOrderDetails(orderKey).catch(() => order),
          reviewsApi.getOrderEligibility(orderKey).catch(() => null),
        ])
        setDetailedOrders((prev) => ({ ...prev, [orderKey]: detailRes }))
        if (eligibilityRes) {
          setEligibilityByOrderId((prev) => ({ ...prev, [orderKey]: eligibilityRes }))
        }
      } finally {
        setLoadingOrderId(null)
      }
    },
    []
  )

  useEffect(() => {
    if (isLoading || !targetOrderParam || visibleOrders.length === 0) return
    if (autoExpandedOrderRef.current === targetOrderParam) return

    const targetLower = targetOrderParam.toLowerCase()
    const matchedOrder = visibleOrders.find(
      (o) =>
        String(o.order_reference || '').trim().toLowerCase() === targetLower ||
        String(o.id) === targetOrderParam
    )

    if (!matchedOrder) return

    autoExpandedOrderRef.current = targetOrderParam
    const matchedKey = String(matchedOrder.id)
    void openOrderDetails(matchedOrder)

    const scrollTimer = window.setTimeout(() => {
      orderRowRefs.current[matchedKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)

    return () => window.clearTimeout(scrollTimer)
  }, [isLoading, targetOrderParam, visibleOrders, openOrderDetails])

  const handleToggleOrderDetails = async (order: BackendOrder) => {
    const orderKey = String(order.id)
    if (expandedOrderId === orderKey) {
      setExpandedOrderId(null)
      setActiveComposer(null)
      setReviewFeedback(null)
      return
    }

    await openOrderDetails(order)
  }

  const handleViewInvoice = async (order: BackendOrder) => {
    const orderKey = String(order.id)
    if (downloadingOrderId) return
    setInvoiceError(null)
    setDownloadingOrderId(orderKey)

    try {
      const invoiceData = await ordersApi.getOrderInvoice(order.id || order.order_reference || orderKey)
      await downloadOrderInvoicePdf(invoiceData)
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate invoice PDF for this order.'
      setInvoiceError(msg)
    } finally {
      setDownloadingOrderId(null)
    }
  }

  const openReviewComposer = (orderId: number, productId: number, productName: string) => {
    setActiveComposer({ orderId, productId, productName })
    setRating(5)
    setReviewText('')
    setReviewFeedback(null)
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeComposer || isSubmittingReview) return

    const trimmed = reviewText.trim()
    if (rating < 1 || rating > 5) {
      setReviewFeedback({ type: 'error', text: 'Please select a star rating from 1 to 5.' })
      return
    }
    if (!trimmed) {
      setReviewFeedback({ type: 'error', text: 'Please enter your review feedback before submitting.' })
      return
    }

    setIsSubmittingReview(true)
    setReviewFeedback(null)

    try {
      const res = await reviewsApi.createReview({
        orderId: activeComposer.orderId,
        productId: activeComposer.productId,
        rating,
        reviewText: trimmed,
      })

      setReviewsByProductId((prev) => ({
        ...prev,
        [activeComposer.productId]: res.review,
      }))
      await loadMyReviewsMap()

      const orderKey = String(activeComposer.orderId)
      const freshEligibility = await reviewsApi.getOrderEligibility(orderKey).catch(() => null)
      if (freshEligibility) {
        setEligibilityByOrderId((prev) => ({ ...prev, [orderKey]: freshEligibility }))
      }

      setActiveComposer(null)
      setReviewText('')
      setReviewFeedback({
        type: 'success',
        text: res.message,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit review. Please try again.'
      setReviewFeedback({ type: 'error', text: msg })
    } finally {
      setIsSubmittingReview(false)
    }
  }

  const renderStatusIcon = (status: string) => {
    const s = status.toLowerCase()
    if (s === 'delivered') return <CheckCircle size={14} />
    if (s === 'dispatched' || s === 'in transit' || s === 'shipped') return <Truck size={14} />
    if (s === 'cancelled' || s === 'payment failed') return <XCircle size={14} />
    return <Clock size={14} />
  }

  const renderReviewStatusBadge = (review: CustomerReviewSummaryItem) => {
    const status = review.status
    if (status === 'approved') {
      return (
        <span className="profile-order-review-status is-approved">
          <CheckCircle size={13} />
          <span>Review Approved</span>
        </span>
      )
    }
    if (status === 'rejected') {
      return (
        <span className="profile-order-review-status is-rejected">
          <Ban size={13} />
          <span>Review Rejected</span>
        </span>
      )
    }
    return (
      <span className="profile-order-review-status is-pending">
        <Clock size={13} />
        <span>Awaiting Review Approval</span>
      </span>
    )
  }

  return (
    <div className="profile-card profile-orders-card">
      <div className="profile-card-header">
        <h2 className="profile-card-title">My Orders</h2>
        <p className="profile-card-subtitle">
          Track your orders, open order details, and write verified-purchase reviews once delivered.
        </p>
      </div>

      {isLoading ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '60px 20px',
            color: '#7E3540',
          }}
        >
          <Loader2 size={32} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '12px', fontSize: '14px', fontWeight: 500 }}>
            Loading your order history...
          </p>
        </div>
      ) : error ? (
        <div
          style={{
            margin: '20px 0',
            padding: '16px 20px',
            borderRadius: '12px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '14px',
          }}
          role="alert"
        >
          <AlertCircle size={20} color="#DC2626" />
          <span>{error}</span>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div
          style={{
            padding: '60px 20px',
            textAlign: 'center',
            color: '#7A706A',
          }}
        >
          <ShoppingBag size={42} strokeWidth={1.5} style={{ margin: '0 auto 12px', color: '#7E3540' }} />
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#3A322D', marginBottom: '6px' }}>
            No orders found
          </h3>
          <p style={{ fontSize: '13.5px', marginBottom: '20px' }}>
            You haven&apos;t placed any orders yet. Discover our journals in the shop!
          </p>
          <Link
            to="/shop"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 20px',
              borderRadius: '8px',
              backgroundColor: '#7E3540',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '13.5px',
            }}
          >
            <span>Explore Shop</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <>
          {invoiceError && (
            <div
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '10px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '13.5px',
              }}
              role="alert"
            >
              <AlertCircle size={18} color="#DC2626" />
              <span>{invoiceError}</span>
            </div>
          )}

          <div className="profile-orders-list">
            {visibleOrders.map((order) => {
              const orderKey = String(order.id)
              const activeOrder = detailedOrders[orderKey] || order
              const isExpanded = expandedOrderId === orderKey
              const isLoadingDetails = loadingOrderId === orderKey
              const isDownloading = downloadingOrderId === orderKey
              const presentation = getCustomerOrderPresentation(activeOrder)
              const { status } = presentation
              const isDelivered = status.trim().toLowerCase() === 'delivered'
              const paymentStatusLower = String(activeOrder.payment_status || '').trim().toLowerCase()
              const orderStatusLower = String(activeOrder.order_status || '').trim().toLowerCase()
              const isCancelledOrder = orderStatusLower === 'cancelled'
              const isInvoiceEligible = (paymentStatusLower === 'paid' || paymentStatusLower === 'captured') && !isCancelledOrder
              const invoiceDisabledReason = isCancelledOrder
                ? 'Cancelled orders cannot receive invoices.'
                : 'Invoice available after successful payment.'
              const ref = activeOrder.order_reference || orderKey
              const items = Array.isArray(activeOrder.items) ? activeOrder.items : []
              const firstItem = items[0]
              const itemCount = items.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0) || 1
              const eligibility = eligibilityByOrderId[orderKey]

              return (
                <div
                  key={orderKey}
                  ref={(el) => {
                    orderRowRefs.current[orderKey] = el
                  }}
                  className="profile-order-item reveal-on-scroll"
                >
                  <div className="profile-order-top-bar">
                    <div className="profile-order-meta">
                      <span className="profile-order-number">Order #{ref}</span>
                      <span className="profile-order-date">
                        Placed on {formatDate(activeOrder.created_at)}
                      </span>
                    </div>
                    <div
                      className={`profile-order-status-badge status-${status
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {renderStatusIcon(status)}
                      <span>{status}</span>
                    </div>
                  </div>

                  <div className="profile-order-body">
                    <div className="profile-order-img-wrap">
                      <img
                        src={resolveProductImage(firstItem?.image)}
                        alt={firstItem?.product_name || 'The Gifted Pencil Order'}
                        className="profile-order-img"
                      />
                    </div>

                    <div className="profile-order-details">
                      <h3 className="profile-order-item-title">
                        {firstItem?.product_name || 'The Gifted Pencil Order'}
                        {items.length > 1 ? ` + ${items.length - 1} more` : ''}
                      </h3>
                      <p className="profile-order-item-edition">
                        {items.length} {items.length === 1 ? 'product' : 'products'} ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Qty: {itemCount}
                      </p>
                      <div className="profile-order-price-qty">
                        <span className="profile-order-price">
                          ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹{Number(activeOrder.total_price || 0).toLocaleString('en-IN')}
                        </span>
                        <span
                          className="profile-order-item-edition"
                          style={{ marginLeft: '10px', fontSize: '12.5px' }}
                        >
                          Payment: {presentation.paymentStatus}
                        </span>
                      </div>
                    </div>

                    <div className="profile-order-actions">
                      <OrderLifecycleActions order={activeOrder} onChanged={reloadOrders} />
                      <button
                        type="button"
                        className="profile-order-track-btn"
                        onClick={() => handleToggleOrderDetails(order)}
                      >
                        <span>{isExpanded ? 'Hide Details' : 'Order Details'}</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      <button
                        type="button"
                        className="profile-order-invoice-btn"
                        disabled={isDownloading || !isInvoiceEligible}
                        title={isInvoiceEligible ? 'Download GST Tax Invoice PDF' : invoiceDisabledReason}
                        style={
                          !isInvoiceEligible
                            ? { opacity: 0.5, cursor: 'not-allowed' }
                            : isDownloading
                              ? { opacity: 0.65, cursor: 'wait' }
                              : undefined
                        }
                        onClick={() => handleViewInvoice(order)}
                      >
                        {isDownloading ? 'Preparing PDF...' : 'View Invoice'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="profile-order-details-panel">
                      {isLoadingDetails ? (
                        <div className="profile-order-details-loading">
                          <Loader2 size={16} className="animate-spin" />
                          <span>Loading order items & review eligibility...</span>
                        </div>
                      ) : (
                        <>
                          {reviewFeedback && (
                            <div
                              className={`profile-order-review-banner ${
                                reviewFeedback.type === 'error' ? 'is-error' : 'is-success'
                              }`}
                              role="status"
                            >
                              {reviewFeedback.text}
                            </div>
                          )}

                          <div className="profile-order-subitems">
                            {items.length === 0 ? (
                              <p className="profile-order-review-hint">
                                No itemized product records found for this order.
                              </p>
                            ) : (
                              items.map((item) => {
                              const pid = Number(item.product_id)
                              const eligItem = eligibility?.items?.find((x) => x.productId === pid)
                              const existingReview =
                                eligItem?.existingReview || reviewsByProductId[pid] || null
                              const canWriteReview =
                                pid > 0 &&
                                !existingReview &&
                                (eligItem ? eligItem.canReview : isDelivered)
                              const isComposingThis =
                                activeComposer?.orderId === Number(activeOrder.id) &&
                                activeComposer?.productId === pid

                              return (
                                <div key={`${orderKey}-${pid}`} className="profile-order-subitem">
                                  <div className="profile-order-subitem-row">
                                    <div className="profile-order-subitem-info">
                                      <strong className="profile-order-subitem-name">
                                        {item.product_name}
                                      </strong>
                                      <span className="profile-order-subitem-meta">
                                        Qty: {item.quantity} ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¹
                                        {Number(item.price || 0).toLocaleString('en-IN')}
                                      </span>
                                    </div>

                                    <div className="profile-order-subitem-action">
                                      {existingReview ? (
                                        renderReviewStatusBadge(existingReview)
                                      ) : canWriteReview ? (
                                        <button
                                          type="button"
                                          className="profile-order-write-review-btn"
                                          onClick={() =>
                                            openReviewComposer(
                                              Number(activeOrder.id),
                                              pid,
                                              item.product_name
                                            )
                                          }
                                        >
                                          <MessageSquarePlus size={14} />
                                          <span>Write Review</span>
                                        </button>
                                      ) : (
                                        <span className="profile-order-review-hint">
                                          {eligItem?.reason ||
                                            'Reviews open once order is delivered'}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {existingReview && (
                                    <div className="profile-order-existing-review">
                                      <div className="profile-order-stars-row">
                                        {[1, 2, 3, 4, 5].map((s) => (
                                          <Star
                                            key={s}
                                            size={13}
                                            fill={s <= existingReview.rating ? '#D97706' : 'none'}
                                            stroke={
                                              s <= existingReview.rating ? '#D97706' : '#C4B5AB'
                                            }
                                          />
                                        ))}
                                        <span className="profile-order-rating-label">
                                          {existingReview.rating}/5
                                        </span>
                                      </div>
                                      <p className="profile-order-existing-review-text">
                                        {existingReview.reviewText}
                                      </p>
                                    </div>
                                  )}

                                  {isComposingThis && (
                                    <form
                                      onSubmit={handleSubmitReview}
                                      className="profile-order-review-form"
                                    >
                                      <div className="profile-order-review-form-header">
                                        <span>Rate "{item.product_name}"</span>
                                        <div
                                          className="profile-order-star-picker"
                                          role="radiogroup"
                                          aria-label="Star rating"
                                        >
                                          {[1, 2, 3, 4, 5].map((starVal) => (
                                            <button
                                              key={starVal}
                                              type="button"
                                              role="radio"
                                              onClick={() => setRating(starVal)}
                                              aria-label={`Rate ${starVal} out of 5 stars`}
                                              aria-checked={rating === starVal}
                                              className="profile-order-star-btn"
                                              disabled={isSubmittingReview}
                                            >
                                              <Star
                                                size={20}
                                                fill={starVal <= rating ? '#D97706' : 'none'}
                                                stroke={
                                                  starVal <= rating ? '#D97706' : '#B8AAA0'
                                                }
                                              />
                                            </button>
                                          ))}
                                        </div>
                                      </div>

                                      <textarea
                                        rows={3}
                                        maxLength={2000}
                                        value={reviewText}
                                        onChange={(e) => setReviewText(e.target.value)}
                                        placeholder="Share your honest experience with this product..."
                                        className="profile-order-review-textarea"
                                        disabled={isSubmittingReview}
                                      />

                                      <div className="profile-order-review-form-footer">
                                        <span className="profile-order-review-char-count">
                                          {reviewText.trim().length}/2000 ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¢ Awaiting admin approval
                                          after submit
                                        </span>
                                        <div className="profile-order-review-form-btns">
                                          <button
                                            type="button"
                                            onClick={() => setActiveComposer(null)}
                                            className="profile-order-invoice-btn"
                                            disabled={isSubmittingReview}
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="submit"
                                            className="profile-order-track-btn"
                                            disabled={isSubmittingReview}
                                          >
                                            {isSubmittingReview
                                              ? 'Submitting...'
                                              : 'Submit Review'}
                                          </button>
                                        </div>
                                      </div>
                                    </form>
                                  )}
                                </div>
                              )
                            })
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

export default ProfileOrders
