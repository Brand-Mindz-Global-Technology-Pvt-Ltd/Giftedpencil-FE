import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import AboutHero from '../components/about/AboutHero'
import AboutMission from '../components/about/AboutMission'
import AboutStorySection from '../components/about/AboutStorySection'
import AboutValues from '../components/about/AboutValues'
import AboutBelief from '../components/about/AboutBelief'
import AboutPhilosophy from '../components/about/AboutPhilosophy'
import AboutApproach from '../components/about/AboutApproach'
import CTA from '../components/home/CTA'
import ctaImg from '../assets/about us/cta.png'

const AboutUs: React.FC = () => {
  const navigate = useNavigate()

  useEffect(() => {
    // If navigating to /about with hash #our-story, smooth scroll to it
    if (window.location.hash === '#our-story') {
      const el = document.getElementById('our-story')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="about-page">
      {/* 1. Top Hero Banner */}
      <AboutHero />

      {/* 2. Our Mission Section */}
      <AboutMission />

      {/* 3. Our Brand Story Section */}
      <AboutStorySection />

      {/* 4. Our Values Section */}
      <AboutValues />

      {/* 5. Our Belief Section */}
      <AboutBelief />

      {/* 6. Our Brand Philosophy Section */}
      <AboutPhilosophy />

      {/* 7. Our 90-Day Journaling Approach Section */}
      <AboutApproach />

      {/* 8. CTA Banner */}
      <CTA
        heading="Tuka Bloom × The Gifted Pencil"
        description="Light your intentions. Write your dreams. Create your story."
        buttonText="Shop Our Journals →"
        imageSrc={ctaImg}
        imageAlt="Tuka Bloom × The Gifted Pencil"
        onButtonClick={() => navigate('/shop')}
      />
    </div>
  )
}

export default AboutUs
