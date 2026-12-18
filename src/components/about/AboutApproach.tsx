import React from 'react'
import { Sparkles } from 'lucide-react'
import whyImg from '../../assets/about us/jon-6.jpg'

const APPROACH_ITEMS = [
  'Build positive daily habits.',
  'Set monthly goals and intentions.',
  'Track your moods and emotions.',
  'Establish meaningful daily rituals.',
  'Practise gratitude and positive affirmations.',
  'Reflect on your progress and celebrate achievements.',
]

const AboutApproach: React.FC = () => {
  return (
    <section className="about-editorial-section about-approach-section" aria-label="Our 90-Day Journaling Approach">
      <div className="about-section-container">
        <div className="about-editorial-grid">
          <div className="about-editorial-media reveal-scale">
            <div className="about-editorial-frame about-editorial-frame-alt">
              <img
                src={whyImg}
                alt="90-day journaling approach"
                className="about-editorial-img"
                loading="lazy"
              />
            </div>
          </div>

          <div className="about-editorial-content reveal-slide-right">
            <div className="about-section-header about-section-header-left">
              <span className="about-section-header-line" aria-hidden="true" />
              <h2 className="about-section-title">Our 90-Day Journaling Approach</h2>
            </div>

            <p className="about-editorial-desc">
              Our 90-day journaling approach encourages you to:
            </p>

            <ul className="about-approach-list">
              {APPROACH_ITEMS.map((item) => (
                <li key={item} className="about-approach-item">
                  <span className="about-approach-bullet" aria-hidden="true">
                    <Sparkles size={15} strokeWidth={2} />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutApproach
