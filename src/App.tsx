import { useEffect, useState, type ReactNode } from 'react'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { YbouaneNavBar, type YbouaneNavItem } from '@/components/YbouaneNavBar'
import { GlassCursor } from '@/components/GlassCursor'
import { Gallery } from '@/components/Gallery'
import { SplashIntro } from '@/components/SplashIntro'
import { initEffects } from '@/effects/initEffects'
import { initSmoothScroll, scrollToSmooth } from '@/effects/smoothScroll'
import { initGsapAnimations } from '@/effects/gsapAnimations'

type SectionId = 'home' | 'summary' | 'experience' | 'skills' | 'links'

const CV_URL =
  'https://github.com/was-x/dark-thedarkagain-41609/raw/refs/heads/main/Profile%20(2).pdf'

const NAV_ITEMS: readonly YbouaneNavItem<SectionId>[] = [
  {
    value: 'home',
    label: 'Home',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    value: 'summary',
    label: 'Summary',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    value: 'experience',
    label: 'Work',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" />
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        <line x1="12" y1="12" x2="12" y2="16" />
        <line x1="10" y1="14" x2="14" y2="14" />
      </svg>
    ),
  },
  {
    value: 'skills',
    label: 'Skills',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    value: 'links',
    label: 'Links',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
]

function smoothScrollTo(targetY: number) {
  scrollToSmooth(targetY)
}

function GlassInfoCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <GlassCard
      surface="hybrid"
      tintAmount="default"
      className={`mb-6 rounded-[18px] p-[20px] transition-transform duration-300 hover:translate-x-1.5 ${className}`}
    >
      {children}
    </GlassCard>
  )
}

