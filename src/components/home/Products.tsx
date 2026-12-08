import React, { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Heart, Loader2, AlertCircle, ShoppingCart, Check } from 'lucide-react'
import { API_BASE_URL, getProducts } from '../../services/api'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { useAuth } from '../../context/AuthContext'

interface ProductItem {
  id: number
  slug: string
  name: string
  price: number
  image: string
}

/**
 * Resolves database image path strictly using the backend base URL.
 * Does not substitute placeholder, dummy, or fallback images.
 */
const getBackendImageUrl = (imagePath?: string | null): string => {
  if (!imagePath) return ''
  const trimmed = String(imagePath).trim()
  if (!trimmed) return ''

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed
  }

  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${API_BASE_URL}${cleanPath}`
}

const Products: React.FC = () => {
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const { isInWishlist, toggleWishlist } = useWishlist()
  const { isAuthenticated } = useAuth()

  // Products state derived exclusively from backend GET /api/products database records
  const [products, setProducts] = useState<ProductItem[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState<number>(0)
  const [addedProductId, setAddedProductId] = useState<number | null>(null)

  // Fetch product data exclusively from backend API
  useEffect(() => {
    let isMounted = true

    const fetchCatalog = async () => {
      try {
        const apiData = await getProducts()
        if (!isMounted) return

        if (Array.isArray(apiData) && apiData.length > 0) {
          // Map database fields directly: id, slug, name, price, and backend image URL
          const mappedProducts: ProductItem[] = apiData.map((item) => {
            const cleanName = String(item.name || '').trim()
            const slug =
              item.slug && String(item.slug).trim()
                ? String(item.slug).trim()
                : 'the-gifted-pencil'

            return {
              id: Number(item.id),
              slug,
              name: cleanName,
              price:
                typeof item.price === 'number'
                  ? item.price
                  : Number(item.price) || 0,
              image: getBackendImageUrl(item.image),
            }
          })

          setProducts(mappedProducts)
          setApiError(null)
        } else {
          setProducts([])
          setApiError(null)
        }
      } catch (err: unknown) {
        if (!isMounted) return
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to load products. Please check your connection or server.'
        setProducts([])
        setApiError(msg)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchCatalog()

    return () => {
      isMounted = false
    }
  }, [retryCount])

  const handleRetry = () => {
    setIsLoading(true)
    setApiError(null)
    setRetryCount((prev) => prev + 1)
  }

  const handleToggleWishlist = (e: React.MouseEvent, product: ProductItem) => {
    e.stopPropagation()
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/' } })
      return
    }
    toggleWishlist({
      id: product.id,
      title: product.name,
      description: '',
      price: product.price,
      image: product.image,
      slug: product.slug,
    })
  }

  const handleCardClick = (slug: string) => {
    navigate(`/product-details/${slug}`)
  }

  const handleAddToCart = async (e: React.MouseEvent, product: ProductItem) => {
    e.stopPropagation()
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: '/',
          message: 'Please login to add products to your cart.',
        },
      })
      return
    }
    try {
      await addToCart({
        id: product.id,
        name: product.name,
        title: product.name,
        price: product.price,
        quantity: 1,
        image: product.image,
        slug: product.slug,
      })
      setAddedProductId(product.id)
      setTimeout(() => {
        setAddedProductId((prev) => (prev === product.id ? null : prev))
      }, 1800)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to add item to cart.'
      setApiError(msg)
    }
  }

  return (
    <section className="products-section" aria-label="Our Products">
      <div className="products-container">
        {/* Section Heading */}
        <div className="products-header reveal-on-scroll">
          <span className="products-header-line" aria-hidden="true" />
          <h2 className="products-title">Our Products</h2>
          <span className="products-header-line" aria-hidden="true" />
        </div>

        {/* API State Indicators (Loading, Empty, Error) */}
        {isLoading && (
          <div className="products-status-indicator loading" role="status">
            <Loader2 size={16} className="products-spin-icon" />
            <span>Loading products from database...</span>
          </div>
        )}

        {apiError && !isLoading && (
          <div className="products-status-indicator error" role="alert">
            <AlertCircle size={16} />
            <span>{apiError}</span>
            <button
              type="button"
              className="products-retry-btn"
              onClick={handleRetry}
            >
              Retry
            </button>
          </div>
        )}

        {!isLoading && !apiError && products.length === 0 && (
          <div className="products-status-indicator notice" role="status">
            <span>No products currently available in the database.</span>
          </div>
        )}

        {/* Product Cards Grid - populated strictly from database API */}
        {!isLoading && !apiError && products.length > 0 && (
          <div className="products-grid">
            {products.map((product) => {
              return (
                <div
                  key={product.id}
                  className="product-card reveal-scale"
                  onClick={() => handleCardClick(product.slug)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleCardClick(product.slug)
                    }
                  }}
                  aria-label={`View ${product.name} details`}
                >
                  {/* Wishlist Button */}
                  <button
                    type="button"
                    className={`product-wishlist-btn ${isInWishlist(product.id) ? 'active' : ''}`}
                    onClick={(e) => handleToggleWishlist(e, product)}
                    aria-label={
                      isInWishlist(product.id)
                        ? `Remove ${product.name} from wishlist`
                        : `Add ${product.name} to wishlist`
                    }
                  >
                    <Heart
                      size={17}
                      strokeWidth={1.8}
                      fill={isInWishlist(product.id) ? '#7E3540' : 'none'}
                    />
                  </button>

                  {/* 1. Product Image Frame */}
                  <div className="product-image-container">
                    <Link
                      to={`/product-details/${product.slug}`}
                      className="product-image-link"
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`View ${product.name} details`}
                    >
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="product-image"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="product-image-placeholder"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  </div>

                  {/* 2. Product Name, 3. Product Price & 4. Compact Add to Cart Button */}
                  <div className="product-info">
                    <h3 className="product-name">
                      <Link
                        to={`/product-details/${product.slug}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {product.name}
                      </Link>
                    </h3>
                    <p className="product-price">₹{product.price}</p>
                    <button
                      type="button"
                      className={`product-cart-btn ${addedProductId === product.id ? 'is-added' : ''}`}
                      onClick={(e) => handleAddToCart(e, product)}
                      aria-label={`Add ${product.name} to cart`}
                    >
                      {addedProductId === product.id ? (
                        <>
                          <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                          <span>Added!</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart size={14} strokeWidth={2} aria-hidden="true" />
                          <span>Add to Cart</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

export default Products
