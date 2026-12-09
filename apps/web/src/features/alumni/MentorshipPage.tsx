import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MentorshipRequestDto } from '@iuccarp/shared';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function MentorshipPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isAlumni = data?.user.role === 'alumni';

  const [banner, setBanner] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const requestsQuery = useQuery({
    queryKey: ['alumni', 'mentorship'],
    queryFn: () => apiFetch<{ items: MentorshipRequestDto[] }>('/api/v1/alumni/mentorship'),
  });

  const respondMutation = useMutation({
    mutationFn: ({ requestId, decision }: { requestId: number; decision: 'accepted' | 'declined' }) =>
      apiFetch(`/api/v1/alumni/mentorship/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => {
      setErrMsg(null);
      setBanner('Response saved and student notified.');
      void queryClient.invalidateQueries({ queryKey: ['alumni', 'mentorship'] });
    },
    onError: (err) => {
      setBanner(null);
      setErrMsg(err instanceof ApiError ? err.message : 'Failed to respond');
    },
  });

  const items = requestsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="alumni"
        eyebrow="MENTORSHIP & REFERRALS"
        title={isAlumni ? 'Mentorship & Referral Inbox' : 'My Mentorship & Referral Requests'}
        subtitle={
          isAlumni
            ? 'Review structured mentorship and career referral requests from EWU students.'
            : 'Track mentorship and referral requests sent to verified alumni.'
        }
        stats={[
          { label: 'Total Requests', value: String(items.length) },
          { label: 'Pending', value: String(items.filter((r) => r.status === 'pending').length) },
          { label: 'Accepted', value: String(items.filter((r) => r.status === 'accepted').length) },
        ]}
        actions={
          !isAlumni ? (
            <Link to="/app/alumni/directory">
              <Button className="rounded-full bg-white text-[#000055] hover:bg-indigo-50">
                Find Verified Alumni
              </Button>
            </Link>
          ) : undefined
        }
      />

      {banner && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {banner}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {errMsg}
        </div>
      )}

      {requestsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading mentorship requests...</p>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No mentorship or referral requests yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {items.map((reqItem) => (
            <Card key={reqItem.requestId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{reqItem.topic}</CardTitle>
                    <Badge variant="outline">{reqItem.requestType}</Badge>
                    <Badge
                      variant={
                        reqItem.status === 'accepted'
                          ? 'default'
                          : reqItem.status === 'declined'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {reqItem.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {isAlumni
                      ? `From: ${reqItem.studentName}${reqItem.universityId ? ` (${reqItem.universityId})` : ''}`
                      : `To: ${reqItem.alumnusName}${reqItem.alumnusOrganization ? ` • ${reqItem.alumnusOrganization}` : ''}`}{' '}
                    • {new Date(reqItem.createdAt).toLocaleString()}
                  </CardDescription>
                </div>

                {isAlumni && reqItem.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={respondMutation.isPending}
                      onClick={() =>
                        respondMutation.mutate({
                          requestId: reqItem.requestId,
                          decision: 'accepted',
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
                      disabled={respondMutation.isPending}
                      onClick={() =>
                        respondMutation.mutate({
                          requestId: reqItem.requestId,
                          decision: 'declined',
                        })
                      }
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Decline
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <p>{reqItem.message}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
