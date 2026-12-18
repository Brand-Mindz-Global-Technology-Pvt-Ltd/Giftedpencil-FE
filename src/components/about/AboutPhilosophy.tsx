import React from 'react'
import bookImg from '../../assets/about us/jon-5.png'

const AboutPhilosophy: React.FC = () => {
  return (
    <section className="about-editorial-section about-philosophy-section" aria-label="Our Brand Philosophy">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          <div className="about-editorial-content reveal-slide-left">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our Brand Philosophy</h2>
            </div>

            <p className="about-philosophy-tagline">
              <strong>Write with Purpose. Plan with Intention. Grow with Consistency.</strong>
            </p>

            <p className="about-editorial-desc">
              At The Gifted Pencil, we don&apos;t just create journals. We create spaces for thoughts, dreams, goals and personal transformation.
            </p>
          </div>

          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame">
              <img
                src={bookImg}
                alt="The Gifted Pencil journal"
                className="about-editorial-img"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutPhilosophy
