import React from 'react'
import aboutBannerImg from '../../assets/about us/banner.jpeg'

const AboutHero: React.FC = () => {
  const scrollToStory = () => {
    const storyEl = document.getElementById('our-story')
    if (storyEl) {
      storyEl.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section
      className="about-hero-banner"
      aria-label="About The Gifted Pencil Banner"
    >
      <div
        className="parallax-bg-layer"
        style={{ backgroundImage: `url(${aboutBannerImg})` }}
        data-parallax-speed="-0.22"
        aria-hidden="true"
      />
      <div className="about-hero-inner">
        <div className="about-hero-content">
          <div className="about-hero-badge" data-parallax-speed="-0.06">
            <span className="about-hero-badge-line" aria-hidden="true" />
            <span className="about-hero-badge-text">About Us</span>
            <span className="about-hero-badge-line" aria-hidden="true" />
          </div>

          <h1 className="about-hero-heading">
            <span className="about-hero-heading-line1">Tuka Bloom ×</span>
            <span className="about-hero-heading-line2">
              The <span className="about-hero-heading-script">Gifted Pencil</span>
            </span>
          </h1>

          <p className="about-hero-description">
            Where Intention Meets Expression.
            <br /><br />
            We believe that every beautiful transformation begins with a thought, an intention and a small step towards becoming the person we aspire to be.
          </p>

          <div className="about-hero-cta-wrap">
            <button
              type="button"
              className="about-hero-cta-btn"
              onClick={scrollToStory}
              aria-label="Scroll to Our Story"
            >
              <span>Our Story</span>
              <span className="about-btn-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutHero
