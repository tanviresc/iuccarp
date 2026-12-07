import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ArchivedProjectDto, CapstoneLookupsDto } from '@iuccarp/shared';
import { ExternalLink, Plus, Search } from 'lucide-react';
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
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function CapstoneArchivePage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = data?.user.role === 'admin';

  const [q, setQ] = useState('');
  const [domainId, setDomainId] = useState('');
  const [technologyId, setTechnologyId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [year, setYear] = useState('');
  const [selected, setSelected] = useState<ArchivedProjectDto | null>(null);

  // Admin archive modal state
  const [showArchiveForm, setShowArchiveForm] = useState(false);
  const [title, setTitle] = useState('');
  const [abstractText, setAbstractText] = useState('');
  const [formDomainId, setFormDomainId] = useState('1');
  const [formSupervisorId, setFormSupervisorId] = useState('');
  const [formYear, setFormYear] = useState('2026');
  const [tools, setTools] = useState('');
  const [results, setResults] = useState('');
  const [limitations, setLimitations] = useState('');
  const [futureWork, setFutureWork] = useState('');
  const [reportUrl, setReportUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [selectedTechIds, setSelectedTechIds] = useState<number[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['capstone', 'lookups'],
    queryFn: () => apiFetch<CapstoneLookupsDto>('/api/v1/capstone/lookups'),
  });

  const archiveQuery = useQuery({
    queryKey: ['capstone', 'archive', q, domainId, technologyId, supervisorId, year],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (domainId) params.set('domainId', domainId);
      if (technologyId) params.set('technologyId', technologyId);
      if (supervisorId) params.set('supervisorId', supervisorId);
      if (year.trim()) params.set('year', year.trim());
      const qs = params.toString();
      return apiFetch<{ items: ArchivedProjectDto[] }>(
        `/api/v1/capstone/archive${qs ? `?${qs}` : ''}`
      );
    },
  });

  const createArchiveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ item: ArchivedProjectDto }>('/api/v1/capstone/archive', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setShowArchiveForm(false);
      setTitle('');
      setAbstractText('');
      setTools('');
      setResults('');
      setLimitations('');
      setFutureWork('');
      setReportUrl('');
      setGithubUrl('');
      setSelectedTechIds([]);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'archive'] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to archive project');
    },
  });

  const lookups = lookupsQuery.data;
  const items = archiveQuery.data?.items ?? [];

  const handleArchiveSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const supId = formSupervisorId || String(lookups?.supervisors[0]?.userId ?? '');
    createArchiveMutation.mutate({
      title,
      abstract: abstractText,
      domainId: Number(formDomainId),
      supervisorId: Number(supId),
      projectYear: Number(formYear),
      tools: tools.trim() || undefined,
      results: results.trim() || undefined,
      limitations,
      futureWork,
      reportUrl: reportUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      technologyIds: selectedTechIds,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Capstone Archive</h1>
          <p className="text-sm text-muted-foreground">
            Search completed EWU capstones by domain, technology, supervisor, or year.
          </p>
        </div>

        {isAdmin && (
          <Button type="button" onClick={() => setShowArchiveForm(true)}>
            <Plus className="h-4 w-4" />
            Archive Completed Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search title, abstract, tools..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by domain"
            value={domainId}
            onChange={(e) => setDomainId(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All Domains</option>
            {lookups?.domains.map((d) => (
              <option key={d.domainId} value={d.domainId}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by technology"
            value={technologyId}
            onChange={(e) => setTechnologyId(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All Technologies</option>
            {lookups?.technologies.map((t) => (
              <option key={t.technologyId} value={t.technologyId}>
                {t.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by supervisor"
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">All Supervisors</option>
              {lookups?.supervisors.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.fullName}
                </option>
              ))}
            </select>
            <Input
              type="number"
              placeholder="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-24"
            />
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {archiveQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading archived projects...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No archived projects matched your filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card key={item.archiveId} className="flex flex-col justify-between">
              <CardHeader>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge>{item.domainName}</Badge>
                  <Badge variant="outline">{item.projectYear}</Badge>
                  {item.technologies.map((t) => (
                    <Badge key={t.technologyId} variant="secondary">
                      {t.name}
                    </Badge>
                  ))}
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
                <CardDescription>Supervisor: {item.supervisorName}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="line-clamp-3 text-muted-foreground">{item.abstract}</p>
                <Button type="button" size="sm" variant="outline" onClick={() => setSelected(item)}>
                  View Full Record & Limitations
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Project Detail Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap gap-2 pb-1">
                  <Badge>{selected.domainName}</Badge>
                  <Badge variant="outline">{selected.projectYear}</Badge>
                </div>
                <DialogTitle>{selected.title}</DialogTitle>
                <DialogDescription>Supervisor: {selected.supervisorName}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div>
                  <strong>Abstract:</strong>
                  <p className="mt-1 text-muted-foreground">{selected.abstract}</p>
                </div>
                {selected.tools && (
                  <div>
                    <strong>Tools & Stack:</strong>
                    <p className="mt-1 text-muted-foreground">{selected.tools}</p>
                  </div>
                )}
                {selected.results && (
                  <div>
                    <strong>Results:</strong>
                    <p className="mt-1 text-muted-foreground">{selected.results}</p>
                  </div>
                )}
                <div className="rounded-lg border bg-muted/40 p-3">
                  <strong>Limitations:</strong>
                  <p className="mt-1 text-muted-foreground">{selected.limitations}</p>
                </div>
                <div className="rounded-lg border bg-muted/40 p-3">
                  <strong>Future Work:</strong>
                  <p className="mt-1 text-muted-foreground">{selected.futureWork}</p>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  {selected.reportUrl && (
                    <a
                      href={selected.reportUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Report <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {selected.githubUrl && (
                    <a
                      href={selected.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      GitHub <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Archive Modal */}
      <Dialog open={showArchiveForm} onOpenChange={setShowArchiveForm}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Archive Completed Capstone Project</DialogTitle>
            <DialogDescription>
              Limitations and Future Work are mandatory before archiving (DR-03 / FR-31).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleArchiveSubmit} className="space-y-3">
            {formError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">
                {formError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="arch-title">Project Title</Label>
              <Input id="arch-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="arch-domain">Domain</Label>
                <select
                  id="arch-domain"
                  value={formDomainId}
                  onChange={(e) => setFormDomainId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  {lookups?.domains.map((d) => (
                    <option key={d.domainId} value={d.domainId}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-sup">Supervisor</Label>
                <select
                  id="arch-sup"
                  value={formSupervisorId || String(lookups?.supervisors[0]?.userId ?? '')}
                  onChange={(e) => setFormSupervisorId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  {lookups?.supervisors.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-year">Year</Label>
                <Input
                  id="arch-year"
                  type="number"
                  required
                  value={formYear}
                  onChange={(e) => setFormYear(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-abs">Abstract</Label>
              <textarea
                id="arch-abs"
                required
                rows={3}
                value={abstractText}
                onChange={(e) => setAbstractText(e.target.value)}
                className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="arch-tools">Tools</Label>
                <Input id="arch-tools" value={tools} onChange={(e) => setTools(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-results">Results</Label>
                <Input id="arch-results" value={results} onChange={(e) => setResults(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-lim">Limitations (Required)</Label>
              <textarea
                id="arch-lim"
                required
                rows={2}
                value={limitations}
                onChange={(e) => setLimitations(e.target.value)}
                className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-fw">Future Work (Required)</Label>
              <textarea
                id="arch-fw"
                required
                rows={2}
                value={futureWork}
                onChange={(e) => setFutureWork(e.target.value)}
                className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="arch-rep">Report URL</Label>
                <Input id="arch-rep" type="url" value={reportUrl} onChange={(e) => setReportUrl(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-git">GitHub URL</Label>
                <Input id="arch-git" type="url" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowArchiveForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createArchiveMutation.isPending}>
                Archive Project
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
