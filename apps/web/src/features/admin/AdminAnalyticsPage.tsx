import { useQuery } from '@tanstack/react-query';
import type { AdminAnalyticsDto } from '@iuccarp/shared';
import { BarChart3, Briefcase, GraduationCap, Microscope, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api';

export function AdminAnalyticsPage() {
  const analyticsQuery = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: () => apiFetch<{ summary: AdminAnalyticsDto }>('/api/v1/admin/analytics'),
  });

  const s = analyticsQuery.data?.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Career Office Analytics Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Live database counts across accounts, capstones, career placements, alumni distribution, and departmental research output.
        </p>
      </div>

      {analyticsQuery.isLoading || !s ? (
        <p className="text-sm text-muted-foreground">Loading portal analytics...</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-primary" />
                  Verified Accounts & Queue
                </CardDescription>
                <CardTitle className="text-3xl">{s.accounts.totalUsers}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>Active Students: {s.accounts.activeStudents}</div>
                <div>
                  Faculty: {s.accounts.activeFaculty} (PIs: {s.accounts.activeResearchers})
                </div>
                <div>Verified Employers: {s.accounts.verifiedEmployers}</div>
                <Badge variant={s.accounts.pendingVerifications > 0 ? 'default' : 'secondary'}>
                  Pending Verifications: {s.accounts.pendingVerifications}
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  Capstone Archive & Proposals
                </CardDescription>
                <CardTitle className="text-3xl">{s.capstone.archivedProjects}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>Open Faculty Topics: {s.capstone.openTopics}</div>
                <div>Submitted / Approved Proposals: {s.capstone.submittedOrApprovedProposals}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Briefcase className="h-4 w-4 text-primary" />
                  Internship Placements & Conversion
                </CardDescription>
                <CardTitle className="text-3xl">{s.career.offeredInternshipCount}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>
                  Published Postings: {s.career.publishedPostings} (Pending:{' '}
                  {s.career.pendingPostings})
                </div>
                <div>
                  Applications: {s.career.totalApplications} (Internships:{' '}
                  {s.career.internshipApplications})
                </div>
                <div>
                  Internship-to-Job Conversion: {s.career.internshipToJobConversionRate}% (Job Offers:{' '}
                  {s.career.offeredJobCount})
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Microscope className="h-4 w-4 text-primary" />
                  Research & Alumni Meetup
                </CardDescription>
                <CardTitle className="text-3xl">{s.research.totalProjects}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <div>
                  Research: {s.research.activeProjects} active / {s.research.completedProjects}{' '}
                  completed
                </div>
                <div>
                  Open RA Positions: {s.research.openRaPositions} (Apps:{' '}
                  {s.research.totalRaApplications})
                </div>
                <div>
                  Verified Alumni: {s.alumniAndMeetup.verifiedAlumniCount} • Meetup Slot Bookings:{' '}
                  {s.alumniAndMeetup.meetupSlotBookings}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  Alumni Career Distribution ("Where Are They Now")
                </CardTitle>
                <CardDescription>
                  Breakdown of active verified alumni by reported industry ({s.alumniAndMeetup.verifiedAlumniCount} total)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {s.alumniAndMeetup.careerDistribution.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No verified alumni industry data yet.</p>
                ) : (
                  s.alumniAndMeetup.careerDistribution.map((row) => {
                    const pct =
                      s.alumniAndMeetup.verifiedAlumniCount > 0
                        ? Math.round((row.count / s.alumniAndMeetup.verifiedAlumniCount) * 100)
                        : 0;
                    return (
                      <div key={row.industry} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{row.industry}</span>
                          <span className="text-muted-foreground">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Microscope className="h-4 w-4 text-primary" />
                  Departmental Research Output
                </CardTitle>
                <CardDescription>
                  Active and completed research projects grouped by faculty department
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {s.research.byDepartment.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No research projects recorded yet.</p>
                ) : (
                  s.research.byDepartment.map((dept) => (
                    <div
                      key={dept.departmentName}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                    >
                      <span className="font-medium">{dept.departmentName}</span>
                      <Badge variant="secondary">{dept.projectCount} projects</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
