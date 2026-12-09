import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ContinuationRequestDto,
  RaApplicationDto,
  RaOpeningDto,
  ResearchLookupsDto,
} from '@iuccarp/shared';
import { Calendar, FlaskConical, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function ResearchOpeningsPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = data?.user.role === 'student';

  const [tab, setTab] = useState<'openings' | 'applications' | 'continuations'>('openings');
  const [domainId, setDomainId] = useState('');
  const [q, setQ] = useState('');

  const [applyTarget, setApplyTarget] = useState<RaOpeningDto | null>(null);
  const [statement, setStatement] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['research', 'lookups'],
    queryFn: () => apiFetch<ResearchLookupsDto>('/api/v1/research/lookups'),
  });

  const openingsQuery = useQuery({
    queryKey: ['research', 'openings', domainId, q],
    queryFn: () => {
      const params = new URLSearchParams();
      if (domainId) params.set('domainId', domainId);
      if (q.trim()) params.set('q', q.trim());
      const qs = params.toString();
      return apiFetch<{ items: RaOpeningDto[] }>(
        `/api/v1/research/openings${qs ? `?${qs}` : ''}`
      );
    },
  });

  const myRaAppsQuery = useQuery({
    queryKey: ['research', 'ra-applications', 'me'],
    queryFn: () => apiFetch<{ items: RaApplicationDto[] }>('/api/v1/research/ra-applications/me'),
    enabled: isStudent,
  });

  const myContQuery = useQuery({
    queryKey: ['research', 'continuations'],
    queryFn: () => apiFetch<{ items: ContinuationRequestDto[] }>('/api/v1/research/continuations'),
    enabled: isStudent,
  });

  const applyMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/research/openings/${applyTarget!.openingId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ statement: statement.trim() || null }),
      }),
    onSuccess: () => {
      setApplyTarget(null);
      setStatement('');
      setModalError(null);
      setBanner('RA application submitted to the Principal Investigator.');
      void queryClient.invalidateQueries({ queryKey: ['research', 'openings'] });
      void queryClient.invalidateQueries({ queryKey: ['research', 'ra-applications', 'me'] });
    },
    onError: (err) => {
      setModalError(err instanceof ApiError ? err.message : 'Failed to apply');
    },
  });

  const openings = openingsQuery.data?.items ?? [];
  const myApps = myRaAppsQuery.data?.items ?? [];
  const myContinuations = myContQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="research"
        eyebrow="LABS & RESEARCH OPENINGS"
        title="Research Assistant Openings"
        subtitle="Apply to open faculty PI lab positions, submit statements of interest, and track RA & continuation requests."
        stats={[
          { label: 'Open Positions', value: String(openings.length) },
          ...(isStudent
            ? [
                { label: 'My RA Applications', value: String(myApps.length) },
                { label: 'Continuation Requests', value: String(myContinuations.length) },
              ]
            : []),
        ]}
        actions={
          isStudent ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => setTab('openings')}
                className={
                  tab === 'openings'
                    ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                    : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
                }
              >
                Open Positions
              </Button>
              <Button
                type="button"
                onClick={() => setTab('applications')}
                className={
                  tab === 'applications'
                    ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                    : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
                }
              >
                My RA Applications ({myApps.length})
              </Button>
              <Button
                type="button"
                onClick={() => setTab('continuations')}
                className={
                  tab === 'continuations'
                    ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                    : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
                }
              >
                Continuation Requests ({myContinuations.length})
              </Button>
            </div>
          ) : undefined
        }
      />

      {banner && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {banner}
        </div>
      )}

      {tab === 'openings' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-4 w-4" />
                Filter Open Positions
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="ra-domain">Linked Project Domain</Label>
                <select
                  id="ra-domain"
                  value={domainId}
                  onChange={(e) => setDomainId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Domains</option>
                  {(lookupsQuery.data?.domains ?? []).map((d) => (
                    <option key={d.domainId} value={d.domainId}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ra-q">Keyword</Label>
                <Input
                  id="ra-q"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="PyTorch, SQL, PI name..."
                />
              </div>
            </CardContent>
          </Card>

          {openingsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading RA openings...</p>
          ) : openings.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No open RA positions match your filters.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {openings.map((op) => (
                <Card key={op.openingId} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <FlaskConical className="h-4 w-4 text-primary" />
                          {op.title}
                        </CardTitle>
                        <CardDescription>
                          PI: {op.piName}
                          {op.projectTitle ? ` • Project: ${op.projectTitle}` : ''}
                        </CardDescription>
                      </div>

                      {isStudent &&
                        (op.hasApplied ? (
                          <Badge variant="secondary">Applied</Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setApplyTarget(op);
                              setStatement('');
                              setModalError(null);
                            }}
                          >
                            Apply as RA
                          </Button>
                        ))}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <p>{op.description}</p>
                    {op.requiredSkills && (
                      <p className="text-xs">
                        <strong>Required Skills:</strong> {op.requiredSkills}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-4 pt-1 text-xs">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        Positions: {op.positions}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Deadline: {new Date(op.deadlineAt).toLocaleString()}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'applications' && (
        <div className="grid gap-4">
          {myApps.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                You have not applied to any RA positions yet.
              </CardContent>
            </Card>
          ) : (
            myApps.map((app) => (
              <Card key={app.raApplicationId}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{app.openingTitle}</CardTitle>
                    <CardDescription>
                      PI: {app.piName} • Applied {new Date(app.appliedAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {app.teamRole && <Badge variant="outline">Role: {app.teamRole}</Badge>}
                    <Badge
                      variant={
                        app.status === 'accepted'
                          ? 'default'
                          : app.status === 'declined'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {app.status}
                    </Badge>
                  </div>
                </CardHeader>
                {app.statement && (
                  <CardContent className="text-sm text-muted-foreground">
                    {app.statement}
                  </CardContent>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'continuations' && (
        <div className="grid gap-4">
          {myContinuations.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No continuation requests submitted yet. Browse Faculty Expertise to extend a completed project.
              </CardContent>
            </Card>
          ) : (
            myContinuations.map((c) => (
              <Card key={c.requestId}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{c.projectTitle}</CardTitle>
                    <CardDescription>
                      Submitted {new Date(c.createdAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      c.status === 'approved'
                        ? 'default'
                        : c.status === 'declined'
                          ? 'destructive'
                          : 'secondary'
                    }
                  >
                    {c.status}
                  </Badge>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {c.justification}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      <Dialog open={Boolean(applyTarget)} onOpenChange={(open) => !open && setApplyTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply for Research Assistant Role</DialogTitle>
            <DialogDescription>
              {applyTarget?.title} (PI: {applyTarget?.piName})
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              applyMutation.mutate();
            }}
            className="space-y-3"
          >
            {modalError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {modalError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="ra-stmt">Statement of Interest</Label>
              <textarea
                id="ra-stmt"
                rows={4}
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Summarize relevant coursework, tools, or prior capstone experience..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setApplyTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={applyMutation.isPending}>
                {applyMutation.isPending ? 'Submitting...' : 'Submit Application'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
