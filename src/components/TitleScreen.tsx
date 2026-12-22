import { Settings } from 'lucide-react';
import { ManorTitleEmblem } from './Icons';

interface TitleScreenProps {
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  onStartSolo,
  onOpenMultiplayer,
  onOpenSettings,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-[25] flex flex-col justify-between items-center pointer-events-none px-6">
      {/* Measured atmospheric scrims at top and bottom keeping center hallway vivid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,3,5,0.82) 0%, rgba(4,3,5,0.12) 34%, rgba(4,3,5,0.06) 62%, rgba(4,3,5,0.86) 100%)',
        }}
      />

      {/* Top-right compact Settings access */}
      <button
        type="button"
        aria-label="Graphics and settings"
        onClick={onOpenSettings}
        className="pointer-events-auto absolute top-5 right-5 z-20 flex items-center gap-2 px-3 py-2 text-xs uppercase tracking-[0.1em] text-[#d6cec2] bg-[#120f11]/86 border border-[#4a3e32] hover:border-[#d4ab62] hover:text-[#f0d8a8] transition-colors cursor-pointer"
      >
        <Settings className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Settings</span>
      </button>

      {/* Upper negative space: crisp title emblem */}
      <div className="relative z-10 pt-10 flex flex-col items-center text-center">
        <ManorTitleEmblem />
      </div>

      {/* Bottom third: subtitle, primary actions, and single-line control hint */}
      <div className="relative z-10 pb-6 flex flex-col items-center text-center pointer-events-auto">
        <p className="text-xs sm:text-sm tracking-[0.08em] text-[#d6cec2]/90 max-w-lg mb-5" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}>
          Hide inside Blackwood Manor. Conserve your beam. Find four escape items to unlock the gate.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 mb-6">
          <button
            type="button"
            data-start="true"
            onClick={onStartSolo}
            className="min-w-[184px] px-7 py-3 text-sm font-semibold tracking-[0.1em] uppercase text-[#0e0a09] bg-[#d4ab62] hover:bg-[#e5bf78] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5bf78]"
            style={{ boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55)' }}
          >
            Play Solo
          </button>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="min-w-[184px] px-7 py-3 text-sm font-semibold tracking-[0.1em] uppercase text-[#e8e2d9] bg-[#161316]/92 border border-[#6e6050]/70 hover:border-[#d4ab62] hover:text-[#f0d8a8] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4ab62]"
          >
            Multiplayer
          </button>
        </div>

        <div className="text-xs tracking-[0.06em] text-[#b4ab9e]/85">
          WASD Move · Mouse / Arrows Look · Shift Sprint · C Crouch · F Flashlight · E Hide / Take · Q / Click Stun · P Pause
        </div>
      </div>
    </div>
  );
}
