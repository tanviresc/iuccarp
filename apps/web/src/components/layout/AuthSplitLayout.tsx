import { ArrowRight, GraduationCap, Moon, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import { Button } from '@/components/ui/button';
import { AREA_CATALOG } from '@/features/home/areaCatalog';
import { useTheme } from '@/lib/theme';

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
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Left Instagram-style Visual Showcase Panel (#000055) */}
      <aside className="brand-navy-hero relative hidden flex-col justify-between border-r border-white/10 p-10 text-white lg:flex">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#000055]">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-lg font-extrabold italic tracking-tight text-white">
              EWU IUCCARP
            </span>
          </Link>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
            East West University
          </span>
        </div>

        <div className="my-auto space-y-8 py-8">
          <div className="max-w-lg space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight leading-tight text-white xl:text-4xl">
              {headline}
            </h2>
            <p className="text-sm leading-relaxed text-indigo-100/80 xl:text-base">{subcopy}</p>
          </div>

          {/* 4 Clickable Area Preview Cards (never decorative/non-clickable) */}
          <div className="grid grid-cols-2 gap-4">
            {AREA_CATALOG.map((area) => (
              <Link
                key={area.slug}
                to={`/areas/${area.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#000055]/60 transition-colors hover:border-white/45"
              >
                <div className="relative h-28 overflow-hidden">
                  <AreaCoverImage
                    area={area.slug}
                    alt={area.title}
                    className="transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/95 via-[#000055]/35 to-transparent" />
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="truncate text-xs font-semibold text-white">{area.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-indigo-200 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-indigo-200/75">
          <span>Verified @std.ewubd.edu, Faculty, Alumni &amp; Employers</span>
          <Link to="/areas/capstone" className="font-medium text-white hover:underline">
            Explore Platform Areas →
          </Link>
        </div>
      </aside>

      {/* Right Focused Form Column */}
      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between border-b px-4 sm:px-8 lg:border-b-0">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#000055] text-white">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="text-base font-extrabold italic tracking-tight">EWU IUCCARP</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/">Back to home</Link>
            </Button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
