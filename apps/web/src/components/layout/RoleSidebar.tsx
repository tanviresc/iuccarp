import type { AuthUserDto, UserRole } from '@iuccarp/shared';
import {
  Archive,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Compass,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  FolderGit2,
  GraduationCap,
  Home,
  Lightbulb,
  Microscope,
  ScrollText,
  Settings2,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  labelKey: string;
  icon: ComponentType<{ className?: string }>;
  roles: UserRole[];
  requiresResearcher?: boolean;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/app',
    labelKey: 'dashboard',
    icon: Home,
    roles: ['student', 'faculty', 'alumni', 'employer', 'admin', 'maintenance'],
    end: true,
  },
  {
    to: '/app/capstone/archive',
    labelKey: 'capstoneArchive',
    icon: Archive,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/capstone/topics',
    labelKey: 'capstoneTopics',
    icon: Compass,
    roles: ['student', 'faculty'],
  },
  {
    to: '/app/capstone/ideas',
    labelKey: 'ideaBoard',
    icon: Lightbulb,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/capstone/proposals',
    labelKey: 'proposals',
    icon: FolderGit2,
    roles: ['student'],
  },
  {
    to: '/app/capstone/supervision',
    labelKey: 'supervision',
    icon: FileCheck2,
    roles: ['faculty'],
  },
  {
    to: '/app/career/portfolio',
    labelKey: 'portfolio',
    icon: GraduationCap,
    roles: ['student'],
  },
  {
    to: '/app/career/jobs',
    labelKey: 'jobs',
    icon: Briefcase,
    roles: ['student'],
  },
  {
    to: '/app/career/applications',
    labelKey: 'applications',
    icon: FileCheck2,
    roles: ['student'],
  },
  {
    to: '/app/career/postings',
    labelKey: 'managePostings',
    icon: Building2,
    roles: ['employer'],
  },
  {
    to: '/app/alumni/directory',
    labelKey: 'alumniDirectory',
    icon: Users,
    roles: ['student'],
  },
  {
    to: '/app/alumni/profile',
    labelKey: 'alumniProfile',
    icon: Users,
    roles: ['alumni'],
  },
  {
    to: '/app/alumni/mentorship',
    labelKey: 'mentorship',
    icon: UserCheck,
    roles: ['student', 'alumni'],
  },
  {
    to: '/app/alumni/meetup',
    labelKey: 'meetup',
    icon: Calendar,
    roles: ['student', 'alumni', 'admin'],
  },
  {
    to: '/app/research/expertise',
    labelKey: 'facultyExpertise',
    icon: Microscope,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/research/openings',
    labelKey: 'researchOpenings',
    icon: FlaskConical,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/research/pi',
    labelKey: 'researchPi',
    icon: FlaskConical,
    roles: ['faculty'],
    requiresResearcher: true,
  },
  {
    to: '/app/admin/queue',
    labelKey: 'approvalQueue',
    icon: UserCheck,
    roles: ['admin'],
  },
  {
    to: '/app/admin/analytics',
    labelKey: 'analytics',
    icon: BarChart3,
    roles: ['admin'],
  },
  {
    to: '/app/audit-logs',
    labelKey: 'auditLogs',
    icon: ScrollText,
    roles: ['admin', 'maintenance'],
  },
  {
    to: '/app/maintenance',
    labelKey: 'maintenanceConsole',
    icon: Settings2,
    roles: ['maintenance'],
  },
  {
    to: '/app/profile',
    labelKey: 'profile',
    icon: User,
    roles: ['student', 'faculty', 'alumni', 'employer', 'admin', 'maintenance'],
  },
];

export function getAllowedNavItems(user: AuthUserDto): NavItem[] {
  if (user.status !== 'active') {
    return [];
  }
  return NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(user.role)) return false;
    if (item.requiresResearcher && !user.isResearcher) return false;
    return true;
  });
}

export function RoleSidebar({
  user,
  mobileOpen,
  onCloseMobile,
}: {
  user: AuthUserDto;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { t } = useTranslation('nav');
  const { t: tCommon } = useTranslation('common');
  const items = getAllowedNavItems(user);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b px-4">
        <Link to="/app" onClick={onCloseMobile} className="flex items-center gap-2 font-bold">
          <GraduationCap className="h-5 w-5 text-primary" />
          <span>{tCommon('brand')}</span>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Role navigation">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t p-3">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <span>{tCommon('university')}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r bg-card transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
