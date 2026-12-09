import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';
import { SessionTimeoutModal } from './SessionTimeoutModal';
import { TopBar } from './TopBar';

function getLightCanvasClass(pathname: string): string {
  if (pathname.startsWith('/app/capstone')) {
    return 'bg-gradient-to-br from-[#F0F9FF] via-[#F7FBFF] to-[#FEFCE8] dark:bg-none dark:bg-background';
  }
  if (pathname.startsWith('/app/career')) {
    return 'bg-gradient-to-br from-[#FEFCE8] via-[#FFFBF0] to-[#FFF7ED] dark:bg-none dark:bg-background';
  }
  if (pathname.startsWith('/app/alumni')) {
    return 'bg-gradient-to-br from-[#ECFDF5] via-[#F5FEFA] to-[#F0F9FF] dark:bg-none dark:bg-background';
  }
  if (pathname.startsWith('/app/research')) {
    return 'bg-gradient-to-br from-[#F5F3FF] via-[#FAF8FF] to-[#F0F9FF] dark:bg-none dark:bg-background';
  }
  if (
    pathname.startsWith('/app/admin') ||
    pathname.startsWith('/app/audit-logs') ||
    pathname.startsWith('/app/maintenance') ||
    pathname.startsWith('/app/profile') ||
    pathname.startsWith('/app/pending')
  ) {
    return 'bg-gradient-to-br from-[#FFF7ED] via-[#FFFDF7] to-[#FEF9C3]/40 dark:bg-none dark:bg-background';
  }
  // /app Home Feed: warm ivory-to-butter-to-sky pastel wash
  return 'bg-gradient-to-br from-[#FCFBF5] via-[#FEFCE8]/70 to-[#F0F9FF]/70 dark:bg-none dark:bg-background';
}

export function AppShell() {
  const { data, keepAlive, logout } = useAuth();
  const { pathname } = useLocation();

  if (!data) return null;

  return (
    <div className={cn('flex min-h-screen flex-col transition-colors', getLightCanvasClass(pathname))}>
      <TopBar user={data.user} />

      <main id="main-content" className="flex-1 px-4 pb-16 pt-8 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      <SessionTimeoutModal
        session={data.session}
        onKeepAlive={async () => {
          await keepAlive();
        }}
        onLogout={logout}
      />
    </div>
  );
}
