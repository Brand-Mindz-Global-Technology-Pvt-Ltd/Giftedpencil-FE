import { useState, type FormEvent } from 'react'
import { Lock, Tag, X, CheckCircle2, AlertCircle } from 'lucide-react'
import type { AppliedCoupon } from '../../context/CartContext'

interface CartOrderSummaryProps {
  itemCount: number
  subtotal: number
  shipping: number
  total: number
  freeShippingThreshold?: number
  hasItems: boolean
  appliedCoupon?: AppliedCoupon | null
  couponLoading?: boolean
  couponError?: string | null
  onApplyCoupon?: (code: string) => Promise<unknown>
  onRemoveCoupon?: () => void
  onCheckout?: () => void
}

const CartOrderSummary = ({
  itemCount,
  subtotal,
  shipping,
  total,
  freeShippingThreshold = 499,
  hasItems,
  appliedCoupon = null,
  couponLoading = false,
  couponError = null,
  onApplyCoupon,
  onRemoveCoupon,
  onCheckout,
}: CartOrderSummaryProps) => {
  const [couponInput, setCouponInput] = useState('')
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal)

  const handleApplySubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!onApplyCoupon || !couponInput.trim() || couponLoading) return
    try {
      await onApplyCoupon(couponInput)
      setCouponInput('')
    } catch {
      // error displayed via couponError
    }
  }

  return (
    <div className="order-summary-card">
      <h2 className="order-summary-title">Order Summary</h2>

      {/* Compact Coupon Section */}
      {hasItems && onApplyCoupon && (
        <div className="cart-coupon-box">
          {appliedCoupon ? (
            <div className="cart-coupon-applied">
              <div className="cart-coupon-applied-info">
                <CheckCircle2 size={15} color="#065F46" aria-hidden="true" />
                <span>
                  <strong>{appliedCoupon.code}</strong> applied (-₹{appliedCoupon.discountAmount.toFixed(2)})
                </span>
              </div>
              {onRemoveCoupon && (
                <button
                  type="button"
                  onClick={onRemoveCoupon}
                  className="cart-coupon-remove-btn"
                  aria-label="Remove coupon"
                >
                  <X size={14} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleApplySubmit} className="cart-coupon-form">
              <div className="cart-coupon-input-wrap">
                <Tag size={14} className="cart-coupon-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="cart-coupon-input"
                  aria-label="Coupon code"
                  disabled={couponLoading}
                />
              </div>
              <button
                type="submit"
                className="cart-coupon-apply-btn"
                disabled={couponLoading || !couponInput.trim()}
              >
                {couponLoading ? 'Applying...' : 'Apply'}
              </button>
            </form>
          )}

          {couponError && (
            <div className="cart-coupon-error" role="alert">
              <AlertCircle size={13} aria-hidden="true" />
              <span>{couponError}</span>
            </div>
          )}
        </div>
      )}

      <div className="order-summary-rows">
        <div className="summary-row">
          <span className="summary-label">
            Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})
          </span>
          <span className="summary-value">₹{subtotal.toFixed(2)}</span>
        </div>

        {appliedCoupon && appliedCoupon.discountAmount > 0 && (
          <div className="summary-row cart-discount-row">
            <span className="summary-label">Coupon ({appliedCoupon.code})</span>
            <span className="summary-value" style={{ color: '#065F46', fontWeight: 600 }}>
              -₹{appliedCoupon.discountAmount.toFixed(2)}
            </span>
          </div>
        )}

        <div className="summary-row">
          <span className="summary-label">Shipping</span>
          <span className="summary-value">
            {hasItems ? (shipping === 0 ? 'FREE' : `₹${shipping.toFixed(2)}`) : '₹0.00'}
          </span>
        </div>

        {/* Free shipping banner if applicable */}
        {hasItems && amountToFreeShipping > 0 && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              backgroundColor: '#FAECE0',
              color: '#7E3540',
              fontSize: '12px',
              fontWeight: 500,
              lineHeight: 1.4,
              marginBottom: '12px',
            }}
          >
            Add items worth ₹{amountToFreeShipping.toFixed(2)} more for <strong>FREE Shipping</strong>!
          </div>
        )}

        {hasItems && shipping === 0 && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              backgroundColor: '#ECFDF5',
              color: '#065F46',
              fontSize: '12px',
              fontWeight: 500,
              lineHeight: 1.4,
              marginBottom: '12px',
            }}
          >
            🎉 You have qualified for <strong>FREE Shipping</strong>!
          </div>
        )}

        {/* Highlighted Total Box */}
        <div className="summary-total-box">
          <span className="summary-total-label">Total</span>
          <span className="summary-total-amount">₹{total.toFixed(2)}</span>
        </div>
      </div>

      {/* Checkout CTA */}
      <button
        type="button"
        className="checkout-btn"
        disabled={!hasItems}
        onClick={onCheckout}
      >
        <Lock size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>Proceed to Checkout &rarr;</span>
      </button>
    </div>
  )
}

export default CartOrderSummary
