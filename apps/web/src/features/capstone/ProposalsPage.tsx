import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CapstoneLookupsDto,
  CapstoneTopicDto,
  OriginalityMatchDto,
  ProposalDto,
  TeamDto,
} from '@iuccarp/shared';
import { AlertTriangle, CheckCircle2, FolderGit2, Save, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch, ApiError } from '@/lib/api';

export function ProposalsPage() {
  const queryClient = useQueryClient();

  const [teamName, setTeamName] = useState('');
  const [memberEmails, setMemberEmails] = useState('');
  const [teamError, setTeamError] = useState<string | null>(null);

  // Draft editor state
  const [editingProposalId, setEditingProposalId] = useState<number | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [selectedSupervisorId, setSelectedSupervisorId] = useState('');
  const [title, setTitle] = useState('');
  const [abstractText, setAbstractText] = useState('');
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [originalityMatches, setOriginalityMatches] = useState<OriginalityMatchDto[]>([]);
  const [proposalError, setProposalError] = useState<string | null>(null);

  const lookupsQuery = useQuery({
    queryKey: ['capstone', 'lookups'],
    queryFn: () => apiFetch<CapstoneLookupsDto>('/api/v1/capstone/lookups'),
  });
  const topicsQuery = useQuery({
    queryKey: ['capstone', 'topics'],
    queryFn: () => apiFetch<{ items: CapstoneTopicDto[] }>('/api/v1/capstone/topics'),
  });
  const teamsQuery = useQuery({
    queryKey: ['capstone', 'teams'],
    queryFn: () => apiFetch<{ items: TeamDto[] }>('/api/v1/capstone/teams'),
  });
  const proposalsQuery = useQuery({
    queryKey: ['capstone', 'proposals'],
    queryFn: () => apiFetch<{ items: ProposalDto[] }>('/api/v1/capstone/proposals'),
  });

  const teams = teamsQuery.data?.items ?? [];
  const openTopics = (topicsQuery.data?.items ?? []).filter(
    (t) => t.status === 'open' && t.remainingSlots > 0
  );
  const supervisors = lookupsQuery.data?.supervisors ?? [];

  useEffect(() => {
    if (!selectedTeamId && teams[0]) setSelectedTeamId(String(teams[0].teamId));
  }, [teams, selectedTeamId]);

  useEffect(() => {
    if (!selectedSupervisorId && supervisors[0]) {
      setSelectedSupervisorId(String(supervisors[0].userId));
    }
  }, [supervisors, selectedSupervisorId]);

  // 30-second draft auto-save (FR-05 / NFR-08)
  useEffect(() => {
    if (!editingProposalId) return;
    const timer = window.setInterval(async () => {
      if (title.trim().length < 4 || abstractText.trim().length < 10) return;
      try {
        const res = await apiFetch<{ item: ProposalDto }>(
          `/api/v1/capstone/proposals/${editingProposalId}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              topicId: selectedTopicId ? Number(selectedTopicId) : null,
              supervisorId: Number(selectedSupervisorId),
              title,
              abstract: abstractText,
            }),
          }
        );
        setLastSavedLabel(new Date(res.item.lastSavedAt).toLocaleTimeString());
        void queryClient.invalidateQueries({ queryKey: ['capstone', 'proposals'] });
      } catch {
        // Silent retry on next 30s tick
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [
    editingProposalId,
    selectedTopicId,
    selectedSupervisorId,
    title,
    abstractText,
    queryClient,
  ]);

  const createTeamMutation = useMutation({
    mutationFn: (payload: { name: string; memberEmails: string[] }) =>
      apiFetch<{ item: TeamDto }>('/api/v1/capstone/teams', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setTeamName('');
      setMemberEmails('');
      setTeamError(null);
      setSelectedTeamId(String(res.item.teamId));
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'teams'] });
    },
    onError: (err) => setTeamError(err instanceof ApiError ? err.message : 'Failed to create team'),
  });

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      if (editingProposalId) {
        return apiFetch<{ item: ProposalDto }>(
          `/api/v1/capstone/proposals/${editingProposalId}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              topicId: selectedTopicId ? Number(selectedTopicId) : null,
              supervisorId: Number(selectedSupervisorId),
              title,
              abstract: abstractText,
            }),
          }
        );
      }
      return apiFetch<{ item: ProposalDto }>('/api/v1/capstone/proposals', {
        method: 'POST',
        body: JSON.stringify({
          teamId: Number(selectedTeamId),
          topicId: selectedTopicId ? Number(selectedTopicId) : null,
          supervisorId: Number(selectedSupervisorId),
          title,
          abstract: abstractText,
        }),
      });
    },
    onSuccess: (res) => {
      setEditingProposalId(res.item.proposalId);
      setLastSavedLabel(new Date(res.item.lastSavedAt).toLocaleTimeString());
      setProposalError(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'proposals'] });
    },
    onError: (err) =>
      setProposalError(err instanceof ApiError ? err.message : 'Failed to save draft'),
  });

  const submitMutation = useMutation({
    mutationFn: (proposalId: number) =>
      apiFetch<{
        proposal: ProposalDto;
        originalityMatches: OriginalityMatchDto[];
        receiptId: string;
      }>(`/api/v1/capstone/proposals/${proposalId}/submit`, { method: 'POST' }),
    onSuccess: (res) => {
      setReceipt(res.receiptId);
      setOriginalityMatches(res.originalityMatches);
      setEditingProposalId(null);
      setTitle('');
      setAbstractText('');
      setProposalError(null);
      void queryClient.invalidateQueries({ queryKey: ['capstone', 'proposals'] });
    },
    onError: (err) =>
      setProposalError(err instanceof ApiError ? err.message : 'Submission failed'),
  });

  const checkOriginalityMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ matches: OriginalityMatchDto[] }>('/api/v1/capstone/originality-check', {
        method: 'POST',
        body: JSON.stringify({ title, abstract: abstractText }),
      }),
    onSuccess: (res) => setOriginalityMatches(res.matches),
  });

  const handleCreateTeam = (e: FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    const emails = memberEmails
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    createTeamMutation.mutate({ name: teamName, memberEmails: emails });
  };

  const loadDraftIntoEditor = (p: ProposalDto) => {
    setEditingProposalId(p.proposalId);
    setSelectedTeamId(String(p.teamId));
    setSelectedTopicId(p.topicId ? String(p.topicId) : '');
    setSelectedSupervisorId(String(p.supervisorId));
    setTitle(p.title);
    setAbstractText(p.abstract);
    setLastSavedLabel(new Date(p.lastSavedAt).toLocaleTimeString());
    setProposalError(null);
  };

  return (
    <div className="space-y-6">
      <PageHero
        area="capstone"
        eyebrow="TEAM & PROPOSAL WORKFLOW"
        title="Capstone Teams & Proposals"
        subtitle="Form your capstone team, draft and auto-save proposals, verify originality, and submit to supervisors before the deadline."
        stats={[
          { label: 'My Teams', value: String(teams.length) },
          ...(lookupsQuery.data?.proposalDeadlineAt
            ? [
                {
                  label: 'Proposal Deadline',
                  value: new Date(lookupsQuery.data.proposalDeadlineAt).toLocaleDateString(),
                },
              ]
            : []),
        ]}
      />

      {receipt && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
          <CheckCircle2 className="h-5 w-5 text-primary" />
          <span>
            Proposal submitted! Confirmation receipt: <strong>{receipt}</strong>
          </span>
        </div>
      )}

      {/* Team Builder */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Capstone Teams ({teams.length})</CardTitle>
          <CardDescription>Create a team or invite active EWU teammates by email.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {teams.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {teams.map((tm) => (
                <div key={tm.teamId} className="rounded-lg border bg-muted/30 p-3 text-xs">
                  <div className="font-semibold text-sm">{tm.name}</div>
                  <div className="mt-1 text-muted-foreground">
                    Members: {tm.members.map((m) => m.fullName).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateTeam} className="grid gap-3 sm:grid-cols-3 sm:items-end">
            {teamError && <p className="text-sm text-destructive sm:col-span-3">{teamError}</p>}
            <div className="space-y-1">
              <Label htmlFor="tm-name">New Team Name</Label>
              <Input
                id="tm-name"
                required
                placeholder="Team Horizon"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tm-members">Teammate Emails (comma-separated, optional)</Label>
              <Input
                id="tm-members"
                placeholder="2024-3-60-002@std.ewubd.edu"
                value={memberEmails}
                onChange={(e) => setMemberEmails(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={createTeamMutation.isPending}>
              Create Team
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Proposal Editor */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              {editingProposalId ? `Editing Proposal #${editingProposalId}` : 'New Proposal Draft'}
            </CardTitle>
            <CardDescription>
              {lastSavedLabel
                ? `Last saved at ${lastSavedLabel} (auto-saves every 30s)`
                : 'Save a draft to enable 30-second auto-save.'}
            </CardDescription>
          </div>
          {editingProposalId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingProposalId(null);
                setTitle('');
                setAbstractText('');
                setLastSavedLabel(null);
              }}
            >
              New Draft
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {proposalError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {proposalError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="p-team">Team</Label>
              <select
                id="p-team"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                disabled={Boolean(editingProposalId)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {teams.map((tm) => (
                  <option key={tm.teamId} value={tm.teamId}>
                    {tm.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-topic">Faculty Topic (optional)</Label>
              <select
                id="p-topic"
                value={selectedTopicId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedTopicId(nextId);
                  const found = openTopics.find((t) => String(t.topicId) === nextId);
                  if (found) setSelectedSupervisorId(String(found.facultyId));
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Custom Team Proposal</option>
                {openTopics.map((tp) => (
                  <option key={tp.topicId} value={tp.topicId}>
                    {tp.title} ({tp.remainingSlots} left)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="p-sup">Preferred Supervisor</Label>
              <select
                id="p-sup"
                value={selectedSupervisorId}
                onChange={(e) => setSelectedSupervisorId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {supervisors.map((s) => (
                  <option key={s.userId} value={s.userId}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="p-title">Proposal Title</Label>
            <Input id="p-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p-abs">Abstract</Label>
            <textarea
              id="p-abs"
              rows={4}
              value={abstractText}
              onChange={(e) => setAbstractText(e.target.value)}
              className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!selectedTeamId || !selectedSupervisorId || saveDraftMutation.isPending}
              onClick={() => saveDraftMutation.mutate()}
            >
              <Save className="h-4 w-4" />
              Save Draft
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={title.trim().length < 2 || abstractText.trim().length < 5}
              onClick={() => checkOriginalityMutation.mutate()}
            >
              Check Originality
            </Button>
            {editingProposalId && (
              <Button
                type="button"
                disabled={submitMutation.isPending}
                onClick={() => submitMutation.mutate(editingProposalId)}
              >
                <Send className="h-4 w-4" />
                Submit Proposal
              </Button>
            )}
          </div>

          {originalityMatches.length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Originality Check Flagged {originalityMatches.length} Similar Archive(s)</span>
              </div>
              {originalityMatches.map((m) => (
                <div key={m.archiveId} className="rounded-lg border bg-background p-2.5 space-y-1">
                  <div className="font-semibold">
                    {m.title} ({m.projectYear})
                  </div>
                  <div>
                    <strong>Limitations:</strong> {m.limitations}
                  </div>
                  <div>
                    <strong>Future Work:</strong> {m.futureWork}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Proposals List */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Your Team Proposals</h2>
        {(proposalsQuery.data?.items ?? []).map((p) => (
          <Card key={p.proposalId}>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
                  Team: {p.teamName} · Supervisor: {p.supervisorName}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {(p.status === 'draft' || p.status === 'revision_requested') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => loadDraftIntoEditor(p)}
                  >
                    Edit Draft
                  </Button>
                )}
                {(p.status === 'draft' || p.status === 'revision_requested') && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => submitMutation.mutate(p.proposalId)}
                  >
                    Submit
                  </Button>
                )}
                <Button asChild size="sm" variant="secondary">
                  <Link to={`/app/capstone/projects/${p.proposalId}`}>
                    <FolderGit2 className="h-4 w-4" />
                    Shared Project Record
                  </Link>
                </Button>
              </div>
            </CardHeader>
            {p.decisionNote && (
              <CardContent className="text-xs text-muted-foreground">
                <strong>Supervisor Note:</strong> {p.decisionNote}
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
