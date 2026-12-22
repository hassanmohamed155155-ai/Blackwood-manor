import { useEffect, useState } from 'react';
import { ManorTitleEmblem } from './Icons';

const LOADING_TIPS = [
  'Conserve your flashlight — it flickers when he is near.',
  'Listen for footsteps and creaks echoing from the second floor.',
  'Find all four escape items to unchain the south manor gate.',
  'Hide inside wardrobes, lockers, or under beds before he spots you.',
  'Use stun weapons when cornered to buy precious seconds to run.',
];

interface LoadingScreenProps {
  progress: number;
  label: string;
  fadingOut: boolean;
}

export function LoadingScreen({ progress, label, fadingOut }: LoadingScreenProps) {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading Blackwood Manor: ${clamped}%`}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-12 bg-[#060507] transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(ellipse at center, rgba(28, 22, 20, 0.35) 0%, rgba(6, 5, 7, 0.96) 68%, rgba(3, 2, 4, 1) 100%)',
      }}
    >
      {/* Top spacer for vertical balance */}
      <div className="h-6" />

      {/* Center emblem + clean thin progress bar */}
      <div className="flex flex-col items-center text-center w-full max-w-md">
        <div className="mb-10">
          <ManorTitleEmblem />
        </div>

        <div className="w-full flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#b8ae9e] mb-2.5">
          <span className="truncate pr-4">{label}</span>
          <span className="font-mono-num text-[#e7bf6d] shrink-0">{clamped}%</span>
        </div>

        <div
          className="w-full h-[3px] bg-[#241d18] overflow-hidden"
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#d4ab62] transition-[width] duration-200 ease-out"
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>

      {/* Bottom atmospheric survival tip */}
      <div className="max-w-lg text-center">
        <p className="text-xs tracking-[0.06em] text-[#9b9184]/90 min-h-[1.25rem]">
          {LOADING_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
}
