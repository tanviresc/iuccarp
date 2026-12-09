import { useCallback, useEffect, useRef, useState } from 'react';

export function useAutoHideNavbar(forceVisible = false) {
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const lastYRef = useRef(0);
  const leaveTimerRef = useRef<number | null>(null);

  const clearLeaveTimer = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  useEffect(() => {
    lastYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= 36) {
        setHidden(false);
      } else if (y > lastYRef.current + 4) {
        setHidden(true);
      } else if (y < lastYRef.current - 12 && y <= 36) {
        setHidden(false);
      }
      lastYRef.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      clearLeaveTimer();
    };
  }, []);

  const handleMouseEnter = useCallback(() => {
    clearLeaveTimer();
    setHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      setHovered(false);
    }, 220);
  }, []);

  const isVisible = forceVisible || hovered || !hidden;

  return {
    isVisible,
    handleMouseEnter,
    handleMouseLeave,
  };
}
