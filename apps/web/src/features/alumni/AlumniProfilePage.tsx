import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ALUMNI_CONTACT_METHOD_ENUM,
  ALUMNI_FIELD_VISIBILITY_ENUM,
  ALUMNI_PRIVACY_FIELDS,
  DEFAULT_ALUMNI_FIELD_PRIVACY,
  FEED_POST_TYPE_ENUM,
  type AlumniContactMethod,
  type AlumniFieldVisibility,
  type AlumniOwnProfileDto,
  type AlumniPrivacyField,
  type AlumniPrivacyMap,
  type FeedPostDto,
  type FeedPostType,
} from '@iuccarp/shared';
import { Lock, Send, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch, ApiError } from '@/lib/api';

const FIELD_LABELS: Record<AlumniPrivacyField, string> = {
  organization: 'Organization / Company (public by default)',
  batch_year: 'Batch Year',
  graduation_year: 'Graduation Year',
  current_position: 'Current Position / Role',
  industry: 'Industry',
  career_path: 'Career Path Summary',
  higher_studies: 'Higher Studies',
  linkedin_url: 'LinkedIn Profile URL',
  email: 'Personal / Account Email (hidden unless Public)',
  phone: 'Mobile Phone Number (hidden unless Public)',
};

export function AlumniProfilePage() {
  const queryClient = useQueryClient();

  const [batchYear, setBatchYear] = useState('2019');
  const [graduationYear, setGraduationYear] = useState('2023');
  const [currentPosition, setCurrentPosition] = useState('');
  const [organization, setOrganization] = useState('');
  const [industry, setIndustry] = useState('');
  const [careerPath, setCareerPath] = useState('');
  const [higherStudies, setHigherStudies] = useState('');
  const [preferredContact, setPreferredContact] = useState<AlumniContactMethod>('in_platform');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [privacy, setPrivacy] = useState<AlumniPrivacyMap>({ ...DEFAULT_ALUMNI_FIELD_PRIVACY });

  const [postType, setPostType] = useState<FeedPostType>('advice');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');

  const [banner, setBanner] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ['alumni', 'profile', 'me'],
    queryFn: () => apiFetch<{ profile: AlumniOwnProfileDto }>('/api/v1/alumni/profile/me'),
  });

  const feedQuery = useQuery({
    queryKey: ['alumni', 'feed', 'all'],
    queryFn: () => apiFetch<{ items: FeedPostDto[] }>('/api/v1/alumni/feed'),
  });

  useEffect(() => {
    const p = profileQuery.data?.profile;
    if (!p) return;
    setBatchYear(String(p.batchYear));
    setGraduationYear(String(p.graduationYear));
    setCurrentPosition(p.currentPosition ?? '');
    setOrganization(p.organization ?? '');
    setIndustry(p.industry ?? '');
    setCareerPath(p.careerPath ?? '');
    setHigherStudies(p.higherStudies ?? '');
    setPreferredContact(p.preferredContact);
    setLinkedinUrl(p.linkedinUrl ?? '');
    setPrivacy({ ...DEFAULT_ALUMNI_FIELD_PRIVACY, ...p.privacy });
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ profile: AlumniOwnProfileDto }>('/api/v1/alumni/profile/me', {
        method: 'PUT',
        body: JSON.stringify({
          batchYear: Number(batchYear),
          graduationYear: Number(graduationYear),
          currentPosition: currentPosition.trim() || null,
          organization: organization.trim() || null,
          industry: industry.trim() || null,
          careerPath: careerPath.trim() || null,
          higherStudies: higherStudies.trim() || null,
          preferredContact,
          linkedinUrl: linkedinUrl.trim() || null,
          privacy,
        }),
      }),
    onSuccess: () => {
      setErrMsg(null);
      setBanner('Alumni profile & field privacy toggles saved and applied immediately.');
      void queryClient.invalidateQueries({ queryKey: ['alumni', 'profile', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['alumni', 'directory'] });
    },
    onError: (err) => {
      setBanner(null);
      setErrMsg(err instanceof ApiError ? err.message : 'Failed to save profile');
    },
  });

  const postMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/alumni/feed', {
        method: 'POST',
        body: JSON.stringify({ postType, title: postTitle, body: postBody }),
      }),
    onSuccess: () => {
      setPostTitle('');
      setPostBody('');
      setErrMsg(null);
      setBanner('Community feed post published to EWU students and alumni.');
      void queryClient.invalidateQueries({ queryKey: ['alumni', 'feed'] });
    },
    onError: (err) => {
      setBanner(null);
      setErrMsg(err instanceof ApiError ? err.message : 'Failed to publish post');
    },
  });

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const handlePost = (e: FormEvent) => {
    e.preventDefault();
    postMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHero
        area="alumni"
        eyebrow="ALUMNI PROFILE & PRIVACY"
        title="Alumni Profile & Privacy Controls"
        subtitle="Update your career journey, publish community advice posts, and control field-by-field directory visibility."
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

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Career & Academic Details
            </CardTitle>
            <CardDescription>
              Update your career milestones and choose how students reach out.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="al-batch">Batch Year</Label>
                <Input
                  id="al-batch"
                  type="number"
                  value={batchYear}
                  onChange={(e) => setBatchYear(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="al-grad">Graduation Year</Label>
                <Input
                  id="al-grad"
                  type="number"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="al-org">Organization</Label>
              <Input
                id="al-org"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="al-pos">Current Position</Label>
                <Input
                  id="al-pos"
                  value={currentPosition}
                  onChange={(e) => setCurrentPosition(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="al-ind">Industry</Label>
                <Input
                  id="al-ind"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="al-path">Career Path</Label>
              <textarea
                id="al-path"
                rows={3}
                value={careerPath}
                onChange={(e) => setCareerPath(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="al-hs">Higher Studies</Label>
              <Input
                id="al-hs"
                value={higherStudies}
                onChange={(e) => setHigherStudies(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="al-contact">Preferred Contact</Label>
                <select
                  id="al-contact"
                  value={preferredContact}
                  onChange={(e) => setPreferredContact(e.target.value as AlumniContactMethod)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {ALUMNI_CONTACT_METHOD_ENUM.map((c) => (
                    <option key={c} value={c}>
                      {c.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="al-li">LinkedIn URL</Label>
                <Input
                  id="al-li"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              Per-Field Privacy Toggles
            </CardTitle>
            <CardDescription>
              Default: only Organization is public. Personal phone and email are omitted from all API responses unless set to Public.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {ALUMNI_PRIVACY_FIELDS.map((field) => (
              <div
                key={field}
                className="flex flex-col gap-1.5 rounded-lg border p-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <Label htmlFor={`priv-${field}`} className="text-xs font-medium">
                  {FIELD_LABELS[field]}
                </Label>
                <select
                  id={`priv-${field}`}
                  value={privacy[field]}
                  onChange={(e) =>
                    setPrivacy((prev) => ({
                      ...prev,
                      [field]: e.target.value as AlumniFieldVisibility,
                    }))
                  }
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-xs sm:w-40"
                >
                  {ALUMNI_FIELD_VISIBILITY_ENUM.map((vis) => (
                    <option key={vis} value={vis}>
                      {vis.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <Button type="submit" className="mt-4 w-full" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Profile & Privacy Toggles'}
            </Button>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Share in the Community Feed</CardTitle>
          <CardDescription>
            Publish your career story, advice, or referral openings to guide current EWU students.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handlePost} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="feed-type">Post Type</Label>
              <select
                id="feed-type"
                value={postType}
                onChange={(e) => setPostType(e.target.value as FeedPostType)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {FEED_POST_TYPE_ENUM.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="feed-title">Headline</Label>
              <Input
                id="feed-title"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="e.g. Tips for cracking graduate engineering interviews"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="feed-body">Message</Label>
              <textarea
                id="feed-body"
                required
                rows={4}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" disabled={postMutation.isPending}>
              <Send className="mr-1.5 h-4 w-4" />
              {postMutation.isPending ? 'Publishing...' : 'Publish Feed Post'}
            </Button>
          </form>

          <div className="space-y-2.5">
            <p className="text-sm font-medium">Recent Community Posts</p>
            {(feedQuery.data?.items ?? []).slice(0, 4).map((p) => (
              <div key={p.postId} className="rounded-lg border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{p.title}</span>
                  <Badge variant="outline">{p.postType.replace('_', ' ')}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {p.alumnusName} • {new Date(p.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
