import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Search, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
import {
  AmbientHeroCanvas,
  HoverLiftCard,
  RevealItem,
  RevealSection,
  RevealStagger,
  useTypewriterPlaceholder,
} from '@/components/ui/MotionPrimitives';
import { AREA_CATALOG } from './areaCatalog';
import type { PortalAreaKey } from './homeImages';

const HERO_SEARCH_PROMPTS = [
  "Try 'capstone archive' or 'AI health project'...",
  "Search 'software engineering internship'...",
  "Find 'verified EWU alumni mentor'...",
  "Explore 'faculty research lab RA openings'...",
];

const MARQUEE_TAGS: Array<{ label: string; to: string }> = [
  { label: 'CSE Capstone Archive', to: '/areas/capstone' },
  { label: 'Career Office Verified Jobs', to: '/areas/career' },
  { label: '1-on-1 Alumni Mentorship', to: '/areas/alumni' },
  { label: 'PI Research Labs & RA Roles', to: '/areas/research' },
  { label: 'Custom Recruiter Screening', to: '/areas/career' },
  { label: 'EEE & ICE Robotics Showcases', to: '/areas/capstone' },
  { label: 'Annual Student-Alumni Meetup', to: '/areas/alumni' },
  { label: 'Originality Similarity Check', to: '/areas/capstone' },
];

const AUDIENCES = [
  {
    key: 'student',
    title: 'Students',
    summary:
      'Instant activation with @std.ewubd.edu. Explore capstones, build portfolios, apply with screening pitches, and book mentors.',
    cta: 'Student Sign Up',
    to: '/signup?role=student',
  },
  {
    key: 'faculty',
    title: 'Faculty & PIs',
    summary:
      'Publish capstone topics, advise student ideas, supervise milestone submissions, and recruit RAs.',
    cta: 'Faculty Sign Up',
    to: '/signup?role=faculty',
  },
  {
    key: 'alumni',
    title: 'Alumni',
    summary:
      'Share career journeys with field-level privacy controls, mentor students, and showcase startups.',
    cta: 'Alumni Sign Up',
    to: '/signup?role=alumni',
  },
  {
    key: 'employer',
    title: 'Employers',
    summary:
      'Post Career-Office-verified roles with custom screening questions and review structured student pitches.',
    cta: 'Employer Sign Up',
    to: '/signup?role=employer',
  },
];

const QUICK_CHIPS: Array<{ label: string; to: string }> = [
  { label: 'Capstone Archive', to: '/areas/capstone' },
  { label: 'Jobs & Internships', to: '/areas/career' },
  { label: 'Alumni Mentors', to: '/areas/alumni' },
  { label: 'Research Labs', to: '/areas/research' },
];

const SHOWCASE_TABS: Array<{
  slug: PortalAreaKey;
  tabLabel: string;
  headline: string;
  summary: string;
  ctaLabel: string;
}> = [
  {
    slug: 'capstone',
    tabLabel: 'Archive & Originality',
    headline: 'Discover prior capstones, star standout work, and build on real research gaps.',
    summary:
      'Every archived project carries documented Limitations & Future Work plus community comments so new EWU cohorts start smarter.',
    ctaLabel: 'Explore Capstone Area',
  },
  {
    slug: 'career',
    tabLabel: 'Screen & Hire',
    headline: 'Structured applications with recruiter screening prompts—never blind one-click spam.',
    summary:
      'Employers attach custom screening questions to verified postings, and students pitch their fit right beside their live portfolio and CV.',
    ctaLabel: 'Explore Career Area',
  },
  {
    slug: 'alumni',
    tabLabel: 'Connect & Mentor',
    headline: 'Field-level privacy alumni directory and conflict-free 1-on-1 meetup slots.',
    summary:
      'Verified EWU alumni share advice posts, request responses, and showcase startups while retaining strict control over personal contact visibility.',
    ctaLabel: 'Explore Alumni Area',
  },
  {
    slug: 'research',
    tabLabel: 'Investigate & Continue',
    headline: 'Match with Faculty PIs, apply for RA openings, and extend completed studies.',
    summary:
      'Browse faculty domain expertise across CSE, EEE, ICE, and BBA, and join active lab teams before graduation.',
    ctaLabel: 'Explore Research Area',
  },
];

