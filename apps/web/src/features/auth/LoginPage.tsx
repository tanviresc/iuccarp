import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@iuccarp/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';
import { useAuth } from './AuthContext';

const DEMO_ACCOUNTS = [
  { role: 'Student', email: '2024-3-60-001@std.ewubd.edu' },
  { role: 'Faculty', email: 'faculty.demo@ewubd.edu' },
  { role: 'Researcher (PI)', email: 'researcher.demo@ewubd.edu' },
  { role: 'Alumni', email: 'alumni.demo@example.com' },
  { role: 'Employer', email: 'hr@demotech.example.com' },
  { role: 'Pending Employer', email: 'pending.hr@newcorp.example.com' },
  { role: 'Admin', email: 'admin@ewubd.edu' },
  { role: 'Maintenance', email: 'maintenance@ewubd.edu' },
];

export function LoginPage() {
  const { t } = useTranslation('auth');
  const { t: tErrors } = useTranslation('errors');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const result = await login(values);
      if (result.user.status === 'pending_admin') {
        navigate('/app/pending', { replace: true });
      } else {
        navigate('/app', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(tErrors(err.code, { defaultValue: err.message }));
      } else {
        setServerError(tErrors('INTERNAL_ERROR'));
      }
    }
  };

  const fillDemo = (email: string) => {
    form.setValue('email', email);
    form.setValue('password', 'DemoPassword123!');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-start">
        <Card className="w-full lg:max-w-md">
          <CardHeader>
            <CardTitle>{t('title')}</CardTitle>
            <CardDescription>{t('subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {serverError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {serverError}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">{t('emailLabel')}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t('emailPlaceholder')}
                  {...form.register('email')}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{t('passwordLabel')}</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t('passwordPlaceholder')}
                  {...form.register('password')}
                />
                {form.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? t('submitting') : t('submit')}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <Link to="/forgot-password" className="hover:text-foreground">
                  {t('forgotPassword')}
                </Link>
                <Link to="/signup" className="hover:text-foreground">
                  {t('needAccount')}
                </Link>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <Link to="/confirm-email" className="hover:text-foreground">
                  {t('confirmEmailLink')}
                </Link>
                <Link to="/" className="hover:text-foreground">
                  {t('backHome')}
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="w-full lg:flex-1">
          <CardHeader>
            <CardTitle className="text-base">{t('demoTitle')}</CardTitle>
            <CardDescription>{t('demoHint')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                className="flex flex-col items-start rounded-lg border bg-muted/30 p-2.5 text-left transition-colors hover:bg-accent"
              >
                <span className="text-xs font-semibold text-foreground">{acc.role}</span>
                <span className="w-full truncate text-xs text-muted-foreground">{acc.email}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
