import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
import {
  AmbientHeroCanvas,
  HoverLiftCard,
  RevealItem,
  RevealSection,
  RevealStagger,
} from '@/components/ui/MotionPrimitives';
import { useAuth } from '@/features/auth/AuthContext';
import { AREA_CATALOG, getAreaBySlug } from './areaCatalog';

export function AreaDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useAuth();
  const area = getAreaBySlug(slug);
  const [activeTab, setActiveTab] = useState(0);

  if (!area) {
    return <Navigate to="/" replace />;
  }

  const AREA_BAND_CLASS: Record<string, string> = {
    capstone: 'light-band-sky',
    career: 'light-band-butter',
    alumni: 'light-band-mint',
    research: 'light-band-lavender',
  };
  const areaBandClass = AREA_BAND_CLASS[area.slug] ?? 'light-band-sky';
  const otherAreas = AREA_CATALOG.filter((a) => a.slug !== area.slug);
  const activeWorkflow = area.workflows[activeTab] ?? area.workflows[0]!;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1">
        {/* Airy Decongested Area Hero with User-Provided Cover Image */}
        <AmbientHeroCanvas className="border-b border-[#FACC15]/25 px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-6xl space-y-8">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]/90 transition-colors hover:text-[#FACC15]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>

            <div className="grid items-center gap-10 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
                className="space-y-5 lg:col-span-7"
              >
                <p className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">
                  {area.eyebrow}
                </p>
                <h1 className="font-display text-4xl font-bold uppercase tracking-tight leading-[0.95] text-white sm:text-5xl lg:text-6xl">
                  {area.heroTitle}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
                  {area.heroSubtitle}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    asChild
                    size="lg"
                    className="rounded-full bg-[#FACC15] px-6 font-bold text-[#000055] hover:bg-[#eab308]"
                  >
                    <Link to={data?.user ? activeWorkflow.actionTo : '/signup'}>
                      {data?.user ? `Open ${area.title}` : 'Create Verified Account'}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  {!data?.user && (
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="rounded-full border-[#FACC15]/45 bg-transparent px-6 text-white hover:bg-[#FACC15]/15 hover:text-white"
                    >
                      <Link to="/login">Sign in to explore</Link>
                    </Button>
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.08, ease: [0.4, 0, 0.2, 1] }}
                className="lg:col-span-5"
              >
                <Link
                  to={data?.user ? activeWorkflow.actionTo : '/login'}
                  className="group relative block h-72 overflow-hidden rounded-2xl border border-white/15 bg-[#000055] transition-colors hover:border-white/35 lg:h-80"
                >
                  <AreaCoverImage
                    area={area.slug}
                    alt={area.title}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/85 via-transparent to-transparent" />
                  <span className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs font-medium text-white">
                    <span>{area.audienceLine}</span>
                    <span className="rounded-full bg-[#FACC15] px-3 py-1 font-bold text-[#000055]">
                      {data?.user ? 'Enter area →' : 'Sign in →'}
                    </span>
                  </span>
                </Link>
              </motion.div>
            </div>
          </div>
        </AmbientHeroCanvas>

        {/* Clean Borderless KPI Strip Below Hero */}
        <section className="light-band-ivory border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 sm:grid-cols-4 sm:px-6">
            {area.kpis.map((kpi) => (
              <div key={kpi.label}>
                <div className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {kpi.value}
                </div>
                <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{kpi.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Handshake Interactive Vertical Tab Workflow Showcase */}
        <section className={`${areaBandClass} px-4 py-20 sm:px-6`}>
          <div className="mx-auto max-w-6xl">
          <RevealSection className="mb-10 max-w-2xl space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight">
              How {area.title} works
            </h2>
            <p className="text-muted-foreground">
              Select a step to see how students, faculty, alumni, and employers move through it.
            </p>
          </RevealSection>

          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeWorkflow.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                >
                  <Link
                    to={data?.user ? activeWorkflow.actionTo : '/login'}
                    className="group relative block h-72 overflow-hidden rounded-2xl border border-white/15 bg-[#000055] transition-colors hover:border-white/35 lg:h-96"
                  >
                    <AreaCoverImage
                      area={area.slug}
                      alt={activeWorkflow.title}
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/95 via-[#000055]/35 to-transparent" />
                    <div className="absolute bottom-6 left-6 right-6 space-y-2 text-white">
                      <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-0.5 text-xs font-semibold text-[#FACC15]">
                        {activeWorkflow.title}
                      </span>
                      <p className="text-sm text-indigo-100/90">{activeWorkflow.summary}</p>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-[#FACC15]">
                        {data?.user ? activeWorkflow.actionLabel : 'Sign in to open this tool'}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="divide-y rounded-2xl border bg-card lg:col-span-6">
              {area.workflows.map((wf, idx) => {
                const isActive = idx === activeTab;
                return (
                  <button
                    key={wf.title}
                    type="button"
                    onClick={() => setActiveTab(idx)}
                    className={`w-full p-6 text-left transition-colors ${
                      isActive ? 'bg-accent/55' : 'hover:bg-accent/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3
                        className={`font-display text-lg font-bold tracking-tight ${
                          isActive ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {wf.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isActive
                            ? 'bg-[#FACC15] text-[#000055]'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {isActive ? 'Active' : 'View'}
                      </span>
                    </div>
                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3 space-y-2">
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              {wf.summary}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                              Click visual or sign in to continue <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        </section>

        {/* Role Capabilities */}
        <section className="light-band-sand border-t border-border px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-8">
            <RevealSection>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Designed for every role
              </h2>
            </RevealSection>
            <RevealStagger className="grid gap-5 md:grid-cols-3">
              {area.roleCards.map((rc) => (
                <RevealItem key={rc.role}>
                  <HoverLiftCard className="h-full">
                    <Link
                      to={`/signup?role=${rc.signupRole}`}
                      className="group flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 transition-colors hover:border-foreground/30"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <CheckCircle2 className="h-4 w-4 text-[#FACC15]" />
                          <span>{rc.role}</span>
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">{rc.summary}</p>
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-foreground group-hover:text-primary">
                        Join as {rc.role}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </HoverLiftCard>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>

        {/* Explore Other Areas */}
        <section className="light-band-butter border-t border-border px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
          <h2 className="mb-6 font-display text-xl font-bold tracking-tight">
            Explore other Core Platform Areas
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {otherAreas.map((other) => (
              <HoverLiftCard key={other.slug}>
                <Link
                  to={`/areas/${other.slug}`}
                  className="group block overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-foreground/30"
                >
                  <div className="relative h-32 overflow-hidden border-b bg-[#000055]">
                    <AreaCoverImage
                      area={other.slug}
                      alt={other.title}
                      className="transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/80 via-transparent to-transparent" />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-4">
                    <span className="font-display text-sm font-bold">{other.title}</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              </HoverLiftCard>
            ))}
          </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
