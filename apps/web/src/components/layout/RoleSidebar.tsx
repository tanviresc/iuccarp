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
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

type NavGroup = 'Discover' | 'Capstone' | 'Career' | 'Alumni' | 'Research' | 'Administration' | 'Account';

interface NavItem {
  to: string;
  label: string;
  group: NavGroup;
  icon: ComponentType<{ className?: string }>;
  roles: UserRole[];
  requiresResearcher?: boolean;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/app',
    label: 'Home Feed',
    group: 'Discover',
    icon: Home,
    roles: ['student', 'faculty', 'alumni', 'employer', 'admin', 'maintenance'],
    end: true,
  },
  {
    to: '/app/capstone/archive',
    label: 'Capstone Archive',
    group: 'Capstone',
    icon: Archive,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/capstone/topics',
    label: 'Faculty Topics',
    group: 'Capstone',
    icon: Compass,
    roles: ['student', 'faculty'],
  },
  {
    to: '/app/capstone/ideas',
    label: 'Idea Board',
    group: 'Capstone',
    icon: Lightbulb,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/capstone/proposals',
    label: 'My Proposals',
    group: 'Capstone',
    icon: FolderGit2,
    roles: ['student'],
  },
  {
    to: '/app/capstone/supervision',
    label: 'Supervision',
    group: 'Capstone',
    icon: FileCheck2,
    roles: ['faculty'],
  },
  {
    to: '/app/career/jobs',
    label: 'Job Board',
    group: 'Career',
    icon: Briefcase,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/career/portfolio',
    label: 'My Portfolio & CV',
    group: 'Career',
    icon: GraduationCap,
    roles: ['student'],
  },
  {
    to: '/app/career/applications',
    label: 'My Applications',
    group: 'Career',
    icon: FileCheck2,
    roles: ['student'],
  },
  {
    to: '/app/career/postings',
    label: 'Manage Postings',
    group: 'Career',
    icon: Building2,
    roles: ['employer'],
  },
  {
    to: '/app/alumni/directory',
    label: 'Alumni Directory',
    group: 'Alumni',
    icon: Users,
    roles: ['student', 'alumni', 'admin'],
  },
  {
    to: '/app/alumni/profile',
    label: 'Alumni Profile',
    group: 'Alumni',
    icon: Users,
    roles: ['alumni'],
  },
  {
    to: '/app/alumni/mentorship',
    label: 'Mentorship',
    group: 'Alumni',
    icon: UserCheck,
    roles: ['student', 'alumni'],
  },
  {
    to: '/app/alumni/meetup',
    label: 'Meetup & Showcases',
    group: 'Alumni',
    icon: Calendar,
    roles: ['student', 'alumni', 'admin'],
  },
  {
    to: '/app/research/expertise',
    label: 'Faculty Expertise',
    group: 'Research',
    icon: Microscope,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/research/openings',
    label: 'RA Openings',
    group: 'Research',
    icon: FlaskConical,
    roles: ['student', 'faculty', 'admin'],
  },
  {
    to: '/app/research/pi',
    label: 'PI Workspace',
    group: 'Research',
    icon: FlaskConical,
    roles: ['faculty'],
    requiresResearcher: true,
  },
  {
    to: '/app/admin/queue',
    label: 'Approval Queue',
    group: 'Administration',
    icon: UserCheck,
    roles: ['admin'],
  },
  {
    to: '/app/admin/analytics',
    label: 'Analytics',
    group: 'Administration',
    icon: BarChart3,
    roles: ['admin'],
  },
  {
    to: '/app/audit-logs',
    label: 'Audit Logs',
    group: 'Administration',
    icon: ScrollText,
    roles: ['admin', 'maintenance'],
  },
  {
    to: '/app/maintenance',
    label: 'Maintenance',
    group: 'Administration',
    icon: Settings2,
    roles: ['maintenance'],
  },
  {
    to: '/app/profile',
    label: 'Account Profile',
    group: 'Account',
    icon: User,
    roles: ['student', 'faculty', 'alumni', 'employer', 'admin', 'maintenance'],
  },
];

const GROUP_ORDER: NavGroup[] = [
  'Discover',
  'Capstone',
  'Career',
  'Alumni',
  'Research',
  'Administration',
  'Account',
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
  const items = getAllowedNavItems(user);
  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: items.filter((item) => item.group === group),
  })).filter((g) => g.items.length > 0);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b px-5">
        <Link to="/app" onClick={onCloseMobile} className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#000055] text-white">
            <GraduationCap className="h-4 w-4" />
          </span>
          <span className="text-base font-extrabold italic tracking-tight">EWU IUCCARP</span>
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

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Role navigation">
        {grouped.map(({ group, items: groupItems }) => (
          <div key={group} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/75">
              {group}
            </p>
            {groupItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t p-3">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <span>East West University</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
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
