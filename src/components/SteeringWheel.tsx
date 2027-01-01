import React, { useEffect, useRef, useState } from 'react';

interface SteeringWheelProps {
  onSteerChange: (steer: number) => void;
  label: string;
}

const MAX_ANGLE_DEG = 62;
const SLIDE_FULL_LOCK_PX = 42;

/**
 * High-responsiveness 2D virtual steering wheel supporting BOTH natural twist
 * and horizontal thumb-slide with immediate initial bite and snappy spring-back.
 */
export const SteeringWheel: React.FC<SteeringWheelProps> = ({ onSteerChange, label }) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const activePointerId = useRef<number | null>(null);
  const startAngleRef = useRef(0);
  const startXRef = useRef(0);
  const angleRef = useRef(0);
  const rafRef = useRef(0);
  const [displayAngle, setDisplayAngle] = useState(0);

  const emitSteer = (deg: number) => {
    const linear = Math.max(-1, Math.min(1, deg / MAX_ANGLE_DEG));
    // Crisp non-linear curve so small inputs respond immediately without dead feel
    const curved = Math.sign(linear) * Math.pow(Math.abs(linear), 0.82);
    onSteerChange(curved);
  };

  const getPointerAngle = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const stopSpring = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  };

  const startSpringBack = () => {
    stopSpring();
    const step = () => {
      if (draggingRef.current) return;
      angleRef.current *= 0.58;
      if (Math.abs(angleRef.current) < 1.0) {
        angleRef.current = 0;
        setDisplayAngle(0);
        onSteerChange(0);
        rafRef.current = 0;
        return;
      }
      setDisplayAngle(angleRef.current);
      emitSteer(angleRef.current);
      rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      stopSpring();
      onSteerChange(0);
    };
  }, [onSteerChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    stopSpring();
    draggingRef.current = true;
    activePointerId.current = e.pointerId;
    startAngleRef.current = getPointerAngle(e.clientX, e.clientY) - angleRef.current;
    startXRef.current = e.clientX - (angleRef.current / MAX_ANGLE_DEG) * SLIDE_FULL_LOCK_PX;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    let rotDelta = getPointerAngle(e.clientX, e.clientY) - startAngleRef.current;
    if (rotDelta > 180) rotDelta -= 360;
    if (rotDelta < -180) rotDelta += 360;

    // Also evaluate direct horizontal thumb slide so swiping left/right feels instant
    const slideDeg = ((e.clientX - startXRef.current) / SLIDE_FULL_LOCK_PX) * MAX_ANGLE_DEG;
    const chosen = Math.abs(slideDeg) > Math.abs(rotDelta) ? slideDeg : rotDelta;
    const clamped = Math.max(-MAX_ANGLE_DEG, Math.min(MAX_ANGLE_DEG, chosen));
    angleRef.current = clamped;
    setDisplayAngle(clamped);
    emitSteer(clamped);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    draggingRef.current = false;
    activePointerId.current = null;
    startSpringBack();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let next = angleRef.current;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      next = Math.max(-MAX_ANGLE_DEG, next - 18);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      next = Math.min(MAX_ANGLE_DEG, next + 18);
    } else if (e.key === 'Home' || e.key === 'End' || e.key === ' ') {
      e.preventDefault();
      next = 0;
    } else {
      return;
    }
    stopSpring();
    angleRef.current = next;
    setDisplayAngle(next);
    emitSteer(next);
  };

  return (
    <div
      ref={wheelRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round((displayAngle / MAX_ANGLE_DEG) * 100)}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      className="touch-control-pad relative flex h-24 w-24 shrink-0 cursor-grab items-center justify-center rounded-full active:cursor-grabbing sm:h-32 sm:w-32 [@media(max-height:500px)]:h-[84px] [@media(max-height:500px)]:w-[84px]"
      style={{
        background: 'rgba(12, 15, 22, 0.72)',
        border: '1px solid rgba(245, 158, 11, 0.35)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
      }}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full pointer-events-none"
        style={{ transform: `rotate(${displayAngle}deg)` }}
      >
        {/* Outer rim */}
        <circle cx="60" cy="60" r="48" fill="none" stroke="#1e2433" strokeWidth="13" />
        <circle cx="60" cy="60" r="48" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeOpacity="0.82" />
        {/* Top center amber grip marker */}
        <rect x="55" y="6" width="10" height="12" rx="3" fill="#06b6d4" />
        {/* Spokes */}
        <path
          d="M16 58 H44 M76 58 H104 M60 74 V104"
          stroke="#d9a441"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {/* Inner carbon hub */}
        <circle cx="60" cy="60" r="19" fill="#111622" stroke="#f59e0b" strokeWidth="2.5" />
        {/* Mini Qamariyah center crest */}
        <path d="M51 66 V59 A9 9 0 0 1 69 59 V66" fill="none" stroke="#06b6d4" strokeWidth="2.2" />
        <circle cx="60" cy="58" r="2.6" fill="#fbbf24" />
      </svg>
    </div>
  );
};
