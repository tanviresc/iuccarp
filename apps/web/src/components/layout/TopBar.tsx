import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, NotificationDto } from '@iuccarp/shared';
import { Bell, LogOut, Menu, Moon, Search, Sun, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

const ROLE_LABELS: Record<string, string> = {
  student: 'Student',
  faculty: 'Faculty',
  researcher: 'Faculty PI',
  alumni: 'Alumni',
  employer: 'Employer',
  admin: 'Admin',
  maintenance: 'Maintenance',
};

export function TopBar({
  user,
  onOpenMobileMenu,
}: {
  user: AuthUserDto;
  onOpenMobileMenu: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState('');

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
      ? ROLE_LABELS.researcher
      : ROLE_LABELS[user.role] ?? user.role;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleGlobalSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/app?q=${encodeURIComponent(q)}` : '/app');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur sm:px-8">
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

        <form onSubmit={handleGlobalSearch} className="relative hidden max-w-md flex-1 sm:block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            aria-label="Search portal feed, projects, jobs, mentors"
            placeholder="Search projects, jobs, mentors, research..."
            className="h-10 rounded-full bg-card pl-10 pr-4"
          />
        </form>
      </div>

      <div className="flex items-center gap-2">
        {user.status === 'active' && (
          <Link
            to="/app"
            className="hidden rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:inline-flex"
          >
            Home Feed
          </Link>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="px-3 py-4 text-xs text-muted-foreground">No notifications yet.</div>
            ) : (
              notifications.slice(0, 6).map((n) => (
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
            <Button type="button" variant="outline" size="sm" className="gap-2 rounded-full px-3">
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
              <span>My Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleLogout()}>
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
