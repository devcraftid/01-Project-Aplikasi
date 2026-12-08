import React, { useRef } from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  onLongPress?: () => void;
  tone?: 'white' | 'cream' | 'beige';
}

const TONE_CLASSES = {
  white: 'bg-white border-beige-200',
  cream: 'bg-cream-50 border-beige-200',
  beige: 'bg-beige-100 border-beige-300',
};

export function Card({
  children,
  className = '',
  onClick,
  onLongPress,
  tone = 'white',
}: CardProps) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startPress = (x: number, y: number) => {
    if (!onLongPress) return;
    longPressedRef.current = false;
    startPosRef.current = { x, y };
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      try {
        if ('vibrate' in navigator) navigator.vibrate(35);
      } catch {
        // ignore
      }
      onLongPress();
    }, 480);
  };

  const movePress = (x: number, y: number) => {
    if (!startPosRef.current || timerRef.current === null) return;
    const dx = Math.abs(x - startPosRef.current.x);
    const dy = Math.abs(y - startPosRef.current.y);
    if (dx > 10 || dy > 10) {
      clearTimer();
    }
  };

  const endPress = () => {
    clearTimer();
    startPosRef.current = null;
  };

  const interactive =
    onClick || onLongPress
      ? 'cursor-pointer active:bg-cream-100 transition-colors text-left w-full select-none'
      : '';

  if (onClick || onLongPress) {
    return (
      <button
        type="button"
        onClick={(e) => {
          if (longPressedRef.current) {
            e.preventDefault();
            longPressedRef.current = false;
            return;
          }
          onClick?.();
        }}
        onContextMenu={(e) => {
          if (onLongPress) e.preventDefault();
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) startPress(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) movePress(t.clientX, t.clientY);
        }}
        onTouchEnd={endPress}
        onTouchCancel={endPress}
        onMouseDown={(e) => {
          if (e.button === 0) startPress(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => movePress(e.clientX, e.clientY)}
        onMouseUp={endPress}
        onMouseLeave={endPress}
        className={`rounded-2xl border p-4 shadow-soft ${TONE_CLASSES[tone]} ${interactive} ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className={`rounded-2xl border p-4 shadow-soft ${TONE_CLASSES[tone]} ${className}`}>
      {children}
    </div>
  );
}
