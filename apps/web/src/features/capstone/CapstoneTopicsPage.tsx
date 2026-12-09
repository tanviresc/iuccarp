import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CapstoneTopicDto } from '@iuccarp/shared';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function CapstoneTopicsPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isFaculty = data?.user.role === 'faculty';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [totalSlots, setTotalSlots] = useState('2');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const topicsQuery = useQuery({
    queryKey: ['capstone', 'topics'],
    queryFn: () => apiFetch<{ items: CapstoneTopicDto[] }>('/api/v1/capstone/topics'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/api/v1/capstone/topics', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      setRequiredSkills('');
      setTotalSlots('2');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'topics'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Failed to create topic'),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ topicId, status }: { topicId: number; status: 'open' | 'closed' }) =>
      apiFetch(`/api/v1/capstone/topics/${topicId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'topics'] });
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    createMutation.mutate({
      title,
      description,
      requiredSkills: requiredSkills.trim() || undefined,
      totalSlots: Number(totalSlots),
    });
  };

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow="CAPSTONE TOPICS"
        title="Faculty Capstone Topics"
        subtitle="Browse faculty-proposed capstone topics, required skillsets, and live remaining supervision slots."
        stats={[
          {
            label: 'Available Topics',
            value: String(topicsQuery.data?.items.length ?? 0),
          },
          {
            label: 'Open Topics',
            value: String(
              (topicsQuery.data?.items ?? []).filter((t) => t.status === 'open').length
            ),
          },
          {
            label: 'Open Slots',
            value: String(
              (topicsQuery.data?.items ?? []).reduce(
                (acc, t) => acc + (t.status === 'open' ? t.remainingSlots : 0),
                0
              )
            ),
          },
        ]}
      />

      {isFaculty && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Publish New Capstone Topic</CardTitle>
            <CardDescription>Remaining slots are computed from approved proposals.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              {errorMsg && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">
                  {errorMsg}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="t-title">Topic Title</Label>
                  <Input id="t-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="t-slots">Total Slots</Label>
                  <Input
                    id="t-slots"
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={totalSlots}
                    onChange={(e) => setTotalSlots(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-skills">Required Skills</Label>
                <Input
                  id="t-skills"
                  placeholder="TypeScript, React, MySQL"
                  value={requiredSkills}
                  onChange={(e) => setRequiredSkills(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-desc">Description</Label>
                <textarea
                  id="t-desc"
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
                />
              </div>
              <Button type="submit" disabled={createMutation.isPending}>
                Publish Topic
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {(topicsQuery.data?.items ?? []).map((topic) => {
          const isOwner = data?.user.userId === topic.facultyId;
          return (
            <Card key={topic.topicId}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={topic.status === 'open' ? 'default' : 'secondary'}>
                    {topic.status}
                  </Badge>
                  <Badge variant="outline">
                    {topic.remainingSlots} / {topic.totalSlots} slots left
                  </Badge>
                </div>
                <CardTitle className="text-base">{topic.title}</CardTitle>
                <CardDescription>Supervisor: {topic.facultyName}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">{topic.description}</p>
                {topic.requiredSkills && (
                  <p className="text-xs">
                    <strong>Skills:</strong> {topic.requiredSkills}
                  </p>
                )}
                {isOwner && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={toggleStatusMutation.isPending}
                    onClick={() =>
                      toggleStatusMutation.mutate({
                        topicId: topic.topicId,
                        status: topic.status === 'open' ? 'closed' : 'open',
                      })
                    }
                  >
                    {topic.status === 'open' ? 'Close Topic' : 'Reopen Topic'}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
