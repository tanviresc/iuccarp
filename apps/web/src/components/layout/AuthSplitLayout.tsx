import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, GraduationCap, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { AmbientHeroCanvas } from '@/components/ui/MotionPrimitives';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme';

const COLLAGE_CARDS = [
  {
    area: 'capstone' as const,
    label: 'Capstone Archive',
    to: '/areas/capstone',
    className: '-rotate-3 translate-y-2 z-10',
  },
  {
    area: 'career' as const,
    label: 'Career & Screening',
    to: '/areas/career',
    className: 'rotate-2 -translate-y-1 z-20',
  },
  {
    area: 'alumni' as const,
    label: 'Alumni Mentorship',
    to: '/areas/alumni',
    className: '-rotate-1 z-30',
  },
];

export function AuthSplitLayout({
  headline = 'One verified EWU network for projects, careers, mentors, and research.',
  subcopy = 'Sign in or register to unlock your role-specific campus feed, structured job applications, and capstone archives.',
  children,
}: {
  headline?: string;
  subcopy?: string;
  children: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-dvh w-full overflow-x-hidden bg-background lg:h-dvh lg:overflow-hidden lg:grid-cols-2">
      {/* Standalone Left Visual Story Column — Instagram-style showcase */}
      <AmbientHeroCanvas className="hidden h-full border-r border-white/10 lg:block">
        <div className="grid h-full grid-rows-[40px_1fr_36px] px-8 py-6 xl:px-12 xl:py-7">
          <div className="flex h-10 items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FACC15] text-[#000055] shadow-md">
                <GraduationCap className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                EWU IUCCARP
              </span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-indigo-100">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
              Verified Campus Auth
            </span>
          </div>

          {/* Visual Editorial Story + Instagram-style Angled Clickable Stack */}
          <div className="flex min-h-0 items-center justify-center">
            <div className="w-full max-w-xl space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
                className="max-w-lg space-y-2.5"
              >
                <h2 className="font-display text-3xl font-bold tracking-tight leading-[1.08] text-white xl:text-4xl">
                  {headline}
                </h2>
                <p className="text-sm leading-relaxed text-indigo-100/80 xl:text-base">{subcopy}</p>
              </motion.div>

              <div className="grid grid-cols-3 gap-4 pt-1">
                {COLLAGE_CARDS.map((card, i) => (
                  <motion.div
                    key={card.area}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.1 + i * 0.08, ease: [0.4, 0, 0.2, 1] }}
                    whileHover={{ y: -8, rotate: 0, scale: 1.03 }}
                    className={card.className}
                  >
                    <Link
                      to={card.to}
                      className="group block overflow-hidden rounded-2xl border border-white/15 bg-[#0D0E2B] shadow-2xl transition-colors hover:border-white/35"
                    >
                      <div className="relative h-32 overflow-hidden xl:h-36">
                        <AreaCoverImage
                          area={card.area}
                          alt={card.label}
                          className="transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#000055] via-[#000055]/30 to-transparent" />
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5">
                        <span className="truncate text-xs font-semibold text-white">{card.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#FACC15] transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center border-t border-white/10 pt-3 text-xs text-indigo-200/75">
            <span>East West University · @std.ewubd.edu &amp; @ewubd.edu</span>
          </div>
        </div>
      </AmbientHeroCanvas>

      {/* Full-Height Focused Auth Form Column (Single back-to-home link) */}
      <div className="grid min-h-dvh grid-rows-[40px_1fr_36px] bg-gradient-to-br from-[#FFFDF2] via-[#FEFCE8] to-[#F0F9FF] px-6 py-6 dark:bg-none dark:bg-background lg:h-full lg:min-h-0 lg:px-12 xl:py-7">
        <div className="flex h-10 items-center justify-between">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#000055] text-[#FACC15]">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold tracking-tight">EWU IUCCARP</span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="rounded-full text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Link to="/">
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Home
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-full"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 items-center justify-center py-4">
          <motion.main
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="glass-surface mx-auto max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-border p-6 sm:p-7"
          >
            {children}
          </motion.main>
        </div>

        <p className="flex items-center justify-center border-t border-border/60 pt-3 text-center text-xs text-muted-foreground lg:justify-start lg:text-left">
          Protected by session lockouts, encrypted mobile numbers, and role-based verification.
        </p>
      </div>
    </div>
  );
}
