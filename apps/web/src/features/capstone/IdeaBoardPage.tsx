import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { IdeaDto, OriginalityMatchDto } from '@iuccarp/shared';
import { AlertTriangle, MessageSquarePlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function IdeaBoardPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = data?.user.role === 'student';
  const isFaculty = data?.user.role === 'faculty';

  const [title, setTitle] = useState('');
  const [keywords, setKeywords] = useState('');
  const [description, setDescription] = useState('');
  const [matches, setMatches] = useState<OriginalityMatchDto[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [adviceDrafts, setAdviceDrafts] = useState<Record<number, string>>({});

  const ideasQuery = useQuery({
    queryKey: ['capstone', 'ideas'],
    queryFn: () => apiFetch<{ items: IdeaDto[] }>('/api/v1/capstone/ideas'),
  });

  const postIdeaMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ idea: IdeaDto; originalityMatches: OriginalityMatchDto[] }>(
        '/api/v1/capstone/ideas',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: (res) => {
      setTitle('');
      setKeywords('');
      setDescription('');
      setMatches(res.originalityMatches);
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'ideas'] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Failed to post idea'),
  });

  const adviceMutation = useMutation({
    mutationFn: ({ ideaId, body }: { ideaId: number; body: string }) =>
      apiFetch(`/api/v1/capstone/ideas/${ideaId}/advice`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: (_res, vars) => {
      setAdviceDrafts((prev) => ({ ...prev, [vars.ideaId]: '' }));
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'ideas'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    postIdeaMutation.mutate({
      title,
      keywords: keywords.trim() || undefined,
      description,
    });
  };

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow="PRE-PROPOSAL COLLABORATION"
        title="Pre-Proposal Idea Board"
        subtitle="Share rough capstone ideas, run live originality checks against past EWU projects, and gather faculty guidance."
        stats={[
          { label: 'Active Ideas', value: String(ideasQuery.data?.items.length ?? 0) },
          {
            label: 'Total Advice & Comments',
            value: String(
              (ideasQuery.data?.items ?? []).reduce((sum, i) => sum + i.comments.length, 0)
            ),
          },
        ]}
      />

      {isStudent && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Post an Idea (Runs Originality Check)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-3">
              {errorMsg && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">
                  {errorMsg}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="idea-title">Idea Title</Label>
                  <Input id="idea-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="idea-kw">Keywords</Label>
                  <Input
                    id="idea-kw"
                    placeholder="traffic, dhaka, sensor"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="idea-desc">Rough Abstract / Description</Label>
                <textarea
                  id="idea-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
                />
              </div>
              <Button type="submit" disabled={postIdeaMutation.isPending}>
                Post Idea & Check Originality
              </Button>
            </form>

            {matches.length > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>Similar Archived Projects Flagged ({matches.length})</span>
                </div>
                {matches.map((m) => (
                  <div key={m.archiveId} className="rounded-lg border bg-background p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong>
                        {m.title} ({m.projectYear})
                      </strong>
                      <Badge variant="outline">Match {(m.score * 100).toFixed(0)}%</Badge>
                    </div>
                    <p className="text-muted-foreground">
                      <strong>Matched:</strong> {m.matchedKeywords.join(', ')}
                    </p>
                    <p>
                      <strong>Limitations:</strong> {m.limitations}
                    </p>
                    <p>
                      <strong>Future Work:</strong> {m.futureWork}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {(ideasQuery.data?.items ?? []).map((idea) => (
          <Card key={idea.ideaId}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{idea.title}</CardTitle>
                <Badge variant="secondary">{idea.studentName}</Badge>
              </div>
              {idea.keywords && <CardDescription>Keywords: {idea.keywords}</CardDescription>}
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-muted-foreground">{idea.description}</p>

              {idea.comments.length > 0 && (
                <div className="space-y-2 border-t pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Faculty Advice
                  </p>
                  {idea.comments.map((c) => (
                    <div key={c.commentId} className="rounded-lg border bg-muted/40 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <strong>{c.authorName}</strong>
                        <Badge variant="outline">{c.commentType}</Badge>
                      </div>
                      <p className="mt-1">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}

              {isFaculty && (
                <div className="flex gap-2 pt-2">
                  <Input
                    placeholder="Write structured faculty advice..."
                    value={adviceDrafts[idea.ideaId] ?? ''}
                    onChange={(e) =>
                      setAdviceDrafts((prev) => ({ ...prev, [idea.ideaId]: e.target.value }))
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!(adviceDrafts[idea.ideaId]?.trim()) || adviceMutation.isPending}
                    onClick={() =>
                      adviceMutation.mutate({
                        ideaId: idea.ideaId,
                        body: adviceDrafts[idea.ideaId]!,
                      })
                    }
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    Advise
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
