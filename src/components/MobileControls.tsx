import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { EyeOff, Flashlight, Hand, PersonStanding, Zap } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  visible: boolean;
  onMoveChange: (x: number, y: number) => void;
  onSprintChange: (sprinting: boolean) => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
  onToggleCrouch: () => void;
  onUseWeapon: () => void;
}

const PAD_SIZE = 124;
const KNOB_SIZE = 52;
const MAX_OFFSET = 38;
const DEADZONE = 0.08;

export function MobileControls({
  hud,
  visible,
  onMoveChange,
  onSprintChange,
  onInteract,
  onToggleFlashlight,
  onToggleCrouch,
  onUseWeapon,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [sprintHeld, setSprintHeld] = useState(false);

  const onMoveRef = useRef(onMoveChange);
  const onSprintRef = useRef(onSprintChange);
  onMoveRef.current = onMoveChange;
  onSprintRef.current = onSprintChange;

  const resetStick = () => {
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMoveRef.current(0, 0);
  };

  useEffect(() => {
    if (!visible || hud.phase !== 'playing') {
      activePointerRef.current = null;
      setKnob({ x: 0, y: 0, active: false });
      setSprintHeld(false);
      onMoveRef.current(0, 0);
      onSprintRef.current(false);
    }
  }, [visible, hud.phase]);

  if (!visible || hud.phase !== 'playing') return null;

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_OFFSET);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    const kx = nx * clamped;
    const ky = ny * clamped;
    setKnob({ x: kx, y: ky, active: true });

    const mag = clamped / MAX_OFFSET;
    if (mag < DEADZONE) {
      onMoveRef.current(0, 0);
    } else {
      // Invert Y so dragging up moves forward (+1)
      onMoveRef.current(nx * mag, -ny * mag);
    }
  };

  const handlePadDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== null) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    activePointerRef.current = e.pointerId;
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    resetStick();
  };

  const hasPrompt = Boolean(hud.interactPrompt);
  const canMove = !hud.hidingSpotId;

  return (
    <div
      className="fixed inset-0 z-[22] pointer-events-none select-none"
      data-testid="mobile-controls"
      aria-label="Mobile touch controls"
    >
      {/* Left Thumb: Virtual Movement Joystick */}
      <div
        ref={padRef}
        data-testid="mobile-joystick"
        role="application"
        aria-label="Movement joystick"
        onPointerDown={handlePadDown}
        onPointerMove={handlePadMove}
        onPointerUp={handlePadUp}
        onPointerCancel={handlePadUp}
        onLostPointerCapture={handlePadUp}
        className={`pointer-events-auto absolute bottom-5 left-5 rounded-full flex items-center justify-center ${
          canMove ? 'opacity-95' : 'opacity-45'
        }`}
        style={{
          width: PAD_SIZE,
          height: PAD_SIZE,
          touchAction: 'none',
          backgroundColor: 'rgba(12, 10, 12, 0.62)',
          border: '1.5px solid rgba(199, 158, 88, 0.42)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
        }}
      >
        {/* Cardinal directional ticks */}
        <span className="absolute top-2.5 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#c79e58]/60" />
        <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-2 bg-[#c79e58]/40" />
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#c79e58]/40" />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-2 h-1 bg-[#c79e58]/40" />

        {/* Inner guide ring */}
        <div className="w-[74px] h-[74px] rounded-full border border-[#5a4b3d]/55 pointer-events-none" />

        {/* Draggable thumb knob */}
        <div
          data-testid="mobile-joystick-knob"
          className="absolute rounded-full pointer-events-none transition-transform duration-75"
          style={{
            width: KNOB_SIZE,
            height: KNOB_SIZE,
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            transitionProperty: knob.active ? 'none' : 'transform',
            backgroundColor: knob.active ? 'rgba(212, 171, 98, 0.92)' : 'rgba(34, 28, 25, 0.92)',
            border: knob.active
              ? '2px solid #f0d8a8'
              : '2px solid rgba(212, 171, 98, 0.72)',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.65)',
          }}
        />
      </div>

      {/* Right Thumb: Compact Touch Action Controls */}
      <div className="pointer-events-auto absolute bottom-5 right-5 flex flex-col items-end gap-2.5">
        {/* Upper row: Stun Weapon (if held) + Use/Hide context button */}
        <div className="flex items-center gap-2.5">
          {hud.weapon && !hud.hidingSpotId && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Use ${hud.weapon.label}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onUseWeapon();
              }}
              className="w-13 h-13 rounded-full flex flex-col items-center justify-center bg-[#331314]/90 border border-[#cf5a52] text-[#ffd7d3] active:scale-95 cursor-pointer"
              style={{ touchAction: 'manipulation', width: 52, height: 52 }}
            >
              <Zap className="w-4 h-4" />
              <span className="text-[9px] uppercase tracking-[0.06em] mt-0.5">Stun</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.hidingSpotId ? 'Exit hiding spot' : hasPrompt ? hud.interactPrompt!.text : 'Interact'}
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className={`rounded-full flex flex-col items-center justify-center border active:scale-95 cursor-pointer ${
              hasPrompt || hud.hidingSpotId
                ? 'bg-[#d4ab62]/95 border-[#f2d89c] text-[#110c0a]'
                : 'bg-[#120f11]/78 border-[#463a30] text-[#cfc6b8]/85'
            }`}
            style={{ touchAction: 'manipulation', width: 58, height: 58 }}
          >
            {hud.hidingSpotId ? <EyeOff className="w-4 h-4" /> : <Hand className="w-4 h-4" />}
            <span className="text-[9px] font-semibold uppercase tracking-[0.06em] mt-0.5">
              {hud.hidingSpotId ? 'Exit' : 'Use'}
            </span>
          </button>
        </div>

        {/* Lower row: Flashlight, Crouch, Sprint */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle flashlight"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleFlashlight();
            }}
            className={`rounded-full flex flex-col items-center justify-center border active:scale-95 cursor-pointer ${
              hud.flashlightOn
                ? 'bg-[#2a2217]/92 border-[#d4ab62] text-[#f2d085]'
                : 'bg-[#120f11]/78 border-[#3d332a] text-[#8d8479]'
            }`}
            style={{ touchAction: 'manipulation', width: 48, height: 48 }}
          >
            <Flashlight className="w-4 h-4" />
            <span className="text-[8px] uppercase tracking-[0.05em] mt-0.5">Beam</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle crouch"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleCrouch();
            }}
            className={`rounded-full flex flex-col items-center justify-center border active:scale-95 cursor-pointer ${
              hud.isCrouching
                ? 'bg-[#2a2217]/92 border-[#d4ab62] text-[#f0d8a8]'
                : 'bg-[#120f11]/78 border-[#3d332a] text-[#b4ab9e]'
            }`}
            style={{ touchAction: 'manipulation', width: 48, height: 48 }}
          >
            <PersonStanding className="w-4 h-4" />
            <span className="text-[8px] uppercase tracking-[0.05em] mt-0.5">
              {hud.isCrouching ? 'Low' : 'Duck'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Hold to sprint"
            onPointerDown={(e) => {
              e.stopPropagation();
              setSprintHeld(true);
              onSprintChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setSprintHeld(false);
              onSprintChange(false);
            }}
            onPointerCancel={() => {
              setSprintHeld(false);
              onSprintChange(false);
            }}
            onPointerLeave={() => {
              if (sprintHeld) {
                setSprintHeld(false);
                onSprintChange(false);
              }
            }}
            className={`rounded-full flex items-center justify-center border text-[9px] font-semibold uppercase tracking-[0.06em] active:scale-95 cursor-pointer ${
              sprintHeld || hud.isSprinting
                ? 'bg-[#d4ab62]/92 border-[#f2d89c] text-[#110c0a]'
                : 'bg-[#120f11]/78 border-[#3d332a] text-[#cfc6b8]'
            }`}
            style={{ touchAction: 'none', width: 52, height: 52 }}
          >
            Run
          </button>
        </div>
      </div>
    </div>
  );
}
