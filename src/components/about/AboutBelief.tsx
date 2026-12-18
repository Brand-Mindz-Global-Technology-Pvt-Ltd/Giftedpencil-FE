import React from 'react'
import { CheckCircle2 } from 'lucide-react'
import product1Img from '../../assets/about us/jon-4.png'

const BELIEF_POINTS = [
  'We believe writing creates clarity.',
  'We believe small habits lead to big changes.',
  'We believe consistency is more powerful than perfection.',
  'We believe every goal deserves a plan.',
  'We believe gratitude creates a positive perspective.',
  'We believe self-reflection helps us grow.',
  'We believe everyone deserves time for themselves.',
  'We believe 90 days of intentional action can create meaningful progress.',
]

const AboutBelief: React.FC = () => {
  return (
    <section className="about-editorial-section about-approach-section" aria-label="Our Belief">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          {/* Left: Editorial Image */}
          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame about-editorial-frame-alt">
              <img
                src={product1Img}
                alt="The Gifted Pencil journal collection"
                className="about-editorial-img"
                loading="lazy"
              />
            </div>
          </div>

          {/* Right: Our Belief Content */}
          <div className="about-editorial-content reveal-slide-right">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our Belief</h2>
            </div>

            <p className="about-editorial-desc">
              We believe that every great transformation begins with a single thought and a small step.
            </p>

            <ul className="about-approach-list">
              {BELIEF_POINTS.map((point) => (
                <li key={point} className="about-approach-item">
                  <span className="about-approach-bullet" aria-hidden="true">
                    <CheckCircle2 size={16} strokeWidth={2} />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutBelief
