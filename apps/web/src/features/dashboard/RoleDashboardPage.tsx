import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getAllowedNavItems } from '@/components/layout/RoleSidebar';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';

export function RoleDashboardPage() {
  const { data } = useAuth();
  const { t } = useTranslation('common');
  const { t: tNav } = useTranslation('nav');

  if (!data) return null;
  const { user } = data;
  const allowedItems = getAllowedNavItems(user).filter((item) => item.to !== '/app');

  const roleLabel =
    user.role === 'faculty' && user.isResearcher
      ? t('roles.researcher')
      : t(`roles.${user.role}`);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{user.fullName}</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge>{roleLabel}</Badge>
          <Badge variant="outline">{t('phaseBadge')}</Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {allowedItems.map((item) => {
          const Icon = item.icon;
          const isImplementedInPhase0 =
            item.to === '/app/audit-logs' || item.to === '/app/maintenance';
          return (
            <Link key={item.to} to={item.to} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant={isImplementedInPhase0 ? 'default' : 'secondary'}>
                      {isImplementedInPhase0 ? 'Active' : 'Placeholder'}
                    </Badge>
                  </div>
                  <CardTitle className="text-base">{tNav(item.labelKey)}</CardTitle>
                  <CardDescription>{t('comingInPhase')}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
