import React from 'react'

const AboutValues: React.FC = () => {
  return (
    <section className="about-values-section" aria-label="Our Vision">
      <div className="about-section-container">
        {/* Centered Section Header */}
        <div className="about-section-header reveal-on-scroll">
          <span className="about-section-header-line" aria-hidden="true" />
          <h2 className="about-section-title">Our Vision</h2>
          <span className="about-section-header-line" aria-hidden="true" />
        </div>

        {/* Vision Content Card */}
        <div style={{ maxWidth: '820px', margin: '0 auto' }}>
          <div className="about-value-card reveal-on-scroll" style={{ padding: '36px 32px' }}>
            <p className="about-narrative-paragraph" style={{ margin: 0, textAlign: 'center', fontSize: '17px', color: '#4A423E', lineHeight: '1.75' }}>
              To inspire a mindful, creative and intentional way of living, helping individuals discover their potential and create a life they truly love.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutValues
