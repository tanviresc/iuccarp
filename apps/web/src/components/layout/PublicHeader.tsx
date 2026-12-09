import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  GraduationCap,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import type { PortalAreaKey } from '@/features/home/homeImages';
import { useAutoHideNavbar } from '@/hooks/useAutoHideNavbar';
import { useTheme } from '@/lib/theme';

const NAV_AREAS: Array<{
  slug: PortalAreaKey;
  label: string;
  tagline: string;
  exploreLinks: Array<{ label: string; desc: string; to: string }>;
  actionLinks: Array<{ label: string; to: string }>;
}> = [
  {
    slug: 'capstone',
    label: 'Capstone',
    tagline: 'Archive past EWU capstones, verify originality, and track team supervision.',
    exploreLinks: [
      {
        label: 'Capstone Overview',
        desc: 'How EWU teams pitch, draft, and archive work',
        to: '/areas/capstone',
      },
      {
        label: 'Browse Capstone Archive',
        desc: 'Star projects, inspect limitations, and discuss',
        to: '/login',
      },
      {
        label: 'Pre-Proposal Idea Board',
        desc: 'Test ideas early with faculty feedback',
        to: '/login',
      },
    ],
    actionLinks: [
      { label: 'Explore Capstone Hub', to: '/areas/capstone' },
      { label: 'Sign in as Student', to: '/login' },
      { label: 'Create Student Account', to: '/signup?role=student' },
    ],
  },
  {
    slug: 'career',
    label: 'Career',
    tagline: 'Build a verified portfolio, answer screening questions, and land interviews.',
    exploreLinks: [
      {
        label: 'Career & Internships Overview',
        desc: 'Structured recruiter screening & portfolio reviews',
        to: '/areas/career',
      },
      {
        label: 'Open Jobs & Internships',
        desc: 'Career Office-approved roles for students',
        to: '/login',
      },
      {
        label: 'Hire EWU Talent',
        desc: 'Post roles with custom screening prompts',
        to: '/signup?role=employer',
      },
    ],
    actionLinks: [
      { label: 'Explore Career Area', to: '/areas/career' },
      { label: 'Student Portfolio Login', to: '/login' },
      { label: 'Employer Registration', to: '/signup?role=employer' },
    ],
  },
  {
    slug: 'alumni',
    label: 'Alumni',
    tagline: 'Connect with verified EWU graduates for mentorship, referrals, and meetups.',
    exploreLinks: [
      {
        label: 'Alumni Network Overview',
        desc: 'Field-level privacy directory & showcases',
        to: '/areas/alumni',
      },
      {
        label: '1-on-1 Mentorship Slots',
        desc: 'Book annual meetup sessions and career chats',
        to: '/login',
      },
      {
        label: 'Alumni Community Feed',
        desc: 'Read career stories and guidance from grads',
        to: '/login',
      },
    ],
    actionLinks: [
      { label: 'Explore Alumni Hub', to: '/areas/alumni' },
      { label: 'Alumni Sign In', to: '/login' },
      { label: 'Register as Alumni', to: '/signup?role=alumni' },
    ],
  },
  {
    slug: 'research',
    label: 'Research',
    tagline: 'Discover faculty PI labs, RA openings, and research continuation projects.',
    exploreLinks: [
      {
        label: 'Research & Labs Overview',
        desc: 'Faculty domain tags, publications & RA roles',
        to: '/areas/research',
      },
      {
        label: 'Faculty Expertise Directory',
        desc: 'Filter supervisors by AI, security, and systems',
        to: '/login',
      },
      {
        label: 'Research Assistant Openings',
        desc: 'Apply directly to PI-managed lab positions',
        to: '/login',
      },
    ],
    actionLinks: [
      { label: 'Explore Research Area', to: '/areas/research' },
      { label: 'Faculty / PI Sign In', to: '/login' },
      { label: 'Create Faculty Account', to: '/signup?role=faculty' },
    ],
  },
];

