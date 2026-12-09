import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, NotificationDto } from '@iuccarp/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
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
import { useAutoHideNavbar } from '@/hooks/useAutoHideNavbar';
import { apiFetch } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { getAllowedNavItems } from './RoleSidebar';

const ROLE_LABELS: Record<string, string> = {
  student: 'Student',
  faculty: 'Faculty',
  researcher: 'Faculty PI',
  alumni: 'Alumni',
  employer: 'Employer',
  admin: 'Admin',
  maintenance: 'Maintenance',
};

const MENU_GROUPS = ['Capstone', 'Career', 'Alumni', 'Research', 'Administration'] as const;
type MenuGroupName = (typeof MENU_GROUPS)[number];

export function TopBar({ user }: { user: AuthUserDto }) {
  const { theme, toggleTheme } = useTheme();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const navRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [searchText, setSearchText] = useState('');
  const [openGroup, setOpenGroup] = useState<MenuGroupName | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { isVisible, isScrolled, handleMouseEnter, handleMouseLeave } = useAutoHideNavbar(
    Boolean(openGroup || mobileOpen)
  );

  const allowedItems = useMemo(() => getAllowedNavItems(user), [user]);
  const groupedMenus = useMemo(
    () =>
      MENU_GROUPS.map((group) => ({
        group,
        items: allowedItems.filter((item) => item.group === group),
      })).filter((g) => g.items.length > 0),
    [allowedItems]
  );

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

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleGroupClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenGroup(null);
    }, 150);
  };

  useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      clearCloseTimer();
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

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
    <>
      <div className="h-16 shrink-0" aria-hidden="true" />

      {!isVisible && (
        <div
          aria-hidden="true"
          onMouseEnter={handleMouseEnter}
          className="fixed inset-x-0 top-0 z-[60] h-6"
        />
      )}

      <motion.div
        initial={false}
        animate={{
          y: isVisible ? 0 : -110,
          opacity: isVisible ? 1 : 0,
        }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => {
          handleMouseLeave();
          scheduleGroupClose();
        }}
        className={cn(
          'fixed inset-x-0 z-50 flex justify-center transition-[top,padding] duration-300 ease-in-out',
          isScrolled ? 'top-4 px-4 sm:top-6 sm:px-6' : 'top-0 px-0'
        )}
      >
        <header
          ref={navRef}
          className={cn(
            'relative w-full bg-[#FACC15] text-[#14151C] transition-all duration-300 ease-in-out',
            isScrolled
              ? 'max-w-[1060px] rounded-2xl border border-black/15 px-3 py-1.5 shadow-2xl'
              : 'max-w-full border-b border-black/15 px-4 sm:px-6'
          )}
        >
          <div
            className={cn(
              'mx-auto flex items-center justify-between gap-3 transition-all duration-300',
              isScrolled ? 'h-12 max-w-[1060px]' : 'h-16 max-w-[1240px]'
            )}
          >
            {/* Brand + Role-Scoped Horizontal Dropdown Nav */}
            <div className="flex items-center gap-2 lg:gap-4">
              <Link
                to={user.status === 'active' ? '/app' : '/app/pending'}
                className="flex items-center gap-2.5 shrink-0"
              >
                <motion.span
                  layout
                  transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#000055] text-[#FACC15] shadow-sm"
                >
                  <GraduationCap className="h-5 w-5" />
                </motion.span>
                <AnimatePresence initial={false}>
                  {!isScrolled && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                      className="overflow-hidden whitespace-nowrap font-display text-base font-bold tracking-tight text-[#000055] sm:text-lg"
                    >
                      EWU IUCCARP
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>

              {user.status === 'active' && (
                <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Portal navigation">
                  <NavLink
                    to="/app"
                    end
                    className={({ isActive }) =>
                      cn(
                        'whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                        isActive
                          ? 'bg-[#000055] text-white'
                          : 'text-[#14151C]/90 hover:bg-black/10 hover:text-[#000055]'
                      )
                    }
                  >
                    Home Feed
                  </NavLink>

                  {groupedMenus.map(({ group, items }) => {
                    const isOpen = openGroup === group;
                    const groupActive = items.some((i) => location.pathname.startsWith(i.to));
                    return (
                      <div
                        key={group}
                        className="navbar-perspective relative"
                        onMouseEnter={() => {
                          clearCloseTimer();
                          setOpenGroup(group);
                        }}
                        onMouseLeave={scheduleGroupClose}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-haspopup="true"
                          data-state={isOpen ? 'open' : 'closed'}
                          onClick={() => {
                            clearCloseTimer();
                            setOpenGroup((cur) => (cur === group ? null : group));
                          }}
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                            isOpen || groupActive
                              ? 'bg-black/15 text-[#000055]'
                              : 'text-[#14151C]/90 hover:bg-black/10 hover:text-[#000055]'
                          )}
                        >
                          <span>{group}</span>
                          <ChevronDown
                            className={cn(
                              'h-3.5 w-3.5 transition-transform duration-200',
                              isOpen && 'rotate-180'
                            )}
                          />
                        </button>

                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              style={{ transformOrigin: 'top center' }}
                              initial={{ opacity: 0, rotateX: -30, scale: 0.9 }}
                              animate={{ opacity: 1, rotateX: 0, scale: 1 }}
                              exit={{ opacity: 0, rotateX: -10, scale: 0.95 }}
                              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                              className="absolute left-0 top-full z-[70] mt-2 w-60 rounded-2xl border border-border bg-card p-2 text-card-foreground shadow-2xl"
                            >
                              {items.map((item) => {
                                const Icon = item.icon;
                                return (
                                  <NavLink
                                    key={item.to}
                                    to={item.to}
                                    onClick={() => setOpenGroup(null)}
                                    className={({ isActive }) =>
                                      cn(
                                        'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                                        isActive
                                          ? 'bg-primary text-primary-foreground'
                                          : 'text-foreground/90 hover:bg-accent hover:text-foreground'
                                      )
                                    }
                                  >
                                    <Icon className="h-4 w-4 shrink-0" />
                                    <span>{item.label}</span>
                                  </NavLink>
                                );
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </nav>
              )}
            </div>

            {/* Right Search + Controls */}
            <div className="flex items-center gap-2">
              {user.status === 'active' && (
                <form
                  onSubmit={handleGlobalSearch}
                  className={cn(
                    'relative hidden md:block transition-all duration-300',
                    isScrolled ? 'w-36 xl:w-44' : 'w-44 xl:w-56'
                  )}
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <Input
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    aria-label="Search portal feed, projects, jobs, mentors"
                    placeholder="Search feed..."
                    className="h-9 rounded-xl border-black/15 bg-white pl-8 pr-3 text-xs text-[#14151C] placeholder:text-slate-500"
                  />
                </form>
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="rounded-lg text-[#14151C] hover:bg-black/10 hover:text-[#000055]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="relative rounded-lg text-[#14151C] hover:bg-black/10 hover:text-[#000055]"
                    aria-label="Notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#000055]" />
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 rounded-xl border-[#14151C]/25 bg-white/90 px-3 font-semibold text-[#14151C] hover:bg-white hover:text-[#000055]"
                  >
                    <User className="h-4 w-4" />
                    <span className="hidden max-w-[110px] truncate sm:inline">{user.fullName}</span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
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

              {user.status === 'active' && (
                <button
                  type="button"
                  onClick={() => setMobileOpen((v) => !v)}
                  aria-label={mobileOpen ? 'Close portal menu' : 'Open portal menu'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#14151C] hover:bg-black/10 lg:hidden"
                >
                  {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
              )}
            </div>
          </div>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileOpen && user.status === 'active' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                className="max-h-[75vh] overflow-y-auto border-t border-black/15 bg-[#FEF08A] text-[#14151C] lg:hidden"
              >
                <div className="space-y-4 px-4 py-4">
                  <form onSubmit={handleGlobalSearch} className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <Input
                      type="search"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Search feed, projects, jobs..."
                      className="h-10 rounded-xl border-black/15 bg-white pl-9 pr-4 text-sm text-[#14151C]"
                    />
                  </form>

                  <NavLink
                    to="/app"
                    end
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-xl px-3.5 py-2.5 text-sm font-semibold',
                        isActive ? 'bg-[#000055] text-white' : 'bg-white/75 text-[#000055]'
                      )
                    }
                  >
                    Home Feed
                  </NavLink>

                  {groupedMenus.map(({ group, items }) => (
                    <div key={group} className="space-y-1.5">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#000055]/75">
                        {group}
                      </p>
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMobileOpen(false)}
                              className={({ isActive }) =>
                                cn(
                                  'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold',
                                  isActive
                                    ? 'bg-[#000055] text-white'
                                    : 'bg-white/75 text-[#14151C] hover:bg-white'
                                )
                              }
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </motion.div>
    </>
  );
}
