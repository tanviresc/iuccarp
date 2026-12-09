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
import { AREA_CATALOG } from './areaCatalog';
import type { PortalAreaKey } from './homeImages';

const AUDIENCES = [
  {
    key: 'student',
    title: 'Students',
    summary:
      'Instant activation with `@std.ewubd.edu`. Explore capstones, build portfolios, apply to jobs, and book mentors.',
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

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const targetArea = heroSearch.trim() ? matchAreaFromQuery(heroSearch) : 'capstone';
    navigate(`/areas/${targetArea}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1">
        {/* Handshake-inspired Atmospheric #000055 Hero */}
        <section className="brand-navy-hero border-b border-white/10 px-4 py-20 text-white sm:px-6 lg:py-28">
          <div className="mx-auto max-w-4xl space-y-8 text-center">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium tracking-wide text-indigo-100">
              East West University · Verified Campus Network
            </span>

            <h1 className="text-4xl font-extrabold uppercase tracking-tight leading-[0.95] text-white sm:text-6xl lg:text-7xl">
              Find your next project, role &amp; mentor.
            </h1>

            <p className="mx-auto max-w-2xl text-base text-indigo-100/80 sm:text-xl">
              Capstone archives, verified internships, alumni mentorship, and faculty research labs—all
              on one calm, role-tailored platform.
            </p>

            {/* Centered Prominent Search Bar (Handshake Hero Pattern) */}
            <form
              onSubmit={handleHeroSearch}
              className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl bg-white p-2 shadow-xl"
            >
              <Search className="ml-3 h-5 w-5 shrink-0 text-slate-400" />
              <input
                type="text"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="Try 'capstone archive', 'react internship', 'alumni mentor', or 'RA lab'..."
                className="h-11 flex-1 bg-transparent px-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
              />
              <button
                type="submit"
                aria-label="Explore matching platform area"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#000055] text-white transition-colors hover:bg-[#14147a]"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>

            {/* 4 Clickable Translucent Quick Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {QUICK_CHIPS.map((chip) => (
                <Link
                  key={chip.label}
                  to={chip.to}
                  className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white/40 hover:bg-white/20 sm:text-sm"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Core Platform Areas: 4 Clickable Photo Cards -> /areas/:slug */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto mb-12 max-w-2xl space-y-3 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Core Platform Areas
            </h2>
            <p className="text-base text-muted-foreground">
              Click any area below to explore how it works with visuals and role workflows.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {AREA_CATALOG.map((area) => (
              <Link
                key={area.slug}
                to={`/areas/${area.slug}`}
                className="group overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary/50"
              >
                <div className="relative h-52 overflow-hidden border-b bg-[#000055]">
                  <AreaCoverImage
                    area={area.slug}
                    alt={area.title}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/90 via-[#000055]/25 to-transparent" />
                  <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-[#000055]/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-100">
                    {area.eyebrow}
                  </span>
                </div>

                {/* Strict 3-element anti-congestion hierarchy */}
                <div className="space-y-3 p-7">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold tracking-tight text-foreground">
                      {area.title}
                    </h3>
                    <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{area.shortDesc}</p>
                  <p className="pt-1 text-xs font-medium text-muted-foreground/80">
                    {area.audienceLine}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Borderless Handshake KPI Strip */}
        <section className="border-y bg-card/40">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-14 sm:px-6 lg:grid-cols-4">
            <div>
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">4</div>
              <p className="mt-1 text-sm text-muted-foreground">Connected university ecosystems</p>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">6 Roles</div>
              <p className="mt-1 text-sm text-muted-foreground">
                Role-tailored home feeds &amp; permissions
              </p>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">100%</div>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified `@ewubd.edu` &amp; employer onboarding
              </p>
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight sm:text-4xl">3 Years</div>
              <p className="mt-1 text-sm text-muted-foreground">Append-only audit trail retention</p>
            </div>
          </div>
        </section>

        {/* Handshake Alternating 50/50 Feature Pillars (Every visual card is clickable -> /areas/:slug) */}
        <section className="mx-auto max-w-6xl space-y-24 px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Built for every milestone on campus
            </h2>
          </div>

          {AREA_CATALOG.map((area, idx) => {
            const imageFirst = idx % 2 === 0;
            const visualCard = (
              <Link
                to={`/areas/${area.slug}`}
                className="group relative block h-72 overflow-hidden rounded-2xl border bg-[#000055] sm:h-80"
              >
                <AreaCoverImage
                  area={area.slug}
                  alt={area.title}
                  className="transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/85 via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-white">
                  <span className="text-sm font-semibold">{area.title}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                    Open overview <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );

            const copyBlock = (
              <div className="flex flex-col justify-center space-y-4 lg:px-6">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {area.eyebrow}
                </span>
                <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {area.pillarHeadline}
                </h3>
                <p className="text-base leading-relaxed text-muted-foreground">{area.pillarCopy}</p>
                <div className="pt-2">
                  <Button asChild size="lg" className="rounded-lg">
                    <Link to={`/areas/${area.slug}`}>
                      Explore {area.eyebrow.toLowerCase()}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            );

            return (
              <div key={area.slug} className="grid items-center gap-10 lg:grid-cols-2">
                <div className={imageFirst ? 'lg:order-1' : 'lg:order-2'}>{visualCard}</div>
                <div className={imageFirst ? 'lg:order-2' : 'lg:order-1'}>{copyBlock}</div>
              </div>
            );
          })}
        </section>

        {/* Audience Selector Cards (Clickable -> /signup?role=...) */}
        <section className="border-t bg-card/40 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Choose your role to begin</h2>
                <p className="mt-2 text-muted-foreground">
                  Verified domain checks and role-tailored onboarding in two quick steps.
                </p>
              </div>
              <Button asChild variant="outline" className="rounded-lg">
                <Link to="/login">Already verified? Sign in</Link>
              </Button>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((aud) => (
                <Link
                  key={aud.key}
                  to={aud.to}
                  className="group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-colors hover:border-primary/50"
                >
                  <div className="space-y-3">
                    <h3 className="text-lg font-bold tracking-tight">{aud.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{aud.summary}</p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground group-hover:underline">
                    {aud.cta} <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Verification & Security + 2-Column FAQ */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-16 grid gap-6 rounded-2xl border bg-card p-8 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>1. University Domain Check</span>
              </div>
              <p className="text-sm text-muted-foreground">
                `@std.ewubd.edu` extracts your student ID and verifies student role automatically.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>2. Email &amp; Queue Approval</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Faculty, past Alumni, and Employers route to Admin verification before activation.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>3. Personalized Feed Access</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Sign in to a dedicated role feed connecting projects, jobs, mentorship, and labs.
              </p>
            </div>
          </div>

          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-3xl font-bold tracking-tight">Frequently asked questions</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Everything you need to know about joining and using EWU IUCCARP.
              </p>
            </div>
            <div className="lg:col-span-8">
              <Accordion type="single" collapsible className="divide-y rounded-2xl border bg-card px-6">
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
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
