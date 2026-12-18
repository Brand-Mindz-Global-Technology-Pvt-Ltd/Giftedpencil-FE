import React from 'react'
import storyImg from '../../assets/about us/jon-2.png'

const AboutStorySection: React.FC = () => {
  return (
    <section id="our-story" className="about-editorial-section about-approach-section" aria-label="About Story">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          {/* Left: Editorial Image */}
          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame about-editorial-frame-alt">
              <img
                src={storyImg}
                alt="Open journal with handwritten Our Story"
                className="about-editorial-img"
                loading="lazy"
              />
            </div>
          </div>

          {/* Right: Narrative Text */}
          <div className="about-editorial-content reveal-slide-right">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our Brand Story</h2>
            </div>
            <p className="about-editorial-desc">
              Together, we bring you a collection of products that go beyond the ordinary. Products designed not just to be used, but to be experienced.
            </p>
            <p className="about-editorial-desc" style={{ marginBottom: 0 }}>
              From lighting a candle and setting an intention to writing down your dreams and taking action towards them, every little ritual is an opportunity to reconnect with yourself.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutStorySection
