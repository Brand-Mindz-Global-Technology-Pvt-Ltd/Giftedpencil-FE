import React from 'react'
import bookImg from '../../assets/about us/book.png'

const AboutWhyDifferent: React.FC = () => {
  return (
    <section
      className="about-different-section"
      aria-label="Our Belief"
    >
      <div className="about-section-container">
        {/* Centered Section Header */}
        <div className="about-section-header reveal-on-scroll">
          <span className="about-section-header-line" aria-hidden="true" />
          <h2 className="about-section-title">Our Belief</h2>
          <span className="about-section-header-line" aria-hidden="true" />
        </div>

        {/* 2-Column Layout */}
        <div className="about-different-grid">
          {/* Left: Capsule Framed Image */}
          <div className="about-different-image-col reveal-scale">
            <div className="about-capsule-frame about-different-frame">
              <img
                src={bookImg}
                alt="The Gifted Pencil notebook on cozy blanket"
                className="about-capsule-img"
                data-parallax-speed="0.10"
                data-parallax-scale="0.03"
                loading="lazy"
              />
            </div>
          </div>

          {/* Right: Belief Narrative */}
          <div className="about-different-list-col reveal-slide-right">
            <p className="about-narrative-paragraph" style={{ fontSize: '18px', color: '#4A423E', lineHeight: '1.75' }}>
              You don’t need to change your entire life in one day. Sometimes, all it takes is one thought, one intention, one written goal and one small action.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutWhyDifferent
