import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, Clock, Loader2, RefreshCw } from 'lucide-react'
import { payuApi, type PayuVerifyResponse } from '../services/api'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'

const PaymentResult: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { refreshCart } = useCart()
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const autoRedirectTimerRef = useRef<number | null>(null)

  const orderReference = (searchParams.get('order_reference') || '').trim()
  const [loading, setLoading] = useState<boolean>(true)
  const [result, setResult] = useState<PayuVerifyResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const verifyOrder = useCallback(async () => {
    if (!orderReference) {
      setErrorMsg('Order reference is missing from the payment return URL.')
      setLoading(false)
      return
    }

    setLoading(true)
    setErrorMsg(null)
    try {
      const verified = await payuApi.verify(orderReference)
      setResult(verified)
      if (verified.status === 'PAID') {
        await refreshCart().catch(() => undefined)
        try {
          sessionStorage.removeItem('tgp_selected_address')
          sessionStorage.removeItem('tgp_applied_coupon')
        } catch {
          // ignore
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to verify payment status right now.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }, [orderReference, refreshCart])

  useEffect(() => {
    window.scrollTo(0, 0)
    if (isAuthLoading) return

    if (!isAuthenticated) {
      setResult({
        status: 'CANCELLED',
        order_reference: orderReference,
        order_status: 'Cancelled',
        payment_status: 'FAILED',
        amount: 0,
        message: 'Payment was cancelled or abandoned.'
      })
      setLoading(false)
      return
    }

    verifyOrder()
  }, [verifyOrder, isAuthenticated, isAuthLoading, orderReference])

  useEffect(() => {
    if (result?.status !== 'FAILED' && result?.status !== 'CANCELLED') return

    autoRedirectTimerRef.current = window.setTimeout(() => {
      navigate('/', { replace: true })
    }, 2000)

    return () => {
      if (autoRedirectTimerRef.current !== null) {
        window.clearTimeout(autoRedirectTimerRef.current)
        autoRedirectTimerRef.current = null
      }
    }
  }, [result?.status, navigate])

  const clearAutoRedirect = () => {
    if (autoRedirectTimerRef.current !== null) {
      window.clearTimeout(autoRedirectTimerRef.current)
      autoRedirectTimerRef.current = null
    }
  }

  return (
    <div style={{ minHeight: '65vh', backgroundColor: '#FAF7F5', padding: '64px 16px' }}>
      <div
        style={{
          maxWidth: '460px',
          margin: '0 auto',
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E8DCD5',
          padding: '32px 24px',
          textAlign: 'center',
          boxShadow: '0 8px 24px rgba(37, 32, 32, 0.06)',
        }}
      >
        {loading ? (
          <div>
            <Loader2
              size={44}
              color="#7E3540"
              style={{ margin: '0 auto 16px', animation: 'spin 1s linear infinite' }}
            />
            <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#252020', marginBottom: '8px' }}>
              Verifying Your Payment...
            </h2>
            <p style={{ fontSize: '14px', color: '#6A5E57', margin: 0 }}>
              Please wait while we confirm your payment with PayU.
            </p>
          </div>
        ) : result?.status === 'PAID' ? (
          <div>
            <CheckCircle2 size={54} color="#16A34A" style={{ margin: '0 auto 14px' }} />
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#14532D', marginBottom: '6px' }}>
              Payment Successful!
            </h2>
            <p style={{ fontSize: '14px', color: '#4E4440', marginBottom: '18px' }}>
              Thank you! Your order <strong>#{result.order_reference}</strong> has been confirmed.
            </p>
            <div
              style={{
                backgroundColor: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: '10px',
                padding: '12px 14px',
                marginBottom: '22px',
                fontSize: '13.5px',
                color: '#166534',
              }}
            >
              Amount Paid: <strong>&#8377;{Number(result.amount || 0).toLocaleString('en-IN')}</strong>
            </div>
            <button
              type="button"
              onClick={() => navigate('/profile?tab=orders', { replace: true })}
              style={{
                width: '100%',
                padding: '13px 20px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#7E3540',
                color: '#FFFFFF',
                fontSize: '15px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              My Orders
            </button>
          </div>
        ) : result?.status === 'FAILED' || result?.status === 'CANCELLED' ? (
          <div>
            <XCircle size={54} color="#DC2626" style={{ margin: '0 auto 14px' }} />
            <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#7F1D1D', marginBottom: '6px' }}>
              Payment Failed
            </h2>
            <p style={{ fontSize: '14px', color: '#4E4440', marginBottom: '18px' }}>
              {result.message || (result.status === 'CANCELLED' ? 'Payment was cancelled or abandoned.' : 'Your payment could not be completed. No amount has been confirmed.')}
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  clearAutoRedirect()
                  navigate('/payment', {
                    replace: true,
                    state: orderReference ? { retryOrderReference: orderReference } : undefined,
                  })
                }}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#7E3540',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAutoRedirect()
                  navigate('/', { replace: true })
                }}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: '1px solid #D6C7BE',
                  backgroundColor: '#FFFFFF',
                  color: '#252020',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Exit
              </button>
            </div>
          </div>
        ) : (
          <div>
            <Clock size={50} color="#D97706" style={{ margin: '0 auto 14px' }} />
            <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#78350F', marginBottom: '6px' }}>
              Payment Confirmation Pending
            </h2>
            <p style={{ fontSize: '14px', color: '#6A5E57', marginBottom: '18px' }}>
              {errorMsg ||
                result?.message ||
                'We are still waiting for PayU to confirm your payment status.'}
            </p>
            <button
              type="button"
              onClick={verifyOrder}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px 18px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#7E3540',
                color: '#FFFFFF',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={16} />
              <span>Check Payment Status</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default PaymentResult
