import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/lib/api';

export function PasswordRecoveryPage() {
  const { t } = useTranslation('auth');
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
        setErrorMsg(tErrors('INTERNAL_ERROR'));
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
        setErrorMsg(tErrors('INTERNAL_ERROR'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t('recoveryTitle')}</CardTitle>
            <CardDescription>{t('recoverySubtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {done ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm">
                  {t('resetSuccess')}
                </div>
                <Button asChild className="w-full">
                  <Link to="/login">{t('submit')}</Link>
                </Button>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                  >
                    {errorMsg}
                  </div>
                )}

                <form onSubmit={handleRequest} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="rec-email">{t('emailLabel')}</Label>
                    <Input
                      id="rec-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rec-channel">{t('recoveryChannelLabel')}</Label>
                    <select
                      id="rec-channel"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as 'email' | 'sms')}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="email">{t('recoveryChannelEmail')}</option>
                      <option value="sms">{t('recoveryChannelSms')}</option>
                    </select>
                  </div>
                  <Button type="submit" variant={codeSent ? 'outline' : 'default'} className="w-full" disabled={submitting}>
                    {t('sendRecoveryCode')}
                  </Button>
                </form>

                {codeSent && (
                  <form onSubmit={handleReset} className="space-y-3 border-t pt-4">
                    <p className="text-xs text-muted-foreground">{t('recoveryCodeSent')}</p>
                    <div className="space-y-1.5">
                      <Label htmlFor="rec-code">{t('codeLabel')}</Label>
                      <Input
                        id="rec-code"
                        required
                        maxLength={6}
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rec-password">{t('newPasswordLabel')}</Label>
                      <Input
                        id="rec-password"
                        type="password"
                        minLength={8}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting}>
                      {t('resetPasswordSubmit')}
                    </Button>
                  </form>
                )}

                <div className="text-center text-xs text-muted-foreground">
                  <Link to="/login" className="hover:text-foreground">
                    {t('haveAccount')}
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
