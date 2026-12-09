import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

export function PasswordRecoveryPage() {
  const { t: tErrors } = useTranslation('errors');

  const [email, setEmail] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/accounts/password-recovery/request', {
        method: 'POST',
        body: JSON.stringify({ email, channel }),
      });
      setCodeSent(true);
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

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/v1/accounts/password-recovery/confirm', {
        method: 'POST',
        body: JSON.stringify({ email, channel, code, newPassword }),
      });
      setDone(true);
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

  return (
    <AuthSplitLayout
      headline="Recover your portal account safely."
      subcopy="Reset your password via email recovery link or 1-minute mobile OTP."
    >
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-extrabold tracking-tight">Reset password</h1>
          <p className="text-sm text-muted-foreground">
            Request a one-time recovery code and choose a new password.
          </p>
        </div>

        {done ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">
              Your password has been updated and active sessions cleared. Sign in with your new
              password.
            </div>
            <Button asChild className="h-11 w-full rounded-xl font-semibold">
              <Link to="/login">Go to Sign in</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleRequest} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="rec-email">Account email</Label>
                <Input
                  id="rec-email"
                  type="email"
                  required
                  className="h-11 rounded-xl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-channel">Delivery channel</Label>
                <select
                  id="rec-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as 'email' | 'sms')}
                  className="flex h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="email">Email verification code</option>
                  <option value="sms">Mobile SMS OTP (1-minute window)</option>
                </select>
              </div>
              <Button
                type="submit"
                variant={codeSent ? 'outline' : 'default'}
                className="h-11 w-full rounded-xl font-semibold"
                disabled={submitting}
              >
                Send recovery code
              </Button>
            </form>

            {codeSent && (
              <form onSubmit={handleReset} className="space-y-3 border-t pt-4">
                <p className="text-xs text-muted-foreground">
                  Recovery code dispatched. Enter the code and a new password below.
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-code">Recovery code</Label>
                  <Input
                    id="rec-code"
                    required
                    maxLength={6}
                    className="h-11 rounded-xl"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rec-password">New password</Label>
                  <Input
                    id="rec-password"
                    type="password"
                    minLength={8}
                    required
                    className="h-11 rounded-xl"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full rounded-xl font-semibold"
                  disabled={submitting}
                >
                  Reset password
                </Button>
              </form>
            )}

            <div className="border-t pt-4 text-center text-xs text-muted-foreground">
              <Link to="/login" className="hover:text-foreground hover:underline">
                Back to Sign in
              </Link>
            </div>
          </div>
        )}
      </div>
    </AuthSplitLayout>
  );
}
