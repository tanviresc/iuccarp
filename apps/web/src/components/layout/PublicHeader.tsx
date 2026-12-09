import { ArrowRight, GraduationCap, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import type { PortalAreaKey } from '@/features/home/homeImages';
import { useTheme } from '@/lib/theme';

const NAV_AREAS: Array<{
  slug: PortalAreaKey;
  label: string;
  tagline: string;
  links: Array<{ label: string; to: string }>;
}> = [
  {
    slug: 'capstone',
    label: 'Capstone',
    tagline: 'Archive, faculty topics, idea board, proposals, and supervision.',
    links: [
      { label: 'Explore Capstone Hub', to: '/areas/capstone' },
      { label: 'Browse Capstone Archive', to: '/login' },
      { label: 'Submit Proposal', to: '/signup' },
    ],
  },
  {
    slug: 'career',
    label: 'Career',
    tagline: 'Digital portfolios, CVs, internships, jobs, and structured applications.',
    links: [
      { label: 'Explore Career & Internships', to: '/areas/career' },
      { label: 'Student Job Board', to: '/login' },
      { label: 'Hire EWU Talent (Employers)', to: '/signup' },
    ],
  },
  {
    slug: 'alumni',
    label: 'Alumni',
    tagline: 'Verified alumni directory, 1-on-1 mentorship, showcases, and meetups.',
    links: [
      { label: 'Explore Alumni Network', to: '/areas/alumni' },
      { label: 'Find a Mentor', to: '/login' },
      { label: 'Join as Alumni', to: '/signup' },
    ],
  },
  {
    slug: 'research',
    label: 'Research',
    tagline: 'Faculty research expertise, PI labs, RA openings, and continuations.',
    links: [
      { label: 'Explore Research & Labs', to: '/areas/research' },
      { label: 'Apply for RA Openings', to: '/login' },
      { label: 'Faculty PI Sign-up', to: '/signup' },
    ],
  },
];

export function PublicHeader() {
  const { theme, toggleTheme } = useTheme();
  const { data } = useAuth();
  const [openSlug, setOpenSlug] = useState<PortalAreaKey | null>(null);

  const activeMenu = NAV_AREAS.find((a) => a.slug === openSlug) ?? null;

  return (
    <header
      className="sticky top-0 z-50 border-b border-white/10 bg-[#000055]/95 text-white backdrop-blur-md"
      onMouseLeave={() => setOpenSlug(null)}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#000055]">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="text-lg font-extrabold italic tracking-tight text-white">
            EWU IUCCARP
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Platform areas">
          {NAV_AREAS.map((area) => (
            <Link
              key={area.slug}
              to={`/areas/${area.slug}`}
              onMouseEnter={() => setOpenSlug(area.slug)}
              onFocus={() => setOpenSlug(area.slug)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                openSlug === area.slug
                  ? 'bg-white/15 text-white'
                  : 'text-indigo-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              {area.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="text-indigo-100 hover:bg-white/10 hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {data?.user ? (
            <Button
              asChild
              size="sm"
              className="rounded-lg bg-white px-4 font-semibold text-[#000055] hover:bg-indigo-100"
            >
              <Link to="/app">Open Portal</Link>
            </Button>
          ) : (
            <>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-lg border-white/35 bg-transparent px-4 font-medium text-white hover:bg-white/10 hover:text-white"
              >
                <Link to="/login">Log in</Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="rounded-lg bg-white px-4 font-semibold text-[#000055] hover:bg-indigo-100"
              >
                <Link to="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Floating Handshake-style Mega Menu */}
      {activeMenu && (
        <div className="hidden border-t border-white/10 bg-[#070826]/98 px-6 py-6 shadow-2xl md:block">
          <div className="mx-auto grid max-w-5xl grid-cols-12 gap-6 rounded-2xl border border-white/10 bg-[#0D0E2B] p-5">
            <Link
              to={`/areas/${activeMenu.slug}`}
              onClick={() => setOpenSlug(null)}
              className="group col-span-5 overflow-hidden rounded-xl border border-white/10 bg-[#000055] transition-colors hover:border-white/35"
            >
              <div className="relative h-32 overflow-hidden">
                <AreaCoverImage
                  area={activeMenu.slug}
                  alt={activeMenu.label}
                  className="transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#000055] via-[#000055]/40 to-transparent" />
              </div>
              <div className="space-y-1.5 p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                  Core Area
                </span>
                <p className="text-sm font-medium text-white">{activeMenu.tagline}</p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-200 group-hover:text-white">
                  Explore {activeMenu.label} <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>

            <div className="col-span-7 flex flex-col justify-center space-y-2 pl-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300/80">
                Get Started in {activeMenu.label}
              </p>
              {activeMenu.links.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setOpenSlug(null)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4 text-indigo-300" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
