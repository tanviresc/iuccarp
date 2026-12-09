import { useQuery } from '@tanstack/react-query';
import {
  POSTING_TYPE_ENUM,
  WORK_MODE_ENUM,
  type CareerLookupsDto,
  type PostingDto,
} from '@iuccarp/shared';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  Compass,
  Mail,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FilterToolbar } from '@/components/ui/FilterToolbar';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch } from '@/lib/api';

export function JobBoardPage() {
  const { data: authData } = useAuth();
  const isStudent = authData?.user.role === 'student';

  const [q, setQ] = useState('');
  const [postingType, setPostingType] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [isPaid, setIsPaid] = useState('');
  const [skillId, setSkillId] = useState('');

  const lookupsQuery = useQuery({
    queryKey: ['career', 'lookups'],
    queryFn: () => apiFetch<CareerLookupsDto>('/api/v1/career/lookups'),
  });

  const queryParams = new URLSearchParams();
  if (q.trim()) queryParams.set('q', q.trim());
  if (postingType) queryParams.set('postingType', postingType);
  if (workMode) queryParams.set('workMode', workMode);
  if (isPaid) queryParams.set('isPaid', isPaid);
  if (skillId) queryParams.set('skillId', skillId);

  const postingsQuery = useQuery({
    queryKey: ['career', 'postings', queryParams.toString()],
    queryFn: () =>
      apiFetch<{ items: PostingDto[] }>(
        `/api/v1/career/postings${queryParams.toString() ? `?${queryParams.toString()}` : ''}`
      ),
  });

  const postings = postingsQuery.data?.items ?? [];
  const hasFilters = Boolean(q || postingType || workMode || isPaid || skillId);

  const resetFilters = () => {
    setQ('');
    setPostingType('');
    setWorkMode('');
    setIsPaid('');
    setSkillId('');
  };

  const selectCls =
    'h-10 rounded-full border border-input bg-card px-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <div className="space-y-6">
      <PageHero
        area="career"
        eyebrow="CAREER & INTERNSHIP BOARD"
        title="Jobs & Internships"
        subtitle="Career Office-approved internships and graduate roles tailored for East West University students. Review recruiter screening questions and apply with your portfolio."
        stats={[
          { label: 'Active Opportunities', value: String(postings.length) },
          {
            label: 'Internships',
            value: String(postings.filter((p) => p.postingType === 'internship').length),
          },
          {
            label: 'Paid Roles',
            value: String(postings.filter((p) => p.isPaid).length),
          },
        ]}
        actions={
          isStudent ? (
            <Link to="/app/career/applications">
              <Button className="rounded-full bg-white text-[#000055] hover:bg-indigo-50">
                My Applications
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          ) : undefined
        }
      />

      <FilterToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search roles, companies, or skills..."
        filters={
          <>
            <select
              aria-label="Opportunity Type"
              value={postingType}
              onChange={(e) => setPostingType(e.target.value)}
              className={selectCls}
            >
              <option value="">All types</option>
              {POSTING_TYPE_ENUM.map((t) => (
                <option key={t} value={t}>
                  {t === 'internship' ? 'Internship' : 'Full-time / Job'}
                </option>
              ))}
            </select>

            <select
              aria-label="Work Mode"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className={selectCls}
            >
              <option value="">Any mode</option>
              {WORK_MODE_ENUM.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Compensation"
              value={isPaid}
              onChange={(e) => setIsPaid(e.target.value)}
              className={selectCls}
            >
              <option value="">Paid &amp; Unpaid</option>
              <option value="true">Paid only</option>
              <option value="false">Unpaid only</option>
            </select>

            <select
              aria-label="Skill"
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className={selectCls}
            >
              <option value="">All skills</option>
              {(lookupsQuery.data?.skills ?? []).map((s) => (
                <option key={s.skillId} value={s.skillId}>
                  {s.name}
                </option>
              ))}
            </select>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="rounded-full"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </>
        }
      />

      {postingsQuery.isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="animate-pulse">
              <CardContent className="h-36 p-6" />
            </Card>
          ))}
        </div>
      ) : postings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Compass className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <h3 className="text-base font-semibold">No opportunities match your filters</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try widening your search keyword, work mode, or skill filter.
            </p>
            {hasFilters && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-4">
                Clear All Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {postings.map((p) => {
            const screeningCount = p.screeningQuestions?.length ?? 0;
            return (
              <Card key={p.postingId} className="transition-colors hover:border-primary/40">
                <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline" className="capitalize">
                        {p.postingType}
                      </Badge>
                      <Badge variant="secondary" className="capitalize">
                        {p.workMode}
                      </Badge>
                      <span>{p.isPaid ? 'Paid' : 'Unpaid'}</span>
                      {screeningCount > 0 && (
                        <span>
                          · {screeningCount} screening{' '}
                          {screeningCount === 1 ? 'question' : 'questions'}
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-xl">{p.title}</CardTitle>
                    <CardDescription className="text-sm">
                      {p.companyName} · {p.field}
                      {p.location ? ` · ${p.location}` : ''}
                    </CardDescription>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {p.hasApplied ? (
                      <Link to="/app/career/applications">
                        <Badge variant="secondary" className="px-3 py-1.5 text-xs">
                          Applied · View Status
                        </Badge>
                      </Link>
                    ) : isStudent ? (
                      <Link to={`/app/career/jobs/${p.postingId}/apply`}>
                        <Button className="rounded-full px-5">
                          Review &amp; Apply
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      </Link>
                    ) : (
                      <Badge variant="outline">Approved Listing</Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-sm">
                  <p className="line-clamp-3 leading-relaxed text-muted-foreground">
                    {p.description}
                  </p>

                  {p.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {p.skills.slice(0, 5).map((s) => (
                        <Badge key={s.skillId} variant="secondary" className="text-xs font-normal">
                          {s.name}
                        </Badge>
                      ))}
                      {p.skills.length > 5 && (
                        <span className="self-center text-xs text-muted-foreground">
                          +{p.skills.length - 5} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    {p.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" />
                        {p.location}
                      </span>
                    )}
                    {p.duration && (
                      <span className="inline-flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5" />
                        {p.duration}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      Deadline: {new Date(p.deadlineAt).toLocaleDateString()}
                    </span>
                    {p.directContactEmail && (
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        <Mail className="h-3.5 w-3.5 text-primary" />
                        Direct outreach: {p.directContactEmail}
                      </span>
                    )}
                  </div>

                  {p.eligibility && (
                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Eligibility:</strong> {p.eligibility}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
