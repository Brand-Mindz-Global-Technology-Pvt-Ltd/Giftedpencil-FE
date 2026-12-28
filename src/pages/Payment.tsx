import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { Lock, ArrowRight, Loader2, AlertCircle, ShieldCheck } from 'lucide-react'
import PaymentBanner from '../components/payment/PaymentBanner'
import PaymentSteps from '../components/payment/PaymentSteps'
import PaymentBillingAddress from '../components/payment/PaymentBillingAddress'
import PaymentOrderSummary from '../components/payment/PaymentOrderSummary'
import PaymentSecurityTrust from '../components/payment/PaymentSecurityTrust'
import PaymentTrustBar from '../components/payment/PaymentTrustBar'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { addressApi, payuApi, type BackendAddress, type CheckoutOrderPayload } from '../services/api'
import type { DeliveryAddress } from '../types/address'

function mapBackendToDeliveryAddress(a: BackendAddress): DeliveryAddress {
  return {
    id: String(a.id),
    name: a.customer_name || a.name || 'Customer',
    phone: a.phone || '',
    email: a.email || undefined,
    tag: (a.tag as 'Home' | 'Work' | 'Other') || 'Home',
    addressLine:
      a.addressLine ||
      `${a.house_details || a.street || ''}, ${a.street_area || a.colony || ''}, ${a.city || ''}, ${a.state || ''} – ${a.pincode || ''}`,
    isDefault: Boolean(a.is_default !== undefined ? a.is_default : a.isDefault),
    house_details: a.house_details || a.street || '',
    street_area: a.street_area || a.colony || '',
    city: a.city || '',
    state: a.state || '',
    pincode: a.pincode || '',
  }
}

