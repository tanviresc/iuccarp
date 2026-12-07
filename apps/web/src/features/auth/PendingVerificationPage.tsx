import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from './AuthContext';

export function PendingVerificationPage() {
  const { t } = useTranslation('auth');
  const { data } = useAuth();

  return (
    <div className="mx-auto max-w-xl py-8">
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Clock className="h-5 w-5" />
          </div>
          <CardTitle>{t('pendingTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>{t('pendingBody')}</p>
          {data?.user && (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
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
