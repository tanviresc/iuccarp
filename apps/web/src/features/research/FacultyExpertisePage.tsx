import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  FacultyExpertiseProfileDto,
  ResearchLookupsDto,
  ResearchProjectDto,
} from '@iuccarp/shared';
import { BookOpen, CheckCircle2, Microscope, PlusCircle, Search } from 'lucide-react';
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

export function FacultyExpertisePage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = data?.user.role === 'student';

  const [domainId, setDomainId] = useState('');
  const [q, setQ] = useState('');

  const [contProject, setContProject] = useState<ResearchProjectDto | null>(null);
  const [justification, setJustification] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['research', 'lookups'],
    queryFn: () => apiFetch<ResearchLookupsDto>('/api/v1/research/lookups'),
  });

  const expertiseQuery = useQuery({
    queryKey: ['research', 'expertise', domainId, q],
    queryFn: () => {
      const params = new URLSearchParams();
      if (domainId) params.set('domainId', domainId);
      if (q.trim()) params.set('q', q.trim());
      const qs = params.toString();
      return apiFetch<{ items: FacultyExpertiseProfileDto[] }>(
        `/api/v1/research/expertise${qs ? `?${qs}` : ''}`
      );
    },
  });

  const contMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/research/continuations', {
        method: 'POST',
        body: JSON.stringify({
          rprojectId: contProject!.rprojectId,
          justification,
        }),
      }),
    onSuccess: () => {
      setContProject(null);
      setJustification('');
      setModalError(null);
      setBanner('Continuation request submitted to the Principal Investigator.');
      void queryClient.invalidateQueries({ queryKey: ['research', 'continuations'] });
    },
    onError: (err) => {
      setModalError(err instanceof ApiError ? err.message : 'Failed to submit request');
    },
  });

  const profiles = expertiseQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="research"
        eyebrow="FACULTY LABS & EXPERTISE"
        title="Faculty Research Expertise"
        subtitle="Explore EWU faculty research domains, ongoing investigations, and completed studies open for student continuation."
        stats={[
          { label: 'Faculty Profiles', value: String(profiles.length) },
          {
            label: 'Domains',
            value: String(lookupsQuery.data?.domains.length ?? 0),
          },
        ]}
      />

      {banner && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {banner}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Search className="h-4 w-4" />
            Filter by Research Domain
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="exp-domain">Domain</Label>
            <select
              id="exp-domain"
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Research Domains</option>
              {(lookupsQuery.data?.domains ?? []).map((d) => (
                <option key={d.domainId} value={d.domainId}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="exp-q">Keyword / Faculty Name</Label>
            <Input
              id="exp-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="NLP, Graph Nets, Faculty name..."
            />
          </div>
        </CardContent>
      </Card>

      {expertiseQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading faculty expertise...</p>
      ) : profiles.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No faculty profiles match this filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {profiles.map((f) => {
            const activeProjects = f.projects.filter((p) => p.status === 'active');
            const completedProjects = f.projects.filter((p) => p.status === 'completed');

            return (
              <Card key={f.facultyId}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Microscope className="h-4 w-4 text-primary" />
                          {f.fullName}
                        </CardTitle>
                        {f.isResearcher && <Badge>Principal Investigator (PI)</Badge>}
                      </div>
                      <CardDescription>
                        {f.designation}
                        {f.departmentName ? ` • ${f.departmentName}` : ''}
                      </CardDescription>
                    </div>
                  </div>
                  {f.expertiseTags.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {f.expertiseTags.map((tag) => (
                        <Badge key={tag.domainId} variant="secondary">
                          {tag.domainName} ({tag.proficiency})
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <BookOpen className="h-3.5 w-3.5" />
                      Active Research ({activeProjects.length})
                    </p>
                    {activeProjects.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No active projects listed.</p>
                    ) : (
                      activeProjects.map((p) => (
                        <div key={p.rprojectId} className="rounded-lg border p-3 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{p.title}</span>
                            <Badge variant="outline">{p.domainName}</Badge>
                          </div>
                          {p.description && (
                            <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                          )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            Started {p.startYear}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed Research ({completedProjects.length})
                    </p>
                    {completedProjects.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No completed projects listed.</p>
                    ) : (
                      completedProjects.map((p) => (
                        <div key={p.rprojectId} className="rounded-lg border p-3 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{p.title}</span>
                            <Badge variant="secondary">{p.domainName}</Badge>
                          </div>
                          {p.description && (
                            <p className="mt-1 text-xs text-muted-foreground">{p.description}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>
                              {p.startYear} — {p.endYear ?? 'Completed'}
                            </span>
                            {isStudent && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setContProject(p);
                                  setJustification('');
                                  setModalError(null);
                                }}
                              >
                                <PlusCircle className="mr-1 h-3.5 w-3.5" />
                                Request Continuation
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(contProject)} onOpenChange={(open) => !open && setContProject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request to Continue / Extend Research</DialogTitle>
            <DialogDescription>
              Propose an extension to "{contProject?.title}" for {contProject?.piName}'s review.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              contMutation.mutate();
            }}
            className="space-y-3"
          >
            {modalError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {modalError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="cont-just">Research Extension Justification</Label>
              <textarea
                id="cont-just"
                required
                rows={4}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Describe what limitations you plan to extend or new datasets/hypotheses you will test..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setContProject(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={contMutation.isPending}>
                {contMutation.isPending ? 'Submitting...' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
