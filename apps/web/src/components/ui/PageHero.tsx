import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AmbientHeroCanvas } from '@/components/ui/MotionPrimitives';
import type { PortalAreaKey } from '@/features/home/homeImages';
import { cn } from '@/lib/utils';

export interface HeroStat {
  label: string;
  value: string;
  to?: string;
}

export function PageHero({
  eyebrow,
  title,
  subtitle,
  stats,
  actions,
  className,
}: {
  area?: PortalAreaKey;
  eyebrow: string;
  title: string;
  subtitle: string;
  stats?: HeroStat[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className="mb-8 space-y-5">
      <AmbientHeroCanvas
        className={cn(
          'rounded-3xl border border-[#FACC15]/25 px-6 py-10 sm:px-10 sm:py-12',
          className
        )}
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="max-w-2xl space-y-3"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">{eyebrow}</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-white/80 sm:text-base">{subtitle}</p>
          </motion.div>

          {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </AmbientHeroCanvas>

      {stats && stats.length > 0 && (
        <div className="grid grid-cols-2 gap-4 px-1 sm:grid-cols-4">
          {stats.map((st) => {
            const inner = (
              <div className="rounded-2xl border border-border bg-card px-5 py-4 transition-colors hover:border-[#FACC15]/60">
                <div className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {st.value}
                </div>
                <div className="mt-0.5 text-xs font-medium text-muted-foreground">{st.label}</div>
              </div>
            );
            return st.to ? (
              <Link key={st.label} to={st.to} className="block">
                {inner}
              </Link>
            ) : (
              <div key={st.label}>{inner}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}
