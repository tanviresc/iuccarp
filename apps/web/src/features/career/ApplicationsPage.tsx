import { useQuery } from '@tanstack/react-query';
import type { StudentApplicationDto } from '@iuccarp/shared';
import { Calendar, Compass, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch } from '@/lib/api';

function statusVariant(
  status: StudentApplicationDto['status']
): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'offered' || status === 'shortlisted') return 'default';
  if (status === 'rejected') return 'destructive';
  if (status === 'interview') return 'secondary';
  return 'outline';
}

export function ApplicationsPage() {
  const appsQuery = useQuery({
    queryKey: ['career', 'applications', 'me'],
    queryFn: () =>
      apiFetch<{ items: StudentApplicationDto[] }>('/api/v1/career/applications/me'),
  });

  const apps = appsQuery.data?.items ?? [];
  const activeCount = apps.filter((a) => a.status !== 'rejected').length;
  const interviewCount = apps.reduce((sum, a) => sum + a.interviews.length, 0);

  return (
    <div className="space-y-6">
      <PageHero
        area="career"
        eyebrow="CAREER TRACKER"
        title="My Applications"
        subtitle="Track shortlisting updates, review your screening answers, and join scheduled employer interviews."
        stats={[
          { label: 'Total Submitted', value: String(apps.length) },
          { label: 'Active Pipeline', value: String(activeCount) },
          { label: 'Interviews Scheduled', value: String(interviewCount) },
        ]}
        actions={
          <Link to="/app/career/jobs">
            <Button className="rounded-full bg-white text-[#000055] hover:bg-indigo-50">
              Browse Job Board
            </Button>
          </Link>
        }
      />

      {appsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your applications...</p>
      ) : apps.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Compass className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <h3 className="text-base font-semibold">You haven&apos;t applied to any postings yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore jobs and internships matched to East West University students.
            </p>
            <Link to="/app/career/jobs" className="mt-4 inline-block">
              <Button>Open Job &amp; Internship Board</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <Card key={app.applicationId}>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{app.postingTitle}</CardTitle>
                    <Badge variant={statusVariant(app.status)} className="capitalize">
                      {app.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {app.companyName} · {app.postingType} · {app.workMode}
                    {app.location ? ` · ${app.location}` : ''}
                  </CardDescription>
                </div>
                <span className="text-xs text-muted-foreground">
                  Applied {new Date(app.appliedAt).toLocaleDateString()}
                </span>
              </CardHeader>

              <CardContent className="space-y-4 text-sm">
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Deadline: {new Date(app.deadlineAt).toLocaleDateString()}
                  </span>
                  {app.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {app.location}
                    </span>
                  )}
                </div>

                {app.applicantDescription && (
                  <div className="rounded-xl border border-border/70 bg-background/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Your Application Note
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">
                      {app.applicantDescription}
                    </p>
                  </div>
                )}

                {app.screeningAnswers && app.screeningAnswers.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-border/70 bg-background/40 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Your Screening Answers
                    </p>
                    {app.screeningAnswers.map((ans) => (
                      <div key={ans.questionId} className="space-y-0.5 text-sm">
                        <p className="font-medium text-foreground">
                          {ans.prompt ?? 'Screening Question'}
                        </p>
                        <p className="text-muted-foreground">{ans.answer}</p>
                      </div>
                    ))}
                  </div>
                )}

                {app.interviews.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/10 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Scheduled Interviews
                    </h4>
                    {app.interviews.map((iv) => (
                      <div
                        key={iv.interviewId}
                        className="rounded-lg border border-border/60 bg-card p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                          <span>{new Date(iv.scheduledAt).toLocaleString()}</span>
                          <Badge variant="outline">{iv.mode}</Badge>
                        </div>
                        {iv.locationOrLink && (
                          <p className="mt-1 text-muted-foreground">
                            Location / Link: {iv.locationOrLink}
                          </p>
                        )}
                        {iv.notes && (
                          <p className="mt-1 text-muted-foreground">Notes: {iv.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