const Payment: React.FC = () => {
  const location = useLocation()
  const retryOrderReference =
    ((location.state as { retryOrderReference?: string } | null)?.retryOrderReference || '').trim()
  const { items, total, appliedCoupon } = useCart()
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()

  const [isPlacingOrder, setIsPlacingOrder] = useState<boolean>(false)
  const [isPayUSelected, setIsPayUSelected] = useState(true)
  const isSubmittingRef = useRef<boolean>(false)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [resolvedAddress, setResolvedAddress] = useState<DeliveryAddress | null>(() => {
    const stateAddr = (location.state as { selectedAddress?: DeliveryAddress } | null)?.selectedAddress
    if (stateAddr?.name && stateAddr?.addressLine) {
      return stateAddr
    }
    try {
      const saved = sessionStorage.getItem('tgp_selected_address')
      if (saved) {
        const parsed = JSON.parse(saved) as DeliveryAddress
        if (parsed?.name && parsed?.addressLine) {
          return parsed
        }
      }
    } catch {
      // ignore
    }
    return null
  })

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    const stateAddr = (location.state as { selectedAddress?: DeliveryAddress } | null)?.selectedAddress
    if (stateAddr?.name && stateAddr?.addressLine) {
      setResolvedAddress(stateAddr)
      try {
        sessionStorage.setItem('tgp_selected_address', JSON.stringify(stateAddr))
      } catch {
        // ignore
      }
      return
    }

    if (resolvedAddress || isAuthLoading || !isAuthenticated) {
      return
    }

    let ignore = false
    const loadDefaultAddress = async () => {
      try {
        const serverAddresses = await addressApi.getAddresses()
        if (ignore || serverAddresses.length === 0) return
        const mapped = serverAddresses.map(mapBackendToDeliveryAddress)
        const target = mapped.find((a) => a.isDefault) || mapped[0]
        if (target) {
          setResolvedAddress(target)
          try {
            sessionStorage.setItem('tgp_selected_address', JSON.stringify(target))
          } catch {
            // ignore
          }
        }
      } catch {
        // keep resolvedAddress null so user sees prompt to select/add address
      }
    }

    loadDefaultAddress()
    return () => {
      ignore = true
    }
  }, [location.state, resolvedAddress, isAuthenticated, isAuthLoading])

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault()

    if (items.length === 0) {
      setOrderError('Your cart is empty. Please add journals to your cart before paying.')
      return
    }

    if (!resolvedAddress) {
      setOrderError('Please select or add a delivery address before proceeding to payment.')
      return
    }

    if (isSubmittingRef.current || isPlacingOrder) {
      return
    }

    isSubmittingRef.current = true
    setIsPlacingOrder(true)
    setOrderError(null)

    try {
      const payload: CheckoutOrderPayload = {
        payment_method: 'PAYU',
        ...(retryOrderReference ? { order_reference: retryOrderReference } : {}),
        ...(appliedCoupon?.code ? { coupon_code: appliedCoupon.code } : {}),
      }

      if (resolvedAddress.id) {
        payload.address_id = resolvedAddress.id
      } else {
        const cleanPhone = String(resolvedAddress.phone || '').replace(/[\s-]/g, '').slice(-10)
        const houseDetails = String(resolvedAddress.house_details || resolvedAddress.addressLine || '').trim()
        const streetArea = String(resolvedAddress.street_area || '').trim()
        const city = String(resolvedAddress.city || '').trim()
        const state = String(resolvedAddress.state || '').trim()
        const pincode = String(resolvedAddress.pincode || '').trim()

        if (
          !String(resolvedAddress.name || '').trim() ||
          !/^[6-9]\d{9}$/.test(cleanPhone) ||
          !houseDetails ||
          !city ||
          !state ||
          !/^\d{6}$/.test(pincode)
        ) {
          setOrderError('Please provide a complete delivery address before proceeding to payment.')
          isSubmittingRef.current = false
          setIsPlacingOrder(false)
          return
        }

        payload.customer_name = resolvedAddress.name.trim()
        payload.phone = cleanPhone
        payload.house_details = houseDetails
        if (streetArea) payload.street_area = streetArea
        payload.city = city
        payload.state = state
        payload.pincode = pincode
        payload.address = resolvedAddress.addressLine
      }

      const result = await payuApi.initiate(payload)
      if (!result?.paymentUrl || !result.paymentUrl.startsWith('https://')) {
        throw new Error('Invalid payment link received from server.')
      }

      window.location.assign(result.paymentUrl)
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to initiate PayU payment. Please try again.'
      setOrderError(msg)
      isSubmittingRef.current = false
      setIsPlacingOrder(false)
    }
  }

  return (
    <div className="payment-page">
      <PaymentBanner />

      <main className="payment-main-section">
        <div className="payment-main-container">
          <form onSubmit={handlePayNow} className="payment-layout-form">
            <div className="payment-columns-grid">
              <div className="payment-left-col reveal-slide-left">
                <div className="payment-card payment-primary-card">
                  <PaymentSteps />

                  {orderError && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px 16px',
                        marginBottom: '16px',
                        borderRadius: '10px',
                        backgroundColor: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        color: '#991B1B',
                        fontSize: '13.5px',
                      }}
                      role="alert"
                    >
                      <AlertCircle size={18} color="#DC2626" />
                      <span>{orderError}</span>
                    </div>
                  )}

                  <label
                    style={{
                      display: 'block',
                      padding: '14px 18px',
                      borderRadius: '12px',
                      border: `1px solid ${isPayUSelected ? '#7E3540' : '#E8DCD5'}`,
                      backgroundColor: isPayUSelected ? '#FDF6F3' : '#FAF7F5',
                      marginBottom: '20px',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s ease, background-color 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <input
                        type="radio"
                        name="payment-method"
                        value="payu"
                        checked={isPayUSelected}
                        onChange={() => setIsPayUSelected(true)}
                        aria-label="PayU Secure Hosted Payment"
                        style={{
                          width: '18px',
                          height: '18px',
                          margin: '2px 0 0',
                          flex: '0 0 auto',
                          accentColor: '#7E3540',
                          cursor: 'pointer',
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                          <ShieldCheck size={20} color="#7E3540" />
                          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#252020' }}>
                            PayU Secure Hosted Payment
                          </h3>
                        </div>
                        <p style={{ margin: 0, fontSize: '13px', color: '#6A5E57', lineHeight: 1.5 }}>
                          Click <strong>Pay Now</strong> to complete your payment securely via UPI, Credit/Debit Card,
                          Net Banking, or Wallets on PayU&apos;s encrypted checkout page.
                        </p>
                      </div>
                    </div>
                  </label>

                  <PaymentBillingAddress selectedAddress={resolvedAddress} />
                </div>
              </div>

              <div className="payment-right-col reveal-slide-right">
                <PaymentOrderSummary />
                <PaymentSecurityTrust />
              </div>
            </div>

            <div className="payment-place-order-wrapper">
              <button
                type="submit"
                className="payment-place-order-btn"
                disabled={items.length === 0 || !resolvedAddress || isPlacingOrder}
                aria-label={`Pay Now Rupees ${total.toLocaleString('en-IN')}`}
                style={{
                  opacity: isPlacingOrder || items.length === 0 || !resolvedAddress ? 0.75 : 1,
                  cursor: isPlacingOrder || items.length === 0 || !resolvedAddress ? 'not-allowed' : 'pointer',
                }}
              >
                {isPlacingOrder ? (
                  <>
                    <Loader2 size={18} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                    <span>Redirecting to PayU...</span>
                  </>
                ) : (
                  <>
                    <Lock size={18} strokeWidth={2.2} />
                    <span>Pay Now &ndash; &#8377;{total.toLocaleString('en-IN')}</span>
                    <ArrowRight size={18} strokeWidth={2.2} />
                  </>
                )}
              </button>
            </div>
          </form>

          <PaymentTrustBar />
        </div>
      </main>
    </div>
  )
}

export default Payment
