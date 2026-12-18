import React from 'react'
import missionImg from '../../assets/about us/jon-1.png'

const AboutMission: React.FC = () => {
  return (
    <section className="about-editorial-section" aria-label="Our Mission">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          {/* Left: Mission Title & Narrative */}
          <div className="about-editorial-content reveal-slide-left">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our Mission</h2>
            </div>
            <p className="about-editorial-desc">
              To inspire individuals to live more intentionally through writing, planning and self-reflection, making personal growth a meaningful part of everyday life.
            </p>
          </div>

          {/* Right: Editorial Image */}
          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame">
              <img
                src={missionImg}
                alt="Stacked Gifted Pencil journals"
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

export default AboutMission
