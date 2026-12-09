import type { UserStatus } from '@iuccarp/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

export function ConfirmEmailPage() {
  const { t: tErrors } = useTranslation('errors');
  const [params] = useSearchParams();

  const [email, setEmail] = useState(params.get('email') ?? '');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedStatus, setConfirmedStatus] = useState<UserStatus | null>(null);

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ status: UserStatus }>('/api/v1/accounts/confirm-email', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
      });
      setConfirmedStatus(res.status);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(tErrors(err.code, { defaultValue: err.message }));
      } else {
        setErrorMsg('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) return;
    setResending(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/v1/accounts/resend-confirmation', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthSplitLayout
      headline="Verify your email to activate portal access."
      subcopy="Students activate immediately upon confirmation; faculty, alumni, and employers enter the Admin approval queue."
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-extrabold tracking-tight">Confirm email</h1>
          <p className="text-sm text-muted-foreground">
            Enter the 6-digit verification code issued for your account.
          </p>
        </div>

        {confirmedStatus ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">
              {confirmedStatus === 'active'
                ? 'Your email is verified and your account is active. You can sign in now.'
                : 'Your email is verified. Your account is now awaiting Admin verification.'}
            </div>
            <Button asChild className="h-11 w-full rounded-xl font-semibold">
              <Link to="/login">Go to Sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="confirm-email">Email address</Label>
              <Input
                id="confirm-email"
                type="email"
                required
                className="h-11 rounded-xl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-code">6-digit code</Label>
              <Input
                id="confirm-code"
                required
                maxLength={6}
                placeholder="123456"
                className="h-11 rounded-xl"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div className="flex gap-2.5">
              <Button
                type="submit"
                className="h-11 flex-1 rounded-xl font-semibold"
                disabled={submitting}
              >
                {submitting ? 'Verifying...' : 'Confirm email'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={resending}
                onClick={() => void handleResend()}
                className="h-11 rounded-xl"
              >
                Resend
              </Button>
            </div>
          </form>
        )}

        <div className="border-t pt-4 text-center text-xs text-muted-foreground">
          <Link to="/login" className="hover:text-foreground hover:underline">
            Return to Sign in
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