export function PublicHeader() {
  const { theme, toggleTheme } = useTheme();
  const { data } = useAuth();
  const location = useLocation();
  const headerRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [openSlug, setOpenSlug] = useState<PortalAreaKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<PortalAreaKey | null>('capstone');

  const {
    isVisible,
    isScrolled,
    handleMouseEnter: handleNavHoverIn,
    handleMouseLeave: handleNavHoverOut,
  } = useAutoHideNavbar(Boolean(openSlug || mobileOpen));

  const activeMenu = NAV_AREAS.find((a) => a.slug === openSlug) ?? null;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenSlug(null);
    }, 160);
  };

  const openAreaMenu = (slug: PortalAreaKey) => {
    clearCloseTimer();
    setOpenSlug(slug);
  };

  useEffect(() => {
    setOpenSlug(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenSlug(null);
        setMobileOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenSlug(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      clearCloseTimer();
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, []);

  return (
    <>
      <div className="h-16 shrink-0" aria-hidden="true" />

      {/* Top-edge hover reveal trigger zone */}
      {!isVisible && (
        <div
          aria-hidden="true"
          onMouseEnter={handleNavHoverIn}
          className="fixed inset-x-0 top-0 z-[60] h-6"
        />
      )}

      <motion.div
        initial={false}
        animate={{
          y: isVisible ? 0 : -110,
          opacity: isVisible ? 1 : 0,
        }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        onMouseEnter={handleNavHoverIn}
        onMouseLeave={() => {
          handleNavHoverOut();
          scheduleClose();
        }}
        className={`fixed inset-x-0 z-50 flex justify-center transition-[top,padding] duration-300 ease-in-out ${
          isScrolled ? 'top-4 px-4 sm:top-6 sm:px-6' : 'top-0 px-0'
        }`}
      >
        <header
          ref={headerRef}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
          className={`glass-nav-yellow relative w-full text-[#14151C] transition-all duration-300 ease-in-out ${
            isScrolled
              ? 'max-w-[1026px] rounded-2xl border border-black/15 px-3 py-1.5 shadow-2xl'
              : 'max-w-full border-b border-black/15 px-4 sm:px-6'
          }`}
        >
          <div
            className={`mx-auto flex items-center justify-between gap-4 transition-all duration-300 ${
              isScrolled ? 'h-12 max-w-[1026px]' : 'h-16 max-w-[1240px]'
            }`}
          >
            {/* Brand Logo Morphing Between Full Wordmark and Compact 40x40 Monogram */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <motion.span
                layout
                transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#000055] text-[#FACC15] shadow-sm"
              >
                <GraduationCap className="h-5 w-5" />
              </motion.span>
              <AnimatePresence initial={false}>
                {!isScrolled && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                    className="overflow-hidden whitespace-nowrap font-display text-lg font-bold tracking-tight text-[#000055]"
                  >
                    EWU IUCCARP
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>

            {/* Desktop Nav Triggers with Handshake Pill Transitions */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Platform areas">
              {NAV_AREAS.map((area) => {
                const isOpen = openSlug === area.slug;
                return (
                  <button
                    key={area.slug}
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="true"
                    data-state={isOpen ? 'open' : 'closed'}
                    onMouseEnter={() => openAreaMenu(area.slug)}
                    onFocus={() => openAreaMenu(area.slug)}
                    onClick={() => {
                      clearCloseTimer();
                      setOpenSlug((cur) => (cur === area.slug ? null : area.slug));
                    }}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                      isOpen
                        ? 'bg-black/15 text-[#000055]'
                        : 'text-[#14151C]/90 hover:bg-black/10 hover:text-[#000055]'
                    }`}
                  >
                    <span>{area.label}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="rounded-lg text-[#14151C] hover:bg-black/10 hover:text-[#000055]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>

              {data?.user ? (
                <Button
                  asChild
                  size="sm"
                  className="hidden rounded-xl bg-[#000055] px-5 font-semibold text-white hover:bg-[#101070] sm:inline-flex"
                >
                  <Link to="/app">Open Portal</Link>
                </Button>
              ) : (
                <div className="hidden items-center gap-2 sm:flex">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-[#14151C]/35 bg-transparent px-4 font-semibold text-[#14151C] hover:bg-black/10 hover:text-[#000055]"
                  >
                    <Link to="/login">Log in</Link>
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    className="rounded-xl bg-[#000055] px-5 font-semibold text-white hover:bg-[#101070]"
                  >
                    <Link to="/signup">Sign up</Link>
                  </Button>
                </div>
              )}

              <button
                type="button"
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#14151C] hover:bg-black/10 md:hidden"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* 3D Perspective Floating Handshake Mega-Menu */}
          <div className="navbar-perspective absolute left-0 right-0 top-full z-50 hidden px-2 pt-3 md:block">
            <AnimatePresence mode="wait">
              {activeMenu && (
                <motion.div
                  key={activeMenu.slug}
                  style={{ transformOrigin: 'top center' }}
                  initial={{ opacity: 0, rotateX: -30, scale: 0.9 }}
                  animate={{ opacity: 1, rotateX: 0, scale: 1 }}
                  exit={{ opacity: 0, rotateX: -10, scale: 0.95 }}
                  transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                  onMouseEnter={clearCloseTimer}
                  onMouseLeave={scheduleClose}
                  className="glass-dropdown mx-auto grid max-w-5xl grid-cols-12 gap-6 rounded-2xl border border-border p-6 text-card-foreground"
                >
                  {/* Left Clickable Promo Card */}
                  <Link
                    to={`/areas/${activeMenu.slug}`}
                    onClick={() => setOpenSlug(null)}
                    className="group col-span-4 overflow-hidden rounded-xl border border-white/10 bg-[#000055] text-white transition-all duration-200 hover:border-[#FACC15]/80"
                  >
                    <div className="relative h-32 overflow-hidden">
                      <AreaCoverImage
                        area={activeMenu.slug}
                        alt={activeMenu.label}
                        className="transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#000055] via-[#000055]/35 to-transparent" />
                    </div>
                    <div className="space-y-1.5 p-4">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">
                        {activeMenu.label} Hub
                      </span>
                      <p className="text-sm font-medium leading-snug text-white">
                        {activeMenu.tagline}
                      </p>
                      <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-indigo-200 transition-colors group-hover:text-[#FACC15]">
                        Explore area
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>

                  {/* Middle: Key Capabilities */}
                  <div className="col-span-5 space-y-2 border-r border-border/70 pr-4">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Inside {activeMenu.label}
                    </p>
                    <div className="space-y-1">
                      {activeMenu.exploreLinks.map((item) => (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={() => setOpenSlug(null)}
                          className="group block rounded-xl px-3 py-2.5 transition-colors hover:bg-accent"
                        >
                          <div className="flex items-center justify-between text-sm font-semibold text-foreground group-hover:text-primary">
                            <span>{item.label}</span>
                            <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.desc}</p>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Right: Quick Access */}
                  <div className="col-span-3 flex flex-col justify-between space-y-2">
                    <div className="space-y-1.5">
                      <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Quick Access
                      </p>
                      {activeMenu.actionLinks.map((act) => (
                        <Link
                          key={act.label}
                          to={act.to}
                          onClick={() => setOpenSlug(null)}
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-foreground/90 transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <span>{act.label}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                        </Link>
                      ))}
                    </div>

                    <Link
                      to="/signup"
                      onClick={() => setOpenSlug(null)}
                      className="inline-flex items-center justify-center rounded-xl bg-[#FACC15] px-4 py-2.5 text-xs font-bold text-[#000055] transition-colors hover:bg-[#eab308]"
                    >
                      Get Started Free →
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden border-t border-black/15 bg-[#FEF08A] text-[#14151C] md:hidden"
              >
                <div className="space-y-2 px-4 py-4">
                  {NAV_AREAS.map((area) => {
                    const expanded = mobileExpanded === area.slug;
                    return (
                      <div key={area.slug} className="rounded-xl border border-black/10 bg-white/75">
                        <button
                          type="button"
                          onClick={() => setMobileExpanded(expanded ? null : area.slug)}
                          className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[#000055]"
                        >
                          <span>{area.label}</span>
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                        {expanded && (
                          <div className="space-y-1 border-t border-black/10 px-4 py-2.5">
                            {area.exploreLinks.map((lnk) => (
                              <Link
                                key={lnk.label}
                                to={lnk.to}
                                onClick={() => setMobileOpen(false)}
                                className="block py-1.5 text-xs font-medium text-[#14151C] hover:underline"
                              >
                                {lnk.label} →
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex gap-2 pt-2">
                    {data?.user ? (
                      <Button
                        asChild
                        className="w-full rounded-xl bg-[#000055] font-semibold text-white hover:bg-[#101070]"
                      >
                        <Link to="/app" onClick={() => setMobileOpen(false)}>
                          Open Portal
                        </Link>
                      </Button>
                    ) : (
                      <>
                        <Button
                          asChild
                          variant="outline"
                          className="flex-1 rounded-xl border-[#14151C]/35 bg-white/80 font-semibold text-[#14151C]"
                        >
                          <Link to="/login" onClick={() => setMobileOpen(false)}>
                            Log in
                          </Link>
                        </Button>
                        <Button
                          asChild
                          className="flex-1 rounded-xl bg-[#000055] font-semibold text-white hover:bg-[#101070]"
                        >
                          <Link to="/signup" onClick={() => setMobileOpen(false)}>
                            Sign up
                          </Link>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </motion.div>
    </>
  );
}
