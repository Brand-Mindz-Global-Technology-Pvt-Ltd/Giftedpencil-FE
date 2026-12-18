import React from 'react'
import girlImg from '../../assets/about us/jon-3.png'

const AboutValues: React.FC = () => {
  return (
    <section className="about-editorial-section" aria-label="Our Vision">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          {/* Left: Vision Text */}
          <div className="about-editorial-content reveal-slide-left">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our Vision</h2>
            </div>

            <p className="about-editorial-desc" style={{ marginBottom: 0 }}>
              To create a world where writing, self-awareness and intentional living become everyday habits, empowering individuals to take charge of their goals, thoughts and personal growth.
            </p>
          </div>

          {/* Right: Editorial Image */}
          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame">
              <img
                src={girlImg}
                alt="Young woman writing in journal"
                className="about-editorial-img"
                style={{ objectPosition: 'center top' }}
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutValues
