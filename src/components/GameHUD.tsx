import { memo } from 'react';
import { EyeOff, Mic, MicOff, Pause, Settings, Volume2, VolumeX, Flashlight } from 'lucide-react';
import { ESCAPE_ITEM_ORDER, GRID_COLS, GRID_ROWS, TILE_SIZE, EXIT_DOOR_POS, getFloorGrid } from '../game/mansionLayout';
import type { EscapeItemKind, FloorIndex, HudSnapshot } from '../game/types';
import { EscapeItemIcon, WeaponIcon } from './Icons';

const MinimapFloorLayer = memo(function MinimapFloorLayer({ floor }: { floor: FloorIndex }) {
  return (
    <>
      <rect x={0} y={0} width={GRID_COLS} height={GRID_ROWS} fill="#141112" />
      {getFloorGrid(floor).map((rowStr, r) =>
        rowStr.split('').map((ch, c) =>
          ch === '#' ? (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#3b322b" />
          ) : ch === 'S' ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1}
              height={1}
              fill="#8f7242"
              opacity={0.78}
            />
          ) : null
        )
      )}
    </>
  );
});

const ITEM_LABELS: Record<EscapeItemKind, string> = {
  gate_key: 'Skel. Key',
  power_fuse: 'Brass Fuse',
  bolt_cutters: 'Shears',
  crowbar: 'Prybar',
};

interface VoiceHudState {
  enabled: boolean;
  muted: boolean;
  level: number;
  speaking: boolean;
  screaming: boolean;
  error: string | null;
}

interface GameHUDProps {
  hud: HudSnapshot;
  filmGrain: boolean;
  touchControlsActive: boolean;
  voiceState: VoiceHudState;
  onToggleMic: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onSkipCutscene: () => void;
}

export function GameHUD({
  hud,
  filmGrain,
  touchControlsActive,
  voiceState,
  onToggleMic,
  onToggleMute,
  onPause,
  onOpenSettings,
  onSkipCutscene,
}: GameHUDProps) {
  const isCutscene = hud.phase === 'intro' || hud.phase === 'escape';
  const isJumpscare = hud.phase === 'jumpscare';
  const isPlaying = hud.phase === 'playing';

  const batPct = Math.round(hud.battery);
  const batLow = batPct <= 22;

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none overflow-hidden ${
        isJumpscare ? 'screen-shake-heavy' : ''
      }`}
    >
      {/* Subtle atmospheric dark vignette */}
      <div className="absolute inset-0 horror-vignette" />

      {/* Lightweight analog horror film grain (toggled in Graphics Settings) */}
      {filmGrain && <div className="absolute inset-0 film-grain-overlay" />}

      {/* Proximity danger red vignette when Jeff stalks close (pulses furiously when chasing!) */}
      {isPlaying && hud.dangerLevel > 0.14 && (
        <div
          className={`absolute inset-0 danger-vignette transition-opacity duration-200 ${
            hud.dangerLevel > 0.52 || hud.jeffMode === 'chase' ? 'panic-pulse' : ''
          }`}
          style={{ opacity: Math.min(0.96, hud.dangerLevel * 0.96) }}
        />
      )}

      {/* Slatted wooden peephole overlay when hiding inside wardrobe/locker/chest */}
      {isPlaying && hud.hidingSpotId && (
        <div className="absolute inset-0 wardrobe-slits opacity-90" />
      )}

      {/* Jump scare strobe flash */}
      {isJumpscare && <div className="absolute inset-0 strobe-flash" />}

      {/* Cutscene letterbox bars + Skip control */}
      {isCutscene && (
        <>
          <div className="absolute top-0 left-0 right-0 h-[11vh] cutscene-bars flex items-end justify-center pb-3">
            <span className="font-display text-xs tracking-[0.28em] text-[#b9afa2]/85 uppercase">
              {hud.phase === 'intro' ? 'Blackwood Manor · Midnight' : 'Dawn breaks beyond the gate'}
            </span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-[11vh] cutscene-bars flex items-center justify-end px-8">
            {hud.phase === 'intro' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSkipCutscene();
                }}
                className="pointer-events-auto px-4 py-1.5 text-xs uppercase tracking-[0.14em] text-[#d6cec2] border border-[#52463a] hover:border-[#c79e58] hover:text-[#f0d8a8] cursor-pointer"
              >
                Skip Intro
              </button>
            )}
          </div>
        </>
      )}

      {/* Active Gameplay HUD (minimal corner clusters, >=85% clear center) */}
      {isPlaying && (
        <>
          {/* Top-Left: Escape Items Progress + Room Location */}
          <div className="absolute top-4 left-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#0c0a0c]/80 border border-[#322922]">
              <span className="font-mono-num text-base sm:text-lg font-semibold leading-none text-[#e7bf6d]">
                {hud.escapeItems.length}/{hud.escapeTotal}
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2 border-l border-[#322922] pl-2 sm:pl-3">
                {ESCAPE_ITEM_ORDER.map((item) => {
                  const found = hud.escapeItems.includes(item);
                  return (
                    <div
                      key={item}
                      className="flex flex-col items-center"
                      title={ITEM_LABELS[item]}
                    >
                      <EscapeItemIcon kind={item} collected={found} />
                      <span
                        className={`hidden sm:block text-[9px] tracking-[0.06em] uppercase mt-0.5 ${
                          found ? 'text-[#e7bf6d]' : 'text-[#736b61]'
                        }`}
                      >
                        {ITEM_LABELS[item]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 px-2.5 text-xs text-[#cfc6b8]/85" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}>
              <span>{hud.roomName}</span>
              {hud.isMultiplayer && hud.roomCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-[#c79e58]">Room {hud.roomCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hud.players.length + 1} Survivors</span>
                </>
              )}
              {hud.exitUnlocked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#78d18b] font-medium">Exit Open (South)</span>
                </>
              )}
            </div>

            {/* Clean Side-of-Screen Dual Noise Meters: Voice (top) + Action/Movement (directly underneath) */}
            {!touchControlsActive && (
              <div
                aria-label="Noise meters"
                className="mt-1 w-[176px] px-2.5 py-2 bg-[#0c0a0c]/82 border border-[#322922] space-y-2"
              >
                {/* Meter 1: Voice / Microphone Loudness */}
                {(() => {
                  const vActive = voiceState.enabled && !voiceState.muted;
                  const vPct = vActive ? Math.min(100, Math.round(voiceState.level * 100)) : 0;
                  const vZone = vPct >= 72 ? 'red' : vPct >= 40 ? 'yellow' : 'green';
                  const vColor = !vActive
                    ? '#4c453e'
                    : vZone === 'red'
                    ? '#dc423a'
                    : vZone === 'yellow'
                    ? '#dfb243'
                    : '#4ea85c';
                  return (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.1em]">
                        <span className="text-[#b4ab9e]">
                          {!voiceState.enabled
                            ? 'Voice [V]'
                            : voiceState.muted
                            ? 'Mic Off [V]'
                            : vZone === 'red'
                            ? 'Scream!'
                            : 'Voice'}
                        </span>
                        <span
                          className={`font-mono-num ${
                            vZone === 'red' && vActive
                              ? 'text-[#f0675f] font-semibold'
                              : vZone === 'yellow' && vActive
                              ? 'text-[#e9c460]'
                              : 'text-[#8c8276]'
                          }`}
                        >
                          {vActive ? `${vPct}%` : 'OFF'}
                        </span>
                      </div>
                      <div className="relative w-full h-2 bg-[#1a1615] overflow-hidden border border-[#2a221d]">
                        <div
                          className="h-full transition-[width,background-color] duration-75"
                          style={{ width: `${vPct}%`, backgroundColor: vColor }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-[40%] w-px bg-[#0c0a0c]/70"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-[72%] w-px bg-[#e05248]/65"
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Meter 2: Action & Movement Noise (directly under the first meter) */}
                {(() => {
                  const nPct = Math.min(100, Math.round(hud.actionNoise * 100));
                  const nZone = nPct >= 72 ? 'red' : nPct >= 40 ? 'yellow' : 'green';
                  const nColor =
                    nZone === 'red'
                      ? '#dc423a'
                      : nZone === 'yellow'
                      ? '#dfb243'
                      : '#4ea85c';
                  return (
                    <div className="pt-1.5 border-t border-[#241d19] space-y-1">
                      <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.1em]">
                        <span className="text-[#b4ab9e]">
                          {nZone === 'red' ? 'Too Loud!' : 'Noise'}
                        </span>
                        <span
                          className={`font-mono-num ${
                            nZone === 'red'
                              ? 'text-[#f0675f] font-semibold'
                              : nZone === 'yellow'
                              ? 'text-[#e9c460]'
                              : 'text-[#8c8276]'
                          }`}
                        >
                          {nPct}%
                        </span>
                      </div>
                      <div className="relative w-full h-2 bg-[#1a1615] overflow-hidden border border-[#2a221d]">
                        <div
                          className="h-full transition-[width,background-color] duration-75"
                          style={{ width: `${nPct}%`, backgroundColor: nColor }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-[40%] w-px bg-[#0c0a0c]/70"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-[72%] w-px bg-[#e05248]/65"
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Top-Right: Compact Square Utility Controls */}
          <div className="absolute top-4 right-4 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={
                !voiceState.enabled
                  ? 'Enable voice mic (V)'
                  : voiceState.muted
                  ? 'Unmute microphone (V)'
                  : 'Mute microphone (V)'
              }
              title={voiceState.error ?? 'Voice chat & noise alert (V)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMic();
              }}
              className={`w-9 h-9 flex items-center justify-center bg-[#0c0a0c]/82 border cursor-pointer ${
                voiceState.enabled && !voiceState.muted
                  ? voiceState.screaming
                    ? 'border-[#e05248] text-[#ff766b]'
                    : voiceState.speaking
                    ? 'border-[#c79e58] text-[#f0d8a8]'
                    : 'border-[#5c4f3d] text-[#e7bf6d]'
                  : 'border-[#322922] text-[#cfc6b8] hover:border-[#c79e58] hover:text-[#e7bf6d]'
              }`}
            >
              {voiceState.enabled && !voiceState.muted ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Graphics and settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#0c0a0c]/82 border border-[#322922] text-[#cfc6b8] hover:border-[#c79e58] hover:text-[#e7bf6d] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.isMuted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#0c0a0c]/82 border border-[#322922] text-[#cfc6b8] hover:border-[#c79e58] hover:text-[#e7bf6d] cursor-pointer"
            >
              {hud.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#0c0a0c]/82 border border-[#322922] text-[#cfc6b8] hover:border-[#c79e58] hover:text-[#e7bf6d] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Center Crosshair + Contextual Interaction Prompt */}
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            {!hud.hidingSpotId && (
              <div className="w-1.5 h-1.5 rounded-full bg-[#e8e2d9]/75" style={{ boxShadow: '0 0 4px rgba(0,0,0,0.9)' }} />
            )}

            {hud.interactPrompt && (
              <div className="mt-7 flex items-center gap-2.5 px-3.5 py-2 bg-[#0d0b0d]/88 border border-[#4a3e32] whitespace-nowrap">
                <span className="font-mono-num text-xs font-semibold px-1.5 py-0.5 bg-[#c79e58] text-[#0e0a09]">
                  {hud.interactPrompt.key}
                </span>
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-medium text-[#ece5d9]">
                    {hud.interactPrompt.text}
                  </span>
                  {hud.interactPrompt.subtext && (
                    <span className="text-[10px] text-[#a69c8e]">
                      {hud.interactPrompt.subtext}
                    </span>
                  )}
                </div>
              </div>
            )}

            {hud.hidingSpotId && !hud.interactPrompt && (
              <div className="mt-8 flex items-center gap-2 px-3 py-1.5 bg-[#0c0a0c]/88 border border-[#403429] text-xs text-[#d6cec2]">
                <EyeOff className="w-3.5 h-3.5 text-[#c79e58]" />
                <span>Hidden · Press E to exit</span>
              </div>
            )}
          </div>

          {/* Transient status notification near upper-center */}
          {hud.statusMessage && (
            <div
              className="fixed top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#120e0f]/90 border border-[#593c34] text-xs tracking-[0.04em] text-[#efe5d5] whitespace-nowrap"
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.65)' }}
            >
              {hud.statusMessage}
            </div>
          )}

          {/* Jeff Stunned banner */}
          {hud.jeffMode === 'stunned' && hud.jeffStunRemaining > 0.1 && (
            <div className="fixed top-10 left-1/2 -translate-x-1/2 text-xs font-mono-num tracking-[0.12em] uppercase text-[#ffd87d]" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}>
              Jeff Stunned · {hud.jeffStunRemaining.toFixed(1)}s
            </div>
          )}

          {/* Flashlight Battery, Stamina Bar & Active Weapon (moves clear of thumb joystick when touch controls are active) */}
          <div
            className={`absolute flex flex-col gap-2 ${
              touchControlsActive
                ? 'top-[96px] left-4 w-[184px]'
                : 'bottom-4 left-4 min-w-[216px]'
            }`}
          >
            {/* Active Weapon Slot */}
            {hud.weapon && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[#0c0a0c]/84 border border-[#352c24]">
                <div className="flex items-center gap-2.5">
                  <WeaponIcon kind={hud.weapon.kind} />
                  <div className="leading-tight">
                    <div className="text-xs font-medium text-[#ece5d9]">{hud.weapon.label}</div>
                    <div className="text-[10px] text-[#9b9184]">{hud.weapon.shortDesc}</div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-xs font-semibold text-[#e7bf6d]">
                    {hud.weapon.kind === 'bat' ? '∞' : hud.weapon.charges}
                  </div>
                  <div className="text-[9px] text-[#8a8074]">[Q]</div>
                </div>
              </div>
            )}

            {/* Flashlight Battery + Stamina Cluster */}
            <div className="px-3 py-2.5 bg-[#0c0a0c]/84 border border-[#322922] space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
                  <Flashlight className={`w-3.5 h-3.5 ${hud.flashlightOn ? 'text-[#f2d085]' : 'text-[#6c645a]'}`} />
                  <span>Beam [F]</span>
                </div>
                <span className={`font-mono-num text-xs font-semibold ${batLow ? 'text-[#e05b52]' : 'text-[#ece5d9]'}`}>
                  {batPct}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#1c1816] overflow-hidden">
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${batPct}%`,
                    backgroundColor: batLow ? '#cf433c' : hud.flashlightOn ? '#d9b162' : '#7a7267',
                  }}
                />
              </div>

              {/* Stamina with trailing drain ghost bar */}
              <div className="relative w-full h-1 bg-[#1a1716] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#9e2b2e]/70"
                  style={{ width: `${Math.round(hud.staminaTrail)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#cfc6b8]"
                  style={{ width: `${Math.round(hud.stamina)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#8c8276]">
                <span>{hud.isCrouching ? 'Crouching' : hud.isSprinting ? 'Sprinting' : 'Standing'}</span>
                <span className="font-mono-num">
                  {Math.floor(hud.elapsedSec / 60)}:{String(Math.floor(hud.elapsedSec % 60)).padStart(2, '0')}
                </span>
              </div>

              {touchControlsActive && (
                <div className="pt-1.5 border-t border-[#261f1b] space-y-1.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.08em] text-[#9b9184]">
                      <span>{voiceState.enabled && !voiceState.muted ? 'Voice' : 'Mic Off [V]'}</span>
                      <span className="font-mono-num">
                        {voiceState.enabled && !voiceState.muted ? `${Math.min(100, Math.round(voiceState.level * 100))}%` : 'OFF'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#1c1816] overflow-hidden">
                      <div
                        className="h-full transition-[width] duration-75"
                        style={{
                          width: `${voiceState.enabled && !voiceState.muted ? Math.min(100, Math.round(voiceState.level * 100)) : 0}%`,
                          backgroundColor:
                            voiceState.level >= 0.72 ? '#dc423a' : voiceState.level >= 0.4 ? '#dfb243' : '#4ea85c',
                        }}
                      />
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.08em] text-[#9b9184]">
                      <span>Noise</span>
                      <span className="font-mono-num">{Math.min(100, Math.round(hud.actionNoise * 100))}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#1c1816] overflow-hidden">
                      <div
                        className="h-full transition-[width] duration-75"
                        style={{
                          width: `${Math.min(100, Math.round(hud.actionNoise * 100))}%`,
                          backgroundColor:
                            hud.actionNoise >= 0.72 ? '#dc423a' : hud.actionNoise >= 0.4 ? '#dfb243' : '#4ea85c',
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Etched Manor Floorplan Minimap (moves clear of right-hand touch buttons on mobile) */}
          <div
            className={`absolute p-1.5 bg-[#0c0a0c]/80 border border-[#322922] ${
              touchControlsActive
                ? 'top-[62px] right-4'
                : 'hidden sm:block bottom-4 right-4 p-2'
            }`}
          >
            <div className="relative">
              <span
                aria-label={`Floor ${hud.floor + 1}`}
                className="pointer-events-none absolute top-0.5 right-0.5 z-10 px-1 py-[1px] bg-[#0c0a0c]/90 border border-[#4a3e32] font-mono-num text-[9px] font-semibold leading-none tracking-[0.06em] text-[#e7bf6d]"
              >
                {hud.floor === 1 ? '2F' : '1F'}
              </span>
              <svg
                viewBox={`0 0 ${GRID_COLS} ${GRID_ROWS}`}
                className={`block ${touchControlsActive ? 'w-[74px] h-[88px]' : 'w-[102px] h-[120px]'}`}
                aria-label="Manor floorplan"
              >
                <MinimapFloorLayer floor={hud.floor} />
                {/* Exit door marker (Floor 1 south portico only) */}
                {hud.floor === 0 && (
                  <rect
                    x={EXIT_DOOR_POS.x / TILE_SIZE - 1}
                    y={GRID_ROWS - 1}
                    width={2}
                    height={1}
                    fill={hud.exitUnlocked ? '#54c778' : '#a83434'}
                  />
                )}
                {/* Multiplayer teammate dots */}
                {hud.players.map((p) =>
                  p.alive && !p.escaped ? (
                    <circle
                      key={p.id}
                      cx={p.x / TILE_SIZE}
                      cy={p.z / TILE_SIZE}
                      r={p.floor === hud.floor ? 0.65 : 0.45}
                      fill={p.color}
                      opacity={p.floor === hud.floor ? 1 : 0.35}
                    />
                  ) : null
                )}
                {/* Player marker */}
                <g
                  transform={`translate(${hud.playerX / TILE_SIZE}, ${hud.playerZ / TILE_SIZE}) rotate(${(-hud.playerYaw * 180) / Math.PI})`}
                >
                  <polygon points="0,-1.05 0.65,0.75 -0.65,0.75" fill="#e7bf6d" />
                </g>
              </svg>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
