import { useEffect, useState } from 'react';
import type { SessionInfoDto } from '@iuccarp/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function SessionTimeoutModal({
  session,
  onKeepAlive,
  onLogout,
}: {
  session: SessionInfoDto;
  onKeepAlive: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const { t } = useTranslation('auth');
  const [secondsLeft, setSecondsLeft] = useState<number>(9999);
  const [extending, setExtending] = useState(false);

  useEffect(() => {
    const expiresMs = new Date(session.expiresAt).getTime();
    const serverOffsetMs = new Date(session.serverTime).getTime() - Date.now();

    const update = () => {
      const approxServerNow = Date.now() + serverOffsetMs;
      const remaining = Math.max(0, Math.floor((expiresMs - approxServerNow) / 1000));
      setSecondsLeft(remaining);
    };

    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session.expiresAt, session.serverTime]);

  const open = secondsLeft > 0 && secondsLeft <= session.warningBeforeSeconds;

  const handleExtend = async () => {
    setExtending(true);
    try {
      await onKeepAlive();
    } finally {
      setExtending(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('timeoutTitle')}</DialogTitle>
          <DialogDescription>{t('timeoutBody', { seconds: secondsLeft })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => void onLogout()}>
            {t('signOutNow')}
          </Button>
          <Button type="button" disabled={extending} onClick={() => void handleExtend()}>
            {t('staySignedIn')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
