import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CareerLookupsDto, PostingDto, PostingType, WorkMode } from '@iuccarp/shared';
import { Briefcase, Calendar, Mail, MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

export function JobBoardPage() {
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [postingType, setPostingType] = useState<'' | PostingType>('');
  const [field, setField] = useState('');
  const [skillId, setSkillId] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState<'' | WorkMode>('');
  const [duration, setDuration] = useState('');
  const [isPaid, setIsPaid] = useState<'' | 'true' | 'false'>('');
  const [deadlineBefore, setDeadlineBefore] = useState('');

  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['career', 'lookups'],
    queryFn: () => apiFetch<CareerLookupsDto>('/api/v1/career/lookups'),
  });

  const postingsQuery = useQuery({
    queryKey: [
      'career',
      'postings',
      q,
      postingType,
      field,
      skillId,
      company,
      location,
      workMode,
      duration,
      isPaid,
      deadlineBefore,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (postingType) params.set('postingType', postingType);
      if (field.trim()) params.set('field', field.trim());
      if (skillId) params.set('skillId', skillId);
      if (company.trim()) params.set('company', company.trim());
      if (location.trim()) params.set('location', location.trim());
      if (workMode) params.set('workMode', workMode);
      if (duration.trim()) params.set('duration', duration.trim());
      if (isPaid) params.set('isPaid', isPaid);
      if (deadlineBefore) params.set('deadlineBefore', new Date(deadlineBefore).toISOString());
      const qs = params.toString();
      return apiFetch<{ items: PostingDto[] }>(`/api/v1/career/postings${qs ? `?${qs}` : ''}`);
    },
  });

  const applyMutation = useMutation({
    mutationFn: (postingId: number) =>
      apiFetch(`/api/v1/career/postings/${postingId}/apply`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({
        kind: 'ok',
        text: 'Application submitted with your digital portfolio & CV!',
      });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings'] });
      void queryClient.invalidateQueries({ queryKey: ['career', 'applications', 'me'] });
    },
    onError: (err) => {
      setBanner({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to submit application',
      });
    },
  });

  const items = postingsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Verified Jobs & Internships</h1>
          <p className="text-sm text-muted-foreground">
            All listings are approved by the Career Office. Expired listings close automatically at server deadline.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/career/portfolio">Edit Portfolio & CV</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/app/career/applications">My Applications</Link>
          </Button>
        </div>
      </div>

      {banner && (
        <div
          className={
            banner.kind === 'ok'
              ? 'rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300'
              : 'rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'
          }
        >
          {banner.text}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4" />
            Search & Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="filter-q">Keyword</Label>
            <Input
              id="filter-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Title, skill, summary..."
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-type">Type</Label>
            <select
              id="filter-type"
              value={postingType}
              onChange={(e) => setPostingType(e.target.value as '' | PostingType)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Types</option>
              <option value="internship">Internship</option>
              <option value="job">Job</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-field">Field</Label>
            <Input
              id="filter-field"
              value={field}
              onChange={(e) => setField(e.target.value)}
              placeholder="e.g. Software Engineering"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-skill">Skill</Label>
            <select
              id="filter-skill"
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Any Skill</option>
              {(lookupsQuery.data?.skills ?? []).map((s) => (
                <option key={s.skillId} value={s.skillId}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-company">Company</Label>
            <Input
              id="filter-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Organization name"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-location">Location</Label>
            <Input
              id="filter-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Dhaka, Remote..."
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-mode">Work Mode</Label>
            <select
              id="filter-mode"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as '' | WorkMode)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Any Mode</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-duration">Duration</Label>
            <Input
              id="filter-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 3 months"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-paid">Compensation</Label>
            <select
              id="filter-paid"
              value={isPaid}
              onChange={(e) => setIsPaid(e.target.value as '' | 'true' | 'false')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Paid & Unpaid</option>
              <option value="true">Paid Only</option>
              <option value="false">Unpaid Only</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-deadline">Deadline On/Before</Label>
            <Input
              id="filter-deadline"
              type="date"
              value={deadlineBefore}
              onChange={(e) => setDeadlineBefore(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {postingsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading postings...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No published postings match your current filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((p) => (
            <Card key={p.postingId} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{p.postingType}</Badge>
                      <Badge variant="secondary">{p.workMode}</Badge>
                      <Badge variant={p.isPaid ? 'default' : 'outline'}>
                        {p.isPaid ? 'Paid' : 'Unpaid'}
                      </Badge>
                    </div>
                    <CardTitle className="mt-2 text-lg">{p.title}</CardTitle>
                    <CardDescription>
                      {p.companyName} • {p.field}
                    </CardDescription>
                  </div>

                  {p.hasApplied ? (
                    <Badge variant="secondary">Applied</Badge>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={applyMutation.isPending}
                      onClick={() => applyMutation.mutate(p.postingId)}
                    >
                      Apply with Portfolio
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">{p.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {p.skills.map((s) => (
                    <Badge key={s.skillId} variant="secondary" className="text-xs">
                      {s.name}
                    </Badge>
                  ))}
                </div>
                <div className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
                  {p.location && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {p.location}
                    </div>
                  )}
                  {p.duration && (
                    <div className="flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5" />
                      Duration: {p.duration}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Deadline: {new Date(p.deadlineAt).toLocaleString()}
                  </div>
                  {p.directContactEmail && (
                    <div className="flex items-center gap-1.5 text-foreground">
                      <Mail className="h-3.5 w-3.5 text-primary" />
                      <span>Direct outreach: {p.directContactEmail}</span>
                    </div>
                  )}
                </div>
                {p.eligibility && (
                  <p className="text-xs text-muted-foreground">
                    <strong>Eligibility:</strong> {p.eligibility}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
