import { motion } from 'framer-motion';
import { GraduationCap, Moon, Sun } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme';

const AUTH_IMAGE_CANDIDATES = [
  '/images/auth-connections-research.jpg',
  '/images/auth-connections-research.png',
  '/images/auth-connections-research.webp',
];

export function AuthSplitLayout({
  children,
}: {
  headline?: string;
  subcopy?: string;
  children: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const [imgIdx, setImgIdx] = useState(0);
  const currentSrc = AUTH_IMAGE_CANDIDATES[imgIdx];

  return (
    <div className="grid min-h-screen w-full bg-gradient-to-br from-[#FFFDF2] via-[#FEFCE8] to-[#F0F9FF] dark:bg-none dark:bg-background lg:grid-cols-2">
      {/* Left 50%: Pure Full-Bleed Connections & Research Visual */}
      <div className="relative hidden min-h-screen overflow-hidden bg-[#000055] lg:block">
        {currentSrc && (
          <img
            src={currentSrc}
            alt="University researchers collaborating in a connected innovation lab"
            onError={() => setImgIdx((idx) => idx + 1)}
            className="h-full w-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/25"
        />
        <Link
          to="/"
          className="absolute left-7 top-7 z-10 inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-[#000055]/65 px-3.5 py-2 text-white backdrop-blur-md transition-colors hover:border-[#FACC15]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FACC15] text-[#000055]">
            <GraduationCap className="h-4 w-4" />
          </span>
          <span className="font-display text-sm font-bold tracking-tight">EWU IUCCARP</span>
        </Link>
      </div>

      {/* Right 50%: Only the Focused Auth Form */}
      <div className="relative flex min-h-screen flex-col items-center justify-center px-6 py-10">
        <div className="absolute left-6 top-6 flex items-center lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#000055] text-[#FACC15]">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-bold tracking-tight">EWU IUCCARP</span>
          </Link>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute right-6 top-6 rounded-full"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <motion.main
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          className="glass-surface w-full max-w-md rounded-3xl border border-border p-7 sm:p-8"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
