import { useQuery } from '@tanstack/react-query';
import {
  isPersonalEmail,
  isValidFacultyEmail,
  isValidStudentEmail,
  type DepartmentDto,
} from '@iuccarp/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

type SignupRole = 'student' | 'faculty' | 'employer' | 'alumni';

const ROLE_OPTIONS: Array<{ value: SignupRole; label: string }> = [
  { value: 'student', label: 'Student' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'employer', label: 'Employer' },
  { value: 'alumni', label: 'Alumni' },
];

export function SignUpPage() {
  const { t: tErrors } = useTranslation('errors');
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const initialRole = params.get('role');
  const resolvedInitialRole: SignupRole =
    initialRole === 'faculty' || initialRole === 'employer' || initialRole === 'alumni'
      ? initialRole
      : 'student';

  const [role, setRole] = useState<SignupRole>(resolvedInitialRole);
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Account Credentials
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');

  // Step 2: Role-Specific Profile Details
  const [departmentId, setDepartmentId] = useState<string>('1');
  const [admissionTerm, setAdmissionTerm] = useState('Fall 2024');
  const [expectedGraduationYear, setExpectedGraduationYear] = useState('2028');
  const [personalEmail, setPersonalEmail] = useState('');
  const [designation, setDesignation] = useState('Lecturer');
  const [isResearcher, setIsResearcher] = useState(false);

  const [organizationName, setOrganizationName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [allowsDirectOutreach, setAllowsDirectOutreach] = useState(false);
  const [recruitmentEmail, setRecruitmentEmail] = useState('');

  const [universityId, setUniversityId] = useState('');
  const [batchYear, setBatchYear] = useState('2019');
  const [graduationYear, setGraduationYear] = useState('2023');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const deptQuery = useQuery({
    queryKey: ['lookups', 'departments'],
    queryFn: () => apiFetch<{ items: DepartmentDto[] }>('/api/v1/lookups/departments'),
  });

  useEffect(() => {
    const items = deptQuery.data?.items;
    const first = items?.[0];
    if (!first || !items) return;
    if (!items.some((d) => String(d.departmentId) === departmentId)) {
      setDepartmentId(String(first.departmentId));
    }
  }, [deptQuery.data?.items, departmentId]);

  const handleNextStep = () => {
    setErrorMsg(null);
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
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
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const base = {
      role,
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      mobile: mobile.trim() ? mobile.trim() : undefined,
      preferredLanguage: 'en' as const,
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
        setErrorMsg('Something went wrong on the server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      headline="Join East West University’s verified network."
      subcopy="Create your Student, Faculty, Employer, or Alumni account in two quick steps."
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-extrabold tracking-tight">Create account</h1>
            <span className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              Step {step} of 2
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {step === 1
              ? 'Select your role and enter your verified account credentials.'
              : 'Complete your academic or organization details to finish setup.'}
          </p>
        </div>

        {/* Role Selector Pills */}
        <div className="grid grid-cols-4 gap-1.5 rounded-full border bg-card p-1">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setRole(opt.value);
                setErrorMsg(null);
              }}
              className={`rounded-full px-2 py-2 text-xs font-semibold transition-colors ${
                role === opt.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {errorMsg}
            </div>
          )}

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div
                key="signup-step-1"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="space-y-4"
              >
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  required
                  placeholder="Tanvir Alam Rivu"
                  className="h-11 rounded-xl"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder={
                    role === 'student'
                      ? '2024-3-60-001@std.ewubd.edu'
                      : role === 'faculty'
                        ? 'name@ewubd.edu'
                        : 'name@example.com'
                  }
                  className="h-11 rounded-xl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  {role === 'student'
                    ? 'Use your official @std.ewubd.edu address for automatic Student ID verification.'
                    : role === 'faculty'
                      ? 'Use your official @ewubd.edu faculty email.'
                      : role === 'alumni'
                        ? 'Use a personal email (not @std.ewubd.edu) plus your past EWU ID on step 2.'
                        : 'Use your company recruitment or work email.'}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    minLength={8}
                    required
                    placeholder="At least 8 characters"
                    className="h-11 rounded-xl"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mobile">Mobile (optional)</Label>
                  <Input
                    id="mobile"
                    placeholder="01XXXXXXXXX"
                    className="h-11 rounded-xl"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                </div>
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleNextStep}
                className="h-11 w-full rounded-xl font-semibold"
              >
                Continue to Step 2
                <ArrowRight className="h-4 w-4" />
              </Button>
              </motion.div>
            ) : (
              <motion.div
                key="signup-step-2"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="space-y-4"
              >
              {(role === 'student' || role === 'faculty') && (
                <div className="space-y-1.5">
                  <Label htmlFor="departmentId">Department</Label>
                  <select
                    id="departmentId"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    disabled={deptQuery.isLoading}
                    className="flex h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                  >
                    {deptQuery.isLoading ? (
                      <option value="">Loading departments...</option>
                    ) : (
                      (deptQuery.data?.items ?? []).map((d) => (
                        <option key={d.departmentId} value={d.departmentId}>
                          {d.code} — {d.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {role === 'student' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="admissionTerm">Admission term</Label>
                    <Input
                      id="admissionTerm"
                      required
                      className="h-11 rounded-xl"
                      value={admissionTerm}
                      onChange={(e) => setAdmissionTerm(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="expectedGrad">Expected graduation year</Label>
                    <Input
                      id="expectedGrad"
                      type="number"
                      className="h-11 rounded-xl"
                      value={expectedGraduationYear}
                      onChange={(e) => setExpectedGraduationYear(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="personalEmail">Personal email (optional)</Label>
                    <Input
                      id="personalEmail"
                      type="email"
                      placeholder="personal@example.com"
                      className="h-11 rounded-xl"
                      value={personalEmail}
                      onChange={(e) => setPersonalEmail(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {role === 'faculty' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="designation">Designation</Label>
                    <Input
                      id="designation"
                      required
                      className="h-11 rounded-xl"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2.5 rounded-xl border bg-card p-3 text-sm">
                    <input
                      type="checkbox"
                      checked={isResearcher}
                      onChange={(e) => setIsResearcher(e.target.checked)}
                    />
                    <span>I lead research projects as a Principal Investigator (PI)</span>
                  </label>
                </div>
              )}

              {role === 'employer' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="orgName">Organization name</Label>
                    <Input
                      id="orgName"
                      required
                      className="h-11 rounded-xl"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="industry">Industry</Label>
                    <Input
                      id="industry"
                      className="h-11 rounded-xl"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      type="url"
                      placeholder="https://company.example.com"
                      className="h-11 rounded-xl"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="officialEmail">Official contact email</Label>
                    <Input
                      id="officialEmail"
                      type="email"
                      className="h-11 rounded-xl"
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
                      <span>Allow verified students to see direct recruitment email</span>
                    </label>
                    <Input
                      type="email"
                      placeholder="careers@company.example.com (optional)"
                      className="h-11 rounded-xl"
                      value={recruitmentEmail}
                      onChange={(e) => setRecruitmentEmail(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {role === 'alumni' && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="universityId">EWU Student ID</Label>
                    <Input
                      id="universityId"
                      required
                      placeholder="2019-1-60-012"
                      className="h-11 rounded-xl"
                      value={universityId}
                      onChange={(e) => setUniversityId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="batchYear">Batch year</Label>
                    <Input
                      id="batchYear"
                      type="number"
                      required
                      className="h-11 rounded-xl"
                      value={batchYear}
                      onChange={(e) => setBatchYear(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="graduationYear">Graduation year</Label>
                    <Input
                      id="graduationYear"
                      type="number"
                      required
                      className="h-11 rounded-xl"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="h-11 rounded-xl"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button
                  type="submit"
                  className="h-11 flex-1 rounded-xl font-semibold"
                  disabled={submitting}
                >
                  {submitting ? 'Creating account...' : 'Create account'}
                </Button>
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
          <Link to="/login" className="hover:text-foreground hover:underline">
            Already have an account? Sign in
          </Link>
          <Link to="/confirm-email" className="hover:text-foreground hover:underline">
            Confirm email code
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
