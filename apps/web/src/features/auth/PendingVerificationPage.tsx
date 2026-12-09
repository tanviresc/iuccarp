import { Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHero } from '@/components/ui/PageHero';
import { useAuth } from './AuthContext';

export function PendingVerificationPage() {
  const { data } = useAuth();

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="VERIFICATION STATUS"
        title="Pending Career Office Review"
        subtitle="Your registration is in the Career Office queue. Once verified, all modules for your role will unlock automatically."
      />
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <Clock className="h-5 w-5" />
          </div>
          <CardTitle>Account Awaiting Verification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Faculty, Employer, and Alumni accounts are reviewed by the EWU Career Office before gaining full access.
          </p>
          {data?.user && (
            <div className="rounded-xl border border-border/70 bg-background/50 p-4 text-xs">
              <div>
                <strong>Email:</strong> {data.user.email}
              </div>
              <div>
                <strong>Status:</strong> {data.user.status}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
