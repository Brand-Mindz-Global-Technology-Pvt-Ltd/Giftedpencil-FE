import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Heart, BookOpen, Gift, Minus, Plus, ChevronRight, Loader2, AlertCircle, Star, ShieldCheck } from 'lucide-react'
import Layout from '../common/Layout/Layout'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { useAuth } from '../../context/AuthContext'
import {
  productsApi,
  reviewsApi,
  type ProductData,
  type PublicProductReview,
} from '../../services/api'
import { resolveProductImages } from '../../utils/productImages'

const detailTabs = ['Description', 'Features', "What's Inside", 'Product Details'] as const
type DetailTab = (typeof detailTabs)[number]

interface ProductDetailsProps {
  onAddToCart?: (quantity: number) => void
  onBuyNow?: (quantity: number) => void
}

interface ProductDetailsContentProps extends ProductDetailsProps {
  slug?: string
}

const ProductDetailsContent = ({
  slug,
  onAddToCart,
  onBuyNow,
}: ProductDetailsContentProps) => {
  const navigate = useNavigate()
  const { addToCart } = useCart()
  const { isInWishlist, toggleWishlist } = useWishlist()
  const { isAuthenticated } = useAuth()

  const [product, setProduct] = useState<ProductData | null>(null)
  const [galleryImages, setGalleryImages] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const [selectedImage, setSelectedImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [activeTab, setActiveTab] = useState<DetailTab>('Description')
  const [actionMessage, setActionMessage] = useState('')
  const [reviews, setReviews] = useState<PublicProductReview[]>([])
  const [averageRating, setAverageRating] = useState<number>(0)
  const [approvedReviewCount, setApprovedReviewCount] = useState<number>(0)
  const [isLoadingReviews, setIsLoadingReviews] = useState<boolean>(false)

  const targetIdentifier = slug || 'the-gifted-pencil'

  const [reloadKey, setReloadKey] = useState<number>(0)
  const handleRetry = () => {
    setReloadKey((prev) => prev + 1)
  }

  useEffect(() => {
    window.scrollTo(0, 0)
    let ignore = false

    const loadData = async () => {
      setIsLoading(true)
      setFetchError(null)
      setReviews([])
      setAverageRating(0)
      setApprovedReviewCount(0)
      try {
        const data = await productsApi.getProductByIdOrSlug(targetIdentifier)
        if (ignore) return
        setProduct(data)
        const resolvedGallery = resolveProductImages(data.images, data.image)
        setGalleryImages(resolvedGallery)
        setSelectedImage(0)

        setIsLoadingReviews(true)
        try {
          const revData = await reviewsApi.getProductReviews(data.slug || data.id)
          if (!ignore) {
            setReviews(revData.reviews)
            setAverageRating(revData.summary.averageRating)
            setApprovedReviewCount(revData.summary.approvedCount)
          }
        } catch {
          if (!ignore) {
            setReviews([])
            setAverageRating(0)
            setApprovedReviewCount(0)
          }
        } finally {
          if (!ignore) {
            setIsLoadingReviews(false)
          }
        }
      } catch (err: unknown) {
        if (ignore) return
        const msg =
          err instanceof Error ? err.message : 'Unable to find or load the requested product.'
        setFetchError(msg)
      } finally {
        if (!ignore) {
          setIsLoading(false)
        }
      }
    }

    loadData()
    return () => {
      ignore = true
    }
  }, [targetIdentifier, reloadKey])

  const isWishlisted = product ? isInWishlist(product.slug || product.id) : false

  const handleAddToCart = async () => {
    if (!product) return

    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/product-details/${product.slug || product.id}`,
          message: 'Please login to add products to your cart.',
        },
      })
      return
    }

    if (onAddToCart) {
      onAddToCart(quantity)
      setActionMessage('')
      return
    }

    try {
      await addToCart({
        id: product.id,
        name: product.name,
        subtitle: product.subtitle || 'Make Every Page Meaningful',
        price: product.price,
        quantity,
        image: galleryImages[0] || '',
        slug: product.slug,
      })
      setActionMessage(
        `Added ${quantity} ${quantity === 1 ? 'copy' : 'copies'} of "${product.name}" to your cart!`
      )
      setTimeout(() => setActionMessage(''), 3500)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to add item to cart.'
      setActionMessage(msg)
      setTimeout(() => setActionMessage(''), 4500)
    }
  }

  const handleBuyNow = async () => {
    if (!product) return

    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: `/product-details/${product.slug || product.id}`,
          message: 'Please login to add products to your cart.',
        },
      })
      return
    }

    if (onBuyNow) {
      onBuyNow(quantity)
      setActionMessage('')
      return
    }

    try {
      await addToCart({
        id: product.id,
        name: product.name,
        subtitle: product.subtitle || 'Make Every Page Meaningful',
        price: product.price,
        quantity,
        image: galleryImages[0] || '',
        slug: product.slug,
      })
      navigate('/cart')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to add item to cart.'
      setActionMessage(msg)
      setTimeout(() => setActionMessage(''), 4500)
    }
  }

  const handleToggleWishlist = () => {
    if (!product) return

    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/product-details/${product.slug || product.id}` } })
      return
    }

    toggleWishlist({
      id: product.slug || product.id,
      title: product.name,
      description: product.subtitle || product.description,
      price: product.price,
      image: galleryImages[0] || '',
      slug: product.slug,
    })
  }

  if (isLoading) {
    return (
      <Layout>
        <div
          className="product-details-page"
          style={{
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#7E3540',
          }}
        >
          <Loader2 size={40} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '16px', fontSize: '16px', fontWeight: 500 }}>
            Loading product details...
          </p>
        </div>
      </Layout>
    )
  }

  if (fetchError || !product) {
    return (
      <Layout>
        <div className="product-details-page" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <div
            style={{
              maxWidth: '500px',
              margin: '0 auto',
              padding: '40px 24px',
              borderRadius: '16px',
              backgroundColor: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
            }}
          >
            <AlertCircle size={40} color="#DC2626" style={{ margin: '0 auto 16px' }} />
            <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>
              Product Not Found
            </h2>
            <p style={{ fontSize: '14px', color: '#7F1D1D', marginBottom: '24px' }}>
              {fetchError || "The product you're looking for does not exist or is currently unavailable."}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={handleRetry}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  backgroundColor: '#7E3540',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
              <Link
                to="/shop"
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  backgroundColor: '#fff',
                  color: '#7E3540',
                  border: '1px solid #7E3540',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'inline-block',
                }}
              >
                Back to Shop
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="product-details-page">
        <div className="product-details-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="product-details-breadcrumb-link">
            Home
          </Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link to="/shop" className="product-details-breadcrumb-link">
            Shop
          </Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="product-details-breadcrumb-current">{product.name}</span>
        </div>

        <section className="product-details-main" aria-labelledby="product-details-title">
          <div className="product-details-gallery reveal-scale">
            <div className="product-details-image-frame" data-parallax-speed="0.06">
              <span className="product-details-image-caption" data-parallax-speed="-0.04">The Gifted Pencil</span>
              <img
                className="product-details-main-image"
                src={galleryImages[selectedImage] || galleryImages[0]}
                alt={`${product.name} view ${selectedImage + 1}`}
              />
              {galleryImages.length > 1 && (
                <span className="product-details-image-index">
                  {String(selectedImage + 1).padStart(2, '0')} / {String(galleryImages.length).padStart(2, '0')}
                </span>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="product-details-thumbnails" aria-label="Product images">
                {galleryImages.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    className={`product-details-thumbnail${selectedImage === index ? ' is-selected' : ''}`}
                    onClick={() => setSelectedImage(index)}
                    aria-label={`Show product image ${index + 1}`}
                    aria-pressed={selectedImage === index}
                  >
                    <img src={image} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-details-information reveal-slide-right">
            <p className="product-details-eyebrow" data-parallax-speed="-0.04">
              {product.eyebrow || 'A little space for big dreams'}
            </p>
            <h1 className="product-details-title" id="product-details-title">
              {product.name}
            </h1>

            {approvedReviewCount > 0 && (
              <a href="#customer-reviews" className="product-details-rating-pill">
                <span className="product-details-stars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={14}
                      fill={star <= Math.round(averageRating) ? '#D97706' : 'none'}
                      stroke={star <= Math.round(averageRating) ? '#D97706' : '#C4B5AB'}
                    />
                  ))}
                </span>
                <span className="product-details-rating-value">{averageRating.toFixed(1)}</span>
                <span className="product-details-rating-count">
                  ({approvedReviewCount} verified {approvedReviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </a>
            )}

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', margin: '16px 0 12px' }}>
              <p className="product-details-price" style={{ margin: 0 }}>₹{product.price.toLocaleString()}</p>
              {product.original_price != null && product.original_price > product.price && (
                <span style={{ textDecoration: 'line-through', color: '#9CA3AF', fontSize: '1.15rem', fontWeight: 500 }}>
                  ₹{product.original_price.toLocaleString()}
                </span>
              )}
            </div>

            {product.short_description && (
              <p className="product-details-summary">
                {product.short_description}
              </p>
            )}

            <div className="product-details-divider" />

            {product.subtitle && (
              <div className="product-details-edition">
                <span className="product-details-field-label">Edition</span>
                <span className="product-details-placeholder">
                  {product.subtitle}
                </span>
              </div>
            )}

            {product.stock !== undefined && product.stock <= 0 && (
              <p style={{ fontSize: '13px', fontWeight: 600, color: '#DC2626', margin: '8px 0 16px' }}>
                Out of Stock
              </p>
            )}

            <div className="product-details-purchase-row">
              <div className="product-details-quantity" aria-label="Quantity selector">
                <button
                  type="button"
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1 || (product.stock !== undefined && product.stock <= 0)}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <output aria-live="polite" aria-label="Quantity">
                  {quantity}
                </output>
                <button
                  type="button"
                  onClick={() => setQuantity((current) => current + 1)}
                  aria-label="Increase quantity"
                  disabled={product.stock !== undefined && quantity >= product.stock}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                className={`product-details-wishlist${isWishlisted ? ' is-active' : ''}`}
                onClick={handleToggleWishlist}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isWishlisted}
              >
                <Heart
                  size={20}
                  fill={isWishlisted ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="product-details-actions">
              <button
                type="button"
                className="product-details-add-button"
                onClick={handleAddToCart}
                disabled={product.stock !== undefined && product.stock <= 0}
              >
                {product.stock !== undefined && product.stock <= 0 ? 'Out of stock' : 'Add to cart'}
              </button>
              <button
                type="button"
                className="product-details-buy-button"
                onClick={handleBuyNow}
                disabled={product.stock !== undefined && product.stock <= 0}
              >
                {product.stock !== undefined && product.stock <= 0 ? 'Out of stock' : 'Buy now'}
              </button>
            </div>
            {actionMessage && (
              <p className="product-details-action-message" role="status">
                {actionMessage}
              </p>
            )}
          </div>
        </section>

        <section className="product-details-more" aria-label="More product details">
          <div className="product-details-section-heading">
            <span className="product-details-section-kicker">The details</span>
            <h2>Discover the finer details.</h2>
            <ul className="product-details-brand-highlights" aria-label="Product highlights">
              <li className="product-details-brand-highlight-item">
                <Heart size={22} strokeWidth={1.75} className="product-details-brand-highlight-icon" aria-hidden="true" />
                <span>Thoughtfully Designed</span>
              </li>
              <li className="product-details-brand-highlight-item">
                <BookOpen size={22} strokeWidth={1.75} className="product-details-brand-highlight-icon" aria-hidden="true" />
                <span>Made for Everyday Inspiration</span>
              </li>
              <li className="product-details-brand-highlight-item">
                <Gift size={22} strokeWidth={1.75} className="product-details-brand-highlight-icon" aria-hidden="true" />
                <span>Perfect for Meaningful Gifting</span>
              </li>
            </ul>
          </div>

          {(() => {
            const featuresList = Array.isArray(product.features)
              ? product.features.map((f) => String(f).trim()).filter(Boolean)
              : [];
            const whatsInsideList = Array.isArray(product.whats_inside)
              ? product.whats_inside.map((w) => String(w).trim()).filter(Boolean)
              : [];

            const productDetailsList = (() => {
              if (Array.isArray(product.product_details) && product.product_details.length > 0) {
                return product.product_details
                  .map((d) => ({ label: String(d?.label ?? '').trim(), value: String(d?.value ?? '').trim() }))
                  .filter((d) => d.label && d.value);
              }
              if (product.specifications && !Array.isArray(product.specifications) && typeof product.specifications === 'object') {
                return Object.entries(product.specifications)
                  .map(([k, v]) => ({ label: String(k).trim(), value: String(v ?? '').trim() }))
                  .filter((d) => d.label && d.value);
              }
              return [];
            })();

            const availableTabs: DetailTab[] = ['Description'];
            if (featuresList.length > 0) {
              availableTabs.push('Features');
            }
            if (whatsInsideList.length > 0) {
              availableTabs.push("What's Inside");
            }
            if (productDetailsList.length > 0) {
              availableTabs.push('Product Details');
            }

            const currentTab = availableTabs.includes(activeTab) ? activeTab : 'Description';

            return (
              <>
                {availableTabs.length > 1 && (
                  <div
                    className="product-details-tabs"
                    role="tablist"
                    aria-label="Product information"
                  >
                    {availableTabs.map((tab) => (
                      <button
                        key={tab}
                        id={`product-details-tab-${tab}`}
                        type="button"
                        role="tab"
                        className={`product-details-tab${currentTab === tab ? ' is-active' : ''}`}
                        aria-selected={currentTab === tab}
                        aria-controls="product-details-tab-panel"
                        onClick={() => setActiveTab(tab)}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className="product-details-tab-panel"
                  id="product-details-tab-panel"
                  role="tabpanel"
                  aria-labelledby={`product-details-tab-${currentTab}`}
                >
                  {currentTab === 'Description' && (
                    <div className="product-details-tab-text">
                      <p>{product.description}</p>
                    </div>
                  )}

                  {currentTab === 'Features' && featuresList.length > 0 && (
                    <div className="product-details-tab-text">
                      {featuresList.map((feature, idx) => (
                        <p key={idx}>• {feature}</p>
                      ))}
                    </div>
                  )}

                  {currentTab === "What's Inside" && whatsInsideList.length > 0 && (
                    <div className="product-details-tab-text">
                      {whatsInsideList.map((item, idx) => (
                        <p key={idx}>• {item}</p>
                      ))}
                    </div>
                  )}

                  {currentTab === 'Product Details' && productDetailsList.length > 0 && (
                    <dl className="product-details-specs-list">
                      {productDetailsList.map((spec, idx) => (
                        <div key={`${spec.label}-${idx}`} className="product-details-specs-row">
                          <dt className="product-details-specs-label">{spec.label}</dt>
                          <dd className="product-details-specs-value">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </>
            );
          })()}
        </section>

        <section
          id="customer-reviews"
          className="product-details-reviews"
          aria-labelledby="product-reviews-heading"
        >
          <div className="product-details-section-heading">
            <span className="product-details-section-kicker">Verified Feedback</span>
            <h2 id="product-reviews-heading">Customer Reviews</h2>
            {approvedReviewCount > 0 ? (
              <div className="product-details-reviews-summary">
                <div className="product-details-reviews-score-row">
                  <span className="product-details-reviews-score">{averageRating.toFixed(1)}</span>
                  <div>
                    <div className="product-details-stars" aria-label={`${averageRating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={16}
                          fill={star <= Math.round(averageRating) ? '#D97706' : 'none'}
                          stroke={star <= Math.round(averageRating) ? '#D97706' : '#C4B5AB'}
                        />
                      ))}
                    </div>
                    <p className="product-details-reviews-count-text">
                      Based on {approvedReviewCount} approved{' '}
                      {approvedReviewCount === 1 ? 'review' : 'reviews'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="product-details-reviews-count-text">
                Reviews appear here after verified buyers share approved feedback.
              </p>
            )}
          </div>

          <div className="product-details-reviews-list">
            {isLoadingReviews ? (
              <div className="product-details-reviews-empty">
                <Loader2 size={20} className="animate-spin" style={{ color: '#7E3540' }} />
                <span>Loading verified reviews...</span>
              </div>
            ) : reviews.length === 0 ? (
              <div className="product-details-reviews-empty">
                <p>No verified customer reviews yet for this product.</p>
              </div>
            ) : (
              reviews.map((rev) => (
                <article key={rev.id} className="product-details-review-card">
                  <div className="product-details-review-header">
                    <div>
                      <div className="product-details-review-author-row">
                        <strong className="product-details-review-author">{rev.customerName}</strong>
                        {rev.isVerifiedPurchase && (
                          <span className="product-details-verified-tag">
                            <ShieldCheck size={13} aria-hidden="true" />
                            <span>Verified Purchase</span>
                          </span>
                        )}
                      </div>
                      <span className="product-details-review-date">
                        {new Date(rev.reviewedAt || rev.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div
                      className="product-details-stars"
                      aria-label={`Rated ${rev.rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={14}
                          fill={star <= rev.rating ? '#D97706' : 'none'}
                          stroke={star <= rev.rating ? '#D97706' : '#C4B5AB'}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="product-details-review-body">{rev.reviewText}</p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </Layout>
  )
}

const ProductDetails = ({ onAddToCart, onBuyNow }: ProductDetailsProps) => {
  const { slug } = useParams<{ slug: string }>()

  return (
    <ProductDetailsContent
      key={slug || 'default'}
      slug={slug}
      onAddToCart={onAddToCart}
      onBuyNow={onBuyNow}
    />
  )
}

export default ProductDetails
