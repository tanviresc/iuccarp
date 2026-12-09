import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PortfolioDto, PostingDto, ScreeningAnswerDto } from '@iuccarp/shared';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch, ApiError } from '@/lib/api';

export function ApplyPostingPage() {
  const { postingId } = useParams<{ postingId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [applicantDescription, setApplicantDescription] = useState('');
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const postingQuery = useQuery({
    queryKey: ['career', 'posting', postingId],
    queryFn: () => apiFetch<{ item: PostingDto }>(`/api/v1/career/postings/${postingId}`),
    enabled: Boolean(postingId),
  });

  const portfolioQuery = useQuery({
    queryKey: ['career', 'portfolio', 'me'],
    queryFn: () => apiFetch<{ portfolio: PortfolioDto }>('/api/v1/career/portfolio/me'),
  });

  const posting = postingQuery.data?.item;
  const portfolio = portfolioQuery.data?.portfolio;
  const questions = posting?.screeningQuestions ?? [];

  useEffect(() => {
    if (!questions.length) return;
    setAnswersById((prev) => {
      const next = { ...prev };
      for (const q of questions) {
        if (next[q.questionId] === undefined) next[q.questionId] = '';
      }
      return next;
    });
  }, [questions]);

  const applyMutation = useMutation({
    mutationFn: () => {
      if (!applicantDescription.trim() || applicantDescription.trim().length < 15) {
        throw new Error('Please write a short introduction explaining your fit (at least 15 characters).');
      }
      const screeningAnswers: ScreeningAnswerDto[] = [];
      for (const q of questions) {
        const answer = (answersById[q.questionId] ?? '').trim();
        if (q.required && !answer) {
          throw new Error(`Please answer the required question: "${q.prompt}"`);
        }
        if (answer) {
          screeningAnswers.push({
            questionId: q.questionId,
            prompt: q.prompt,
            answer,
          });
        }
      }
      return apiFetch(`/api/v1/career/postings/${postingId}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          applicantDescription: applicantDescription.trim(),
          screeningAnswers,
        }),
      });
    },
    onSuccess: () => {
      setErrorMsg(null);
      setSubmitted(true);
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings'] });
      void queryClient.invalidateQueries({ queryKey: ['career', 'posting', postingId] });
      void queryClient.invalidateQueries({ queryKey: ['career', 'applications', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to submit application'
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    applyMutation.mutate();
  };

  if (postingQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHero
          area="career"
          eyebrow="CAREER APPLICATION"
          title="Loading Opportunity..."
          subtitle="Fetching posting details and recruiter screening questions."
        />
      </div>
    );
  }

  if (postingQuery.isError || !posting) {
    return (
      <div className="space-y-6">
        <PageHero
          area="career"
          eyebrow="CAREER APPLICATION"
          title="Opportunity Unavailable"
          subtitle="This posting may have closed or does not exist."
        />
        <Link to="/app/career/jobs">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Job Board
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/app/career/jobs">
          <Button variant="ghost" size="sm" className="rounded-full">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Job Board
          </Button>
        </Link>
      </div>

      <PageHero
        area="career"
        eyebrow={`${posting.companyName.toUpperCase()} · ${posting.postingType.toUpperCase()}`}
        title={posting.title}
        subtitle={`${posting.field} · ${posting.workMode}${posting.location ? ` · ${posting.location}` : ''} · ${posting.isPaid ? 'Paid' : 'Unpaid'}`}
        stats={[
          { label: 'Work Mode', value: posting.workMode },
          { label: 'Duration', value: posting.duration ?? 'Flexible' },
          { label: 'Screening Questions', value: String(questions.length) },
          { label: 'Deadline', value: new Date(posting.deadlineAt).toLocaleDateString() },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Application & Screening Form</CardTitle>
              <CardDescription>
                Your IUCCARP portfolio and uploaded CV are automatically linked. Share why you are a fit and answer the recruiter&apos;s questions below.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {submitted || posting.hasApplied ? (
                <div className="space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-6">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                    <h3 className="text-base font-semibold">Application Submitted</h3>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Your application, description, and screening answers have been delivered to {posting.companyName}. You can track shortlisting and interview invites on your Applications page.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => navigate('/app/career/applications')}>
                      View My Applications
                    </Button>
                    <Button variant="outline" onClick={() => navigate('/app/career/jobs')}>
                      Browse More Roles
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {errorMsg && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                      {errorMsg}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="applicant-description">
                      Tell the recruiter about yourself &amp; why you fit this role{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <textarea
                      id="applicant-description"
                      rows={5}
                      required
                      value={applicantDescription}
                      onChange={(e) => setApplicantDescription(e.target.value)}
                      placeholder="Highlight relevant coursework, capstone projects, internships, and how your skills match this posting..."
                      className="flex w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm leading-relaxed"
                    />
                    <p className="text-xs text-muted-foreground">
                      Visible directly to the {posting.companyName} hiring team alongside your portfolio.
                    </p>
                  </div>

                  {questions.length > 0 && (
                    <div className="space-y-4 border-t border-border/70 pt-4">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <span>Recruiter Screening Questions</span>
                      </div>

                      {questions.map((q, idx) => (
                        <div key={q.questionId} className="space-y-1.5">
                          <Label htmlFor={`sq-${q.questionId}`}>
                            {idx + 1}. {q.prompt}{' '}
                            {q.required ? (
                              <span className="text-destructive">*</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">(Optional)</span>
                            )}
                          </Label>
                          <textarea
                            id={`sq-${q.questionId}`}
                            rows={3}
                            required={q.required}
                            value={answersById[q.questionId] ?? ''}
                            onChange={(e) =>
                              setAnswersById((prev) => ({
                                ...prev,
                                [q.questionId]: e.target.value,
                              }))
                            }
                            placeholder="Write your answer..."
                            className="flex w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                    <Link
                      to="/app/career/jobs"
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </Link>
                    <Button
                      type="submit"
                      size="lg"
                      disabled={applyMutation.isPending}
                      className="rounded-full px-6"
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {applyMutation.isPending ? 'Submitting...' : 'Submit Application'}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Role Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="leading-relaxed text-muted-foreground">{posting.description}</p>

              <div className="space-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                {posting.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{posting.location}</span>
                  </div>
                )}
                {posting.duration && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-3.5 w-3.5" />
                    <span>Duration: {posting.duration}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Deadline: {new Date(posting.deadlineAt).toLocaleString()}</span>
                </div>
                {posting.directContactEmail && (
                  <div className="flex items-center gap-2 text-foreground">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    <span>Direct outreach: {posting.directContactEmail}</span>
                  </div>
                )}
              </div>

              {posting.eligibility && (
                <div className="rounded-xl border border-border/70 bg-background/50 p-3 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Eligibility: </span>
                  {posting.eligibility}
                </div>
              )}

              {posting.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {posting.skills.slice(0, 6).map((s) => (
                    <Badge key={s.skillId} variant="secondary" className="text-xs">
                      {s.name}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Attached Portfolio &amp; CV</CardTitle>
              <CardDescription>Included automatically with this application.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {portfolio ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{portfolio.headline || 'No headline set yet'}</span>
                    <Badge variant={portfolio.hasCv ? 'default' : 'outline'}>
                      <FileText className="mr-1 h-3 w-3" />
                      {portfolio.hasCv ? 'CV Attached' : 'No CV'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {portfolio.skills.length} skills · {portfolio.items.length} portfolio items
                  </p>
                  <Link
                    to="/app/career/portfolio"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Update portfolio or CV before applying
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">Loading portfolio status...</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
