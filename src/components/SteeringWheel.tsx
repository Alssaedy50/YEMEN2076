import React, { useEffect, useRef, useState } from 'react';

interface SteeringWheelProps {
  onSteerChange: (steer: number) => void;
  label: string;
}

const MAX_ANGLE_DEG = 78;
const SLIDE_FULL_LOCK_PX = 48;
const DEADZONE_DEG = 3.2;

/**
 * Precision 2D virtual steering wheel:
 * - Gesture mode ('twist' vs 'slide') is locked smoothly on pointerdown so there are ZERO sudden snaps mid-turn
 * - Frame-rate-independent exponential spring-back (identical feel on 60Hz, 90Hz, and 120Hz phones)
 * - Calibrated micro-deadzone + gentle curve for both crisp roundabout lock and calm highway tracking
 */
export const SteeringWheel: React.FC<SteeringWheelProps> = ({ onSteerChange, label }) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const gestureModeRef = useRef<'twist' | 'slide'>('slide');
  const activePointerId = useRef<number | null>(null);
  const startAngleRef = useRef(0);
  const startXRef = useRef(0);
  const angleRef = useRef(0);
  const rafRef = useRef(0);
  const lastSpringTs = useRef(0);
  const [displayAngle, setDisplayAngle] = useState(0);

  const emitSteer = (deg: number) => {
    const absDeg = Math.abs(deg);
    if (absDeg <= DEADZONE_DEG) {
      onSteerChange(0);
      return;
    }
    const effective = (absDeg - DEADZONE_DEG) / (MAX_ANGLE_DEG - DEADZONE_DEG);
    const linear = Math.max(0, Math.min(1, effective));
    // Smooth progressive curve: precise center feel, quick outer lock
    const curved = Math.sign(deg) * Math.pow(linear, 0.9);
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
    lastSpringTs.current = performance.now();
    const step = (ts: number) => {
      if (draggingRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastSpringTs.current) * 0.001));
      lastSpringTs.current = ts;
      angleRef.current *= Math.exp(-16.5 * dt);
      if (Math.abs(angleRef.current) < 0.8) {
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
    const handleGlobalBlur = () => {
      draggingRef.current = false;
      activePointerId.current = null;
      startSpringBack();
    };
    window.addEventListener('blur', handleGlobalBlur);
    return () => {
      window.removeEventListener('blur', handleGlobalBlur);
      stopSpring();
      onSteerChange(0);
    };
  }, [onSteerChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    stopSpring();
    draggingRef.current = true;
    activePointerId.current = e.pointerId;

    const el = wheelRef.current;
    let useTwist = false;
    if (el) {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const radial = Math.hypot(e.clientX - cx, e.clientY - cy);
      // Lock to natural wheel twist only when user grabs the upper/outer rim well off horizontal center
      useTwist = radial > rect.width * 0.34 && Math.abs(e.clientY - cy) > rect.height * 0.14;
    }
    gestureModeRef.current = useTwist ? 'twist' : 'slide';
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

    let nextDeg = 0;
    if (gestureModeRef.current === 'twist') {
      let rotDelta = getPointerAngle(e.clientX, e.clientY) - startAngleRef.current;
      if (rotDelta > 180) rotDelta -= 360;
      if (rotDelta < -180) rotDelta += 360;
      nextDeg = rotDelta;
    } else {
      nextDeg = ((e.clientX - startXRef.current) / SLIDE_FULL_LOCK_PX) * MAX_ANGLE_DEG;
    }

    const clamped = Math.max(-MAX_ANGLE_DEG, Math.min(MAX_ANGLE_DEG, nextDeg));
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

  const lockRatio = Math.min(1, Math.abs(displayAngle) / MAX_ANGLE_DEG);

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
        background: 'rgba(12, 15, 22, 0.76)',
        border: `1.5px solid rgba(${lockRatio > 0.55 ? '34, 211, 238' : '245, 158, 11'}, ${0.38 + lockRatio * 0.45})`,
        boxShadow:
          lockRatio > 0.15
            ? `0 0 ${12 + lockRatio * 14}px rgba(6, 182, 212, ${0.18 + lockRatio * 0.25}), 0 8px 24px rgba(0,0,0,0.45)`
            : '0 8px 24px rgba(0, 0, 0, 0.45)',
      }}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full pointer-events-none"
        style={{ transform: `rotate(${displayAngle}deg)` }}
      >
        {/* Outer rim */}
        <circle cx="60" cy="60" r="48" fill="none" stroke="#1e2433" strokeWidth="13" />
        <circle cx="60" cy="60" r="48" fill="none" stroke={lockRatio > 0.7 ? '#22d3ee' : '#f59e0b'} strokeWidth="2.5" strokeOpacity="0.88" />
        {/* Top center grip marker */}
        <rect x="55" y="6" width="10" height="12" rx="3" fill={lockRatio > 0.65 ? '#fbbf24' : '#06b6d4'} />
        {/* Side thumb notches */}
        <line x1="12" y1="60" x2="21" y2="60" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="99" y1="60" x2="108" y2="60" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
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
