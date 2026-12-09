import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AreaCoverImage } from '@/components/ui/AreaCoverImage';
import type { PortalAreaKey } from '@/features/home/homeImages';
import { cn } from '@/lib/utils';

export interface HeroStat {
  label: string;
  value: string;
  to?: string;
}

export function PageHero({
  area,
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
    <section
      className={cn(
        'brand-navy-hero relative mb-8 overflow-hidden rounded-3xl border border-white/10 p-6 text-white sm:p-10',
        className
      )}
    >
      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-indigo-100">
            {eyebrow}
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-indigo-100/80 sm:text-base">{subtitle}</p>
          {actions && <div className="flex flex-wrap items-center gap-3 pt-2">{actions}</div>}
        </div>

        {area && (
          <Link
            to={`/areas/${area}`}
            className="group relative hidden h-36 w-60 shrink-0 overflow-hidden rounded-2xl border border-white/15 transition-colors hover:border-white/40 lg:block"
            title={`Explore ${area} overview`}
          >
            <AreaCoverImage
              area={area}
              alt={`${area} area cover`}
              className="transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#000055]/85 via-transparent to-transparent" />
            <span className="absolute bottom-2.5 left-3 text-xs font-medium text-white/90 group-hover:text-white">
              About this area →
            </span>
          </Link>
        )}
      </div>

      {stats && stats.length > 0 && (
        <div className="relative z-10 mt-8 grid grid-cols-2 gap-6 border-t border-white/10 pt-6 sm:grid-cols-4">
          {stats.map((st) => {
            const inner = (
              <div>
                <div className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {st.value}
                </div>
                <div className="mt-0.5 text-xs text-indigo-200/75">{st.label}</div>
              </div>
            );
            return st.to ? (
              <Link
                key={st.label}
                to={st.to}
                className="group rounded-xl transition-opacity hover:opacity-85"
              >
                {inner}
              </Link>
            ) : (
              <div key={st.label}>{inner}</div>
            );
          })}
        </div>
      )}
    </section>
  );
}