const FAQS = [
  {
    q: 'Who can join EWU IUCCARP?',
    a: 'Current EWU students (@std.ewubd.edu) activate immediately after email confirmation. Faculty (@ewubd.edu), past-graduate Alumni, and Employers go through a fast Admin verification queue.',
  },
  {
    q: 'Are Core Platform Areas visible before logging in?',
    a: 'Yes. Every platform area has a dedicated public overview page explaining what students, faculty, alumni, and employers can accomplish once signed in.',
  },
  {
    q: 'How does Career screening work when applying for jobs?',
    a: 'Instead of a bare one-click button, clicking Apply opens a dedicated application page with the recruiter’s custom screening questions, your applicant pitch, and your portfolio/CV check.',
  },
  {
    q: 'Can users star or discuss archived capstone projects?',
    a: 'Yes. Authorized portal members can star standout archived projects and share comments, with authors able to edit/delete their own comments and Admins able to moderate.',
  },
];

function matchAreaFromQuery(query: string): PortalAreaKey {
  const q = query.toLowerCase();
  if (q.includes('job') || q.includes('intern') || q.includes('career') || q.includes('cv')) {
    return 'career';
  }
  if (q.includes('alumn') || q.includes('mentor') || q.includes('meetup')) {
    return 'alumni';
  }
  if (q.includes('research') || q.includes('ra') || q.includes('lab') || q.includes('pi')) {
    return 'research';
  }
  return 'capstone';
}

