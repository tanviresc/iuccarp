import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProposalDto } from '@iuccarp/shared';
import { FolderGit2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch, ApiError } from '@/lib/api';

export function SupervisionPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const proposalsQuery = useQuery({
    queryKey: ['capstone', 'proposals'],
    queryFn: () => apiFetch<{ items: ProposalDto[] }>('/api/v1/capstone/proposals'),
  });

  const decideMutation = useMutation({
    mutationFn: ({
      proposalId,
      status,
      decisionNote,
    }: {
      proposalId: number;
      status: 'under_review' | 'revision_requested' | 'approved' | 'rejected';
      decisionNote?: string;
    }) =>
      apiFetch(`/api/v1/capstone/proposals/${proposalId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ status, decisionNote }),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'proposals'] });
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'topics'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Decision failed'),
  });

  const items = proposalsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow="FACULTY SUPERVISION"
        title="Supervised Capstone Teams"
        subtitle="Review incoming team proposals, request revisions, approve supervision slots, and track milestone submissions."
        stats={[
          { label: 'Assigned Proposals', value: String(items.length) },
          {
            label: 'Approved',
            value: String(items.filter((p) => p.status === 'approved').length),
          },
          {
            label: 'Pending Review',
            value: String(
              items.filter((p) => p.status === 'submitted' || p.status === 'under_review').length
            ),
          },
        ]}
      />

      {errorMsg && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {errorMsg}
        </div>
      )}

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No proposals assigned to you yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((p) => (
            <Card key={p.proposalId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{p.title}</CardTitle>
                    <Badge
                      variant={
                        p.status === 'approved'
                          ? 'default'
                          : p.status === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    Team: {p.teamName}
                    {p.topicTitle ? ` · Topic: ${p.topicTitle}` : ''}
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/app/capstone/projects/${p.proposalId}`}>
                    <FolderGit2 className="h-4 w-4" />
                    Open Shared Record
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">{p.abstract}</p>

                {p.status !== 'draft' && (
                  <div className="space-y-2 border-t pt-3">
                    <Input
                      placeholder="Optional decision note / revision guidance..."
                      value={notes[p.proposalId] ?? ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [p.proposalId]: e.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      {(['under_review', 'revision_requested', 'approved', 'rejected'] as const).map(
                        (st) => (
                          <Button
                            key={st}
                            type="button"
                            size="sm"
                            variant={
                              st === 'approved'
                                ? 'default'
                                : st === 'rejected'
                                  ? 'destructive'
                                  : 'outline'
                            }
                            disabled={decideMutation.isPending}
                            onClick={() =>
                              decideMutation.mutate({
                                proposalId: p.proposalId,
                                status: st,
                                decisionNote: notes[p.proposalId]?.trim() || undefined,
                              })
                            }
                          >
                            {st.replace('_', ' ')}
                          </Button>
                        )
                      )}
                    </div>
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
