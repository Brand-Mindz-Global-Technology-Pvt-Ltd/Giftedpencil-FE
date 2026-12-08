/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { cartApi, type BackendCartSummary, type BackendCartItem } from '../services/api'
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

interface CartContextType {
  items: CartItem[]
  itemCount: number
  subtotal: number
  shipping: number
  total: number
  freeShippingThreshold: number
  isLoading: boolean
  cartError: string | null
  addToCart: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => Promise<void>
  updateQuantity: (id: number | string, delta: number) => Promise<void>
  removeItem: (id: number | string) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = 'tgp_cart'

/**
 * Map backend item to frontend CartItem interface
 */
function mapBackendItemToFrontend(item: BackendCartItem): CartItem {
  return {
    id: item.product_id, // Map by product_id so quantity delta/remove operates correctly
    productId: item.product_id,
    name: item.product_name,
    title: item.product_name,
    subtitle: item.category || 'Plan • Reflect • Achieve',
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
    const calcSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    return calcSubtotal === 0 || calcSubtotal >= 499 ? 0 : 50
  })
  const [total, setTotal] = useState<number>(() => {
    const calcSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const calcShipping = calcSubtotal === 0 || calcSubtotal >= 499 ? 0 : 50
    return calcSubtotal + calcShipping
  })
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(499)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [cartError, setCartError] = useState<string | null>(null)
  const { user, token } = useAuth()
  const prevTokenRef = useRef<string | null>(token)
  const latestSyncSeqRef = useRef<number>(0)
  const mutationQueueRef = useRef<Promise<unknown>>(Promise.resolve())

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
    setFreeShippingThreshold(summary.free_shipping_threshold || 499)

    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(mapped))
    } catch {
      // local storage unavailable
    }
  }, [])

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
      const summary = await cartApi.getCart()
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
        const summary = await cartApi.getCart()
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
