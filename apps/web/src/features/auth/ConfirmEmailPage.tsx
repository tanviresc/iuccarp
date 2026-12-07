import type { UserStatus } from '@iuccarp/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

export function ConfirmEmailPage() {
  const { t } = useTranslation('auth');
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
        setErrorMsg(tErrors('INTERNAL_ERROR'));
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
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t('confirmTitle')}</CardTitle>
            <CardDescription>{t('confirmSubtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {confirmedStatus ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm">
                  {confirmedStatus === 'active'
                    ? t('confirmSuccessActive')
                    : t('confirmSuccessPending')}
                </div>
                <Button asChild className="w-full">
                  <Link to="/login">{t('submit')}</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleConfirm} className="space-y-4">
                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-email">{t('emailLabel')}</Label>
                  <Input
                    id="confirm-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-code">{t('codeLabel')}</Label>
                  <Input
                    id="confirm-code"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>

                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={submitting}>
                    {t('confirmSubmit')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={resending}
                    onClick={() => void handleResend()}
                  >
                    {t('resendCode')}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
