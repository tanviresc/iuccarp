import { useCallback, useEffect, useRef, useState } from 'react';

export function useAutoHideNavbar(forceVisible = false) {
  const [isScrolled, setIsScrolled] = useState(false);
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
    const initY = window.scrollY;
    lastYRef.current = initY;
    setIsScrolled(initY > 40);

    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 40);

      if (y <= 36) {
        setHidden(false);
      } else if (Math.abs(y - lastYRef.current) > 4) {
        setHidden(true);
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
    }, 240);
  }, []);

  const isVisible = forceVisible || hovered || !hidden;

  return {
    isVisible,
    isScrolled,
    handleMouseEnter,
    handleMouseLeave,
  };
}
