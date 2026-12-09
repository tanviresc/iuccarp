import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SharedProjectRecordDto } from '@iuccarp/shared';
import { Download, FileUp, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, apiUploadFetch, ApiError } from '@/lib/api';

export function ProjectRecordPage() {
  const { proposalId } = useParams<{ proposalId: string }>();
  const { data } = useAuth();
  const { t: tErrors } = { t: (k: string, fb?: string) => fb ?? k };
  const queryClient = useQueryClient();

  const [demoUrls, setDemoUrls] = useState<Record<number, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<number, string>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({});
  const [uploadingId, setUploadingId] = useState<number | null>(null);

  const recordQuery = useQuery({
    queryKey: ['capstone', 'project-record', proposalId],
    queryFn: () => apiFetch<SharedProjectRecordDto>(`/api/v1/capstone/projects/${proposalId}`),
    enabled: Boolean(proposalId),
  });

  const demoMutation = useMutation({
    mutationFn: ({ milestoneId, demoUrl }: { milestoneId: number; demoUrl: string }) =>
      apiFetch(`/api/v1/capstone/milestones/${milestoneId}/demo`, {
        method: 'POST',
        body: JSON.stringify({ demoUrl }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'project-record', proposalId] });
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ milestoneId, comment }: { milestoneId: number; comment: string }) =>
      apiFetch(`/api/v1/capstone/milestones/${milestoneId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ comment }),
      }),
    onSuccess: (_res, vars) => {
      setFeedbackDrafts((prev) => ({ ...prev, [vars.milestoneId]: '' }));
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'project-record', proposalId] });
    },
  });

  const handleFileChange = async (milestoneId: number, file: File | undefined) => {
    if (!file) return;
    setUploadErrors((prev) => {
      const copy = { ...prev };
      delete copy[milestoneId];
      return copy;
    });
    setUploadingId(milestoneId);
    const attemptStartedAt = new Date().toISOString();
    try {
      const formData = new FormData();
      formData.append('attemptStartedAt', attemptStartedAt);
      formData.append('file', file);
      await apiUploadFetch(`/api/v1/capstone/milestones/${milestoneId}/upload`, formData);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'project-record', proposalId] });
    } catch (err) {
      setUploadErrors((prev) => ({
        ...prev,
        [milestoneId]:
          err instanceof ApiError ? tErrors(err.code, err.message) : 'Upload failed — retry allowed',
      }));
    } finally {
      setUploadingId(null);
    }
  };

  if (recordQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading shared project record...</p>;
  }
  if (recordQuery.isError || !recordQuery.data) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-destructive">
          Access denied or project record not found.
        </CardContent>
      </Card>
    );
  }

  const { proposal, team, milestones } = recordQuery.data;
  const isStudent = data?.user.role === 'student';
  const isSupervisor =
    data?.user.role === 'faculty' && data.user.userId === proposal.supervisorId;

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow={`PROJECT RECORD · ${team.name.toUpperCase()}`}
        title={proposal.title}
        subtitle={`Supervisor: ${proposal.supervisorName} · Team: ${team.members
          .map((m) => m.fullName)
          .join(', ')}`}
        stats={[
          { label: 'Proposal Status', value: proposal.status },
          { label: 'Milestones', value: String(milestones.length) },
          {
            label: 'Completed / Reviewed',
            value: String(
              milestones.filter((m) => m.status === 'submitted' || m.status === 'reviewed').length
            ),
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project Abstract</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-muted-foreground">
          {proposal.abstract}
        </CardContent>
      </Card>

      {milestones.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Milestones are created automatically once the supervisor approves the proposal.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {milestones.map((m) => (
            <Card key={m.milestoneId}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">{m.title}</CardTitle>
                  <CardDescription>
                    Type: {m.milestoneType} · Due: {new Date(m.dueAt).toLocaleDateString()}
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    m.status === 'reviewed'
                      ? 'default'
                      : m.status === 'submitted'
                        ? 'secondary'
                        : 'outline'
                  }
                >
                  {m.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {uploadErrors[m.milestoneId] && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                    {uploadErrors[m.milestoneId]}
                  </div>
                )}

                {isStudent && proposal.status === 'approved' && (
                  m.milestoneType === 'demo_link' ? (
                    <div className="flex gap-2">
                      <Input
                        type="url"
                        placeholder="https://github.com/... or live project URL"
                        value={demoUrls[m.milestoneId] ?? m.demoUrl ?? ''}
                        onChange={(e) =>
                          setDemoUrls((prev) => ({ ...prev, [m.milestoneId]: e.target.value }))
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={demoMutation.isPending}
                        onClick={() =>
                          demoMutation.mutate({
                            milestoneId: m.milestoneId,
                            demoUrl: demoUrls[m.milestoneId] ?? '',
                          })
                        }
                      >
                        Save Link
                      </Button>
                    </div>
                  ) : (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs font-medium hover:bg-accent">
                      <FileUp className="h-4 w-4 text-primary" />
                      <span>
                        {uploadingId === m.milestoneId
                          ? 'Uploading & Scanning...'
                          : 'Upload PDF or ZIP (max 25 MB)'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.zip,application/pdf,application/zip"
                        className="sr-only"
                        disabled={uploadingId === m.milestoneId}
                        onChange={(e) => {
                          void handleFileChange(m.milestoneId, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )
                )}

                {m.demoUrl && (
                  <p className="text-xs">
                    <strong>Live Project URL:</strong>{' '}
                    <a
                      href={m.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {m.demoUrl}
                    </a>
                  </p>
                )}

                {m.files.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground">Submitted Files</p>
                    {m.files.map((f) => (
                      <div
                        key={f.fileId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                      >
                        <span>
                          {f.originalName} ({Math.max(1, Math.round(f.sizeBytes / 1024))} KB ·{' '}
                          {f.scanStatus})
                        </span>
                        <a
                          href={`/api/v1/capstone/files/${f.fileId}`}
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                {m.feedbacks.length > 0 && (
                  <div className="space-y-1.5 border-t pt-3">
                    <p className="text-xs font-semibold text-muted-foreground">Supervisor Feedback</p>
                    {m.feedbacks.map((fb) => (
                      <div key={fb.feedbackId} className="rounded-lg border bg-muted/30 p-2.5 text-xs">
                        <strong>{fb.supervisorName}:</strong> {fb.comment}
                      </div>
                    ))}
                  </div>
                )}

                {isSupervisor && (
                  <div className="flex gap-2 border-t pt-3">
                    <Input
                      placeholder="Write supervisor feedback on this milestone..."
                      value={feedbackDrafts[m.milestoneId] ?? ''}
                      onChange={(e) =>
                        setFeedbackDrafts((prev) => ({
                          ...prev,
                          [m.milestoneId]: e.target.value,
                        }))
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={!(feedbackDrafts[m.milestoneId]?.trim()) || feedbackMutation.isPending}
                      onClick={() =>
                        feedbackMutation.mutate({
                          milestoneId: m.milestoneId,
                          comment: feedbackDrafts[m.milestoneId]!,
                        })
                      }
                    >
                      <MessageSquare className="h-4 w-4" />
                      Send Feedback
                    </Button>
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