export function HomePage() {
  const navigate = useNavigate();
  const [heroSearch, setHeroSearch] = useState('');
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const animatedPlaceholder = useTypewriterPlaceholder(HERO_SEARCH_PROMPTS);

  const activeShowcase = SHOWCASE_TABS[activeTabIdx] ?? SHOWCASE_TABS[0]!;

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const targetArea = heroSearch.trim() ? matchAreaFromQuery(heroSearch) : 'capstone';
    navigate(`/areas/${targetArea}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1">
        {/* Handshake-inspired Airy Decongested Hero with Drifting Multi-Stop Gradient */}
        <AmbientHeroCanvas className="border-b border-[#FACC15]/25 px-4 py-24 sm:px-6 sm:py-32 lg:py-36">
          <div className="mx-auto max-w-4xl space-y-8 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
              className="font-display text-4xl font-bold uppercase tracking-tight leading-[0.94] text-white sm:text-6xl lg:text-7xl"
            >
              Find your next{' '}
              <span className="gradient-text-brand">project, role &amp; mentor.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.4, 0, 0.2, 1] }}
              className="mx-auto max-w-2xl text-base text-white/80 sm:text-xl"
            >
              Capstone archives, verified internships, alumni mentorship, and faculty research labs for East West University.
            </motion.p>

            {/* Centered Prominent Frosted Glass Search Bar + Yellow Action Button */}
            <motion.form
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.14, ease: [0.4, 0, 0.2, 1] }}
              onSubmit={handleHeroSearch}
              className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-white/55 bg-white/90 p-2 shadow-2xl backdrop-blur-xl"
            >
              <Search className="ml-3 h-5 w-5 shrink-0 text-[#000055]/60" />
              <input
                type="text"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder={animatedPlaceholder}
                aria-label="Explore platform area"
                className="h-11 flex-1 bg-transparent px-2 text-sm text-[#14151C] placeholder:text-slate-500 focus:outline-none sm:text-base"
              />
              <button
                type="submit"
                aria-label="Explore matching platform area"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#000055] transition-colors hover:bg-[#eab308]"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </motion.form>

            {/* 4 Clean Translucent Quick Chips */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: [0.4, 0, 0.2, 1] }}
              className="flex flex-wrap items-center justify-center gap-2.5"
            >
              {QUICK_CHIPS.map((chip) => (
                <Link
                  key={chip.label}
                  to={chip.to}
                  className="rounded-full border border-[#FACC15]/45 bg-[#FACC15]/15 px-4 py-2 text-xs font-semibold text-[#FACC15] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-[#FACC15] hover:text-[#000055] sm:text-sm"
                >
                  {chip.label}
                </Link>
              ))}
            </motion.div>
          </div>
        </AmbientHeroCanvas>

        {/* Continuous Left-Moving Infinite Campus Marquee Loop (Uniform Yellow-Border Pills) */}
        <section
          aria-label="Featured university modules"
          className="light-band-butter border-b border-border py-2"
        >
          <div className="marquee-viewport w-full py-2">
            <div className="marquee-track">
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} aria-hidden={dupIdx === 1} className="flex shrink-0 items-center gap-3 pr-3">
                  {MARQUEE_TAGS.map((tag) => (
                    <Link
                      key={`${dupIdx}-${tag.label}`}
                      to={tag.to}
                      className="inline-flex shrink-0 items-center gap-2 rounded-full border-[1.5px] border-[#FACC15] bg-white/80 px-4 py-2 text-xs font-semibold text-foreground backdrop-blur-md transition-transform hover:scale-[1.03] dark:bg-[#181B25]/80"
                    >
                      <span className="h-2 w-2 rounded-full bg-[#FACC15]" />
                      <span>{tag.label}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Platform Areas: 4 Clickable Photo Cards -> /areas/:slug */}
        <section className="light-band-ivory px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-6xl">
          <RevealSection className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Core Platform Areas
            </h2>
            <p className="text-base text-muted-foreground">
              Click any area below to explore how it works with visuals and role workflows.
            </p>
          </RevealSection>

          <RevealStagger className="grid gap-6 md:grid-cols-2">
            {AREA_CATALOG.map((area) => (
              <RevealItem key={area.slug}>
                <HoverLiftCard className="h-full">
                  <Link
                    to={`/areas/${area.slug}`}
                    className="glass-surface group block h-full overflow-hidden rounded-2xl border border-border transition-colors hover:border-foreground/30"
                  >
                    <div className="relative h-56 overflow-hidden border-b bg-[#000055]">
                      <AreaCoverImage
                        area={area.slug}
                        alt={area.title}
                        className="transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/90 via-[#000055]/25 to-transparent" />
                      <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-[#000055]/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">
                        {area.eyebrow}
                      </span>
                    </div>

                    {/* Strict 3-element anti-congestion hierarchy */}
                    <div className="space-y-3 p-7">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-xl font-bold tracking-tight text-foreground">
                          {area.title}
                        </h3>
                        <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary" />
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{area.shortDesc}</p>
                      <p className="pt-1 text-xs font-medium text-muted-foreground/80">
                        {area.audienceLine}
                      </p>
                    </div>
                  </Link>
                </HoverLiftCard>
              </RevealItem>
            ))}
          </RevealStagger>
          </div>
        </section>

        {/* Borderless Handshake KPI Strip */}
        <section className="light-band-mint border-y border-border">
          <RevealStagger className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-14 sm:px-6 lg:grid-cols-4">
            <RevealItem>
              <div className="font-display text-3xl font-bold tracking-tight sm:text-4xl">4</div>
              <p className="mt-1 text-sm text-muted-foreground">Connected university ecosystems</p>
            </RevealItem>
            <RevealItem>
              <div className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                6 Roles
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Role-tailored home feeds &amp; permissions
              </p>
            </RevealItem>
            <RevealItem>
              <div className="font-display text-3xl font-bold tracking-tight sm:text-4xl">100%</div>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified @ewubd.edu &amp; employer onboarding
              </p>
            </RevealItem>
            <RevealItem>
              <div className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                3 Years
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Append-only audit trail retention</p>
            </RevealItem>
          </RevealStagger>
        </section>

        {/* Handshake Interactive Vertical-Tabbed Feature Showcase */}
        <section className="light-band-sky px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-6xl">
          <RevealSection className="mb-12 max-w-2xl space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Interactive Workflows
            </span>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Built for every milestone on campus
            </h2>
          </RevealSection>

          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="divide-y rounded-2xl border bg-card lg:col-span-6">
              {SHOWCASE_TABS.map((tab, idx) => {
                const isActive = idx === activeTabIdx;
                return (
                  <button
                    key={tab.slug}
                    type="button"
                    onClick={() => setActiveTabIdx(idx)}
                    className={`w-full p-6 text-left transition-colors ${
                      isActive ? 'bg-accent/55' : 'hover:bg-accent/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`font-display text-xl font-bold tracking-tight transition-colors ${
                          isActive ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {tab.tabLabel}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isActive
                            ? 'bg-[#FACC15] text-[#000055]'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {isActive ? 'Selected' : 'View'}
                      </span>
                    </div>

                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3 space-y-3">
                            <p className="text-sm font-medium text-foreground">{tab.headline}</p>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              {tab.summary}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeShowcase.slug}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.99 }}
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                >
                  <Link
                    to={`/areas/${activeShowcase.slug}`}
                    className="group relative block h-80 overflow-hidden rounded-2xl border border-white/15 bg-[#000055] transition-colors hover:border-white/35 sm:h-[26rem]"
                  >
                    <AreaCoverImage
                      area={activeShowcase.slug}
                      alt={activeShowcase.tabLabel}
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/95 via-[#000055]/35 to-transparent" />
                    <div className="absolute bottom-6 left-6 right-6 space-y-2.5 text-white">
                      <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-[#FACC15]">
                        {activeShowcase.tabLabel}
                      </span>
                      <p className="font-display text-xl font-bold leading-snug">
                        {activeShowcase.headline}
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#FACC15]">
                        {activeShowcase.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          </div>
        </section>

        {/* Audience Selector Cards (Clickable -> /signup?role=...) */}
        <section className="light-band-lavender border-t border-border px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <RevealSection className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight">
                  Choose your role to begin
                </h2>
                <p className="mt-2 text-muted-foreground">
                  Verified domain checks and role-tailored onboarding in two quick steps.
                </p>
              </div>
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/login">Already verified? Sign in</Link>
              </Button>
            </RevealSection>

            <RevealStagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((aud) => (
                <RevealItem key={aud.key}>
                  <HoverLiftCard className="h-full">
                    <Link
                      to={aud.to}
                      className="glass-surface group flex h-full flex-col justify-between rounded-2xl border border-border p-6 transition-colors hover:border-foreground/30"
                    >
                      <div className="space-y-3">
                        <h3 className="font-display text-lg font-bold tracking-tight">
                          {aud.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {aud.summary}
                        </p>
                      </div>
                      <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground group-hover:text-primary">
                        {aud.cta}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </HoverLiftCard>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>

        {/* Gradient CTA + Verification + FAQ Band */}
        <div className="light-band-sand border-t border-border">
        {/* Vibrant Gradient CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
          <RevealSection>
            <div className="gradient-banner flex flex-col justify-between gap-6 rounded-3xl border border-white/15 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
              <div className="max-w-xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">
                  Ready to join EWU IUCCARP?
                </p>
                <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Start exploring projects, roles &amp; research today.
                </h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  asChild
                  size="lg"
                  className="rounded-full bg-[#FACC15] px-7 font-bold text-[#000055] hover:bg-[#eab308]"
                >
                  <Link to="/signup">
                    Create Free Account
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="rounded-full border-[#FACC15]/50 bg-transparent px-6 font-semibold text-white hover:bg-[#FACC15]/15 hover:text-white"
                >
                  <Link to="/login">Sign In</Link>
                </Button>
              </div>
            </div>
          </RevealSection>
        </section>

        {/* Verification & Security + 2-Column FAQ */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <RevealSection className="mb-16 grid gap-6 rounded-2xl border bg-card p-8 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                <span>1. University Domain Check</span>
              </div>
              <p className="text-sm text-muted-foreground">
                @std.ewubd.edu extracts your student ID and verifies student role automatically.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[#FACC15]" />
                <span>2. Email &amp; Queue Approval</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Faculty, past Alumni, and Employers route to Admin verification before activation.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-[#FACC15]" />
                <span>3. Personalized Feed Access</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Sign in to a dedicated role feed connecting projects, jobs, mentorship, and labs.
              </p>
            </div>
          </RevealSection>

          <RevealSection className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Everything you need to know about joining and using EWU IUCCARP.
              </p>
            </div>
            <div className="lg:col-span-8">
              <Accordion
                type="single"
                collapsible
                className="divide-y rounded-2xl border bg-card px-6"
              >
                {FAQS.map((item, i) => (
                  <AccordionItem key={item.q} value={`faq-${i}`} className="border-none py-1">
                    <AccordionTrigger className="text-left text-base font-medium">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </RevealSection>
        </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
