import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EXPERTISE_PROFICIENCY_ENUM,
  type ContinuationRequestDto,
  type ExpertiseProficiency,
  type FacultyExpertiseProfileDto,
  type RaApplicationDto,
  type RaOpeningDto,
  type ResearchLookupsDto,
  type ResearchProjectDto,
  type ResearchProjectStatus,
} from '@iuccarp/shared';
import { Check, Plus, Trash2, X, XCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

type OpeningWithApplicants = RaOpeningDto & { applicants: RaApplicationDto[] };

export function ResearchPiPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const myId = data?.user.userId;

  const [tab, setTab] = useState<'expertise' | 'projects' | 'openings' | 'continuations'>('openings');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Expertise tag state
  const [tags, setTags] = useState<Array<{ domainId: number; proficiency: ExpertiseProficiency }>>([]);

  // New Research Project state
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDomainId, setProjDomainId] = useState('1');
  const [projStatus, setProjStatus] = useState<ResearchProjectStatus>('active');
  const [projStartYear, setProjStartYear] = useState('2026');

  // New RA Opening state
  const [opTitle, setOpTitle] = useState('');
  const [opDesc, setOpDesc] = useState('');
  const [opSkills, setOpSkills] = useState('');
  const [opProjectId, setOpProjectId] = useState('');
  const [opPositions, setOpPositions] = useState('1');
  const [opDeadline, setOpDeadline] = useState(() =>
    new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 16)
  );

  // Team role drafts per applicant
  const [roleDrafts, setRoleDrafts] = useState<Record<number, string>>({});

  const lookupsQuery = useQuery({
    queryKey: ['research', 'lookups'],
    queryFn: () => apiFetch<ResearchLookupsDto>('/api/v1/research/lookups'),
  });

  const expertiseQuery = useQuery({
    queryKey: ['research', 'expertise', 'all'],
    queryFn: () => apiFetch<{ items: FacultyExpertiseProfileDto[] }>('/api/v1/research/expertise'),
  });

  const projectsQuery = useQuery({
    queryKey: ['research', 'pi', 'projects'],
    queryFn: () => apiFetch<{ items: ResearchProjectDto[] }>('/api/v1/research/pi/projects'),
  });

  const openingsQuery = useQuery({
    queryKey: ['research', 'pi', 'openings'],
    queryFn: () => apiFetch<{ items: OpeningWithApplicants[] }>('/api/v1/research/pi/openings'),
  });

  const continuationsQuery = useQuery({
    queryKey: ['research', 'continuations'],
    queryFn: () => apiFetch<{ items: ContinuationRequestDto[] }>('/api/v1/research/continuations'),
  });

  useEffect(() => {
    const mine = expertiseQuery.data?.items.find((f) => f.facultyId === myId);
    if (mine) {
      setTags(mine.expertiseTags.map((t) => ({ domainId: t.domainId, proficiency: t.proficiency })));
    }
  }, [expertiseQuery.data, myId]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['research'] });
  };

  const saveTagsMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/research/expertise/me', {
        method: 'PUT',
        body: JSON.stringify({ tags }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Expertise proficiency tags saved.' });
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Save failed' });
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/research/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: projTitle,
          description: projDesc.trim() || null,
          domainId: Number(projDomainId),
          status: projStatus,
          startYear: Number(projStartYear),
          endYear: projStatus === 'completed' ? Number(projStartYear) : null,
        }),
      }),
    onSuccess: () => {
      setProjTitle('');
      setProjDesc('');
      setBanner({ kind: 'ok', text: 'Research project created.' });
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Creation failed' });
    },
  });

  const toggleProjStatusMutation = useMutation({
    mutationFn: ({ rprojectId, status }: { rprojectId: number; status: ResearchProjectStatus }) =>
      apiFetch(`/api/v1/research/projects/${rprojectId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          endYear: status === 'completed' ? new Date().getFullYear() : null,
        }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Project status updated.' });
      invalidateAll();
    },
  });

  const createOpeningMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/research/openings', {
        method: 'POST',
        body: JSON.stringify({
          rprojectId: opProjectId ? Number(opProjectId) : null,
          title: opTitle,
          description: opDesc,
          requiredSkills: opSkills.trim() || null,
          positions: Number(opPositions),
          deadlineAt: new Date(opDeadline).toISOString(),
        }),
      }),
    onSuccess: () => {
      setOpTitle('');
      setOpDesc('');
      setOpSkills('');
      setBanner({ kind: 'ok', text: 'RA opening published to students.' });
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Failed to post opening' });
    },
  });

  const closeOpeningMutation = useMutation({
    mutationFn: (openingId: number) =>
      apiFetch(`/api/v1/research/openings/${openingId}/close`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'RA opening closed.' });
      invalidateAll();
    },
  });

  const decideRaMutation = useMutation({
    mutationFn: ({
      raApplicationId,
      decision,
      teamRole,
    }: {
      raApplicationId: number;
      decision: 'accepted' | 'declined';
      teamRole?: string;
    }) =>
      apiFetch(`/api/v1/research/ra-applications/${raApplicationId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, teamRole: teamRole || null }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'RA application decision recorded and student notified.' });
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Decision failed' });
    },
  });

  const decideContMutation = useMutation({
    mutationFn: ({ requestId, decision }: { requestId: number; decision: 'approved' | 'declined' }) =>
      apiFetch(`/api/v1/research/continuations/${requestId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Continuation request decision saved and student notified.' });
      invalidateAll();
    },
    onError: (err) => {
      setBanner({ kind: 'err', text: err instanceof ApiError ? err.message : 'Decision failed' });
    },
  });

  const domains = lookupsQuery.data?.domains ?? [];
  const projects = projectsQuery.data?.items ?? [];
  const openings = openingsQuery.data?.items ?? [];
  const continuations = continuationsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="research"
        eyebrow="PRINCIPAL INVESTIGATOR CONSOLE"
        title="Principal Investigator Research Workspace"
        subtitle="Manage research domain tags, active and completed projects, RA openings, team roles, and student continuation requests."
        stats={[
          { label: 'Projects', value: String(projects.length) },
          { label: 'RA Openings', value: String(openings.length) },
          {
            label: 'Pending Continuations',
            value: String(continuations.filter((c) => c.status === 'pending').length),
          },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            {(['openings', 'projects', 'expertise', 'continuations'] as const).map((t) => (
              <Button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={
                  tab === t
                    ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                    : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
                }
              >
                {t === 'openings'
                  ? 'RA Openings & Applicants'
                  : t === 'projects'
                    ? 'My Projects'
                    : t === 'expertise'
                      ? 'Expertise Tags'
                      : `Continuation Requests (${continuations.filter((c) => c.status === 'pending').length})`}
              </Button>
            ))}
          </div>
        }
      />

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

      {tab === 'expertise' && (
        <Card>
          <CardHeader>
            <CardTitle>Research Domain Proficiency Tags</CardTitle>
            <CardDescription>
              Select domains and proficiency levels displayed on the Faculty Expertise directory.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {tags.map((tag, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Research domain"
                  value={tag.domainId}
                  onChange={(e) =>
                    setTags((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, domainId: Number(e.target.value) } : item
                      )
                    )
                  }
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {domains.map((d) => (
                    <option key={d.domainId} value={d.domainId}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Proficiency level"
                  value={tag.proficiency}
                  onChange={(e) =>
                    setTags((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, proficiency: e.target.value as ExpertiseProficiency }
                          : item
                      )
                    )
                  }
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {EXPERTISE_PROFICIENCY_ENUM.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setTags((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const defaultDomain = domains[0]?.domainId ?? 1;
                  setTags((prev) => [...prev, { domainId: defaultDomain, proficiency: 'expert' }]);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Domain Tag
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => saveTagsMutation.mutate()}
                disabled={saveTagsMutation.isPending}
              >
                Save Tags
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'projects' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Create Research Project</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  createProjectMutation.mutate();
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label htmlFor="rp-title">Project Title</Label>
                  <Input
                    id="rp-title"
                    required
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="rp-domain">Domain</Label>
                    <select
                      id="rp-domain"
                      value={projDomainId}
                      onChange={(e) => setProjDomainId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                    >
                      {domains.map((d) => (
                        <option key={d.domainId} value={d.domainId}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rp-status">Status</Label>
                    <select
                      id="rp-status"
                      value={projStatus}
                      onChange={(e) => setProjStatus(e.target.value as ResearchProjectStatus)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="active">active</option>
                      <option value="completed">completed</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rp-year">Start Year</Label>
                    <Input
                      id="rp-year"
                      type="number"
                      value={projStartYear}
                      onChange={(e) => setProjStartYear(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rp-desc">Description</Label>
                  <textarea
                    id="rp-desc"
                    rows={3}
                    value={projDesc}
                    onChange={(e) => setProjDesc(e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" disabled={createProjectMutation.isPending}>
                  Create Project
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {projects.map((p) => (
              <Card key={p.rprojectId}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{p.title}</CardTitle>
                    <CardDescription>
                      {p.domainName} • Started {p.startYear}
                      {p.endYear ? ` — Ended ${p.endYear}` : ''}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={p.status === 'active' ? 'default' : 'secondary'}>
                      {p.status}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleProjStatusMutation.mutate({
                          rprojectId: p.rprojectId,
                          status: p.status === 'active' ? 'completed' : 'active',
                        })
                      }
                    >
                      Mark {p.status === 'active' ? 'Completed' : 'Active'}
                    </Button>
                  </div>
                </CardHeader>
                {p.description && (
                  <CardContent className="text-xs text-muted-foreground">
                    {p.description}
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'openings' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Post New RA Opening</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createOpeningMutation.mutate();
                }}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label htmlFor="op-title">Position Title</Label>
                  <Input
                    id="op-title"
                    required
                    value={opTitle}
                    onChange={(e) => setOpTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-proj">Linked Research Project (Optional)</Label>
                  <select
                    id="op-proj"
                    value={opProjectId}
                    onChange={(e) => setOpProjectId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">Independent Lab Position</option>
                    {projects.map((p) => (
                      <option key={p.rprojectId} value={p.rprojectId}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="op-pos">Positions</Label>
                    <Input
                      id="op-pos"
                      type="number"
                      min="1"
                      value={opPositions}
                      onChange={(e) => setOpPositions(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="op-dl">Deadline</Label>
                    <Input
                      id="op-dl"
                      type="datetime-local"
                      required
                      value={opDeadline}
                      onChange={(e) => setOpDeadline(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-skills">Required Skills</Label>
                  <Input
                    id="op-skills"
                    value={opSkills}
                    onChange={(e) => setOpSkills(e.target.value)}
                    placeholder="Python, PyTorch, SQL"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="op-desc">Description</Label>
                  <textarea
                    id="op-desc"
                    required
                    rows={3}
                    value={opDesc}
                    onChange={(e) => setOpDesc(e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={createOpeningMutation.isPending}>
                  Publish RA Opening
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-2">
            {openings.map((op) => (
              <Card key={op.openingId}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{op.title}</CardTitle>
                      <Badge variant={op.status === 'open' ? 'default' : 'secondary'}>
                        {op.status}
                      </Badge>
                    </div>
                    <CardDescription>
                      Deadline: {new Date(op.deadlineAt).toLocaleString()} • Applicants:{' '}
                      {op.applicants.length}
                    </CardDescription>
                  </div>
                  {op.status === 'open' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => closeOpeningMutation.mutate(op.openingId)}
                    >
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      Close
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {op.applicants.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No applicants yet.</p>
                  ) : (
                    op.applicants.map((app) => (
                      <div
                        key={app.raApplicationId}
                        className="flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{app.studentName}</span>
                            {app.universityId && (
                              <Badge variant="outline">{app.universityId}</Badge>
                            )}
                            <Badge>{app.status}</Badge>
                            {app.teamRole && <Badge variant="secondary">{app.teamRole}</Badge>}
                          </div>
                          {app.statement && (
                            <p className="mt-1 text-xs text-muted-foreground">{app.statement}</p>
                          )}
                        </div>
                        {app.status === 'pending' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              aria-label="Assigned Team Role"
                              placeholder="Team role (e.g. NLP Lead)"
                              value={roleDrafts[app.raApplicationId] ?? ''}
                              onChange={(e) =>
                                setRoleDrafts((prev) => ({
                                  ...prev,
                                  [app.raApplicationId]: e.target.value,
                                }))
                              }
                              className="h-9 w-44"
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                decideRaMutation.mutate({
                                  raApplicationId: app.raApplicationId,
                                  decision: 'accepted',
                                  teamRole: roleDrafts[app.raApplicationId],
                                })
                              }
                            >
                              <Check className="mr-1 h-3.5 w-3.5" />
                              Accept
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() =>
                                decideRaMutation.mutate({
                                  raApplicationId: app.raApplicationId,
                                  decision: 'declined',
                                })
                              }
                            >
                              <X className="mr-1 h-3.5 w-3.5" />
                              Decline
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'continuations' && (
        <div className="grid gap-4">
          {continuations.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No student continuation requests for your completed research projects yet.
              </CardContent>
            </Card>
          ) : (
            continuations.map((c) => (
              <Card key={c.requestId}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{c.projectTitle}</CardTitle>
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
                    </div>
                    <CardDescription>
                      From: {c.studentName}
                      {c.universityId ? ` (${c.universityId})` : ''} •{' '}
                      {new Date(c.createdAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  {c.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          decideContMutation.mutate({
                            requestId: c.requestId,
                            decision: 'approved',
                          })
                        }
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          decideContMutation.mutate({
                            requestId: c.requestId,
                            decision: 'declined',
                          })
                        }
                      >
                        Decline
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {c.justification}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
