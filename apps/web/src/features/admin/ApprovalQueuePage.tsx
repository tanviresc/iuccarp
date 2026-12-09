import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PostingDto,
  PostingStatus,
  VerificationRequestItemDto,
  VerificationRequestStatus,
} from '@iuccarp/shared';
import { useState } from 'react';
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

export function ApprovalQueuePage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'accounts' | 'postings'>('accounts');
  const [statusFilter, setStatusFilter] = useState<VerificationRequestStatus | ''>('pending');
  const [postingStatusFilter, setPostingStatusFilter] = useState<PostingStatus | ''>(
    'pending_approval'
  );
  const [rejectingItem, setRejectingItem] = useState<VerificationRequestItemDto | null>(null);
  const [rejectingPosting, setRejectingPosting] = useState<PostingDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['admin', 'verification-requests', statusFilter],
    queryFn: () => {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      return apiFetch<{ items: VerificationRequestItemDto[] }>(
        `/api/v1/admin/verification-requests${qs}`
      );
    },
  });

  const postingsQueueQuery = useQuery({
    queryKey: ['admin', 'postings', postingStatusFilter],
    queryFn: () => {
      const qs = postingStatusFilter ? `?status=${encodeURIComponent(postingStatusFilter)}` : '';
      return apiFetch<{ items: PostingDto[] }>(`/api/v1/admin/postings${qs}`);
    },
  });

  const postingDecisionMutation = useMutation({
    mutationFn: ({
      postingId,
      decision,
      decisionReason,
    }: {
      postingId: number;
      decision: 'approved' | 'rejected';
      decisionReason?: string;
    }) =>
      apiFetch(`/api/v1/admin/postings/${postingId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, decisionReason }),
      }),
    onSuccess: () => {
      setRejectingPosting(null);
      setRejectReason('');
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'postings'] });
      void queryClient.invalidateQueries({ queryKey: ['career', 'postings'] });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Posting decision failed');
    },
  });

  const decisionMutation = useMutation({
    mutationFn: ({
      requestId,
      decision,
      decisionReason,
    }: {
      requestId: number;
      decision: 'approved' | 'rejected';
      decisionReason?: string;
    }) =>
      apiFetch(`/api/v1/admin/verification-requests/${requestId}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision, decisionReason }),
      }),
    onSuccess: () => {
      setRejectingItem(null);
      setRejectReason('');
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'verification-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Decision failed');
    },
  });

  const items = queueQuery.data?.items ?? [];
  const postingItems = postingsQueueQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="CAREER OFFICE GOVERNANCE"
        title="Career Office Approval Queue"
        subtitle="Verify Faculty, Employer, and Alumni registrations and approve new job & internship postings."
        stats={[
          { label: 'Account Queue', value: String(items.length) },
          { label: 'Posting Queue', value: String(postingItems.length) },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className={
                activeTab === 'accounts'
                  ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                  : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
              }
            >
              Account Verifications
            </Button>
            <Button
              type="button"
              onClick={() => setActiveTab('postings')}
              className={
                activeTab === 'postings'
                  ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                  : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
              }
            >
              Job &amp; Internship Postings
            </Button>
          </div>
        }
      />

      {activeTab === 'accounts' && (
        <div className="flex flex-wrap gap-2">
          {(['pending', 'approved', 'rejected', ''] as const).map((s) => (
            <Button
              key={s || 'all'}
              type="button"
              size="sm"
              variant={statusFilter === s ? 'default' : 'outline'}
              onClick={() => setStatusFilter(s)}
            >
              {s || 'All'}
            </Button>
          ))}
        </div>
      )}

      {activeTab === 'postings' && (
        <div className="flex flex-wrap gap-2">
          {(['pending_approval', 'published', 'rejected', 'closed', ''] as const).map((s) => (
            <Button
              key={s || 'all'}
              type="button"
              size="sm"
              variant={postingStatusFilter === s ? 'default' : 'outline'}
              onClick={() => setPostingStatusFilter(s)}
            >
              {s || 'All'}
            </Button>
          ))}
        </div>
      )}

      {actionError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {actionError}
        </div>
      )}

      {activeTab === 'accounts' ? (
        queueQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading verification requests...</p>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No verification requests in this filter.
            </CardContent>
          </Card>
        ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.requestId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">{item.applicant.fullName}</CardTitle>
                    <Badge variant="outline">{item.requestType}</Badge>
                    <Badge
                      variant={
                        item.status === 'approved'
                          ? 'default'
                          : item.status === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <CardDescription>
                    {item.applicant.email}
                    {item.applicant.personalEmail ? ` → ${item.applicant.personalEmail}` : ''}
                  </CardDescription>
                </div>

                {item.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={decisionMutation.isPending}
                      onClick={() =>
                        decisionMutation.mutate({
                          requestId: item.requestId,
                          decision: 'approved',
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={decisionMutation.isPending}
                      onClick={() => {
                        setRejectingItem(item);
                        setRejectReason('');
                        setActionError(null);
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                {item.applicant.departmentName && (
                  <div>
                    <strong>Department:</strong> {item.applicant.departmentName}
                  </div>
                )}
                {item.applicant.designation && (
                  <div>
                    <strong>Designation:</strong> {item.applicant.designation}{' '}
                    {item.applicant.isResearcher ? '(PI)' : ''}
                  </div>
                )}
                {item.applicant.organizationName && (
                  <div>
                    <strong>Organization:</strong> {item.applicant.organizationName}
                  </div>
                )}
                {item.applicant.universityId && (
                  <div>
                    <strong>University ID:</strong> {item.applicant.universityId}
                  </div>
                )}
                {item.applicant.batchYear && (
                  <div>
                    <strong>Batch / Grad:</strong> {item.applicant.batchYear} /{' '}
                    {item.applicant.graduationYear}
                  </div>
                )}
                <div>
                  <strong>Submitted:</strong> {new Date(item.submittedAt).toLocaleString()}
                </div>
                {item.decisionReason && (
                  <div className="sm:col-span-3 text-foreground">
                    <strong>Decision reason:</strong> {item.decisionReason}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        )
      ) : postingsQueueQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading job & internship postings...</p>
      ) : postingItems.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No postings in this filter.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {postingItems.map((p) => (
            <Card key={p.postingId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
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
                  </div>
                  <CardDescription>
                    {p.companyName} • {p.field} • {p.workMode}
                    {p.location ? ` • ${p.location}` : ''}
                  </CardDescription>
                </div>

                {p.status === 'pending_approval' && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={postingDecisionMutation.isPending}
                      onClick={() =>
                        postingDecisionMutation.mutate({
                          postingId: p.postingId,
                          decision: 'approved',
                        })
                      }
                    >
                      Approve & Publish
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={postingDecisionMutation.isPending}
                      onClick={() => {
                        setRejectingPosting(p);
                        setRejectReason('');
                        setActionError(null);
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted-foreground">
                <p className="text-sm text-foreground">{p.description}</p>
                <div>
                  <strong>Deadline:</strong> {new Date(p.deadlineAt).toLocaleString()} •{' '}
                  <strong>Paid:</strong> {p.isPaid ? 'Yes' : 'No'}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(rejectingItem)} onOpenChange={(open) => !open && setRejectingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Verification Request</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting {rejectingItem?.applicant.fullName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reject-reason">Reason</Label>
            <Input
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Could not verify graduate record"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectingItem(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={rejectReason.trim().length < 3 || decisionMutation.isPending}
              onClick={() => {
                if (!rejectingItem) return;
                decisionMutation.mutate({
                  requestId: rejectingItem.requestId,
                  decision: 'rejected',
                  decisionReason: rejectReason,
                });
              }}
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(rejectingPosting)}
        onOpenChange={(open) => !open && setRejectingPosting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Job / Internship Posting</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting "{rejectingPosting?.title}".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reject-posting-reason">Reason</Label>
            <Input
              id="reject-posting-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Missing compensation or eligibility details"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectingPosting(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={rejectReason.trim().length < 3 || postingDecisionMutation.isPending}
              onClick={() => {
                if (!rejectingPosting) return;
                postingDecisionMutation.mutate({
                  postingId: rejectingPosting.postingId,
                  decision: 'rejected',
                  decisionReason: rejectReason,
                });
              }}
            >
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
