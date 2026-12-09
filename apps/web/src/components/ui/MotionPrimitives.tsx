import { motion, type HTMLMotionProps } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const HANDSHAKE_EASE = [0.4, 0, 0.2, 1] as const;

export function AmbientHeroCanvas({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden bg-gradient-to-br from-[#10121C] via-[#000055] to-[#0D2137] text-white',
        className
      )}
    >
      {/* Animated drifting radial glows inspired by Handshake whats-next-gradient-drift */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(250,204,21,0.5) 0%, transparent 70%)' }}
        animate={{
          x: [0, 36, -18, 0],
          y: [0, 24, 42, 0],
          scale: [1, 1.08, 0.96, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/4 h-[28rem] w-[28rem] rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.5) 0%, transparent 70%)' }}
        animate={{
          x: [0, -32, 18, 0],
          y: [0, -28, 22, 0],
          scale: [1, 0.94, 1.06, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/3 h-80 w-80 rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.55) 0%, transparent 70%)' }}
        animate={{
          x: [0, 28, -24, 0],
          y: [0, -18, 12, 0],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[#000055]/20 to-[#101219]/85"
      />

      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export function RevealSection({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: HANDSHAKE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function RevealStagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.08,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.4, ease: HANDSHAKE_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HoverLiftCard({
  children,
  className,
  ...props
}: HTMLMotionProps<'div'> & { children: ReactNode }) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25, ease: HANDSHAKE_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function useTypewriterPlaceholder(phrases: string[], speedMs = 55, pauseMs = 1800) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!phrases.length) return;
    const current = phrases[phraseIdx % phrases.length] ?? '';

    const timer = window.setTimeout(
      () => {
        if (!deleting) {
          if (charIdx < current.length) {
            setCharIdx((c) => c + 1);
          } else {
            setDeleting(true);
          }
        } else if (charIdx > 0) {
          setCharIdx((c) => c - 1);
        } else {
          setDeleting(false);
          setPhraseIdx((idx) => (idx + 1) % phrases.length);
        }
      },
      !deleting && charIdx === current.length ? pauseMs : deleting ? speedMs * 0.5 : speedMs
    );

    return () => window.clearTimeout(timer);
  }, [charIdx, deleting, pauseMs, phraseIdx, phrases, speedMs]);

  const current = phrases[phraseIdx % phrases.length] ?? '';
  return current.slice(0, charIdx) || phrases[0] || '';
}
