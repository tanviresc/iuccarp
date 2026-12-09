import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { RoleSidebar } from './RoleSidebar';
import { SessionTimeoutModal } from './SessionTimeoutModal';
import { TopBar } from './TopBar';

export function AppShell() {
  const { data, keepAlive, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!data) return null;

  return (
    <div className="flex min-h-screen bg-background">
      <RoleSidebar
        user={data.user}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={data.user} onOpenMobileMenu={() => setMobileOpen(true)} />
        <main id="main-content" className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>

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
