import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, NotificationDto } from '@iuccarp/shared';
import { Bell, Languages, LogOut, Menu, Moon, Search, Sun, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/AuthContext';
import { apiFetch } from '@/lib/api';
import { useTheme } from '@/lib/theme';

export function TopBar({
  user,
  onOpenMobileMenu,
}: {
  user: AuthUserDto;
  onOpenMobileMenu: () => void;
}) {
  const { t, i18n } = useTranslation('common');
  const { theme, toggleTheme } = useTheme();
  const { logout, changeLanguage } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isBangla = i18n.language.startsWith('bn');

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ items: NotificationDto[] }>('/api/v1/notifications'),
    enabled: user.status === 'active',
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ item: NotificationDto }>(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = notifQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const roleLabel =
    user.role === 'faculty' && user.isResearcher
      ? t('roles.researcher')
      : t(`roles.${user.role}`);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="relative hidden max-w-md flex-1 sm:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            readOnly
            aria-label={t('searchPlaceholder')}
            placeholder={t('searchPlaceholder')}
            className="pl-9 bg-muted/40"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void changeLanguage(isBangla ? 'en' : 'bn')}
          aria-label="Switch language"
        >
          <Languages className="h-4 w-4" />
          <span>{isBangla ? t('languageEn') : t('languageBn')}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t('themeLight') : t('themeDark')}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="relative" aria-label={t('notifications')}>
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>{t('notifications')}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="px-3 py-4 text-xs text-muted-foreground">{t('noNotifications')}</div>
            ) : (
              notifications.slice(0, 5).map((n) => (
                <DropdownMenuItem
                  key={n.notificationId}
                  onSelect={() => {
                    if (!n.readAt) markReadMutation.mutate(n.notificationId);
                  }}
                  className="flex flex-col items-start gap-1"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{n.title}</span>
                    {!n.readAt && <Badge variant="secondary">New</Badge>}
                  </div>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="gap-2">
              <User className="h-4 w-4" />
              <span className="hidden max-w-[140px] truncate sm:inline">{user.fullName}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{user.fullName}</span>
                <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                <Badge variant="secondary" className="mt-1 w-fit">
                  {roleLabel}
                </Badge>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/app/profile')}>
              <User className="h-4 w-4" />
              <span>{t('profile')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleLogout()}>
              <LogOut className="h-4 w-4" />
              <span>{t('logout')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
