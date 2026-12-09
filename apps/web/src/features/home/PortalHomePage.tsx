import { useQuery } from '@tanstack/react-query';
import {
  FEED_CATEGORIES,
  type FeedCategory,
  type FeedItemDto,
  type FeedResponseDto,
  type UserRole,
} from '@iuccarp/shared';
import {
  ArrowRight,
  CalendarClock,
  Compass,
  FolderArchive,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHero } from '@/components/ui/PageHero';
import { StarButton } from '@/components/ui/StarCommentBar';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

const CATEGORY_LABELS: Record<FeedCategory, string> = {
  all: 'All Updates',
  capstone: 'Capstone',
  career: 'Careers & Internships',
  alumni: 'Alumni & Mentors',
  research: 'Research Labs',
  admin: 'Operations',
};

const ROLE_CATEGORIES: Record<UserRole, FeedCategory[]> = {
  student: ['all', 'capstone', 'career', 'alumni', 'research'],
  faculty: ['all', 'capstone', 'research', 'career'],
  alumni: ['all', 'alumni', 'career'],
  employer: ['all', 'career'],
  admin: [...FEED_CATEGORIES],
  maintenance: ['all', 'admin'],
};

const ROLE_QUICK_ACTIONS: Record<UserRole, Array<{ label: string; to: string }>> = {
  student: [
    { label: 'Browse Job Board', to: '/app/career/jobs' },
    { label: 'Check Originality & Archive', to: '/app/capstone/archive' },
    { label: 'Find an Alumni Mentor', to: '/app/alumni/mentorship' },
  ],
  faculty: [
    { label: 'Review Proposals & Supervision', to: '/app/capstone/supervision' },
    { label: 'Post Research Openings', to: '/app/research/openings' },
    { label: 'Explore Capstone Archive', to: '/app/capstone/archive' },
  ],
  alumni: [
    { label: 'Review Mentorship Requests', to: '/app/alumni/mentorship' },
    { label: 'Host Meetup or Talk', to: '/app/alumni/meetups' },
    { label: 'Edit Alumni Profile', to: '/app/alumni/profile' },
  ],
  employer: [
    { label: 'Manage Postings & Applicants', to: '/app/career/employer' },
    { label: 'Update Organization Profile', to: '/app/profile' },
  ],
  admin: [
    { label: 'Open Approval Queue', to: '/app/admin/approvals' },
    { label: 'View Platform Analytics', to: '/app/admin/analytics' },
    { label: 'Manage Capstone Archive', to: '/app/capstone/archive' },
  ],
  maintenance: [
    { label: 'System Health & Lookups', to: '/app/maintenance' },
    { label: 'Inspect Audit Logs', to: '/app/admin/audit-logs' },
  ],
};

function getHeroAreaForRole(role: UserRole) {
  if (role === 'employer') return 'career' as const;
  if (role === 'alumni') return 'alumni' as const;
  if (role === 'faculty') return 'research' as const;
  return 'capstone' as const;
}

