import type { HudSnapshot } from '../game/types';

interface EndModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function EndModal({
  hud,
  onResume,
  onRestart,
  onOpenSettings,
  onTitle,
}: EndModalProps) {
  if (hud.phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(5, 4, 6, 0.78)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="w-full max-w-sm bg-[#121012] border border-[#3d342b] p-7 text-center" style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.8)' }}>
          <h2 id="pause-title" className="font-display text-2xl tracking-[0.12em] text-[#ece5d9]">
            Paused
          </h2>
          <p className="mt-2 text-xs text-[#9b9184]">
            {hud.roomName} · {hud.escapeItems.length}/{hud.escapeTotal} items found
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 text-sm font-semibold uppercase tracking-[0.1em] bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full py-2.5 text-sm font-semibold uppercase tracking-[0.1em] border border-[#4f4338] text-[#e8e2d9] hover:border-[#c79e58] cursor-pointer"
            >
              Graphics &amp; Settings
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 text-sm font-semibold uppercase tracking-[0.1em] border border-[#4f4338] text-[#e8e2d9] hover:border-[#c79e58] cursor-pointer"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="w-full py-2.5 text-xs uppercase tracking-[0.1em] text-[#a69c8e] hover:text-[#ece5d9] cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'caught' || hud.phase === 'escaped') {
    const won = hud.phase === 'escaped';
    const stats = hud.endStats;
    return (
      <div
        className={`fixed inset-0 z-30 flex justify-center p-4 ${
          won ? 'items-end pb-6 sm:pb-8' : 'items-center'
        }`}
        style={{
          background: won
            ? 'linear-gradient(to top, rgba(6, 10, 16, 0.72) 0%, rgba(6, 10, 16, 0.14) 48%, rgba(6, 10, 16, 0.08) 100%)'
            : 'rgba(18, 4, 5, 0.88)',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-title"
      >
        <div
          className={`w-full max-w-md text-center border ${
            won
              ? 'p-5 sm:p-6 bg-[#0d121a]/88 border-[#43566e]'
              : 'p-8 bg-[#15090a] border-[#5e1f22]'
          }`}
          style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.85)' }}
        >
          <h2
            id="end-title"
            className={`font-display tracking-[0.14em] ${
              won ? 'text-2xl sm:text-3xl text-[#dcebff]' : 'text-3xl text-[#e05252]'
            }`}
          >
            {won ? 'You Escaped' : 'Caught'}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#c4bab0]/90">
            {won
              ? 'You unchained the gates of Blackwood Manor and survived the night.'
              : 'Jeff found you in the dark. The doors remain sealed.'}
          </p>

          {stats && (
            <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/10 py-4">
              <div>
                <div className="font-mono-num text-xl font-semibold text-[#ece5d9]">
                  {formatTime(stats.elapsedSec)}
                </div>
                <div className="text-[10px] uppercase tracking-[0.1em] text-[#9c9286] mt-0.5">
                  Time
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-semibold text-[#e7bf6d]">
                  {stats.itemsFound}/4
                </div>
                <div className="text-[10px] uppercase tracking-[0.1em] text-[#9c9286] mt-0.5">
                  Escape Items
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-semibold text-[#ece5d9]">
                  {stats.stunsLanded}
                </div>
                <div className="text-[10px] uppercase tracking-[0.1em] text-[#9c9286] mt-0.5">
                  Stuns
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 py-3 text-sm font-semibold uppercase tracking-[0.1em] bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] cursor-pointer"
            >
              {won ? 'Play Again' : 'Try Again'}
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="px-6 py-3 text-sm font-semibold uppercase tracking-[0.1em] border border-[#4f4338] text-[#e8e2d9] hover:border-[#c79e58] cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