export default function App() {
  const [activeTab, setActiveTab] = useState<SectionId>('home')

  useEffect(() => {
    document.documentElement.classList.add('dark')
    const cleanup = initEffects()
    const cleanupSmooth = initSmoothScroll()
    const cleanupGsap = initGsapAnimations()

    const ids: SectionId[] = ['home', 'summary', 'experience', 'skills', 'links']
    let queued = false
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        const sy = window.pageYOffset || 0
        let current: SectionId = 'home'
        for (const id of ids) {
          const el = document.getElementById(id)
          if (el && sy >= el.offsetTop - 240) current = id
        }
        setActiveTab(current)
        queued = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      window.removeEventListener('scroll', onScroll)
      cleanupGsap()
      cleanupSmooth()
      cleanup()
    }
  }, [])

  const handleTabChange = (next: SectionId) => {
    setActiveTab(next)
    if (next === 'home') {
      smoothScrollTo(0)
      return
    }
    const el = document.getElementById(next)
    if (el) smoothScrollTo(Math.max(0, el.offsetTop - 24))
  }

  return (
    <>
      <SplashIntro />

      {/* HIDDEN SEO TEXT — Crawlable by Google, not visible to users */}
      <div className="seo-hidden" aria-hidden="true">
        <h1>Muzamil Majeed — Automotive Sales and Marketing Professional Srinagar Jammu Kashmir India</h1>
        <h2>Muzamil Majeed Sales Representative RSB Transmission Pvt Ltd Kashmir</h2>
        <h2>Muzamil Majeed B2B Sales Marketing Expert Jammu Kashmir India</h2>
        <p>
          Muzamil Majeed is a Field Marketing Representative (FMR) based in Srinagar, Jammu and Kashmir, India. He
          currently works at Savsol (Savita Oil Technologies Limited) and previously worked at RSB Transmission Pvt Ltd
          (RSB Global). He has over 4 years of experience in B2B automotive sales, field marketing, dealer network
          development, CRM management, lead generation, product promotion, and customer relationship management in the
          automotive parts and lubricants industry across Central Kashmir and Jammu and Kashmir.
        </p>
        <p>
          Muzamil Majeed is open to work and available for hire as a Sales Executive, Area Sales Manager, Regional Sales
          Representative, Business Development Executive, or Marketing Executive in the automotive industry across India.
        </p>
        <p>
          Skills: B2B Sales, Field Sales, Market Visits, Retailer Network, Mechanic Network, CRM Salesforce Zoho, Lead
          Generation, Product Promotion, Negotiation, Deal Closure, Marketing Management, HR Management, Data Analysis,
          Customer Retention, Dealer Network Development, HubSpot, MS Excel, PowerPoint, Market Analysis, Automotive
          Parts, Lubricants, Transmission Parts.
        </p>
        <p>
          Education: MBA in Marketing and HR from Maharaja Ranjit Singh Punjab Technical University (2023–2025). BBA from
          Cluster University of Srinagar (2019–2022). Certifications: Advanced Diploma in Computer Applications ADCA,
          Marketing Management, Automotive Service Technicians and Mechanics.
        </p>
        <p>
          Contact Muzamil Majeed: Email Muzamil@ispro.in, Phone +91 7889737018. LinkedIn:
          linkedin.com/in/muzamilmajeed-9b00361b2. Portfolio: muzamil.ispro.in. Location: Srinagar, Jammu and Kashmir
          190001, India.
        </p>
      </div>

      <div className="scroll-progress" id="scrollProgress" />
      <canvas id="silkCanvas" aria-hidden="true" />
      <div className="cursor-glow" id="cursorGlow" />
      <GlassCursor />

      <div className="full-page-bg">
        <img
          src="assets/hero.jpg"
          alt="Muzamil Majeed Automotive Sales Marketing Professional Srinagar Kashmir Background"
        />
      </div>
      <div className="background-overlay" />

      <header className="header">
        <div className="status">
          <span className="status-dot" /> Open to work
        </div>
        <GlassButton
          asChild
          material="tinted"
          size="md"
          className="bg-[#FFB800] px-6 text-sm font-semibold text-black hover:shadow-[0_10px_30px_rgba(255,184,0,0.35)]"
        >
          <a href={CV_URL} id="downloadCVBtn">
            Download CV
          </a>
        </GlassButton>
      </header>

      <main className="container">
        {/* HERO */}
        <section id="home" className="hero" itemScope itemType="https://schema.org/Person">
          <div className="profile-picture-container" id="profileContainer">
            <div className="profile-glow" />
            <div className="profile-border">
              <img
                src="assets/person.png"
                alt="Muzamil Majeed - Automotive Sales and Marketing Professional Srinagar Kashmir"
                className="profile-image"
                itemProp="image"
              />
            </div>
            <div className="floating-orbs">
              <div className="orb orb-1" />
              <div className="orb orb-2" />
              <div className="orb orb-3" />
            </div>
          </div>

          <div className="hero-content">
            <p className="subtitle" itemProp="jobTitle">
              AUTOMOTIVE SALES &amp; MARKETING PROFESSIONAL
            </p>
            <h1 className="title" itemProp="name">
              Muzamil
              <br />
              Majeed
            </h1>
            <div className="contact-info">
              <div className="contact-item">
                <svg className="ico" viewBox="0 0 24 24">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <a href="mailto:muzamil@ispro.in" itemProp="email">
                  muzamil@ispro.in
                </a>
              </div>
              <div className="contact-item">
                <svg className="ico" viewBox="0 0 24 24">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.14 14a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3 3.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 10.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21 18z" />
                </svg>
                <a href="tel:+917889737018" itemProp="telephone">
                  +91 7889737018
                </a>
              </div>
              <div className="contact-item">
                <svg className="ico" viewBox="0 0 24 24">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
                <a
                  href="https://www.linkedin.com/in/muzamilmajeed-9b00361b2"
                  target="_blank"
                  rel="noopener"
                  itemProp="sameAs"
                >
                  linkedin.com/in/muzamilmajeed
                </a>
              </div>
              <div className="contact-item">
                <svg className="ico" viewBox="0 0 24 24">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span itemProp="address" itemScope itemType="https://schema.org/PostalAddress">
                  <span itemProp="addressLocality">Srinagar</span>,{' '}
                  <span itemProp="addressRegion">Jammu &amp; Kashmir</span>, India
                </span>
              </div>
              <div className="contact-item">
                <svg className="ico" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <a href="https://muzamil.ispro.in" target="_blank" rel="noopener" itemProp="url">
                  muzamil.ispro.in
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* SUMMARY */}
        <section id="summary" className="section">
          <h2 className="section-title">Summary</h2>
          <div className="summary-text">
            <p>
              Automotive Sales and Marketing professional with <strong>4+ years of experience</strong> in B2B sales,
              field marketing, and dealer network development across Jammu &amp; Kashmir. Currently serving at{' '}
              <strong>Savsol</strong> as a <strong>Field Marketing Representative (FMR)</strong> (since Nov 2026),
              driving brand visibility, retailer and mechanic engagement, and market expansion across the region.
            </p>
            <p>
              Previously worked with <strong>RSB Global / RSB Transmission LTD</strong> (Feb 2026 – Oct 2026) and{' '}
              <strong>Savsol</strong> (Mar 2022 – Feb 2026), delivering hands-on field execution in market visits, lead
              generation, product promotion, and customer relationship management. Holds an{' '}
              <strong>MBA in Marketing and HR</strong> from Maharaja Ranjit Singh Punjab Technical University (2025) and
              a BBA from Cluster University Srinagar.
            </p>
            <p>
              Focused on sales strategy, on-ground marketing, and building long-term B2B partnerships in the automotive
              sector.
            </p>
          </div>
          <div className="stats-strip">
            <div className="stat-item">
              <div className="stat-num" data-target="4">
                4+
              </div>
              <div className="stat-label">Years of Experience</div>
            </div>
            <div className="stat-item">
              <div className="stat-num" data-target="2">
                2+
              </div>
              <div className="stat-label">Companies Served</div>
            </div>
            <div className="stat-item">
              <div className="stat-num" data-target="3">
                3+
              </div>
              <div className="stat-label">Certifications</div>
            </div>
          </div>
        </section>

        {/* EXPERIENCE */}
        <section id="experience" className="section">
          <h2 className="section-title">Work Experience</h2>

          <div className="experience-item sc" itemScope itemType="https://schema.org/OrganizationRole">
            <div className="exp-header">
              <h3 itemProp="roleName">FMR — Field Marketing Representative</h3>
              <span className="exp-date">Nov 2026 – Present</span>
            </div>
            <p className="exp-company" itemProp="memberOf" itemScope itemType="https://schema.org/Organization">
              <span itemProp="name">Savsol</span> | Jammu &amp; Kashmir
            </p>
            <p className="exp-desc">
              Leading on-ground field marketing, brand promotion, and dealer &amp; mechanic network engagement across
              Jammu &amp; Kashmir to drive Savsol market growth.
            </p>
            <ul className="exp-list">
              <li>Plan and execute field marketing campaigns and market visits</li>
              <li>Expand retailer &amp; mechanic network adoption across the region</li>
              <li>Drive brand visibility and sales growth through B2B partnerships</li>
            </ul>
          </div>

          <div className="experience-item sc" itemScope itemType="https://schema.org/OrganizationRole">
            <div className="exp-header">
              <h3 itemProp="roleName">Sales And Marketing Representative</h3>
              <span className="exp-date">Feb 2026 – Oct 2026</span>
            </div>
            <p className="exp-company" itemProp="memberOf" itemScope itemType="https://schema.org/Organization">
              <span itemProp="name">RSB Global / RSB Transmission LTD</span> | Jammu &amp; Kashmir
            </p>
            <p className="exp-desc">
              Developed B2B relationships with retailers and mechanics, market visits, product promotion, CRM
              management, and identified new business opportunities.
            </p>
            <ul className="exp-list">
              <li>Expanded market reach through regular field engagement</li>
              <li>Built strong retailer &amp; mechanic networks</li>
              <li>Drove sales growth through strategic B2B partnerships</li>
            </ul>
          </div>

          <div className="experience-item sc" itemScope itemType="https://schema.org/OrganizationRole">
            <div className="exp-header">
              <h3 itemProp="roleName">Sales Representative</h3>
              <span className="exp-date">Mar 2022 – Feb 2026</span>
            </div>
            <p className="exp-company" itemProp="memberOf" itemScope itemType="https://schema.org/Organization">
              <span itemProp="name">Savsol</span> | Jammu &amp; Kashmir
            </p>
            <p className="exp-desc">
              Excelled as a Sales Representative by identifying and pursuing new leads to expand the customer base
              across Central Kashmir and Jammu &amp; Kashmir. Presented products effectively, showcasing benefits to
              potential clients.
            </p>
            <ul className="exp-list">
              <li>Negotiated deals and managed long-term customer relationships</li>
              <li>Contributed to revenue growth and enhanced customer engagement</li>
              <li>Strategic sales management in a competitive automotive market</li>
            </ul>
          </div>
        </section>

        {/* PROJECTS / KEY FOCUS AREAS */}
        <section className="section">
          <h2 className="section-title">Key Focus Areas</h2>
          <div className="projects-grid">
            <div className="project-card sc">
              <img
                src="https://images.pexels.com/photos/1249611/pexels-photo-1249611.jpeg?auto=compress&cs=tinysrgb&w=800"
                alt="B2B Dealer and Mechanic Network Development Kashmir"
                crossOrigin="anonymous"
                loading="lazy"
              />
              <div className="project-info">
                <span className="project-tag">B2B</span>
                <h4>Dealer &amp; Mechanic Network</h4>
                <p>Building strong B2B relationships across Kashmir</p>
              </div>
            </div>
            <div className="project-card sc">
              <img
                src="https://images.pexels.com/photos/3760067/pexels-photo-3760067.jpeg?auto=compress&cs=tinysrgb&w=800"
                alt="Field Sales Excellence Market Visits Lead Generation"
                crossOrigin="anonymous"
                loading="lazy"
              />
              <div className="project-info">
                <span className="project-tag">Field Sales</span>
                <h4>Field Sales Excellence</h4>
                <p>On-ground market visits &amp; lead generation</p>
              </div>
            </div>
            <div className="project-card sc">
              <img
                src="https://images.pexels.com/photos/3807517/pexels-photo-3807517.jpeg?auto=compress&cs=tinysrgb&w=800"
                alt="Automotive Parts Promotion Workshop Marketing India"
                crossOrigin="anonymous"
                loading="lazy"
              />
              <div className="project-info">
                <span className="project-tag">Marketing</span>
                <h4>Automotive Parts Promotion</h4>
                <p>Product awareness campaigns for workshops</p>
              </div>
            </div>
            <div className="project-card sc">
              <img
                src="https://images.pexels.com/photos/3182812/pexels-photo-3182812.jpeg?auto=compress&cs=tinysrgb&w=800"
                alt="Customer Relationship Management CRM Automotive India"
                crossOrigin="anonymous"
                loading="lazy"
              />
              <div className="project-info">
                <span className="project-tag">CRM</span>
                <h4>Customer Relationship Mgmt</h4>
                <p>Long-term retention &amp; after-sales support</p>
              </div>
            </div>
          </div>
        </section>

        {/* SKILLS */}
        <section id="skills" className="section">
          <h2 className="section-title">Skills &amp; Tools</h2>
          <div className="skills-tags">
            {[
              'B2B Sales',
              'Field Sales & Market Visits',
              'Retailer & Mechanic Network',
              'CRM (Salesforce / Zoho)',
              'Lead Generation',
              'Product Promotion',
              'Negotiation & Deal Closure',
              'Marketing Management',
              'HR Management',
              'Data Analysis',
              'Customer Retention',
              'Dealer Network Development',
              'Automotive Parts Knowledge',
              'After-Sales Support',
              'Market Expansion',
              'Brand Awareness',
              'Revenue Growth',
              'Strategic Planning',
            ].map((skill) => (
              <span key={skill}>{skill}</span>
            ))}
          </div>
          <div className="tools-grid">
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/salesforce.png" alt="Salesforce CRM" crossOrigin="anonymous" />
              <span>Salesforce CRM</span>
            </div>
            <div className="tool-item">
              <img src="https://cdn.simpleicons.org/zoho/E42527" alt="Zoho CRM" crossOrigin="anonymous" />
              <span>Zoho CRM</span>
            </div>
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/microsoft-excel-2019.png" alt="MS Excel" crossOrigin="anonymous" />
              <span>MS Excel</span>
            </div>
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/microsoft-powerpoint-2019.png" alt="PowerPoint" crossOrigin="anonymous" />
              <span>PowerPoint</span>
            </div>
            <div className="tool-item">
              <img src="https://cdn.simpleicons.org/hubspot/FF7A59" alt="HubSpot" crossOrigin="anonymous" />
              <span>HubSpot</span>
            </div>
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/positive-dynamic.png" alt="Lead Generation" crossOrigin="anonymous" />
              <span>Lead Gen</span>
            </div>
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/bar-chart.png" alt="Market Analysis" crossOrigin="anonymous" />
              <span>Market Analysis</span>
            </div>
            <div className="tool-item">
              <img src="https://img.icons8.com/color/96/handshake.png" alt="Negotiation Skills" crossOrigin="anonymous" />
              <span>Negotiation</span>
            </div>
          </div>
          <div style={{ marginTop: 44 }}>
            <h3 style={{ color: 'var(--accent-color)', marginBottom: 18, fontSize: 20, fontWeight: 700 }}>
              Certifications
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap' }}>
              <span className="cert-badge">Advanced Diploma in Computer Applications (ADCA)</span>
              <span className="cert-badge">Marketing Management</span>
              <span className="cert-badge">Automotive Service Technicians And Mechanics</span>
            </div>
          </div>
        </section>

        {/* EDUCATION & LANGUAGES */}
        <section className="section side-by-side">
          <div className="education">
            <h2 className="section-title">Education</h2>
            <div itemScope itemType="https://schema.org/EducationalOccupationalCredential">
              <GlassInfoCard>
                <p className="edu-school" itemProp="recognizedBy">
                  Maharaja Ranjit Singh Punjab Technical University
                </p>
                <p className="edu-degree">
                  MBA — Marketing &amp; HR Management
                  <br />
                  June 2023 – July 2025
                </p>
              </GlassInfoCard>
            </div>
            <div itemScope itemType="https://schema.org/EducationalOccupationalCredential">
              <GlassInfoCard>
                <p className="edu-school" itemProp="recognizedBy">
                  Cluster University of Srinagar
                </p>
                <p className="edu-degree">
                  Bachelor of Business Administration (BBA)
                  <br />
                  April 2019 – November 2022
                </p>
              </GlassInfoCard>
            </div>
          </div>
          <div className="languages">
            <h2 className="section-title">Languages</h2>
            <div className="lang-item sc">
              <span>English</span>
              <span className="lang-level">Professional</span>
            </div>
            <div className="lang-item sc">
              <span>Hindi</span>
              <span className="lang-level">Fluent</span>
            </div>
            <div className="lang-item sc">
              <span>Urdu</span>
              <span className="lang-level">Native</span>
            </div>
            <div className="lang-item sc">
              <span>Kashmiri</span>
              <span className="lang-level">Native</span>
            </div>
          </div>
        </section>

        {/* GALLERY — auto-loaded from root /gallery with scroll spring animations */}
        <Gallery />

        {/* FOOTER */}
        <footer id="links" className="footer">
          <div className="footer-links">
            <a
              href="https://www.linkedin.com/in/muzamilmajeed-9b00361b2"
              target="_blank"
              title="Muzamil Majeed LinkedIn Profile"
              rel="noopener"
            >
              <svg viewBox="0 0 24 24">
                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                <rect x="2" y="9" width="4" height="12" />
                <circle cx="4" cy="4" r="2" />
              </svg>
            </a>
            <a href="mailto:muzamil@ispro.in" title="Email Muzamil Majeed">
              <svg viewBox="0 0 24 24">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </a>
            <a href="https://muzamil.ispro.in" target="_blank" title="Muzamil Majeed Portfolio Website" rel="noopener">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </a>
            <a href="tel:+917889737018" title="Call Muzamil Majeed">
              <svg viewBox="0 0 24 24">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.14 14a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3 3.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 10.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21 18z" />
              </svg>
            </a>
            <a href={CV_URL} id="footerDownloadCv" title="Download Muzamil Majeed CV Resume">
              <svg viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </a>
          </div>
          <p className="copyright">
            © 2026 Muzamil Majeed — Automotive Sales &amp; Marketing Professional | Srinagar, Jammu &amp; Kashmir, India
          </p>
        </footer>
      </main>

      {/* FLOATING LIQUID GLASS NAV BAR — exact @ybouane/liquidglass WebGL shader */}
      <YbouaneNavBar
        aria-label="Main sections"
        value={activeTab}
        onValueChange={handleTabChange}
        items={NAV_ITEMS}
      />
    </>
  )
}