export function PortalHomePage() {
  const { data } = useAuth();
  const user = data?.user;
  const role: UserRole = user?.role ?? 'student';
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [searchDraft, setSearchDraft] = useState(initialQuery);
  const [category, setCategory] = useState<FeedCategory>('all');

  const activeQuery = searchParams.get('q') ?? '';

  const feedQuery = useQuery({
    queryKey: ['feed', category, activeQuery],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (category !== 'all') qs.set('category', category);
      if (activeQuery.trim()) qs.set('q', activeQuery.trim());
      return apiFetch<FeedResponseDto>(`/api/v1/feed?${qs.toString()}`);
    },
    enabled: Boolean(user),
  });

  const allowedCategories = ROLE_CATEGORIES[role] ?? ['all'];
  const quickActions = ROLE_QUICK_ACTIONS[role] ?? [];
  const items = feedQuery.data?.items ?? [];
  const deadlines = feedQuery.data?.deadlines ?? [];

  const heroStats = useMemo(() => {
    const raw = feedQuery.data?.quickStats ?? [];
    return raw.slice(0, 4).map((s) => ({
      label: s.label,
      value: s.value,
      to: s.to,
    }));
  }, [feedQuery.data?.quickStats]);

  const applySearch = (next: string) => {
    setSearchDraft(next);
    const params = new URLSearchParams(searchParams);
    if (next.trim()) {
      params.set('q', next.trim());
    } else {
      params.delete('q');
    }
    setSearchParams(params, { replace: true });
  };

  if (!user) return null;

  return (
    <div className="space-y-8">
      <PageHero
        area={getHeroAreaForRole(role)}
        eyebrow={`${role.toUpperCase()} FEED · EAST WEST UNIVERSITY`}
        title={feedQuery.data?.greeting ?? `Welcome back, ${user.fullName}`}
        subtitle={
          feedQuery.data?.statusLine ??
          'Track live activity across capstone supervision, internships, alumni mentorship, and research labs.'
        }
        stats={heroStats}
        actions={quickActions.slice(0, 2).map((act, idx) => (
          <Link key={act.to} to={act.to}>
            <Button
              variant={idx === 0 ? 'default' : 'outline'}
              className={
                idx === 0
                  ? 'rounded-full bg-[#FACC15] font-bold text-[#000055] hover:bg-[#eab308]'
                  : 'rounded-full border-[#FACC15]/45 bg-[#FACC15]/10 text-white hover:bg-[#FACC15]/20 hover:text-[#FACC15]'
              }
            >
              {act.label}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        ))}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold tracking-tight">System Activity Feed</h2>
                <p className="text-sm text-muted-foreground">
                  Tailored updates and next actions from the IUCCARP modules relevant to you.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchDraft}
                  onChange={(e) => applySearch(e.target.value)}
                  placeholder="Filter feed updates..."
                  className="h-10 rounded-full bg-card pl-10 pr-8 text-sm"
                />
                {searchDraft && (
                  <button
                    type="button"
                    onClick={() => applySearch('')}
                    aria-label="Clear feed search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allowedCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                    )}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          {feedQuery.isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <Card key={n} className="animate-pulse">
                  <CardContent className="h-32 p-6" />
                </Card>
              ))}
            </div>
          ) : feedQuery.isError ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-destructive">
                Unable to load your activity feed right now. Refresh or use the navigation menu on the left.
              </CardContent>
            </Card>
          ) : items.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <Compass className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                <h3 className="text-base font-semibold">No updates match this filter</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try clearing your search or switching back to All Updates.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  {category !== 'all' && (
                    <Button variant="outline" size="sm" onClick={() => setCategory('all')}>
                      Show All Updates
                    </Button>
                  )}
                  {activeQuery && (
                    <Button variant="outline" size="sm" onClick={() => applySearch('')}>
                      Clear Search
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <FeedItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <div className="lg:sticky lg:top-20 space-y-5">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CalendarClock className="h-4 w-4 text-primary" />
                  <span>Upcoming Deadlines</span>
                </div>
                {deadlines.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No immediate deadlines on your calendar right now.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {deadlines.map((dl) => (
                      <Link
                        key={dl.id}
                        to={dl.to}
                        className="block rounded-xl border border-border/80 bg-background/50 p-3.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="capitalize">{dl.category}</span>
                          <span>{new Date(dl.dueAt).toLocaleDateString()}</span>
                        </div>
                        <p className="mt-1 text-sm font-medium leading-snug text-foreground">
                          {dl.title}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Quick Actions</span>
                </div>
                <div className="mt-4 space-y-2">
                  {quickActions.map((act) => (
                    <Link
                      key={act.to}
                      to={act.to}
                      className="flex items-center justify-between rounded-xl border border-border/70 px-3.5 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-accent/50"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FolderArchive className="h-4 w-4 text-primary" />
                  <span>Explore Areas</span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Review guides and workflows across all four IUCCARP domains.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(['capstone', 'career', 'alumni', 'research'] as const).map((area) => (
                    <Link
                      key={area}
                      to={`/areas/${area}`}
                      className="rounded-full border border-border px-3 py-1 text-xs font-medium capitalize text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                    >
                      {area}
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>
    </div>
  );
}

function FeedItemCard({ item }: { item: FeedItemDto }) {
  const metaLine = item.metadata.filter(Boolean).join(' · ');

  return (
    <Card className="transition-colors hover:border-primary/40">
      <CardContent className="space-y-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className="capitalize">
              {item.category}
            </Badge>
            {item.badge && <Badge variant="secondary">{item.badge}</Badge>}
            <span>{new Date(item.createdAt).toLocaleDateString()}</span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">{item.subtitle}</span>
        </div>

        <div>
          <Link
            to={item.actionTo}
            className="text-lg font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
          >
            {item.title}
          </Link>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {item.summary}
          </p>
        </div>

        {metaLine && (
          <p className="text-xs text-muted-foreground">{metaLine}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {item.archiveId !== undefined && (
              <>
                <StarButton
                  archiveId={item.archiveId}
                  starCount={item.starCount ?? 0}
                  starredByMe={Boolean(item.starredByMe)}
                />
                <Link
                  to={`/app/capstone/archive?open=${item.archiveId}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Comments · {item.commentCount ?? 0}</span>
                </Link>
              </>
            )}
          </div>

          <Link to={item.actionTo}>
            <Button size="sm" variant="ghost" className="rounded-full font-semibold text-primary">
              {item.actionLabel}
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
