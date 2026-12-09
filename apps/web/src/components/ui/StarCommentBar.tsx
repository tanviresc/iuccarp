import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ArchiveCommentDto } from '@iuccarp/shared';
import { Check, MessageSquare, Pencil, Star, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

export function StarButton({
  archiveId,
  starCount = 0,
  starredByMe = false,
  onToggled,
}: {
  archiveId: number;
  starCount?: number;
  starredByMe?: boolean;
  onToggled?: () => void;
}) {
  const queryClient = useQueryClient();

  const toggleMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ starCount: number; starredByMe: boolean }>(
        `/api/v1/capstone/archive/${archiveId}/star`,
        { method: starredByMe ? 'DELETE' : 'POST' }
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'archive'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      onToggled?.();
    },
  });

  return (
    <Button
      type="button"
      variant={starredByMe ? 'default' : 'outline'}
      size="sm"
      disabled={toggleMutation.isPending}
      onClick={(e) => {
        e.stopPropagation();
        toggleMutation.mutate();
      }}
      className={cn('rounded-full gap-1.5', starredByMe && 'font-semibold')}
    >
      <Star className={cn('h-3.5 w-3.5', starredByMe && 'fill-current')} />
      <span>{starredByMe ? 'Starred' : 'Star'}</span>
      <span className="text-xs opacity-80">· {starCount}</span>
    </Button>
  );
}

export function ArchiveCommentsPanel({
  archiveId,
  initialExpanded = false,
  commentCount = 0,
}: {
  archiveId: number;
  initialExpanded?: boolean;
  commentCount?: number;
}) {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(initialExpanded);
  const [draftBody, setDraftBody] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const commentsQuery = useQuery({
    queryKey: ['capstone', 'archive', archiveId, 'comments'],
    queryFn: () =>
      apiFetch<{ items: ArchiveCommentDto[] }>(`/api/v1/capstone/archive/${archiveId}/comments`),
    enabled: open,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['capstone', 'archive', archiveId, 'comments'] });
    void queryClient.invalidateQueries({ queryKey: ['capstone', 'archive'] });
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
  };

  const createMutation = useMutation({
    mutationFn: (body: string) =>
      apiFetch<{ item: ArchiveCommentDto }>(`/api/v1/capstone/archive/${archiveId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      setDraftBody('');
      setErrorMsg(null);
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to post comment');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ commentId, body }: { commentId: number; body: string }) =>
      apiFetch<{ item: ArchiveCommentDto }>(`/api/v1/capstone/archive/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      setEditingId(null);
      setEditingBody('');
      setErrorMsg(null);
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update comment');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: number) =>
      apiFetch<{ ok: boolean }>(`/api/v1/capstone/archive/comments/${commentId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidateAll();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to delete comment');
    },
  });

  const comments = commentsQuery.data?.items ?? [];
  const displayCount = open ? comments.length : commentCount;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (draftBody.trim().length < 2) return;
    createMutation.mutate(draftBody.trim());
  };

  return (
    <div className="space-y-4">
      {!initialExpanded && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
          className="rounded-full gap-1.5"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Comments · {displayCount}</span>
        </Button>
      )}

      {open && (
        <div className="space-y-4 rounded-xl border bg-background/60 p-4">
          {errorMsg && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleCreate} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Share your feedback or question on this project..."
              minLength={2}
              maxLength={2000}
              className="flex h-10 flex-1 rounded-full border border-input bg-card px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending || draftBody.trim().length < 2}
              className="h-10 rounded-full px-5"
            >
              {createMutation.isPending ? 'Posting...' : 'Comment'}
            </Button>
          </form>

          {commentsQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No comments yet. Start the discussion.</p>
          ) : (
            <div className="divide-y">
              {comments.map((c) => {
                const isAuthor = data?.user.userId === c.userId;
                const canDelete = isAuthor || data?.user.role === 'admin';
                const isEditing = editingId === c.commentId;

                return (
                  <div key={c.commentId} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-semibold text-foreground">{c.authorName}</span>
                        <span className="text-muted-foreground">
                          {' '}
                          · {c.authorRole} · {c.createdAt.slice(0, 10)}
                          {c.isEdited ? ' · edited' : ''}
                        </span>
                      </div>
                      {(isAuthor || canDelete) && !isEditing && (
                        <div className="flex items-center gap-1">
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(c.commentId);
                                setEditingBody(c.body);
                              }}
                              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                              title="Edit comment"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteMutation.mutate(c.commentId)}
                              className="rounded p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                              title="Delete comment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingBody}
                          onChange={(e) => setEditingBody(e.target.value)}
                          className="h-9 flex-1 rounded-full border border-input bg-card px-3 text-sm"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={updateMutation.isPending || editingBody.trim().length < 2}
                          onClick={() =>
                            updateMutation.mutate({
                              commentId: c.commentId,
                              body: editingBody.trim(),
                            })
                          }
                          className="rounded-full"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(null);
                            setEditingBody('');
                          }}
                          className="rounded-full"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">{c.body}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
