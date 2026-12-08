import React, { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Search, Menu, X, ShoppingCart, User, Heart, Home, ShoppingBag, BookOpen, Mail, Loader2 } from 'lucide-react'
import { useCart } from '../../../context/CartContext'
import { useWishlist } from '../../../context/WishlistContext'
import { productsApi, type ProductData } from '../../../services/api'
import { resolveProductImage } from '../../../utils/productImages'
import logoImg from '../../../assets/Logo.jpg'

type NavSection = 'home' | 'shop' | 'about' | 'contact' | null

const Header = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { itemCount } = useCart()
  const { wishlistCount } = useWishlist()

  const isHome = location.pathname === '/'
  const isShop = location.pathname === '/shop' || location.pathname.startsWith('/product-details')
  const isContact = location.pathname === '/contact' || location.pathname === '/contact-us'
  const isAbout = location.pathname === '/about' || location.pathname === '/about-us'

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<ProductData[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const searchContainerRef = useRef<HTMLDivElement>(null)

  // Active navigation section depends ONLY on current page route, never on scroll position
  const activeSection: NavSection = isHome
    ? 'home'
    : isShop
      ? 'shop'
      : isAbout
        ? 'about'
        : isContact
          ? 'contact'
          : null

  const [indicatorStyle, setIndicatorStyle] = useState({
    left: 0,
    width: 0,
    opacity: 0,
  })

  const navListRef = useRef<HTMLUListElement | null>(null)
  const homeRef = useRef<HTMLAnchorElement | null>(null)
  const shopRef = useRef<HTMLAnchorElement | null>(null)
  const aboutRef = useRef<HTMLAnchorElement | null>(null)
  const contactRef = useRef<HTMLAnchorElement | null>(null)

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev)
  }

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false)
  }

  // Debounced product search
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!isSearchOpen || !trimmed) {
      return
    }

    let ignore = false

    const timer = window.setTimeout(async () => {
      setIsSearching(true)
      setSearchError(null)
      try {
        const res = await productsApi.getProducts({ search: trimmed, limit: 8 })
        if (!ignore) {
          setSearchResults(res.products || [])
        }
      } catch (err) {
        if (!ignore) {
          setSearchResults([])
          setSearchError(err instanceof Error ? err.message : 'Failed to search products')
        }
      } finally {
        if (!ignore) {
          setIsSearching(false)
        }
      }
    }, 300)

    return () => {
      ignore = true
      window.clearTimeout(timer)
    }
  }, [searchQuery, isSearchOpen])

  // Close search dropdown on outside click or Escape
  useEffect(() => {
    if (!isSearchOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSearchOpen])

  // Update sliding indicator position and width using requestAnimationFrame
  useEffect(() => {
    const measureIndicator = () => {
      if ((!isHome && !isContact && !isAbout && !isShop) || !activeSection || !navListRef.current) {
        setIndicatorStyle((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0 }))
        return
      }

      let targetEl: HTMLAnchorElement | null = null
      if (activeSection === 'home') targetEl = homeRef.current
      else if (activeSection === 'shop') targetEl = shopRef.current
      else if (activeSection === 'about') targetEl = aboutRef.current
      else if (activeSection === 'contact') targetEl = contactRef.current

      if (targetEl && navListRef.current) {
        const navRect = navListRef.current.getBoundingClientRect()
        const targetRect = targetEl.getBoundingClientRect()
        const nextLeft = targetRect.left - navRect.left
        const nextWidth = targetRect.width

        setIndicatorStyle((prev) => {
          if (prev.left === nextLeft && prev.width === nextWidth && prev.opacity === 1) {
            return prev
          }
          return {
            left: nextLeft,
            width: nextWidth,
            opacity: 1,
          }
        })
      }
    }

    const rafId = requestAnimationFrame(measureIndicator)
    const timeoutId = window.setTimeout(measureIndicator, 60)
    window.addEventListener('resize', measureIndicator)

    return () => {
      cancelAnimationFrame(rafId)
      clearTimeout(timeoutId)
      window.removeEventListener('resize', measureIndicator)
    }
  }, [activeSection, isHome, isContact, isAbout, isShop])

  const handleHomeClick = (e: React.MouseEvent) => {
    e.preventDefault()
    closeMobileMenu()

    if (isHome) {
      const heroEl = document.getElementById('hero') || document.querySelector('.hero-banner')
      if (heroEl) {
        heroEl.scrollIntoView({ behavior: 'smooth' })
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } else {
      navigate('/#hero', { state: { scrollTo: 'hero' } })
    }
  }

  const handleShopClick = (e: React.MouseEvent) => {
    e.preventDefault()
    closeMobileMenu()

    if (isShop) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navigate('/shop')
    }
  }

  const handleAboutClick = (e: React.MouseEvent) => {
    e.preventDefault()
    closeMobileMenu()

    if (isAbout) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navigate('/about')
    }
  }

  const handleContactClick = (e: React.MouseEvent) => {
    e.preventDefault()
    closeMobileMenu()

    if (isContact) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      navigate('/contact')
    }
  }

  return (
    <header className="site-header">
      <div className="header-container">
        {/* Mobile Hamburger Toggle */}
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={toggleMobileMenu}
          aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isMobileMenuOpen}
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

        {/* Left Side: Logo & Main Navigation */}
        <div className="header-left">
          <Link
            to="/"
            className="header-logo-link"
            onClick={handleHomeClick}
            aria-label="The Gifted Pencil Home"
          >
            <img src={logoImg} alt="The Gifted Pencil" className="header-logo" />
          </Link>

          <span className="header-divider hide-mobile" aria-hidden="true" />

          {/* Desktop Navigation */}
          <nav className="header-nav hide-mobile" aria-label="Primary navigation">
            <ul ref={navListRef} className="nav-list">
              <li className="nav-item">
                <a
                  ref={homeRef}
                  href="/#hero"
                  className={`nav-link ${activeSection === 'home' ? 'active' : ''}`}
                  onClick={handleHomeClick}
                >
                  <Home size={17} strokeWidth={1.75} className="nav-item-icon" aria-hidden="true" />
                  <span>Home</span>
                </a>
              </li>

              <li className="nav-item">
                <a
                  ref={shopRef}
                  href="/shop"
                  className={`nav-link ${activeSection === 'shop' ? 'active' : ''}`}
                  onClick={handleShopClick}
                >
                  <ShoppingBag size={17} strokeWidth={1.75} className="nav-item-icon" aria-hidden="true" />
                  <span>Shop</span>
                </a>
              </li>

              <li className="nav-item">
                <a
                  ref={aboutRef}
                  href="/about"
                  className={`nav-link ${activeSection === 'about' ? 'active' : ''}`}
                  onClick={handleAboutClick}
                >
                  <BookOpen size={17} strokeWidth={1.75} className="nav-item-icon" aria-hidden="true" />
                  <span>About Us</span>
                </a>
              </li>

              <li className="nav-item">
                <a
                  ref={contactRef}
                  href="/#footer"
                  className={`nav-link ${activeSection === 'contact' ? 'active' : ''}`}
                  onClick={handleContactClick}
                >
                  <Mail size={17} strokeWidth={1.75} className="nav-item-icon" aria-hidden="true" />
                  <span>Contact Us</span>
                </a>
              </li>

              {/* Smoothly moving green active underline indicator */}
              <span
                className="nav-sliding-indicator"
                style={{
                  transform: `translateX(${indicatorStyle.left}px)`,
                  width: `${indicatorStyle.width}px`,
                  opacity: indicatorStyle.opacity,
                }}
                aria-hidden="true"
              />
            </ul>
          </nav>
        </div>

        {/* Right Side: Action Icons (Search) */}
        <div className="header-right">
          <div className="search-container" ref={searchContainerRef}>
            {isSearchOpen ? (
              <form
                className="header-search-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (searchResults.length > 0) {
                    navigate(`/product-details/${searchResults[0].slug}`)
                    setIsSearchOpen(false)
                  } else if (searchQuery.trim()) {
                    navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`)
                    setIsSearchOpen(false)
                  }
                }}
              >
                <input
                  type="text"
                  placeholder="Search journals..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="header-search-input"
                  autoFocus
                />
                <button
                  type="button"
                  className="header-search-close"
                  onClick={() => setIsSearchOpen(false)}
                  aria-label="Close search"
                >
                  <X size={16} />
                </button>

                {searchQuery.trim().length > 0 && (
                  <div className="header-search-dropdown" role="listbox" aria-label="Search suggestions">
                    {isSearching ? (
                      <div className="header-search-status">
                        <Loader2 size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                        <span>Searching...</span>
                      </div>
                    ) : searchError ? (
                      <div className="header-search-status header-search-error">{searchError}</div>
                    ) : searchResults.length === 0 ? (
                      <div className="header-search-status">No products found</div>
                    ) : (
                      searchResults.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          className="header-search-item"
                          onClick={() => {
                            navigate(`/product-details/${product.slug}`)
                            setIsSearchOpen(false)
                          }}
                        >
                          <img
                            src={resolveProductImage(product.images?.[0])}
                            alt={product.name}
                            className="header-search-item-img"
                          />
                          <div className="header-search-item-info">
                            <span className="header-search-item-name">{product.name}</span>
                            <span className="header-search-item-price">
                              ₹{Number(product.price).toLocaleString()}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </form>
            ) : (
              <button
                type="button"
                className="header-icon-btn"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search"
              >
                <Search size={20} strokeWidth={1.8} />
              </button>
            )}
          </div>

          {/* User / Account Icon */}
          <Link
            to="/profile"
            className={`header-icon-btn user-btn ${location.pathname === '/profile' ? 'active' : ''}`}
            aria-label="My Profile"
          >
            <User size={20} strokeWidth={1.8} />
          </Link>

          {/* Wishlist Icon */}
          <Link
            to="/wishlist"
            className={`header-icon-btn wishlist-btn ${location.pathname === '/wishlist' ? 'active' : ''}`}
            aria-label={`View Wishlist (${wishlistCount} ${wishlistCount === 1 ? 'item' : 'items'})`}
          >
            <Heart size={20} strokeWidth={1.8} />
            <span className="cart-badge">{wishlistCount}</span>
          </Link>

          {/* Cart Icon */}
          <Link
            to="/cart"
            className="header-icon-btn cart-btn"
            aria-label={`View Cart (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`}
          >
            <ShoppingCart size={20} strokeWidth={1.8} />
            <span className="cart-badge">{itemCount}</span>
          </Link>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {isMobileMenuOpen && (
        <div className="mobile-menu-overlay" onClick={closeMobileMenu}>
          <div className="mobile-menu-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-header">
              <div className="mobile-logo-wrap">
                <img src={logoImg} alt="The Gifted Pencil" className="mobile-logo" />
              </div>
              <button
                type="button"
                className="mobile-close-btn"
                onClick={closeMobileMenu}
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>

            <nav className="mobile-nav" aria-label="Mobile navigation">
              <ul className="mobile-nav-list">
                <li>
                  <a
                    href="/#hero"
                    className={`mobile-nav-link ${activeSection === 'home' ? 'active' : ''}`}
                    onClick={handleHomeClick}
                  >
                    <Home size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>Home</span>
                  </a>
                </li>
                <li>
                  <Link
                    to="/shop"
                    className={`mobile-nav-link ${activeSection === 'shop' ? 'active' : ''}`}
                    onClick={closeMobileMenu}
                  >
                    <ShoppingBag size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>Shop</span>
                  </Link>
                </li>
                <li>
                  <a
                    href="/about"
                    className={`mobile-nav-link ${activeSection === 'about' ? 'active' : ''}`}
                    onClick={handleAboutClick}
                  >
                    <BookOpen size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>About Us</span>
                  </a>
                </li>
                <li>
                  <a
                    href="/#footer"
                    className={`mobile-nav-link ${activeSection === 'contact' ? 'active' : ''}`}
                    onClick={handleContactClick}
                  >
                    <Mail size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>Contact Us</span>
                  </a>
                </li>
                <li>
                  <Link
                    to="/profile"
                    className={`mobile-nav-link ${location.pathname === '/profile' ? 'active' : ''}`}
                    onClick={closeMobileMenu}
                  >
                    <User size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>My Account</span>
                  </Link>
                </li>
                <li>
                  <Link
                    to="/wishlist"
                    className={`mobile-nav-link ${location.pathname === '/wishlist' ? 'active' : ''}`}
                    onClick={closeMobileMenu}
                  >
                    <Heart size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>Wishlist ({wishlistCount})</span>
                  </Link>
                </li>
                <li>
                  <Link
                    to="/cart"
                    className="mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <ShoppingCart size={18} strokeWidth={1.75} className="mobile-nav-icon" aria-hidden="true" />
                    <span>Cart ({itemCount})</span>
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      )}
    </header>
  )
}

export default Header
