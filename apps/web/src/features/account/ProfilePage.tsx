import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupportedLanguage, UserProfileDto } from '@iuccarp/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';

export function ProfilePage() {
  const { t: tCommon } = useTranslation('common');
  const { t: tErrors } = useTranslation('errors');
  const { changeLanguage } = useAuth();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['accounts', 'profile'],
    queryFn: () => apiFetch<{ profile: UserProfileDto }>('/api/v1/accounts/profile'),
  });

  const profile = profileQuery.data?.profile;

  const [fullName, setFullName] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>('en');
  const [designation, setDesignation] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [allowsDirectOutreach, setAllowsDirectOutreach] = useState(false);
  const [recruitmentEmail, setRecruitmentEmail] = useState('');
  const [currentPosition, setCurrentPosition] = useState('');
  const [organization, setOrganization] = useState('');
  const [careerPath, setCareerPath] = useState('');
  const [higherStudies, setHigherStudies] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwNotice, setPwNotice] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [transitionEmail, setTransitionEmail] = useState('');
  const [batchYear, setBatchYear] = useState('2022');
  const [graduationYear, setGraduationYear] = useState('2026');
  const [transitionMsg, setTransitionMsg] = useState<string | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setPersonalEmail(profile.personalEmail ?? '');
    setMobile(profile.mobile ?? '');
    setPreferredLanguage(profile.preferredLanguage);
    setTransitionEmail(profile.personalEmail ?? '');
    if (profile.facultyProfile) {
      setDesignation(profile.facultyProfile.designation);
    }
    if (profile.employerProfile) {
      setOrganizationName(profile.employerProfile.organizationName);
      setIndustry(profile.employerProfile.industry ?? '');
      setWebsite(profile.employerProfile.website ?? '');
      setAllowsDirectOutreach(profile.employerProfile.allowsDirectOutreach);
      setRecruitmentEmail(profile.employerProfile.recruitmentEmail ?? '');
    }
    if (profile.alumniProfile) {
      setCurrentPosition(profile.alumniProfile.currentPosition ?? '');
      setOrganization(profile.alumniProfile.organization ?? '');
      setIndustry(profile.alumniProfile.industry ?? '');
      setCareerPath(profile.alumniProfile.careerPath ?? '');
      setHigherStudies(profile.alumniProfile.higherStudies ?? '');
      setLinkedinUrl(profile.alumniProfile.linkedinUrl ?? '');
    }
  }, [profile]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ profile: UserProfileDto }>('/api/v1/accounts/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(['accounts', 'profile'], res);
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      void changeLanguage(res.profile.preferredLanguage);
      setProfileNotice('Profile saved.');
      setProfileError(null);
    },
    onError: (err) => {
      setProfileNotice(null);
      setProfileError(
        err instanceof ApiError
          ? tErrors(err.code, { defaultValue: err.message })
          : tErrors('INTERNAL_ERROR')
      );
    },
  });

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const payload: Record<string, unknown> = {
      fullName,
      personalEmail: personalEmail.trim() || null,
      mobile: mobile.trim() || null,
      preferredLanguage,
    };
    if (profile.role === 'faculty') payload.designation = designation;
    if (profile.role === 'employer') {
      payload.organizationName = organizationName;
      payload.industry = industry.trim() || null;
      payload.website = website.trim() || null;
      payload.allowsDirectOutreach = allowsDirectOutreach;
      payload.recruitmentEmail = recruitmentEmail.trim() || null;
    }
    if (profile.role === 'alumni') {
      payload.currentPosition = currentPosition.trim() || null;
      payload.organization = organization.trim() || null;
      payload.industry = industry.trim() || null;
      payload.careerPath = careerPath.trim() || null;
      payload.higherStudies = higherStudies.trim() || null;
      payload.linkedinUrl = linkedinUrl.trim() || null;
    }
    updateProfileMutation.mutate(payload);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwNotice(null);
    setPwError(null);
    try {
      await apiFetch('/api/v1/accounts/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwNotice('Password updated.');
    } catch (err) {
      setPwError(
        err instanceof ApiError
          ? tErrors(err.code, { defaultValue: err.message })
          : tErrors('INTERNAL_ERROR')
      );
    }
  };

  const handleAlumniTransition = async (e: FormEvent) => {
    e.preventDefault();
    setTransitionMsg(null);
    setTransitionError(null);
    try {
      await apiFetch('/api/v1/accounts/request-alumni-transition', {
        method: 'POST',
        body: JSON.stringify({
          personalEmail: transitionEmail,
          batchYear: Number(batchYear),
          graduationYear: Number(graduationYear),
        }),
      });
      setTransitionMsg('Transition request submitted to Career Office Admin.');
      void queryClient.invalidateQueries({ queryKey: ['accounts', 'profile'] });
    } catch (err) {
      setTransitionError(
        err instanceof ApiError
          ? tErrors(err.code, { defaultValue: err.message })
          : tErrors('INTERNAL_ERROR')
      );
    }
  };

  if (profileQuery.isLoading || !profile) {
    return <p className="text-sm text-muted-foreground">{tCommon('loading')}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{tCommon('profile')}</h1>
          <p className="text-sm text-muted-foreground">{profile.email}</p>
        </div>
        <Badge>{profile.role}</Badge>
      </div>

      {profile.role === 'student' && !profile.personalEmail && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          Add a personal email below so you keep access to your account after graduation when converting to Alumni.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contact & Role Details</CardTitle>
          <CardDescription>Mobile numbers are encrypted at rest with AES-256-GCM.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {profileError}
              </div>
            )}
            {profileNotice && (
              <div className="rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm">
                {profileNotice}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-name">Full name</Label>
                <Input id="p-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-personal">Personal email</Label>
                <Input
                  id="p-personal"
                  type="email"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-mobile">Mobile number</Label>
                <Input id="p-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-lang">Preferred language</Label>
                <select
                  id="p-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bangla)</option>
                </select>
              </div>
            </div>

            {profile.role === 'faculty' && (
              <div className="space-y-1.5">
                <Label htmlFor="p-desig">Designation</Label>
                <Input id="p-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} />
              </div>
            )}

            {profile.role === 'employer' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-org">Organization name</Label>
                  <Input
                    id="p-org"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-ind">Industry</Label>
                  <Input id="p-ind" value={industry} onChange={(e) => setIndustry(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-web">Website</Label>
                  <Input id="p-web" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-rec">Recruitment email</Label>
                  <Input
                    id="p-rec"
                    type="email"
                    value={recruitmentEmail}
                    onChange={(e) => setRecruitmentEmail(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={allowsDirectOutreach}
                    onChange={(e) => setAllowsDirectOutreach(e.target.checked)}
                  />
                  <span>Allow students to see recruitment email directly</span>
                </label>
              </div>
            )}

            {profile.role === 'alumni' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-pos">Current position</Label>
                  <Input
                    id="p-pos"
                    value={currentPosition}
                    onChange={(e) => setCurrentPosition(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-aorg">Organization</Label>
                  <Input
                    id="p-aorg"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="p-li">LinkedIn URL</Label>
                  <Input
                    id="p-li"
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                  />
                </div>
              </div>
            )}

            <Button type="submit" disabled={updateProfileMutation.isPending}>
              {tCommon('save')}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="grid gap-4 sm:grid-cols-3 sm:items-end">
            {pwError && <p className="text-sm text-destructive sm:col-span-3">{pwError}</p>}
            {pwNotice && <p className="text-sm text-primary sm:col-span-3">{pwNotice}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="pw-cur">Current password</Label>
              <Input
                id="pw-cur"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-new">New password</Label>
              <Input
                id="pw-new"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit">Update Password</Button>
          </form>
        </CardContent>
      </Card>

      {profile.role === 'student' && profile.status === 'active' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Graduating Student → Alumni Transition</CardTitle>
            <CardDescription>
              After graduation, request Admin approval to convert your account to Alumni using your personal email while keeping your history.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {profile.pendingVerificationRequest ? (
              <p className="text-sm text-muted-foreground">
                Your alumni transition request (#{profile.pendingVerificationRequest.requestId}) is currently{' '}
                <Badge variant="secondary">{profile.pendingVerificationRequest.status}</Badge>.
              </p>
            ) : (
              <form onSubmit={handleAlumniTransition} className="grid gap-4 sm:grid-cols-4 sm:items-end">
                {transitionError && (
                  <p className="text-sm text-destructive sm:col-span-4">{transitionError}</p>
                )}
                {transitionMsg && (
                  <p className="text-sm text-primary sm:col-span-4">{transitionMsg}</p>
                )}
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="tr-email">Personal email</Label>
                  <Input
                    id="tr-email"
                    type="email"
                    required
                    value={transitionEmail}
                    onChange={(e) => setTransitionEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-batch">Batch year</Label>
                  <Input
                    id="tr-batch"
                    type="number"
                    required
                    value={batchYear}
                    onChange={(e) => setBatchYear(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tr-grad">Graduation year</Label>
                  <Input
                    id="tr-grad"
                    type="number"
                    required
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                  />
                </div>
                <Button type="submit" className="sm:col-span-4 w-fit">
                  Request Alumni Conversion
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
