import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ArchivedProjectDto, CapstoneLookupsDto } from '@iuccarp/shared';
import {
  ArrowRight,
  BookOpen,
  Compass,
  ExternalLink,
  FolderGit2,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { FilterToolbar } from '@/components/ui/FilterToolbar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { ArchiveCommentsPanel, StarButton } from '@/components/ui/StarCommentBar';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function CapstoneArchivePage() {
  const { data } = useAuth();
  const isAdmin = data?.user.role === 'admin';
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState('');
  const [domainId, setDomainId] = useState('');
  const [technologyId, setTechnologyId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [year, setYear] = useState('');
  const [selected, setSelected] = useState<ArchivedProjectDto | null>(null);

  // Admin Create Archive modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [abstractText, setAbstractText] = useState('');
  const [newSupervisorId, setNewSupervisorId] = useState('');
  const [newDomainId, setNewDomainId] = useState('');
  const [projectYear, setProjectYear] = useState(String(new Date().getFullYear()));
  const [tools, setTools] = useState('');
  const [results, setResults] = useState('');
  const [limitations, setLimitations] = useState('');
  const [futureWork, setFutureWork] = useState('');
  const [reportUrl, setReportUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [selectedTechIds, setSelectedTechIds] = useState<number[]>([]);

  const lookupsQuery = useQuery({
    queryKey: ['capstone', 'lookups'],
    queryFn: () => apiFetch<CapstoneLookupsDto>('/api/v1/capstone/lookups'),
  });

  const searchQueryParams = new URLSearchParams();
  if (q.trim()) searchQueryParams.set('q', q.trim());
  if (domainId) searchQueryParams.set('domainId', domainId);
  if (technologyId) searchQueryParams.set('technologyId', technologyId);
  if (supervisorId) searchQueryParams.set('supervisorId', supervisorId);
  if (year) searchQueryParams.set('year', year);

  const archiveQuery = useQuery({
    queryKey: ['capstone', 'archive', searchQueryParams.toString()],
    queryFn: () =>
      apiFetch<{ items: ArchivedProjectDto[] }>(
        `/api/v1/capstone/archive${
          searchQueryParams.toString() ? `?${searchQueryParams.toString()}` : ''
        }`
      ),
  });

  const items = archiveQuery.data?.items ?? [];

  // Sync open project if navigated with ?open=:archiveId (e.g. from Feed comments link)
  useEffect(() => {
    const openId = Number(searchParams.get('open'));
    if (!openId || !items.length) return;
    const match = items.find((p) => p.archiveId === openId);
    if (match) {
      setSelected(match);
    }
  }, [items, searchParams]);

  // Keep selected modal record fresh after star/comment updates
  const activeSelected =
    selected ? items.find((p) => p.archiveId === selected.archiveId) ?? selected : null;

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ item: ArchivedProjectDto }>('/api/v1/capstone/archive', {
        method: 'POST',
        body: JSON.stringify({
          title,
          abstract: abstractText,
          supervisorId: Number(newSupervisorId),
          domainId: Number(newDomainId),
          projectYear: Number(projectYear),
          tools: tools || undefined,
          results: results || undefined,
          limitations,
          futureWork,
          reportUrl: reportUrl || '',
          githubUrl: githubUrl || '',
          technologyIds: selectedTechIds,
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setCreateError(null);
      setTitle('');
      setAbstractText('');
      setTools('');
      setResults('');
      setLimitations('');
      setFutureWork('');
      setReportUrl('');
      setGithubUrl('');
      setSelectedTechIds([]);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'archive'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (err) => {
      setCreateError(err instanceof ApiError ? err.message : 'Unable to archive project');
    },
  });

  const hasFilters = Boolean(q || domainId || technologyId || supervisorId || year);
  const resetFilters = () => {
    setQ('');
    setDomainId('');
    setTechnologyId('');
    setSupervisorId('');
    setYear('');
  };

  const toggleTech = (id: number) => {
    setSelectedTechIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleArchiveSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    createMutation.mutate();
  };

  const totalStars = items.reduce((acc, p) => acc + (p.starCount ?? 0), 0);
  const totalComments = items.reduce((acc, p) => acc + (p.commentCount ?? 0), 0);
  const selectCls =
    'h-10 rounded-full border border-input bg-card px-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring';

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow="CAPSTONE REPOSITORY"
        title="Capstone Archive"
        subtitle="Browse completed East West University projects, inspect documented limitations and future work, star standout work, and join technical discussions."
        stats={[
          { label: 'Archived Projects', value: String(items.length) },
          { label: 'Domains Covered', value: String(lookupsQuery.data?.domains.length ?? 0) },
          { label: 'Community Stars', value: String(totalStars) },
          { label: 'Discussion Comments', value: String(totalComments) },
        ]}
        actions={
          isAdmin ? (
            <Button
              onClick={() => setCreateOpen(true)}
              className="rounded-full bg-white text-[#000055] hover:bg-indigo-50"
            >
              <Plus className="mr-2 h-4 w-4" />
              Archive Completed Project
            </Button>
          ) : undefined
        }
      />

      <FilterToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search by title, abstract, tools, or future work..."
        filters={
          <>
            <select
              aria-label="Domain"
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className={selectCls}
            >
              <option value="">All domains</option>
              {(lookupsQuery.data?.domains ?? []).map((d) => (
                <option key={d.domainId} value={d.domainId}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Technology"
              value={technologyId}
              onChange={(e) => setTechnologyId(e.target.value)}
              className={selectCls}
            >
              <option value="">All technologies</option>
              {(lookupsQuery.data?.technologies ?? []).map((t) => (
                <option key={t.technologyId} value={t.technologyId}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Supervisor"
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
              className={selectCls}
            >
              <option value="">All supervisors</option>
              {(lookupsQuery.data?.supervisors ?? []).map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.fullName}
                </option>
              ))}
            </select>

            <Input
              type="number"
              min={2015}
              max={2040}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="Year"
              aria-label="Project Year"
              className="h-10 w-28 rounded-full bg-card px-4 text-sm"
            />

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

      {archiveQuery.isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="animate-pulse">
              <CardContent className="h-44 p-6" />
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Compass className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <h3 className="text-base font-semibold">No archived projects found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Adjust your search keyword or clear filters to browse all completed projects.
            </p>
            {hasFilters && (
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-4">
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {items.map((item) => (
            <Card key={item.archiveId} className="transition-colors hover:border-primary/40">
              <CardHeader className="space-y-2 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium">
                    {item.projectYear} · {item.domainName} · Supervised by {item.supervisorName}
                  </span>
                  {item.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.technologies.slice(0, 3).map((tech) => (
                        <Badge
                          key={tech.technologyId}
                          variant="secondary"
                          className="text-xs font-normal"
                        >
                          {tech.name}
                        </Badge>
                      ))}
                      {item.technologies.length > 3 && (
                        <span className="self-center text-xs text-muted-foreground">
                          +{item.technologies.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <CardTitle
                  className="cursor-pointer text-xl transition-colors hover:text-primary"
                  onClick={() => setSelected(item)}
                >
                  {item.title}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {item.abstract}
                </p>

                <div className="grid gap-3 rounded-xl border border-border/70 bg-background/50 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-foreground">Limitations: </span>
                    <span className="line-clamp-2 text-muted-foreground">{item.limitations}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-foreground">Future Work: </span>
                    <span className="line-clamp-2 text-muted-foreground">{item.futureWork}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarButton
                      archiveId={item.archiveId}
                      starCount={item.starCount ?? 0}
                      starredByMe={Boolean(item.starredByMe)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-full font-semibold text-primary"
                      onClick={() => setSelected(item)}
                    >
                      Read full record
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <ArchiveCommentsPanel
                  archiveId={item.archiveId}
                  commentCount={item.commentCount ?? 0}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Full Record Detail Dialog */}
      <Dialog
        open={Boolean(activeSelected)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            if (searchParams.has('open')) {
              const next = new URLSearchParams(searchParams);
              next.delete('open');
              setSearchParams(next, { replace: true });
            }
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          {activeSelected && (
            <>
              <DialogHeader className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">
                  {activeSelected.projectYear} · {activeSelected.domainName} · Supervisor:{' '}
                  {activeSelected.supervisorName}
                </div>
                <DialogTitle className="text-2xl">{activeSelected.title}</DialogTitle>
                <DialogDescription>
                  Complete capstone archive record, research gaps, and community peer discussion.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-2 py-1">
                <StarButton
                  archiveId={activeSelected.archiveId}
                  starCount={activeSelected.starCount ?? 0}
                  starredByMe={Boolean(activeSelected.starredByMe)}
                />
                {activeSelected.reportUrl && (
                  <a
                    href={activeSelected.reportUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:border-primary/40"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Report
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {activeSelected.githubUrl && (
                  <a
                    href={activeSelected.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:border-primary/40"
                  >
                    <FolderGit2 className="h-3.5 w-3.5" />
                    Repository
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <h4 className="font-semibold">Abstract</h4>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                    {activeSelected.abstract}
                  </p>
                </div>

                {activeSelected.tools && (
                  <div>
                    <h4 className="font-semibold">Tools &amp; Stack</h4>
                    <p className="mt-1 text-muted-foreground">{activeSelected.tools}</p>
                  </div>
                )}

                {activeSelected.results && (
                  <div>
                    <h4 className="font-semibold">Results</h4>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {activeSelected.results}
                    </p>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-400">
                      Limitations
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed">
                      {activeSelected.limitations}
                    </p>
                  </div>
                  <div className="rounded-xl border border-primary/35 bg-primary/10 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Future Work
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed">
                      {activeSelected.futureWork}
                    </p>
                  </div>
                </div>

                {activeSelected.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeSelected.technologies.map((tech) => (
                      <Badge key={tech.technologyId} variant="secondary">
                        {tech.name}
                      </Badge>
                    ))}
                  </div>
                )}

                <ArchiveCommentsPanel
                  archiveId={activeSelected.archiveId}
                  initialExpanded
                  commentCount={activeSelected.commentCount ?? 0}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Archive Creation Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Archive Completed Capstone Project</DialogTitle>
            <DialogDescription>
              Limitations and future work are mandatory so future cohorts can build cleanly on prior findings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleArchiveSubmit} className="space-y-3">
            {createError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                {createError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="arch-title">Project Title</Label>
              <Input
                id="arch-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="arch-year">Year</Label>
                <Input
                  id="arch-year"
                  type="number"
                  required
                  value={projectYear}
                  onChange={(e) => setProjectYear(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-domain">Domain</Label>
                <select
                  id="arch-domain"
                  required
                  value={newDomainId}
                  onChange={(e) => setNewDomainId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">Select</option>
                  {(lookupsQuery.data?.domains ?? []).map((d) => (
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
                  required
                  value={newSupervisorId}
                  onChange={(e) => setNewSupervisorId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">Select</option>
                  {(lookupsQuery.data?.supervisors ?? []).map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-abstract">Abstract</Label>
              <textarea
                id="arch-abstract"
                rows={3}
                required
                value={abstractText}
                onChange={(e) => setAbstractText(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-lim">Limitations (Required)</Label>
              <textarea
                id="arch-lim"
                rows={2}
                required
                value={limitations}
                onChange={(e) => setLimitations(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="arch-fw">Future Work (Required)</Label>
              <textarea
                id="arch-fw"
                rows={2}
                required
                value={futureWork}
                onChange={(e) => setFutureWork(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="arch-tools">Tools</Label>
                <Input
                  id="arch-tools"
                  value={tools}
                  onChange={(e) => setTools(e.target.value)}
                  placeholder="PyTorch, FastAPI..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-results">Results</Label>
                <Input
                  id="arch-results"
                  value={results}
                  onChange={(e) => setResults(e.target.value)}
                  placeholder="92% accuracy..."
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="arch-rep">Report URL</Label>
                <Input
                  id="arch-rep"
                  type="url"
                  value={reportUrl}
                  onChange={(e) => setReportUrl(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="arch-git">GitHub URL</Label>
                <Input
                  id="arch-git"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Technologies</Label>
              <div className="flex flex-wrap gap-1.5">
                {(lookupsQuery.data?.technologies ?? []).map((t) => {
                  const active = selectedTechIds.includes(t.technologyId);
                  return (
                    <Button
                      key={t.technologyId}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      onClick={() => toggleTech(t.technologyId)}
                    >
                      {t.name}
                    </Button>
                  );
                })}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Archiving...' : 'Save Archive Record'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
