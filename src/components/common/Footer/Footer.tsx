import { Link } from 'react-router-dom'
import logoImg from '../../../assets/Logo.jpg'

const Footer = () => {
  return (
    <footer id="footer" className="site-footer">
      <div className="footer-top-container">
        {/* Column 1: Brand & Tagline */}
        <div className="footer-brand-col">
          <Link to="/" className="footer-logo-link" aria-label="The Gifted Pencil Home">
            <img src={logoImg} alt="The Gifted Pencil" className="footer-logo" />
          </Link>
          <p className="footer-tagline">Write &bull; Dream &bull; Grow</p>
        </div>

        {/* Column 2: Quick Links */}
        <div className="footer-nav-col">
          <h4 className="footer-heading">Quick Links</h4>
          <ul className="footer-links-list">
            <li>
              <Link to="/" className="footer-link">
                Home
              </Link>
            </li>
            <li>
              <Link to="/shop" className="footer-link">
                Shop
              </Link>
            </li>
            <li>
              <Link to="/about" className="footer-link">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="footer-link">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Policies */}
        <div className="footer-nav-col">
          <h4 className="footer-heading">Policies</h4>
          <ul className="footer-links-list">
            <li>
              <Link to="/privacy-policy" className="footer-link">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms-and-conditions" className="footer-link">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link to="/shipping-policy" className="footer-link">
                Shipping Policy
              </Link>
            </li>
            <li>
              <Link to="/return-refund-policy" className="footer-link">
                Return &amp; Refund Policy
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Stay Connected with Divider */}
        <div className="footer-connected-col">
          <div className="footer-col-divider hide-mobile" aria-hidden="true" />
          <div className="footer-connected-content">
            <h4 className="footer-heading">Stay Connected</h4>
            <div className="footer-social-icons">
              {/* Instagram */}
              <a
                href="https://www.instagram.com/thegiftedpencil/"
                className="social-icon-btn"
                aria-label="Instagram"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                </svg>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/share/1NpKWxp2wf/"
                className="social-icon-btn"
                aria-label="Facebook"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
                </svg>
              </a>

              {/* LinkedIn */}
              <a
                href="https://www.linkedin.com/company/the-gifted-pencil/"
                className="social-icon-btn"
                aria-label="LinkedIn"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M6.5 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5 10h3v9H5zM10 10h3v1.25c.6-.85 1.55-1.5 3.25-1.5 3.1 0 3.75 2.05 3.75 4.75V19h-3v-4c0-1.15-.02-2.75-1.75-2.75S13 13.5 13 14.9V19h-3z"></path>
                </svg>
              </a>

              {/* WhatsApp */}
              <a
                href="https://wa.me/919789158073"
                className="social-icon-btn"
                aria-label="WhatsApp"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M20.5 3.5A11.93 11.93 0 0 0 12 0C5.37 0 0 5.37 0 12c0 2.11.55 4.17 1.6 5.98L0 24l6.17-1.62A11.94 11.94 0 0 0 12 24c6.63 0 12-5.37 12-12 0-3.2-1.25-6.21-3.5-8.5zM12 21.8c-1.82 0-3.6-.49-5.15-1.42l-.37-.22-3.66.96.98-3.57-.24-.37A9.83 9.83 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2S21.8 6.6 21.8 12 17.4 21.8 12 21.8zm5.39-7.37c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.49-1.76-1.67-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.5 1.69.64.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="footer-bottom-bar">
        <p className="copyright-text">
          Copyright &copy; 2026 The Gifted Pencil All rights reserved. Made with ❤️ by{' '}
          <a
            href="https://www.brandmindz.com/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontWeight: 700, textDecoration: 'none', color: 'inherit' }}
          >
            Brand Mindz
          </a>
        </p>
      </div>
    </footer>
  )
}

export default Footer
