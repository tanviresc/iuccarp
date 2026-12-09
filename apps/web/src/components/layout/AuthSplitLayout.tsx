import { motion } from 'framer-motion';
import { GraduationCap, Moon, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme';

export function AuthSplitLayout({
  children,
}: {
  headline?: string;
  subcopy?: string;
  children: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#FEF9C3]/75 via-[#F0F9FF] to-[#F5F3FF] px-4 py-14 dark:from-[#10121C] dark:via-[#000055] dark:to-[#0D2137]">
      {/* Drifting Ambient Glow Orbs Behind the Frosted Glass Card */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-55 blur-3xl dark:opacity-35"
        style={{ background: 'radial-gradient(circle, rgba(250,204,21,0.55) 0%, transparent 70%)' }}
        animate={{ x: [0, 32, -16, 0], y: [0, 24, 36, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-[28rem] w-[28rem] rounded-full opacity-45 blur-3xl dark:opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.5) 0%, transparent 70%)' }}
        animate={{ x: [0, -28, 18, 0], y: [0, -24, 16, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 blur-3xl dark:opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.45) 0%, transparent 70%)' }}
        animate={{ scale: [1, 1.1, 0.94, 1] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Minimal Corner Navigation & Theme Controls */}
      <Link
        to="/"
        className="fixed left-5 top-5 z-20 inline-flex items-center gap-2 rounded-full border border-[#FACC15]/45 bg-white/75 px-3.5 py-2 text-foreground shadow-sm backdrop-blur-xl transition-colors hover:border-[#FACC15] dark:bg-[#141724]/70 dark:text-white sm:left-7 sm:top-7"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#000055] text-[#FACC15]">
          <GraduationCap className="h-4 w-4" />
        </span>
        <span className="font-display text-sm font-bold tracking-tight">EWU IUCCARP</span>
      </Link>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed right-5 top-5 z-20 rounded-full border border-[#FACC15]/45 bg-white/75 backdrop-blur-xl hover:border-[#FACC15] dark:bg-[#141724]/70 sm:right-7 sm:top-7"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>

      {/* Centered Frosted Glassmorphism Auth Form Container */}
      <motion.main
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-white/70 bg-white/70 p-7 shadow-[0_24px_64px_rgba(0,0,85,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl dark:border-[#FACC15]/25 dark:bg-[#141724]/65 dark:shadow-[0_24px_64px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-9"
      >
        {children}
      </motion.main>
    </div>
  );
}
