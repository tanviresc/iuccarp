import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@iuccarp/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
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
  const { t: tErrors } = useTranslation('errors');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);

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
        setServerError('Something went wrong on the server. Please try again.');
      }
    }
  };

  const fillDemo = (email: string) => {
    form.setValue('email', email);
    form.setValue('password', 'DemoPassword123!');
  };

  return (
    <AuthSplitLayout
      headline="Welcome back to your EWU campus workspace."
      subcopy="Pick up right where you left off—check capstone updates, answer recruiter screening prompts, or connect with alumni mentors."
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-extrabold tracking-tight">Sign in</h1>
          <p className="text-sm text-muted-foreground">
            Access your role-tailored IUCCARP feed with your verified university or partner email.
          </p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="2024-3-60-001@std.ewubd.edu"
              className="h-10 rounded-xl"
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              className="h-10 rounded-xl"
              {...form.register('password')}
            />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="h-10 w-full rounded-xl font-semibold"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <div className="space-y-2 border-t pt-4 text-sm">
          <p className="text-center text-muted-foreground">
            New to EWU IUCCARP?{' '}
            <Link to="/signup" className="font-semibold text-foreground hover:underline">
              Create an account
            </Link>
          </p>
          <p className="text-center text-xs text-muted-foreground">
            Have a verification code?{' '}
            <Link to="/confirm-email" className="font-medium hover:text-foreground hover:underline">
              Confirm email
            </Link>
          </p>
        </div>

        {/* Clean collapsible Demo Accounts helper */}
        <div className="rounded-2xl border bg-card">
          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <span>Quick Demo Accounts (Password: DemoPassword123!)</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showDemo ? 'rotate-180' : ''}`}
            />
          </button>
          <AnimatePresence initial={false}>
            {showDemo && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="overflow-hidden"
              >
                <div className="grid max-h-36 gap-2 overflow-y-auto border-t p-2.5 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => fillDemo(acc.email)}
                      className="flex flex-col items-start rounded-xl border bg-background/70 px-3 py-2 text-left transition-colors hover:bg-accent"
                    >
                      <span className="text-xs font-semibold text-foreground">{acc.role}</span>
                      <span className="w-full truncate text-[11px] text-muted-foreground">
                        {acc.email}
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
