import { useQuery } from '@tanstack/react-query';
import type {
  ErrorLogDto,
  NotificationDto,
  UserProfileDto,
  VerificationRequestItemDto,
} from '@iuccarp/shared';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  ShieldCheck,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch } from '@/lib/api';
import { HOME_IMAGES } from './homeImages';

function HomeImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border bg-muted/50 text-muted-foreground ${className}`}
      >
        <ImageIcon className="h-8 w-8 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`rounded-xl border object-cover ${className}`}
      loading="lazy"
    />
  );
}

export function PortalHomePage() {
  const { data } = useAuth();
  const { t } = useTranslation('portalHome');
  const { t: tCommon } = useTranslation('common');

  const user = data?.user;

  const profileQuery = useQuery({
    queryKey: ['accounts', 'profile'],
    queryFn: () => apiFetch<{ profile: UserProfileDto }>('/api/v1/accounts/profile'),
    enabled: Boolean(user),
  });

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ items: NotificationDto[] }>('/api/v1/notifications'),
    enabled: user?.status === 'active',
  });

  const adminQueueQuery = useQuery({
    queryKey: ['admin', 'verification-requests', 'pending'],
    queryFn: () =>
      apiFetch<{ items: VerificationRequestItemDto[] }>(
        '/api/v1/admin/verification-requests?status=pending'
      ),
    enabled: user?.role === 'admin' && user?.status === 'active',
  });

  const maintErrorQuery = useQuery({
    queryKey: ['maintenance', 'errors', 'preview'],
    queryFn: () =>
      apiFetch<{ items: ErrorLogDto[]; total: number }>('/api/v1/maintenance/error-logs?limit=3'),
    enabled: user?.role === 'maintenance' && user?.status === 'active',
  });

  if (!user) return null;

  const roleKey =
    user.role === 'faculty' && user.isResearcher ? 'researcher' : user.role;
  const roleLabel = tCommon(`roles.${roleKey}`);
  const profile = profileQuery.data?.profile;
  const notifications = notifQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const pendingQueueCount = adminQueueQuery.data?.items.length ?? 0;
  const errorTotal = maintErrorQuery.data?.total ?? 0;

  const highlights = t('highlights', { returnObjects: true }) as string[];
  const guideItems = t(`roleGuides.${roleKey}`, { returnObjects: true }) as string[];
  const areaPreviews = t('areaPreviews', { returnObjects: true }) as Array<{
    key: 'capstone' | 'career' | 'alumni' | 'research';
    title: string;
    summary: string;
    items: string[];
  }>;

  const departmentOrOrg =
    profile?.studentProfile?.departmentName ??
    profile?.facultyProfile?.departmentName ??
    profile?.employerProfile?.organizationName ??
    profile?.alumniProfile?.organization ??
    null;

  return (
    <div className="space-y-6">
      {/* Visual 2-Column Hero */}
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-accent/30 p-6 shadow-sm sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{roleLabel}</Badge>
              <Badge variant="outline" className="gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                {t('verifiedBadge')}
              </Badge>
              {user.universityId && (
                <Badge variant="secondary">
                  {t('universityIdLabel')}: {user.universityId}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
              {t('welcome', { name: user.fullName })}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {t(`roleSubtitles.${roleKey}`)}
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {user.role === 'admin' && (
                <Button asChild>
                  <Link to="/app/admin/queue">
                    {t('quickActions.openQueue')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              {user.role === 'maintenance' && (
                <Button asChild>
                  <Link to="/app/maintenance">
                    {t('quickActions.openMaintenance')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              {(user.role === 'admin' || user.role === 'maintenance') && (
                <Button asChild variant="outline">
                  <Link to="/app/audit-logs">{t('quickActions.openAuditLogs')}</Link>
                </Button>
              )}
              <Button
                asChild
                variant={user.role === 'admin' || user.role === 'maintenance' ? 'outline' : 'default'}
              >
                <Link to="/app/profile">
                  <UserCog className="h-4 w-4" />
                  {t('quickActions.editProfile')}
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/">
                  {t('quickActions.publicOverview')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="space-y-2 lg:col-span-5">
            <HomeImage
              src={HOME_IMAGES.hero}
              alt={t('heroImageAlt')}
              className="h-52 w-full shadow-md sm:h-60"
            />
            <p className="text-center text-xs text-muted-foreground">
              {t('heroImageCaption')}
            </p>
          </div>
        </div>
      </section>

      {/* Live Overview Row */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">{t('snapshotTitle')}</CardTitle>
              <CardDescription>{t('snapshotDesc')}</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/app/profile">{t('quickActions.editProfile')}</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium truncate max-w-[240px]">{user.email}</span>
            </div>
            {departmentOrOrg && (
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
                <span className="text-muted-foreground">
                  {user.role === 'employer' || user.role === 'alumni'
                    ? t('organizationLabel')
                    : t('departmentLabel')}
                </span>
                <span className="font-medium truncate max-w-[240px]">{departmentOrOrg}</span>
              </div>
            )}
            {profile?.facultyProfile?.designation && (
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
                <span className="text-muted-foreground">{t('designationLabel')}</span>
                <span className="font-medium">{profile.facultyProfile.designation}</span>
              </div>
            )}
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
              <span className="text-muted-foreground">{t('personalEmailLabel')}</span>
              <span className="font-medium">
                {profile?.personalEmail ?? t('notAddedYet')}
              </span>
            </div>
            {user.role === 'student' && profile && !profile.personalEmail && (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
                {t('studentPersonalEmailTip')}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-primary" />
                {t('activityTitle')}
              </CardTitle>
              <CardDescription>{t('activityDesc')}</CardDescription>
            </div>
            <Badge variant={unreadCount > 0 ? 'default' : 'secondary'}>
              {t('unreadNotifications', { count: unreadCount })}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {user.role === 'admin' && (
              <Link
                to="/app/admin/queue"
                className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 transition-colors hover:bg-primary/10"
              >
                <span className="font-medium">
                  {t('pendingQueueCount', { count: pendingQueueCount })}
                </span>
                <ArrowRight className="h-4 w-4 text-primary" />
              </Link>
            )}

            {user.role === 'maintenance' && (
              <Link
                to="/app/maintenance"
                className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2.5 transition-colors hover:bg-accent"
              >
                <span className="font-medium">
                  {t('errorLogCount', { count: errorTotal })}
                </span>
                <ArrowRight className="h-4 w-4 text-primary" />
              </Link>
            )}

            {notifications.length === 0 ? (
              <p className="rounded-lg border bg-muted/20 px-3 py-3 text-xs text-muted-foreground">
                {t('noRecentNotifications')}
              </p>
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 3).map((n) => (
                  <div key={n.notificationId} className="rounded-lg border bg-muted/20 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{n.title}</span>
                      {!n.readAt && <Badge variant="secondary">New</Badge>}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Portal Highlights — Dummy Showcase Previews for all 4 Areas */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t('portalHighlightsTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('portalHighlightsSubtitle')}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {areaPreviews.map((area) => (
            <Card key={area.key} className="overflow-hidden">
              <div className="p-4 pb-0">
                <HomeImage
                  src={HOME_IMAGES[area.key]}
                  alt={area.title}
                  className="h-40 w-full"
                />
              </div>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{area.title}</CardTitle>
                  <Badge variant="outline">{t('previewBadge')}</Badge>
                </div>
                <CardDescription>{area.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                {area.items.map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Role Guide & Portal Safeguards */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              {t('guideTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            {guideItems.map((line) => (
              <div key={line} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{line}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              {t('highlightsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            {highlights.map((line) => (
              <div key={line} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{line}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
