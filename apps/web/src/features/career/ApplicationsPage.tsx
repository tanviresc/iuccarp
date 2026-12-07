import { useQuery } from '@tanstack/react-query';
import type { ApplicationStatus, StudentApplicationDto } from '@iuccarp/shared';
import { Calendar, Clock, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api';

const STATUS_BADGE_VARIANT: Record<
  ApplicationStatus,
  'default' | 'secondary' | 'outline' | 'destructive'
> = {
  applied: 'secondary',
  shortlisted: 'outline',
  interview: 'default',
  offered: 'default',
  rejected: 'destructive',
};

export function ApplicationsPage() {
  const appsQuery = useQuery({
    queryKey: ['career', 'applications', 'me'],
    queryFn: () =>
      apiFetch<{ items: StudentApplicationDto[] }>('/api/v1/career/applications/me'),
  });

  const items = appsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Applications & Interviews</h1>
          <p className="text-sm text-muted-foreground">
            Track live hiring status updates and interview schedules from verified employers.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/career/jobs">Browse Jobs & Internships</Link>
        </Button>
      </div>

      {appsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your applications...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You have not applied to any postings yet. Visit Jobs & Internships to apply with your portfolio.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {items.map((app) => (
            <Card key={app.applicationId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{app.postingTitle}</CardTitle>
                    <Badge variant="outline">{app.postingType}</Badge>
                    <Badge variant={STATUS_BADGE_VARIANT[app.status]}>{app.status}</Badge>
                  </div>
                  <CardDescription>
                    {app.companyName} • {app.workMode}
                    {app.location ? ` • ${app.location}` : ''}
                  </CardDescription>
                </div>
                <div className="text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Applied: {new Date(app.appliedAt).toLocaleString()}
                  </div>
                  <div>Updated: {new Date(app.updatedAt).toLocaleString()}</div>
                </div>
              </CardHeader>

              {app.interviews.length > 0 && (
                <CardContent className="space-y-2 border-t pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Scheduled Interviews
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {app.interviews.map((iv) => (
                      <div key={iv.interviewId} className="rounded-lg border bg-muted/40 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Calendar className="h-4 w-4 text-primary" />
                            {new Date(iv.scheduledAt).toLocaleString()}
                          </span>
                          <Badge variant="outline">{iv.mode}</Badge>
                        </div>
                        {iv.locationOrLink && (
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Video className="h-3.5 w-3.5" />
                            {iv.locationOrLink}
                          </p>
                        )}
                        {iv.notes && (
                          <p className="mt-1 text-xs text-muted-foreground">{iv.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
