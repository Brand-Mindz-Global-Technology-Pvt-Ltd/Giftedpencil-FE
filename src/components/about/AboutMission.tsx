import React from 'react'
import missionImg from '../../assets/about us/our-mission.png'

const AboutMission: React.FC = () => {
  return (
    <section className="about-mission-section" aria-label="Our Mission">
      <div className="about-mission-container">
        {/* Left: Capsule Framed Image */}
        <div className="about-mission-image-col reveal-scale">
          <div className="about-capsule-frame about-mission-frame">
            <img
              src={missionImg}
              alt="Stacked Gifted Pencil journals"
              className="about-capsule-img"
              data-parallax-speed="0.10"
              data-parallax-scale="0.03"
              loading="lazy"
            />
          </div>
        </div>

        {/* Center: Mission Title & Narrative */}
        <div className="about-mission-content-col reveal-slide-right">
          <p className="about-mission-desc" style={{ fontSize: '18px', fontWeight: 500, color: '#252020', lineHeight: 1.6, maxWidth: '100%' }}>
            Tuka Bloom and The Gifted Pencil come together with a shared vision of bringing more mindfulness, creativity and purpose into everyday life.
          </p>
        </div>

        {/* Right: Pillars with Divider */}
        <div className="about-mission-pillars-col" data-parallax-speed="-0.07">
          <div className="about-mission-divider hide-mobile" aria-hidden="true" />
          <div className="about-mission-pillars-list">
            <p className="about-mission-desc" style={{ maxWidth: '100%' }}>
              Tuka Bloom is born from the belief that even the smallest flame can create a meaningful moment. Through intention candles, mindful rituals and thoughtfully curated products, we encourage people to pause, reconnect with themselves and bring intention into their daily lives.
            </p>
            <p className="about-mission-desc" style={{ maxWidth: '100%' }}>
              The Gifted Pencil celebrates the power of words, thoughts and self-expression. Through thoughtfully designed journals, planners and creative stationery, we inspire individuals to discover themselves, set meaningful goals, embrace gratitude and document their personal growth journey.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutMission
