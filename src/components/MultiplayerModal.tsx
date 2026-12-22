import { useState } from 'react';
import { Copy, Check, Users, X } from 'lucide-react';
import type { RoomMemberInfo } from '../game/types';

interface MultiplayerModalProps {
  open: boolean;
  connected: boolean;
  roomCode: string | null;
  playerId: string | null;
  hostId: string | null;
  members: RoomMemberInfo[];
  error: string | null;
  onClose: () => void;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onLeaveRoom: () => void;
  onStartMatch: () => void;
}

export function MultiplayerModal({
  open,
  connected,
  roomCode,
  playerId,
  hostId,
  members,
  error,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartMatch,
}: MultiplayerModalProps) {
  const [name, setName] = useState('Survivor');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isHost = Boolean(playerId && hostId && playerId === hostId);

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 4, 6, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-title"
    >
      <div className="w-full max-w-md bg-[#121012] border border-[#3d342b] p-6 text-[#e8e2d9]" style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.8)' }}>
        <div className="flex items-center justify-between border-b border-[#2b241f] pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#c79e58]" />
            <h2 id="mp-title" className="font-display text-xl tracking-[0.06em]">
              Co-op Lobby
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (roomCode) onLeaveRoom();
              onClose();
            }}
            aria-label="Close multiplayer lobby"
            className="p-1.5 text-[#9c9286] hover:text-[#e8e2d9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!roomCode ? (
          <div className="mt-5 space-y-5">
            <div>
              <label htmlFor="mp-name" className="block text-xs tracking-[0.08em] uppercase text-[#a89e90] mb-1.5">
                Survivor Name
              </label>
              <input
                id="mp-name"
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-3 py-2.5 text-sm bg-[#0b0a0c] border border-[#3d342b] text-[#ece5d9] focus:outline-none focus:border-[#c79e58]"
              />
            </div>

            <button
              type="button"
              onClick={() => onCreateRoom(name.trim() || 'Survivor')}
              className="w-full py-2.5 text-sm font-semibold tracking-[0.08em] uppercase bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] transition-colors cursor-pointer"
            >
              Create Room
            </button>

            <div className="flex items-center gap-3 text-xs text-[#7c7368]">
              <span className="h-px flex-1 bg-[#2b241f]" />
              <span>or join with code</span>
              <span className="h-px flex-1 bg-[#2b241f]" />
            </div>

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim().length >= 3) {
                  onJoinRoom(joinCode.trim().toUpperCase(), name.trim() || 'Survivor');
                }
              }}
            >
              <input
                type="text"
                aria-label="Room code"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABCD"
                className="flex-1 px-3 py-2.5 text-sm font-mono-num tracking-[0.2em] uppercase bg-[#0b0a0c] border border-[#3d342b] text-[#ece5d9] focus:outline-none focus:border-[#c79e58]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold uppercase tracking-[0.08em] border border-[#6e6050] text-[#e8e2d9] hover:border-[#c79e58] hover:text-[#e7bf6d] transition-colors cursor-pointer whitespace-nowrap"
              >
                Join
              </button>
            </form>

            {error && (
              <p className="text-xs text-[#e06558]" role="alert">
                {error}
              </p>
            )}
            <p className="text-xs text-[#7e756a]">
              {connected ? 'Connected to server' : 'Connecting automatically when you create or join a room.'}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between bg-[#0b0a0c] border border-[#2f2720] px-4 py-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-[#9b9184]">Room Code</div>
                <div className="font-mono-num text-2xl font-semibold tracking-[0.22em] text-[#e7bf6d]">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-2 text-xs uppercase tracking-[0.08em] border border-[#4a3f34] text-[#d6cec2] hover:border-[#c79e58] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#77c488]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.1em] text-[#9b9184] mb-2">
                <span>Survivors</span>
                <span className="font-mono-num">{members.length}/4</span>
              </div>
              <ul className="divide-y divide-[#231d19] border border-[#2a231e] bg-[#0d0b0d]">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      <span className="text-[#ece5d9]">{m.name}</span>
                      {m.id === playerId && (
                        <span className="text-xs text-[#8f8578]">(You)</span>
                      )}
                    </div>
                    {m.isHost && (
                      <span className="text-xs text-[#c79e58]">Host</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <p className="text-xs text-[#e06558]" role="alert">
                {error}
              </p>
            )}

            <p className="text-xs text-[#9b9184]">
              Press V in match for proximity voice chat — talking or screaming too loud draws Jeff to your exact spot.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] border border-[#4a3f34] text-[#b9afa2] hover:text-[#ece5d9] cursor-pointer"
              >
                Leave
              </button>
              {isHost ? (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex-1 py-2.5 text-sm font-semibold uppercase tracking-[0.08em] bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] transition-colors cursor-pointer"
                >
                  Start Match
                </button>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-[#9b9184] border border-[#2a231e]">
                  Waiting for host to start
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
