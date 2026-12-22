import { Mic, MicOff } from 'lucide-react';

interface MicPermissionModalProps {
  open: boolean;
  error: string | null;
  onAllow: () => void;
  onDecline: () => void;
}

export function MicPermissionModal({
  open,
  error,
  onAllow,
  onDecline,
}: MicPermissionModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mic-prompt-title"
      className="fixed inset-0 z-40 flex items-center justify-center px-5 bg-[#050406]/82"
    >
      <div
        className="w-full max-w-lg bg-[#110d0f] border border-[#4d3f32] px-7 py-6 text-center"
        style={{ boxShadow: '0 22px 64px rgba(0, 0, 0, 0.85)' }}
      >
        <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center border border-[#5e4c39] bg-[#1a1415] text-[#e7bf6d]">
          <Mic className="w-5 h-5" />
        </div>

        <h2
          id="mic-prompt-title"
          className="font-display text-xl tracking-[0.08em] uppercase text-[#efe7da]"
        >
          Allow Microphone Access?
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-[#b9afa1]">
          Enable your microphone to talk with other survivors in proximity voice chat.
          Keep quiet—if your voice pushes the noise meter into the{' '}
          <span className="text-[#e05248] font-medium">red</span>, Jeff will scream and
          sprint straight to your location.
        </p>

        {error && (
          <p className="mt-3 text-xs text-[#e05248]">{error}</p>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onAllow}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold uppercase tracking-[0.1em] whitespace-nowrap bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] transition-colors cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>Enable Microphone</span>
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold uppercase tracking-[0.1em] whitespace-nowrap border border-[#4f4338] text-[#dcd3c5] hover:border-[#c79e58] hover:text-[#f0d8a8] transition-colors cursor-pointer"
          >
            <MicOff className="w-3.5 h-3.5 shrink-0" />
            <span>Play Without Mic</span>
          </button>
        </div>

        <p className="mt-3 text-[11px] text-[#857b6f]">
          You can toggle your microphone anytime with <span className="font-mono-num text-[#cfc6b8]">[V]</span>.
        </p>
      </div>
    </div>
  );
}
