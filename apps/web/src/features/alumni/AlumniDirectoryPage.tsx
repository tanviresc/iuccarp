import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FEED_POST_TYPE_ENUM,
  MENTORSHIP_REQUEST_TYPE_ENUM,
  type AlumniDirectoryItemDto,
  type FeedPostDto,
  type FeedPostType,
  type MentorshipRequestType,
} from '@iuccarp/shared';
import { ExternalLink, Mail, MessageSquarePlus, Phone, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

const POST_TYPE_LABELS: Record<FeedPostType, string> = {
  career_path: 'Career Path',
  advice: 'Advice',
  job_referral: 'Job Referral',
};

export function AlumniDirectoryPage() {
  const { data } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = data?.user.role === 'student';

  const [tab, setTab] = useState<'directory' | 'feed'>('directory');
  const [q, setQ] = useState('');
  const [company, setCompany] = useState('');
  const [industry, setIndustry] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [batch, setBatch] = useState('');
  const [expertise, setExpertise] = useState('');
  const [feedFilter, setFeedFilter] = useState<'' | FeedPostType>('');

  const [targetAlumnus, setTargetAlumnus] = useState<AlumniDirectoryItemDto | null>(null);
  const [requestType, setRequestType] = useState<MentorshipRequestType>('mentorship');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const directoryQuery = useQuery({
    queryKey: ['alumni', 'directory', q, company, industry, roleFilter, batch, expertise],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (company.trim()) params.set('company', company.trim());
      if (industry.trim()) params.set('industry', industry.trim());
      if (roleFilter.trim()) params.set('role', roleFilter.trim());
      if (/^\d{4}$/.test(batch.trim())) params.set('batch', batch.trim());
      if (expertise.trim()) params.set('expertise', expertise.trim());
      const qs = params.toString();
      return apiFetch<{ items: AlumniDirectoryItemDto[] }>(
        `/api/v1/alumni/directory${qs ? `?${qs}` : ''}`
      );
    },
  });

  const feedQuery = useQuery({
    queryKey: ['alumni', 'feed', feedFilter],
    queryFn: () => {
      const qs = feedFilter ? `?postType=${encodeURIComponent(feedFilter)}` : '';
      return apiFetch<{ items: FeedPostDto[] }>(`/api/v1/alumni/feed${qs}`);
    },
  });

  const mentorshipMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/alumni/mentorship', {
        method: 'POST',
        body: JSON.stringify({
          alumnusId: targetAlumnus!.userId,
          requestType,
          topic,
          message,
        }),
      }),
    onSuccess: () => {
      setTargetAlumnus(null);
      setTopic('');
      setMessage('');
      setModalError(null);
      setBanner('Mentorship / referral request sent! Check My Mentorship to track replies.');
      void queryClient.invalidateQueries({ queryKey: ['alumni', 'mentorship'] });
    },
    onError: (err) => {
      setModalError(err instanceof ApiError ? err.message : 'Failed to send request');
    },
  });

  const alumniList = directoryQuery.data?.items ?? [];
  const feedList = feedQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHero
        area="alumni"
        eyebrow="ALUMNI NETWORK"
        title="Alumni Directory & Community Feed"
        subtitle="Connect with verified EWU alumni across industry and academia. Only fields permitted by each alumnus's privacy settings are shown."
        stats={[
          { label: 'Verified Alumni Shown', value: String(alumniList.length) },
          { label: 'Community Posts', value: String(feedList.length) },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => setTab('directory')}
              className={
                tab === 'directory'
                  ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                  : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
              }
            >
              <Users className="mr-1.5 h-4 w-4" />
              Verified Directory
            </Button>
            <Button
              type="button"
              onClick={() => setTab('feed')}
              className={
                tab === 'feed'
                  ? 'rounded-full bg-white text-[#000055] hover:bg-indigo-50'
                  : 'rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white'
              }
            >
              Community Feed
            </Button>
          </div>
        }
      />

      {banner && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {banner}
        </div>
      )}

      {tab === 'directory' ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-4 w-4" />
                Search Verified Alumni
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="space-y-1">
                <Label htmlFor="dir-q">Keyword</Label>
                <Input
                  id="dir-q"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Name, topic..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dir-company">Company</Label>
                <Input
                  id="dir-company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Organization"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dir-industry">Industry</Label>
                <Input
                  id="dir-industry"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Cloud, FinTech..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dir-role">Role</Label>
                <Input
                  id="dir-role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  placeholder="Engineer, CTO..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dir-batch">Batch Year</Label>
                <Input
                  id="dir-batch"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  placeholder="e.g. 2018"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dir-exp">Expertise</Label>
                <Input
                  id="dir-exp"
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  placeholder="Distributed, AI..."
                />
              </div>
            </CardContent>
          </Card>

          {directoryQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading verified alumni...</p>
          ) : alumniList.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No verified alumni match your search filters.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {alumniList.map((a) => (
                <Card key={a.userId}>
                  <CardHeader className="flex flex-row items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg">{a.fullName}</CardTitle>
                      <CardDescription>
                        {a.currentPosition ?? 'EWU Alumnus'}
                        {a.organization ? ` @ ${a.organization}` : ''}
                      </CardDescription>
                    </div>
                    <Badge variant="outline">
                      Contact: {a.preferredContact.replace('_', ' ')}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {a.batchYear && <Badge variant="secondary">Batch {a.batchYear}</Badge>}
                      {a.graduationYear && (
                        <Badge variant="secondary">Class of {a.graduationYear}</Badge>
                      )}
                      {a.industry && <Badge variant="secondary">{a.industry}</Badge>}
                    </div>
                    {a.careerPath && (
                      <p className="text-xs text-muted-foreground">
                        <strong>Career Path:</strong> {a.careerPath}
                      </p>
                    )}
                    {a.higherStudies && (
                      <p className="text-xs text-muted-foreground">
                        <strong>Higher Studies:</strong> {a.higherStudies}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                      {a.linkedinUrl && (
                        <a
                          href={a.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary underline"
                        >
                          LinkedIn
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {a.publicEmail && (
                        <span className="inline-flex items-center gap-1 text-foreground">
                          <Mail className="h-3.5 w-3.5 text-primary" />
                          {a.publicEmail}
                        </span>
                      )}
                      {a.publicPhone && (
                        <span className="inline-flex items-center gap-1 text-foreground">
                          <Phone className="h-3.5 w-3.5 text-primary" />
                          {a.publicPhone}
                        </span>
                      )}
                    </div>

                    {isStudent && (
                      <div className="pt-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setTargetAlumnus(a);
                            setRequestType('mentorship');
                            setTopic('');
                            setMessage('');
                            setModalError(null);
                          }}
                        >
                          <MessageSquarePlus className="mr-1.5 h-4 w-4" />
                          Request Mentorship / Referral
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={feedFilter === '' ? 'default' : 'outline'}
              onClick={() => setFeedFilter('')}
            >
              All Posts
            </Button>
            {FEED_POST_TYPE_ENUM.map((pt) => (
              <Button
                key={pt}
                type="button"
                size="sm"
                variant={feedFilter === pt ? 'default' : 'outline'}
                onClick={() => setFeedFilter(pt)}
              >
                {POST_TYPE_LABELS[pt]}
              </Button>
            ))}
          </div>

          {feedQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading community feed...</p>
          ) : feedList.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No posts in the alumni community feed yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {feedList.map((post) => (
                <Card key={post.postId}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Badge variant="secondary" className="mb-1.5">
                          {POST_TYPE_LABELS[post.postType]}
                        </Badge>
                        <CardTitle className="text-base">{post.title}</CardTitle>
                        <CardDescription>
                          {post.alumnusName}
                          {post.alumnusOrganization ? ` • ${post.alumnusOrganization}` : ''} •{' '}
                          {new Date(post.createdAt).toLocaleString()}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    <p className="whitespace-pre-wrap">{post.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(targetAlumnus)}
        onOpenChange={(open) => !open && setTargetAlumnus(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Mentorship / Referral</DialogTitle>
            <DialogDescription>
              Send a structured request to {targetAlumnus?.fullName}.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              mentorshipMutation.mutate();
            }}
            className="space-y-3"
          >
            {modalError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {modalError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="mr-type">Request Type</Label>
              <select
                id="mr-type"
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as MentorshipRequestType)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {MENTORSHIP_REQUEST_TYPE_ENUM.map((t) => (
                  <option key={t} value={t}>
                    {t === 'mentorship' ? 'Career Mentorship' : 'Job / Internship Referral'}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-topic">Topic</Label>
              <Input
                id="mr-topic"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Preparing for backend engineering interviews"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-msg">Structured Message</Label>
              <textarea
                id="mr-msg"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Introduce your background, portfolio/capstone focus, and specific questions..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTargetAlumnus(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mentorshipMutation.isPending}>
                {mentorshipMutation.isPending ? 'Sending...' : 'Send Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
