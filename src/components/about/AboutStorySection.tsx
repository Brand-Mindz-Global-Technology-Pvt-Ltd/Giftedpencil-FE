import React from 'react'
import storyImg from '../../assets/about us/brand_story.png'

const AboutStorySection: React.FC = () => {
  return (
    <section id="our-story" className="about-story-row-section" aria-label="About Story">
      <div className="about-section-container">
        {/* 2-Column Layout */}
        <div className="about-story-row-grid">
          {/* Left: Capsule Framed Image */}
          <div className="about-story-row-image-col reveal-scale">
            <div className="about-capsule-frame about-story-frame">
              <img
                src={storyImg}
                alt="Open journal with handwritten Our Story"
                className="about-capsule-img"
                data-parallax-speed="0.10"
                data-parallax-scale="0.03"
                loading="lazy"
              />
            </div>
          </div>

          {/* Right: Narrative Text */}
          <div className="about-story-row-text-col reveal-slide-right">
            <p className="about-narrative-paragraph">
              Together, we bring you a collection of products that go beyond the ordinary. Products designed not just to be used, but to be experienced.
            </p>
            <p className="about-narrative-paragraph">
              From lighting a candle and setting an intention to writing down your dreams and taking action towards them, every little ritual is an opportunity to reconnect with yourself.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AboutStorySection
