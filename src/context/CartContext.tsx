/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { cartApi, couponsApi, type BackendCartSummary, type BackendCartItem } from '../services/api'
import { resolveProductImage } from '../utils/productImages'
import { useAuth } from './AuthContext'

export interface CartItem {
  id: number | string
  productId?: number
  name: string
  title?: string
  subtitle?: string
  price: number
  quantity: number
  image: string
  slug?: string
  itemTotal?: number
}

export interface AppliedCoupon {
  code: string
  discountType: 'percentage' | 'fixed' | 'shipping'
  discountValue: number
  discountAmount: number
  shippingDiscountAmount?: number
  shippingDiscountMethod?: 'fixed' | 'percentage' | 'free_shipping' | null
  updatedSubtotal: number
  shippingFee: number
  finalPayableAmount: number
  message: string
}

interface CartContextType {
  items: CartItem[]
  itemCount: number
  subtotal: number
  shipping: number
  total: number
  freeShippingThreshold: number
  isLoading: boolean
  cartError: string | null
  appliedCoupon: AppliedCoupon | null
  couponLoading: boolean
  couponError: string | null
  applyCoupon: (code: string) => Promise<AppliedCoupon>
  removeCoupon: () => Promise<void>
  addToCart: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => Promise<void>
  updateQuantity: (id: number | string, delta: number) => Promise<void>
  removeItem: (id: number | string) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = 'tgp_cart'
const COUPON_STORAGE_KEY = 'tgp_applied_coupon'

/**
 * Map backend item to frontend CartItem interface
 */
function mapBackendItemToFrontend(item: BackendCartItem): CartItem {
  return {
    id: item.product_id, // Map by product_id so quantity delta/remove operates correctly
    productId: item.product_id,
    name: item.product_name,
    title: item.product_name,
    subtitle: 'Plan • Reflect • Achieve',
    price: Number(item.unit_price),
    quantity: Number(item.quantity),
    image: resolveProductImage(item.image),
    slug: item.product_name
      ? item.product_name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      : 'the-gifted-pencil',
    itemTotal: Number(item.item_total),
  }
}

/**
 * Helper to extract numeric product ID from cart item or identifier
 */
function extractProductId(id: number | string): number {
  if (typeof id === 'number' && !isNaN(id) && id > 0) {
    return id
  }
  const str = String(id).trim()
  const num = parseInt(str.replace(/\D/g, ''), 10)
  if (!isNaN(num) && num > 0) {
    return num
  }
  throw new Error(`Invalid product ID: ${id}`)
}

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Initial cached items for instant hydration
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY)
      if (stored !== null) {
        return JSON.parse(stored) as CartItem[]
      }
    } catch {
      // fallback
    }
    return []
  })

  const [itemCount, setItemCount] = useState<number>(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0)
  })
  const [subtotal, setSubtotal] = useState<number>(() => {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  })
  const [shipping, setShipping] = useState<number>(() => {
    return 0
  })
  const [total, setTotal] = useState<number>(() => {
    const calcSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    return calcSubtotal
  })
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [cartError, setCartError] = useState<string | null>(null)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(() => {
    try {
      const saved = sessionStorage.getItem(COUPON_STORAGE_KEY)
      return saved ? (JSON.parse(saved) as AppliedCoupon) : null
    } catch {
      return null
    }
  })
  const [couponLoading, setCouponLoading] = useState<boolean>(false)
  const [couponError, setCouponError] = useState<string | null>(null)
  const appliedCouponCodeRef = useRef<string | null>(appliedCoupon?.code || null)
  const { user, token } = useAuth()
  const prevTokenRef = useRef<string | null>(token)
  const latestSyncSeqRef = useRef<number>(0)
  const couponRequestSeqRef = useRef<number>(0)
  const mutationQueueRef = useRef<Promise<unknown>>(Promise.resolve())

  const persistCoupon = useCallback((coupon: AppliedCoupon | null) => {
    appliedCouponCodeRef.current = coupon?.code || null
    setAppliedCoupon(coupon)
    try {
      if (coupon) {
        sessionStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(coupon))
      } else {
        sessionStorage.removeItem(COUPON_STORAGE_KEY)
      }
    } catch {
      // storage unavailable
    }
  }, [])

  const removeCoupon = useCallback(async () => {
    const couponSeq = ++couponRequestSeqRef.current
    persistCoupon(null)
    setCouponError(null)
    try {
      const summary = await cartApi.getCart()
      if (couponSeq !== couponRequestSeqRef.current) return
      setShipping(summary.shipping_fee)
      setTotal(summary.grand_total)
      setFreeShippingThreshold(summary.free_shipping_threshold || 0)
    } catch {
      if (couponSeq !== couponRequestSeqRef.current) return
      setShipping(0)
      setTotal(subtotal)
    }
  }, [persistCoupon, subtotal])

  const applyCoupon = useCallback(
    async (rawCode: string): Promise<AppliedCoupon> => {
      const cleanCode = rawCode.trim().toUpperCase()
      if (!cleanCode) {
        const err = new Error('Please enter a coupon code.')
        setCouponError(err.message)
        throw err
      }
      setCouponLoading(true)
      setCouponError(null)
      const couponSeq = ++couponRequestSeqRef.current
      try {
        const res = await couponsApi.validate(cleanCode)
        if (couponSeq !== couponRequestSeqRef.current) {
          return {
            code: res.coupon_code,
            discountType: res.discount_type,
            discountValue: res.discount_value,
            discountAmount: res.discount_amount,
            shippingDiscountAmount: res.shipping_discount_amount,
            shippingDiscountMethod: res.shipping_discount_method,
            updatedSubtotal: res.updated_subtotal,
            shippingFee: res.shipping_fee,
            finalPayableAmount: res.final_payable_amount,
            message: res.message,
          }
        }
        const next: AppliedCoupon = {
          code: res.coupon_code,
          discountType: res.discount_type,
          discountValue: res.discount_value,
          discountAmount: res.discount_amount,
          shippingDiscountAmount: res.shipping_discount_amount,
          shippingDiscountMethod: res.shipping_discount_method,
          updatedSubtotal: res.updated_subtotal,
          shippingFee: res.shipping_fee,
          finalPayableAmount: res.final_payable_amount,
          message: res.message,
        }
        persistCoupon(next)
        setShipping(res.shipping_fee - res.shipping_discount_amount)
        setTotal(res.final_payable_amount)
        return next
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Invalid coupon code.'
        setCouponError(msg)
        throw err
      } finally {
        setCouponLoading(false)
      }
    },
    [persistCoupon]
  )

  // Apply server cart summary to state and sync local cache
  const applyCartSummary = useCallback((summary: BackendCartSummary, seq?: number) => {
    if (seq !== undefined && seq < latestSyncSeqRef.current) {
      return
    }
    const mapped = summary.items.map(mapBackendItemToFrontend)
    setItems(mapped)
    setItemCount(summary.total_items)
    setSubtotal(summary.subtotal)
    setShipping(summary.shipping_fee)
    setTotal(summary.grand_total)
    setFreeShippingThreshold(summary.free_shipping_threshold || 0)

    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(mapped))
    } catch {
      // local storage unavailable
    }

    const activeCode = appliedCouponCodeRef.current
    if (mapped.length === 0) {
      ++couponRequestSeqRef.current
      if (activeCode) {
        persistCoupon(null)
        setCouponError(null)
      }
    } else if (summary.coupon) {
      const next: AppliedCoupon = {
        code: summary.coupon.coupon_code,
        discountType: summary.coupon.discount_type,
        discountValue: summary.coupon.discount_value,
        discountAmount: summary.coupon.product_discount_amount,
        shippingDiscountAmount: summary.coupon.shipping_discount_amount,
        shippingDiscountMethod: summary.coupon.shipping_discount_method,
        updatedSubtotal: summary.coupon.updated_subtotal,
        shippingFee: summary.coupon.shipping_fee,
        finalPayableAmount: summary.coupon.final_payable_amount,
        message: `Coupon ${summary.coupon.coupon_code} applied.`,
      }
      persistCoupon(next)
      setCouponError(null)
    } else if (activeCode) {
      const couponSeq = ++couponRequestSeqRef.current
      const cartSeq = seq
      couponsApi
        .validate(activeCode)
        .then((res) => {
          if (
            couponSeq !== couponRequestSeqRef.current ||
            (cartSeq !== undefined && cartSeq !== latestSyncSeqRef.current) ||
            appliedCouponCodeRef.current !== activeCode
          ) {
            return
          }
          const next: AppliedCoupon = {
            code: res.coupon_code,
            discountType: res.discount_type,
            discountValue: res.discount_value,
            discountAmount: res.discount_amount,
            shippingDiscountAmount: res.shipping_discount_amount,
            shippingDiscountMethod: res.shipping_discount_method,
            updatedSubtotal: res.updated_subtotal,
            shippingFee: res.shipping_fee,
            finalPayableAmount: res.final_payable_amount,
            message: res.message,
          }
          persistCoupon(next)
          setShipping(res.shipping_fee - res.shipping_discount_amount)
          setTotal(res.final_payable_amount)
          setCouponError(null)
        })
        .catch((err: unknown) => {
          if (
            couponSeq !== couponRequestSeqRef.current ||
            (cartSeq !== undefined && cartSeq !== latestSyncSeqRef.current) ||
            appliedCouponCodeRef.current !== activeCode
          ) {
            return
          }
          persistCoupon(null)
          const msg = err instanceof Error ? err.message : 'Coupon is no longer applicable.'
          setCouponError(msg)
        })
    }
  }, [persistCoupon])

  const enqueueMutation = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const run = mutationQueueRef.current.then(operation, operation)
    mutationQueueRef.current = run.catch(() => undefined)
    return run
  }, [])

  // Fetch live cart from backend
  const refreshCart = useCallback(async () => {
    const seq = ++latestSyncSeqRef.current
    setCartError(null)
    try {
      const summary = await cartApi.getCart(appliedCouponCodeRef.current)
      applyCartSummary(summary, seq)
    } catch (err: unknown) {
      if (seq === latestSyncSeqRef.current) {
        const msg = err instanceof Error ? err.message : 'Failed to synchronize cart with server'
        setCartError(msg)
      }
    } finally {
      if (seq === latestSyncSeqRef.current) {
        setIsLoading(false)
      }
    }
  }, [applyCartSummary])

  useEffect(() => {
    let isMounted = true
    const seq = ++latestSyncSeqRef.current
    const tokenChanged = prevTokenRef.current !== token
    prevTokenRef.current = token

    if (tokenChanged) {
      setIsLoading(true)
      setCartError(null)
      setItems([])
      setItemCount(0)
      setSubtotal(0)
      setShipping(0)
      setTotal(0)
      try {
        localStorage.removeItem(CART_STORAGE_KEY)
      } catch {
        // storage unavailable
      }
    }

    const initCart = async () => {
      try {
        const summary = await cartApi.getCart(appliedCouponCodeRef.current)
        if (isMounted) {
          applyCartSummary(summary, seq)
        }
      } catch (err: unknown) {
        if (isMounted && seq === latestSyncSeqRef.current) {
          const msg = err instanceof Error ? err.message : 'Failed to load cart'
          setCartError(msg)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    initCart()

    return () => {
      isMounted = false
    }
  }, [applyCartSummary, user?.id, token])

  const addToCart = async (newItem: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
    if (!token || !user) {
      throw new Error('Please login to add products to your cart.')
    }

    const qtyToAdd = newItem.quantity && newItem.quantity > 0 ? newItem.quantity : 1
    const pId = extractProductId(newItem.productId || newItem.id)

    setCartError(null)
    return enqueueMutation(async () => {
      const seq = ++latestSyncSeqRef.current
      try {
        const res = await cartApi.addItem(pId, qtyToAdd)
        applyCartSummary(res.cart, seq)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to add item to cart'
        setCartError(msg)
        throw err
      }
    })
  }

  const updateQuantity = async (id: number | string, delta: number) => {
    const pId = extractProductId(id)
    const currentItem = items.find((item) => extractProductId(item.productId || item.id) === pId)
    const currentQty = currentItem ? currentItem.quantity : 1
    const targetQty = currentQty + delta

    setCartError(null)
    return enqueueMutation(async () => {
      const seq = ++latestSyncSeqRef.current
      try {
        if (targetQty <= 0) {
          const res = await cartApi.removeItem(pId)
          applyCartSummary(res.cart, seq)
        } else {
          const res = await cartApi.updateQuantity(pId, targetQty)
          applyCartSummary(res.cart, seq)
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to update item quantity'
        setCartError(msg)
        throw err
      }
    })
  }

  const removeItem = async (id: number | string) => {
    const pId = extractProductId(id)
    setCartError(null)
    return enqueueMutation(async () => {
      const seq = ++latestSyncSeqRef.current
      try {
        const res = await cartApi.removeItem(pId)
        applyCartSummary(res.cart, seq)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to remove item from cart'
        setCartError(msg)
        throw err
      }
    })
  }

  const clearCart = async () => {
    setCartError(null)
    return enqueueMutation(async () => {
      const seq = ++latestSyncSeqRef.current
      try {
        const res = await cartApi.clearCart()
        applyCartSummary(res.cart, seq)
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to clear cart'
        setCartError(msg)
        throw err
      }
    })
  }

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        shipping,
        total,
        freeShippingThreshold,
        isLoading,
        cartError,
        appliedCoupon,
        couponLoading,
        couponError,
        applyCoupon,
        removeCoupon,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = (): CartContextType => {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}

export default CartContext
