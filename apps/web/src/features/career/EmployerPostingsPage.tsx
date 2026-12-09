import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  APPLICATION_STATUS_ENUM,
  INTERVIEW_MODE_ENUM,
  type ApplicationStatus,
  type CareerLookupsDto,
  type EmployerApplicantDto,
  type InterviewMode,
  type PostingDto,
  type PostingType,
  type ScreeningQuestionDto,
  type WorkMode,
} from '@iuccarp/shared';
import {
  CalendarPlus,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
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
import { apiFetch, ApiError } from '@/lib/api';

export function EmployerPostingsPage() {
  const queryClient = useQueryClient();

  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Create / Edit Posting modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingPosting, setEditingPosting] = useState<PostingDto | null>(null);
  const [title, setTitle] = useState('');
  const [postingType, setPostingType] = useState<PostingType>('internship');
  const [field, setField] = useState('Software Engineering');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('Dhaka');
  const [workMode, setWorkMode] = useState<WorkMode>('hybrid');
  const [duration, setDuration] = useState('3 months');
  const [isPaid, setIsPaid] = useState(true);
  const [eligibility, setEligibility] = useState('');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [recruitmentEmail, setRecruitmentEmail] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState<number[]>([]);
  const [screeningQuestions, setScreeningQuestions] = useState<ScreeningQuestionDto[]>([]);
  const [saveAsDraft, setSaveAsDraft] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Applicants & Interview scheduling state
  const [selectedPosting, setSelectedPosting] = useState<PostingDto | null>(null);
  const [interviewTarget, setInterviewTarget] = useState<EmployerApplicantDto | null>(null);
  const [ivDate, setIvDate] = useState('');
  const [ivMode, setIvMode] = useState<InterviewMode>('online');
  const [ivLocationOrLink, setIvLocationOrLink] = useState('');
  const [ivNotes, setIvNotes] = useState('');
  const [ivError, setIvError] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['career', 'lookups'],
    queryFn: () => apiFetch<CareerLookupsDto>('/api/v1/career/lookups'),
  });

  const postingsQuery = useQuery({
    queryKey: ['career', 'postings', 'mine'],
    queryFn: () => apiFetch<{ items: PostingDto[] }>('/api/v1/career/postings/mine'),
  });

  const applicantsQuery = useQuery({
    queryKey: ['career', 'postings', selectedPosting?.postingId, 'applicants'],
    queryFn: () =>
      apiFetch<{ items: EmployerApplicantDto[] }>(
        `/api/v1/career/postings/${selectedPosting!.postingId}/applicants`
      ),
    enabled: Boolean(selectedPosting),
  });

  const savePostingMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        postingType,
        field,
        description,
        location: location.trim() || null,
        workMode,
        duration: duration.trim() || null,
        isPaid,
        eligibility: eligibility.trim() || null,
        deadlineAt: new Date(deadlineAt).toISOString(),
        recruitmentEmail: recruitmentEmail.trim() || null,
        skillIds: selectedSkillIds,
        screeningQuestions: screeningQuestions
          .filter((q) => q.prompt.trim().length > 0)
          .map((q) => ({
            questionId: q.questionId,
            prompt: q.prompt.trim(),
            required: q.required,
          })),
      };
      if (editingPosting) {
        return apiFetch<{ item: PostingDto }>(
          `/api/v1/career/postings/${editingPosting.postingId}`,
          { method: 'PATCH', body: JSON.stringify(payload) }
        );
      }
      return apiFetch<{ item: PostingDto }>('/api/v1/career/postings', {
        method: 'POST',
        body: JSON.stringify({ ...payload, saveAsDraft }),
      });
    },
    onSuccess: () => {
      setFormOpen(false);
      setEditingPosting(null);
      setFormError(null);
      setBanner({
        kind: 'ok',
        text: editingPosting
          ? 'Posting updated (published or rejected postings return to Career Office queue for re-approval).'
          : saveAsDraft
            ? 'Draft posting saved.'
            : 'Posting submitted for Career Office approval.',
      });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'postings'] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save posting');
    },
  });

  const submitPostingMutation = useMutation({
    mutationFn: (postingId: number) =>
      apiFetch(`/api/v1/career/postings/${postingId}/submit`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Posting submitted for Career Office approval.' });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'postings'] });
    },
    onError: (err) => {
      setBanner({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to submit posting',
      });
    },
  });

  const closePostingMutation = useMutation({
    mutationFn: (postingId: number) =>
      apiFetch(`/api/v1/career/postings/${postingId}/close`, { method: 'POST' }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Posting closed and removed from student search.' });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings'] });
    },
    onError: (err) => {
      setBanner({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to close posting',
      });
    },
  });

  const updateAppStatusMutation = useMutation({
    mutationFn: ({ applicationId, status }: { applicationId: number; status: ApplicationStatus }) =>
      apiFetch(`/api/v1/career/applications/${applicationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setBanner({ kind: 'ok', text: 'Applicant status updated and student notified.' });
      void queryClient.invalidateQueries({
        queryKey: ['career', 'postings', selectedPosting?.postingId, 'applicants'],
      });
    },
    onError: (err) => {
      setBanner({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to update applicant status',
      });
    },
  });

  const scheduleInterviewMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/career/applications/${interviewTarget!.applicationId}/interviews`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledAt: new Date(ivDate).toISOString(),
          mode: ivMode,
          locationOrLink: ivLocationOrLink,
          notes: ivNotes.trim() || null,
        }),
      }),
    onSuccess: () => {
      setInterviewTarget(null);
      setIvError(null);
      setBanner({ kind: 'ok', text: 'Interview scheduled and student notified.' });
      void queryClient.invalidateQueries({
        queryKey: ['career', 'postings', selectedPosting?.postingId, 'applicants'],
      });
    },
    onError: (err) => {
      setIvError(err instanceof ApiError ? err.message : 'Failed to schedule interview');
    },
  });

  const openNewPosting = () => {
    setEditingPosting(null);
    setTitle('');
    setPostingType('internship');
    setField('Software Engineering');
    setDescription('');
    setLocation('Dhaka');
    setWorkMode('hybrid');
    setDuration('3 months');
    setIsPaid(true);
    setEligibility('');
    const defaultDeadline = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 16);
    setDeadlineAt(defaultDeadline);
    setRecruitmentEmail('');
    setSelectedSkillIds([]);
    setScreeningQuestions([]);
    setSaveAsDraft(false);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditPosting = (p: PostingDto) => {
    setEditingPosting(p);
    setTitle(p.title);
    setPostingType(p.postingType);
    setField(p.field);
    setDescription(p.description);
    setLocation(p.location ?? '');
    setWorkMode(p.workMode);
    setDuration(p.duration ?? '');
    setIsPaid(p.isPaid);
    setEligibility(p.eligibility ?? '');
    setDeadlineAt(new Date(p.deadlineAt).toISOString().slice(0, 16));
    setRecruitmentEmail(p.recruitmentEmail ?? '');
    setSelectedSkillIds(p.skills.map((s) => s.skillId));
    setScreeningQuestions(p.screeningQuestions ?? []);
    setSaveAsDraft(false);
    setFormError(null);
    setFormOpen(true);
  };

  const toggleSkill = (skillId: number) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const addScreeningQuestion = () => {
    if (screeningQuestions.length >= 5) return;
    setScreeningQuestions((prev) => [
      ...prev,
      {
        questionId: `q-${Date.now()}-${prev.length + 1}`,
        prompt: '',
        required: true,
      },
    ]);
  };

  const updateScreeningQuestion = (index: number, patch: Partial<ScreeningQuestionDto>) => {
    setScreeningQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, ...patch } : q))
    );
  };

  const removeScreeningQuestion = (index: number) => {
    setScreeningQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const openInterviewDialog = (app: EmployerApplicantDto) => {
    setInterviewTarget(app);
    setIvDate(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 16));
    setIvMode('online');
    setIvLocationOrLink('');
    setIvNotes('');
    setIvError(null);
  };

  const postings = postingsQuery.data?.items ?? [];
  const applicants = applicantsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="career"
        eyebrow="RECRUITER WORKSPACE"
        title="Manage Job & Internship Postings"
        subtitle="Publish opportunities with custom screening questions, inspect applicant introductions and portfolios, and schedule interviews."
        stats={[
          { label: 'Total Postings', value: String(postings.length) },
          {
            label: 'Published Live',
            value: String(postings.filter((p) => p.status === 'published').length),
          },
          {
            label: 'Total Applicants',
            value: String(postings.reduce((acc, p) => acc + (p.applicantCount ?? 0), 0)),
          },
        ]}
        actions={
          <Button
            type="button"
            onClick={openNewPosting}
            className="rounded-full bg-white text-[#000055] hover:bg-indigo-50"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            New Posting
          </Button>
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

      {postingsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your postings...</p>
      ) : postings.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No postings yet. Click "New Posting" to submit a job or internship listing.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {postings.map((p) => (
            <Card key={p.postingId}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{p.title}</CardTitle>
                    <Badge variant="outline">{p.postingType}</Badge>
                    <Badge
                      variant={
                        p.status === 'published'
                          ? 'default'
                          : p.status === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {p.status}
                    </Badge>
                    <Badge variant="outline">Applicants: {p.applicantCount ?? 0}</Badge>
                  </div>
                  <CardDescription>
                    {p.field} • {p.workMode}
                    {p.location ? ` • ${p.location}` : ''} • Deadline:{' '}
                    {new Date(p.deadlineAt).toLocaleString()}
                  </CardDescription>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEditPosting(p)}
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {(p.status === 'draft' || p.status === 'rejected') && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => submitPostingMutation.mutate(p.postingId)}
                      disabled={submitPostingMutation.isPending}
                    >
                      Submit for Approval
                    </Button>
                  )}
                  {p.status !== 'closed' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => closePostingMutation.mutate(p.postingId)}
                      disabled={closePostingMutation.isPending}
                    >
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      Close
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedPosting?.postingId === p.postingId ? 'default' : 'secondary'}
                    onClick={() =>
                      setSelectedPosting((cur) =>
                        cur?.postingId === p.postingId ? null : p
                      )
                    }
                  >
                    <Users className="mr-1 h-3.5 w-3.5" />
                    Applicants
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <p>{p.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {selectedPosting && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Applicants for: {selectedPosting.title}
            </CardTitle>
            <CardDescription>
              Only your organization can review these applicants, view their portfolios, and download CVs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {applicantsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading applicants...</p>
            ) : applicants.length === 0 ? (
              <p className="text-sm text-muted-foreground">No applicants for this posting yet.</p>
            ) : (
              <div className="space-y-4">
                {applicants.map((app) => (
                  <div
                    key={app.applicationId}
                    className="flex flex-col gap-3 rounded-lg border p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{app.studentName}</span>
                        {app.universityId && (
                          <Badge variant="outline">{app.universityId}</Badge>
                        )}
                        <Badge>{app.status}</Badge>
                      </div>
                      {app.headline && (
                        <p className="text-xs text-muted-foreground">{app.headline}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {app.skills.map((s) => (
                          <Badge key={s.skillId} variant="secondary" className="text-xs">
                            {s.name}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-3 pt-1 text-xs">
                        <Link
                          to={`/app/career/portfolio/${app.studentId}`}
                          className="inline-flex items-center gap-1 font-medium text-primary underline"
                        >
                          View Portfolio
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        {app.hasCv && (
                          <a
                            href={`/api/v1/career/applications/${app.applicationId}/cv`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-primary underline"
                          >
                            <FileText className="h-3 w-3" />
                            Download CV (PDF)
                          </a>
                        )}
                      </div>
                      {app.interviews.length > 0 && (
                        <div className="pt-1 text-xs text-muted-foreground">
                          Interviews:{' '}
                          {app.interviews
                            .map(
                              (iv) =>
                                `${new Date(iv.scheduledAt).toLocaleString()} (${iv.mode})`
                            )
                            .join('; ')}
                        </div>
                      )}
                      {app.applicantDescription && (
                        <div className="mt-2 rounded-xl border border-border/70 bg-background/50 p-3 text-xs">
                          <span className="font-semibold text-foreground">Applicant Note: </span>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                            {app.applicantDescription}
                          </p>
                        </div>
                      )}
                      {app.screeningAnswers && app.screeningAnswers.length > 0 && (
                        <div className="mt-2 space-y-1.5 rounded-xl border border-border/70 bg-background/40 p-3 text-xs">
                          <p className="font-semibold text-foreground">Screening Answers</p>
                          {app.screeningAnswers.map((ans) => (
                            <div key={ans.questionId}>
                              <span className="font-medium text-foreground">
                                {ans.prompt ?? 'Question'}:{' '}
                              </span>
                              <span className="text-muted-foreground">{ans.answer}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor={`status-${app.applicationId}`} className="sr-only">
                        Application Status
                      </Label>
                      <select
                        id={`status-${app.applicationId}`}
                        value={app.status}
                        onChange={(e) =>
                          updateAppStatusMutation.mutate({
                            applicationId: app.applicationId,
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                      >
                        {APPLICATION_STATUS_ENUM.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openInterviewDialog(app)}
                      >
                        <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                        Schedule Interview
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingPosting ? 'Edit Posting' : 'Create Posting'}</DialogTitle>
            <DialogDescription>
              New or edited postings require Career Office Admin approval before appearing to students.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              savePostingMutation.mutate();
            }}
            className="space-y-3"
          >
            {formError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {formError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="post-title">Job / Internship Title</Label>
              <Input
                id="post-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="post-type">Type</Label>
                <select
                  id="post-type"
                  value={postingType}
                  onChange={(e) => setPostingType(e.target.value as PostingType)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="internship">Internship</option>
                  <option value="job">Job</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="post-mode">Work Mode</Label>
                <select
                  id="post-mode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="hybrid">Hybrid</option>
                  <option value="remote">Remote</option>
                  <option value="onsite">On-site</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="post-field">Field</Label>
                <Input
                  id="post-field"
                  required
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="post-location">Location</Label>
                <Input
                  id="post-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="post-duration">Duration</Label>
                <Input
                  id="post-duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="e.g. 3 months"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="post-deadline">Application Deadline</Label>
                <Input
                  id="post-deadline"
                  type="datetime-local"
                  required
                  value={deadlineAt}
                  onChange={(e) => setDeadlineAt(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 pt-4 text-sm">
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                />
                Paid Opportunity
              </label>
              <div className="space-y-1">
                <Label htmlFor="post-email">Optional Recruitment Email</Label>
                <Input
                  id="post-email"
                  type="email"
                  value={recruitmentEmail}
                  onChange={(e) => setRecruitmentEmail(e.target.value)}
                  placeholder="hr@company.com"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="post-elig">Eligibility</Label>
              <Input
                id="post-elig"
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                placeholder="e.g. Final year CSE/ICE students"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="post-desc">Description</Label>
              <textarea
                id="post-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Required Skills</Label>
              <div className="flex flex-wrap gap-1.5">
                {(lookupsQuery.data?.skills ?? []).map((s) => {
                  const active = selectedSkillIds.includes(s.skillId);
                  return (
                    <Button
                      key={s.skillId}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      onClick={() => toggleSkill(s.skillId)}
                    >
                      {s.name}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border/80 bg-background/40 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label>Applicant Screening Questions (up to 5)</Label>
                  <p className="text-xs text-muted-foreground">
                    Ask candidates role-specific questions when they apply.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addScreeningQuestion}
                  disabled={screeningQuestions.length >= 5}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Question
                </Button>
              </div>

              {screeningQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No custom questions added yet. Applicants will still write an introduction note.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {screeningQuestions.map((sq, idx) => (
                    <div
                      key={sq.questionId}
                      className="flex flex-col gap-2 rounded-lg border border-border/70 bg-card p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          value={sq.prompt}
                          onChange={(e) =>
                            updateScreeningQuestion(idx, { prompt: e.target.value })
                          }
                          placeholder={`Question ${idx + 1} (e.g. Share a backend API you built)`}
                          required
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeScreeningQuestion(idx)}
                          aria-label="Remove screening question"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={sq.required}
                          onChange={(e) =>
                            updateScreeningQuestion(idx, { required: e.target.checked })
                          }
                        />
                        Required before submitting application
                      </label>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {!editingPosting && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={saveAsDraft}
                  onChange={(e) => setSaveAsDraft(e.target.checked)}
                />
                Save as draft without submitting to Career Office yet
              </label>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savePostingMutation.isPending}>
                {savePostingMutation.isPending ? 'Saving...' : 'Save Posting'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(interviewTarget)}
        onOpenChange={(open) => !open && setInterviewTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Interview</DialogTitle>
            <DialogDescription>
              Schedule an interview for {interviewTarget?.studentName}.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scheduleInterviewMutation.mutate();
            }}
            className="space-y-3"
          >
            {ivError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {ivError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="iv-date">Date & Time</Label>
              <Input
                id="iv-date"
                type="datetime-local"
                required
                value={ivDate}
                onChange={(e) => setIvDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="iv-mode">Mode</Label>
              <select
                id="iv-mode"
                value={ivMode}
                onChange={(e) => setIvMode(e.target.value as InterviewMode)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {INTERVIEW_MODE_ENUM.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="iv-loc">Meeting Link or Office Location</Label>
              <Input
                id="iv-loc"
                required
                value={ivLocationOrLink}
                onChange={(e) => setIvLocationOrLink(e.target.value)}
                placeholder="https://meet... or Room / Address"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="iv-notes">Notes</Label>
              <textarea
                id="iv-notes"
                rows={3}
                value={ivNotes}
                onChange={(e) => setIvNotes(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInterviewTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={scheduleInterviewMutation.isPending}>
                {scheduleInterviewMutation.isPending ? 'Scheduling...' : 'Send Invite'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
