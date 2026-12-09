import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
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

  const otherAreas = AREA_CATALOG.filter((a) => a.slug !== area.slug);
  const activeWorkflow = area.workflows[activeTab] ?? area.workflows[0]!;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />

      <main className="flex-1">
        {/* Full Handshake-style Area Hero with User-Provided Cover Image */}
        <section className="brand-navy-hero border-b border-white/10 px-4 py-16 text-white sm:px-6 lg:py-24">
          <div className="mx-auto max-w-6xl space-y-8">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-200/80 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>

            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-100">
                  {area.eyebrow}
                </span>
                <h1 className="text-4xl font-extrabold uppercase tracking-tight leading-[0.95] text-white sm:text-5xl lg:text-6xl">
                  {area.heroTitle}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-indigo-100/80 sm:text-lg">
                  {area.heroSubtitle}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    asChild
                    size="lg"
                    className="rounded-lg bg-white font-semibold text-[#000055] hover:bg-indigo-100"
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
                      className="rounded-lg border-white/35 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    >
                      <Link to="/login">Sign in to explore</Link>
                    </Button>
                  )}
                </div>
              </div>

              <Link
                to={data?.user ? activeWorkflow.actionTo : '/login'}
                className="group relative block h-72 overflow-hidden rounded-2xl border border-white/15 bg-[#000055] transition-colors hover:border-white/40 lg:col-span-5 lg:h-80"
              >
                <AreaCoverImage
                  area={area.slug}
                  alt={area.title}
                  className="transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/85 via-transparent to-transparent" />
                <span className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs font-medium text-white">
                  <span>{area.audienceLine}</span>
                  <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">
                    {data?.user ? 'Enter area →' : 'Sign in →'}
                  </span>
                </span>
              </Link>
            </div>

            {/* Borderless KPI Strip */}
            <div className="grid grid-cols-2 gap-6 border-t border-white/15 pt-8 sm:grid-cols-4">
              {area.kpis.map((kpi) => (
                <div key={kpi.label}>
                  <div className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {kpi.value}
                  </div>
                  <div className="mt-1 text-xs text-indigo-200/75 sm:text-sm">{kpi.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Handshake Interactive Vertical Tab Workflow Showcase */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-10 max-w-2xl space-y-2">
            <h2 className="text-3xl font-bold tracking-tight">How {area.title} works</h2>
            <p className="text-muted-foreground">
              Select a step to see how students, faculty, alumni, and employers move through it.
            </p>
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-12">
            <Link
              to={data?.user ? activeWorkflow.actionTo : '/login'}
              className="group relative block h-72 overflow-hidden rounded-2xl border bg-[#000055] lg:col-span-6 lg:h-96"
            >
              <AreaCoverImage
                area={area.slug}
                alt={activeWorkflow.title}
                className="transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/95 via-[#000055]/35 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 space-y-2 text-white">
                <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-0.5 text-xs font-medium">
                  {activeWorkflow.title}
                </span>
                <p className="text-sm text-indigo-100/90">{activeWorkflow.summary}</p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
                  {data?.user ? activeWorkflow.actionLabel : 'Sign in to open this tool'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>

            <div className="divide-y rounded-2xl border bg-card lg:col-span-6">
              {area.workflows.map((wf, idx) => {
                const isActive = idx === activeTab;
                return (
                  <button
                    key={wf.title}
                    type="button"
                    onClick={() => setActiveTab(idx)}
                    className={`w-full p-6 text-left transition-colors ${
                      isActive ? 'bg-accent/50' : 'hover:bg-accent/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3
                        className={`text-lg font-bold tracking-tight ${
                          isActive ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {wf.title}
                      </h3>
                      <span className="text-xs font-medium text-muted-foreground">
                        {isActive ? 'Active' : 'View'}
                      </span>
                    </div>
                    {isActive && (
                      <div className="mt-3 space-y-3">
                        <p className="text-sm leading-relaxed text-muted-foreground">{wf.summary}</p>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          Click visual or sign in to continue <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Role Capabilities */}
        <section className="border-t bg-card/40 px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-8">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Designed for every role</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {area.roleCards.map((rc) => (
                <Link
                  key={rc.role}
                  to={`/signup?role=${rc.signupRole}`}
                  className="group flex flex-col justify-between rounded-2xl border bg-card p-6 transition-colors hover:border-primary/50"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>{rc.role}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{rc.summary}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-foreground group-hover:underline">
                    Join as {rc.role} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Explore Other Areas */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="mb-6 text-xl font-bold tracking-tight">Explore other Core Platform Areas</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {otherAreas.map((other) => (
              <Link
                key={other.slug}
                to={`/areas/${other.slug}`}
                className="group overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary/50"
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
                  <span className="text-sm font-semibold">{other.title}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
