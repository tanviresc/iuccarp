import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PORTFOLIO_ITEM_TYPE_ENUM,
  PORTFOLIO_VISIBILITY_ENUM,
  type CareerLookupsDto,
  type PortfolioDto,
  type PortfolioItemDto,
  type PortfolioItemType,
  type PortfolioVisibility,
} from '@iuccarp/shared';
import { ExternalLink, FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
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
import { apiFetch, ApiError, apiUploadFetch } from '@/lib/api';

const VISIBILITY_LABELS: Record<PortfolioVisibility, { title: string; desc: string }> = {
  private: {
    title: 'Private (Only me & Career Office Admin)',
    desc: 'Hidden from all employers and other portal users unless you apply directly to an employer.',
  },
  verified_employers: {
    title: 'Verified Employers Only',
    desc: 'Approved employers and Admin can view your portfolio and download your CV.',
  },
  all_users: {
    title: 'All Verified Portal Users',
    desc: 'Visible to verified students, faculty, employers, and Admin.',
  },
};

const ITEM_TYPE_LABELS: Record<PortfolioItemType, string> = {
  project: 'Project',
  internship: 'Internship',
  certification: 'Certification',
  eca: 'ECA / Club',
  experience: 'Work Experience',
};

export function PortfolioPage() {
  const queryClient = useQueryClient();

  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [visibility, setVisibility] = useState<PortfolioVisibility>('private');
  const [selectedSkillIds, setSelectedSkillIds] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [cvFile, setCvFile] = useState<File | null>(null);

  // Add / Edit item dialog state
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioItemDto | null>(null);
  const [itemType, setItemType] = useState<PortfolioItemType>('project');
  const [itemTitle, setItemTitle] = useState('');
  const [itemOrg, setItemOrg] = useState('');
  const [itemStartDate, setItemStartDate] = useState('');
  const [itemEndDate, setItemEndDate] = useState('');
  const [itemLinkUrl, setItemLinkUrl] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['career', 'lookups'],
    queryFn: () => apiFetch<CareerLookupsDto>('/api/v1/career/lookups'),
  });

  const portfolioQuery = useQuery({
    queryKey: ['career', 'portfolio', 'me'],
    queryFn: () => apiFetch<{ portfolio: PortfolioDto }>('/api/v1/career/portfolio/me'),
  });

  const portfolio = portfolioQuery.data?.portfolio;

  useEffect(() => {
    if (!portfolio) return;
    setHeadline(portfolio.headline ?? '');
    setSummary(portfolio.summary ?? '');
    setVisibility(portfolio.visibility);
    setSelectedSkillIds(portfolio.skills.map((s) => s.skillId));
  }, [portfolio]);

  const updatePortfolioMutation = useMutation({
    mutationFn: (payload: {
      headline: string | null;
      summary: string | null;
      visibility: PortfolioVisibility;
      skillIds: number[];
    }) =>
      apiFetch<{ portfolio: PortfolioDto }>('/api/v1/career/portfolio/me', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setErrorMessage(null);
      setStatusMessage('Portfolio and visibility settings saved.');
      void queryClient.invalidateQueries({ queryKey: ['career', 'portfolio', 'me'] });
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to update portfolio');
    },
  });

  const uploadCvMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return apiUploadFetch<{ portfolio: PortfolioDto }>('/api/v1/career/portfolio/me/cv', fd);
    },
    onSuccess: () => {
      setCvFile(null);
      setErrorMessage(null);
      setStatusMessage('CV PDF uploaded and scanned cleanly.');
      void queryClient.invalidateQueries({ queryKey: ['career', 'portfolio', 'me'] });
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to upload CV PDF');
    },
  });

  const saveItemMutation = useMutation({
    mutationFn: () => {
      const body = {
        itemType,
        title: itemTitle,
        organization: itemOrg || null,
        startDate: itemStartDate || null,
        endDate: itemEndDate || null,
        linkUrl: itemLinkUrl || null,
        description: itemDescription || null,
      };
      if (editingItem) {
        return apiFetch<{ item: PortfolioItemDto }>(
          `/api/v1/career/portfolio/me/items/${editingItem.itemId}`,
          { method: 'PATCH', body: JSON.stringify(body) }
        );
      }
      return apiFetch<{ item: PortfolioItemDto }>('/api/v1/career/portfolio/me/items', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setItemDialogOpen(false);
      setEditingItem(null);
      setItemError(null);
      setStatusMessage('Portfolio entry saved.');
      void queryClient.invalidateQueries({ queryKey: ['career', 'portfolio', 'me'] });
    },
    onError: (err) => {
      setItemError(err instanceof ApiError ? err.message : 'Failed to save portfolio entry');
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: number) =>
      apiFetch(`/api/v1/career/portfolio/me/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setStatusMessage('Portfolio entry deleted.');
      void queryClient.invalidateQueries({ queryKey: ['career', 'portfolio', 'me'] });
    },
    onError: (err) => {
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to delete entry');
    },
  });

  const openNewItemDialog = () => {
    setEditingItem(null);
    setItemType('project');
    setItemTitle('');
    setItemOrg('');
    setItemStartDate('');
    setItemEndDate('');
    setItemLinkUrl('');
    setItemDescription('');
    setItemError(null);
    setItemDialogOpen(true);
  };

  const openEditItemDialog = (item: PortfolioItemDto) => {
    setEditingItem(item);
    setItemType(item.itemType);
    setItemTitle(item.title);
    setItemOrg(item.organization ?? '');
    setItemStartDate(item.startDate ?? '');
    setItemEndDate(item.endDate ?? '');
    setItemLinkUrl(item.linkUrl ?? '');
    setItemDescription(item.description ?? '');
    setItemError(null);
    setItemDialogOpen(true);
  };

  const toggleSkill = (skillId: number) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const handlePortfolioSubmit = (e: FormEvent) => {
    e.preventDefault();
    updatePortfolioMutation.mutate({
      headline: headline.trim() || null,
      summary: summary.trim() || null,
      visibility,
      skillIds: selectedSkillIds,
    });
  };

  const handleCvUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!cvFile) return;
    uploadCvMutation.mutate(cvFile);
  };

  return (
    <div className="space-y-6">
      <PageHero
        area="career"
        eyebrow="CAREER PORTFOLIO BUILDER"
        title="Digital Portfolio & CV Builder"
        subtitle="Manage your projects, internships, certifications, skills, PDF CV, and recruiter visibility settings."
        stats={[
          {
            label: 'Visibility',
            value: portfolio ? portfolio.visibility.replace('_', ' ') : 'Loading...',
          },
          { label: 'Skills Listed', value: String(portfolio?.skills.length ?? 0) },
          { label: 'Entries', value: String(portfolio?.items.length ?? 0) },
          { label: 'CV PDF', value: portfolio?.hasCv ? 'Uploaded' : 'Not yet' },
        ]}
      />

      {statusMessage && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {errorMessage}
        </div>
      )}

      {portfolioQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your portfolio...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Profile Summary & Visibility</CardTitle>
              <CardDescription>
                Control who can see your portfolio. When set to Private, only employers you apply to can view your application CV and portfolio.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePortfolioSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="portfolio-headline">Headline</Label>
                  <Input
                    id="portfolio-headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. Full-Stack CSE Student | React & Node.js"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="portfolio-summary">Career Summary</Label>
                  <textarea
                    id="portfolio-summary"
                    rows={4}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Describe your technical focus, achievements, and career goals..."
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Portfolio Visibility</legend>
                  <div className="grid gap-2">
                    {PORTFOLIO_VISIBILITY_ENUM.map((opt) => (
                      <label
                        key={opt}
                        className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 hover:bg-accent/40"
                      >
                        <input
                          type="radio"
                          name="visibility"
                          value={opt}
                          checked={visibility === opt}
                          onChange={() => setVisibility(opt)}
                          className="mt-1"
                        />
                        <span className="text-sm">
                          <span className="block font-medium">{VISIBILITY_LABELS[opt].title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {VISIBILITY_LABELS[opt].desc}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="space-y-2">
                  <Label>Skills</Label>
                  <div className="flex flex-wrap gap-2">
                    {(lookupsQuery.data?.skills ?? []).map((skill) => {
                      const active = selectedSkillIds.includes(skill.skillId);
                      return (
                        <Button
                          key={skill.skillId}
                          type="button"
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          onClick={() => toggleSkill(skill.skillId)}
                        >
                          {skill.name}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <Button type="submit" disabled={updatePortfolioMutation.isPending}>
                  {updatePortfolioMutation.isPending ? 'Saving...' : 'Save Portfolio & Visibility'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Curriculum Vitae (PDF)
              </CardTitle>
              <CardDescription>
                Upload a PDF resume (max 10 MB). Scanned on upload and attached when you apply to postings.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {portfolio?.hasCv ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                  <p className="font-medium">CV on file</p>
                  <a
                    href={`/api/v1/career/portfolios/${portfolio.studentId}/cv`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary underline"
                  >
                    Preview / Download PDF
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No CV uploaded yet.</p>
              )}

              <form onSubmit={handleCvUpload} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cv-file-input">Upload new PDF CV</Label>
                  <Input
                    id="cv-file-input"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={!cvFile || uploadCvMutation.isPending}
                  className="w-full"
                >
                  <Upload className="mr-1.5 h-4 w-4" />
                  {uploadCvMutation.isPending ? 'Uploading...' : 'Upload PDF CV'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Portfolio Entries</CardTitle>
            <CardDescription>
              Projects, internships, certifications, ECAs, and work experience shown on your profile.
            </CardDescription>
          </div>
          <Button type="button" size="sm" onClick={openNewItemDialog}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Entry
          </Button>
        </CardHeader>
        <CardContent>
          {(portfolio?.items ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No entries yet. Click "Add Entry" to showcase your projects or certifications.
            </p>
          ) : (
            <div className="space-y-3">
              {portfolio?.items.map((item) => (
                <div key={item.itemId} className="rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="secondary" className="mb-1.5">
                        {ITEM_TYPE_LABELS[item.itemType]}
                      </Badge>
                      <h3 className="font-semibold">{item.title}</h3>
                      {item.organization && (
                        <p className="text-xs text-muted-foreground">{item.organization}</p>
                      )}
                      {(item.startDate || item.endDate) && (
                        <p className="text-xs text-muted-foreground">
                          {item.startDate ?? '...'} — {item.endDate ?? 'Present'}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditItemDialog(item)}
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteItemMutation.mutate(item.itemId)}
                        disabled={deleteItemMutation.isPending}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                  {item.description && (
                    <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
                  )}
                  {item.linkUrl && (
                    <a
                      href={item.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline"
                    >
                      Reference link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Edit Portfolio Entry' : 'Add Portfolio Entry'}</DialogTitle>
            <DialogDescription>
              Add details for a project, internship, certification, ECA, or experience item.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveItemMutation.mutate();
            }}
            className="space-y-3"
          >
            {itemError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {itemError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="item-type">Type</Label>
              <select
                id="item-type"
                value={itemType}
                onChange={(e) => setItemType(e.target.value as PortfolioItemType)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {PORTFOLIO_ITEM_TYPE_ENUM.map((t) => (
                  <option key={t} value={t}>
                    {ITEM_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-title">Title</Label>
              <Input
                id="item-title"
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="e.g. Smart Campus Attendance Portal"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-org">Organization / Platform</Label>
              <Input
                id="item-org"
                value={itemOrg}
                onChange={(e) => setItemOrg(e.target.value)}
                placeholder="e.g. East West University"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="item-start">Start Date</Label>
                <Input
                  id="item-start"
                  type="date"
                  value={itemStartDate}
                  onChange={(e) => setItemStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-end">End Date</Label>
                <Input
                  id="item-end"
                  type="date"
                  value={itemEndDate}
                  onChange={(e) => setItemEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-link">Project / Certificate URL</Label>
              <Input
                id="item-link"
                type="url"
                value={itemLinkUrl}
                onChange={(e) => setItemLinkUrl(e.target.value)}
                placeholder="https://github.com/..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-desc">Description</Label>
              <textarea
                id="item-desc"
                rows={3}
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setItemDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveItemMutation.isPending}>
                {saveItemMutation.isPending ? 'Saving...' : 'Save Entry'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
