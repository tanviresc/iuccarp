import { useQuery } from '@tanstack/react-query';
import {
  isPersonalEmail,
  isValidFacultyEmail,
  isValidStudentEmail,
  type DepartmentDto,
  type SupportedLanguage,
} from '@iuccarp/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

type SignupRole = 'student' | 'faculty' | 'employer' | 'alumni';

export function SignUpPage() {
  const { t, i18n } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const { t: tErrors } = useTranslation('errors');
  const navigate = useNavigate();

  const [role, setRole] = useState<SignupRole>('student');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(
    i18n.language.startsWith('bn') ? 'bn' : 'en'
  );

  // Student & Faculty
  const [departmentId, setDepartmentId] = useState<string>('1');
  const [admissionTerm, setAdmissionTerm] = useState('Fall 2024');
  const [expectedGraduationYear, setExpectedGraduationYear] = useState('2028');
  const [personalEmail, setPersonalEmail] = useState('');
  const [designation, setDesignation] = useState('Lecturer');
  const [isResearcher, setIsResearcher] = useState(false);

  // Employer
  const [organizationName, setOrganizationName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [allowsDirectOutreach, setAllowsDirectOutreach] = useState(false);
  const [recruitmentEmail, setRecruitmentEmail] = useState('');

  // Alumni (past graduate)
  const [universityId, setUniversityId] = useState('');
  const [batchYear, setBatchYear] = useState('2019');
  const [graduationYear, setGraduationYear] = useState('2023');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const deptQuery = useQuery({
    queryKey: ['lookups', 'departments'],
    queryFn: () => apiFetch<{ items: DepartmentDto[] }>('/api/v1/lookups/departments'),
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Early client feedback matching server domain rules
    if (role === 'student' && !isValidStudentEmail(email)) {
      setErrorMsg(tErrors('INVALID_ROLE_EMAIL_DOMAIN'));
      return;
    }
    if (role === 'faculty' && !isValidFacultyEmail(email)) {
      setErrorMsg(tErrors('INVALID_ROLE_EMAIL_DOMAIN'));
      return;
    }
    if (role === 'alumni' && !isPersonalEmail(email)) {
      setErrorMsg(tErrors('INVALID_ROLE_EMAIL_DOMAIN'));
      return;
    }

    const base = {
      role,
      fullName,
      email,
      password,
      mobile: mobile.trim() ? mobile.trim() : undefined,
      preferredLanguage,
    };

    let payload: Record<string, unknown> = base;
    if (role === 'student') {
      payload = {
        ...base,
        departmentId: Number(departmentId),
        admissionTerm,
        expectedGraduationYear: expectedGraduationYear ? Number(expectedGraduationYear) : undefined,
        personalEmail: personalEmail.trim() || undefined,
      };
    } else if (role === 'faculty') {
      payload = {
        ...base,
        departmentId: Number(departmentId),
        designation,
        isResearcher,
      };
    } else if (role === 'employer') {
      payload = {
        ...base,
        organizationName,
        industry: industry.trim() || undefined,
        website: website.trim() || undefined,
        officialEmail: officialEmail.trim() || undefined,
        allowsDirectOutreach,
        recruitmentEmail: recruitmentEmail.trim() || undefined,
      };
    } else if (role === 'alumni') {
      payload = {
        ...base,
        universityId,
        batchYear: Number(batchYear),
        graduationYear: Number(graduationYear),
      };
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/v1/accounts/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      navigate(`/confirm-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(tErrors(err.code, { defaultValue: err.message }));
      } else {
        setErrorMsg(tErrors('INTERNAL_ERROR'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const roles: SignupRole[] = ['student', 'faculty', 'employer', 'alumni'];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('signupTitle')}</CardTitle>
            <CardDescription>{t('signupSubtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {roles.map((r) => (
                <Button
                  key={r}
                  type="button"
                  variant={role === r ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setRole(r);
                    setErrorMsg(null);
                  }}
                >
                  {tCommon(`roles.${r}`)}
                </Button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">{t('fullNameLabel')}</Label>
                  <Input
                    id="fullName"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">{t('emailLabel')}</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    placeholder={
                      role === 'student'
                        ? '2024-3-60-044@std.ewubd.edu'
                        : role === 'faculty'
                          ? 'name@ewubd.edu'
                          : 'name@example.com'
                    }
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="password">{t('passwordLabel')}</Label>
                  <Input
                    id="password"
                    type="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mobile">{t('mobileLabel')}</Label>
                  <Input
                    id="mobile"
                    placeholder="+88017XXXXXXXX"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="preferredLanguage">{t('languageLabel')}</Label>
                <select
                  id="preferredLanguage"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bangla)</option>
                </select>
              </div>

              {(role === 'student' || role === 'faculty') && (
                <div className="space-y-1.5">
                  <Label htmlFor="departmentId">{t('departmentLabel')}</Label>
                  <select
                    id="departmentId"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    {(deptQuery.data?.items ?? []).map((d) => (
                      <option key={d.departmentId} value={d.departmentId}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'student' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="admissionTerm">{t('admissionTermLabel')}</Label>
                    <Input
                      id="admissionTerm"
                      required
                      value={admissionTerm}
                      onChange={(e) => setAdmissionTerm(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="expectedGrad">{t('expectedGraduationLabel')}</Label>
                    <Input
                      id="expectedGrad"
                      type="number"
                      value={expectedGraduationYear}
                      onChange={(e) => setExpectedGraduationYear(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="personalEmail">{t('personalEmailOptionalLabel')}</Label>
                    <Input
                      id="personalEmail"
                      type="email"
                      value={personalEmail}
                      onChange={(e) => setPersonalEmail(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {role === 'faculty' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="designation">{t('designationLabel')}</Label>
                    <Input
                      id="designation"
                      required
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isResearcher}
                      onChange={(e) => setIsResearcher(e.target.checked)}
                    />
                    <span>{t('isResearcherLabel')}</span>
                  </label>
                </div>
              )}

              {role === 'employer' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="orgName">{t('orgNameLabel')}</Label>
                    <Input
                      id="orgName"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="industry">{t('industryLabel')}</Label>
                    <Input
                      id="industry"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="website">{t('websiteLabel')}</Label>
                    <Input
                      id="website"
                      type="url"
                      placeholder="https://company.example.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="officialEmail">{t('officialEmailLabel')}</Label>
                    <Input
                      id="officialEmail"
                      type="email"
                      value={officialEmail}
                      onChange={(e) => setOfficialEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={allowsDirectOutreach}
                        onChange={(e) => setAllowsDirectOutreach(e.target.checked)}
                      />
                      <span>{t('allowsDirectOutreachLabel')}</span>
                    </label>
                    <Input
                      type="email"
                      placeholder={t('recruitmentEmailLabel')}
                      value={recruitmentEmail}
                      onChange={(e) => setRecruitmentEmail(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {role === 'alumni' && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-1">
                    <Label htmlFor="universityId">{t('universityIdLabel')}</Label>
                    <Input
                      id="universityId"
                      required
                      placeholder="2019-1-60-012"
                      value={universityId}
                      onChange={(e) => setUniversityId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="batchYear">{t('batchYearLabel')}</Label>
                    <Input
                      id="batchYear"
                      type="number"
                      required
                      value={batchYear}
                      onChange={(e) => setBatchYear(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="graduationYear">{t('graduationYearLabel')}</Label>
                    <Input
                      id="graduationYear"
                      type="number"
                      required
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? t('creatingAccount') : t('createAccount')}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <Link to="/login" className="hover:text-foreground">
                  {t('haveAccount')}
                </Link>
                <Link to="/confirm-email" className="hover:text-foreground">
                  {t('confirmEmailLink')}
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
