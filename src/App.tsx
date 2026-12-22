import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './three/GameEngine';
import { MultiplayerClient } from './net/MultiplayerClient';
import { VoiceChat } from './net/VoiceChat';
import { TitleScreen } from './components/TitleScreen';
import { MultiplayerModal } from './components/MultiplayerModal';
import { GameHUD } from './components/GameHUD';
import { EndModal } from './components/EndModal';
import { SettingsModal } from './components/SettingsModal';
import { MobileControls } from './components/MobileControls';
import { LoadingScreen } from './components/LoadingScreen';
import { MicPermissionModal } from './components/MicPermissionModal';
import { createInitialJeffState } from './game/jeffAI';
import {
  loadSavedSettings,
  saveSettings,
  type GraphicsSettings,
} from './game/settings';
import type { HudSnapshot, RoomMemberInfo, ServerMessage } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  floor: 0,
  battery: 100,
  flashlightOn: true,
  stamina: 100,
  staminaTrail: 100,
  isCrouching: false,
  isSprinting: false,
  actionNoise: 0,
  hidingSpotId: null,
  hidingSpotLabel: null,
  escapeItems: [],
  escapeTotal: 4,
  weapon: null,
  inventoryWeapons: [],
  interactPrompt: null,
  roomName: 'Grand Foyer',
  jeffDistance: 40,
  jeffMode: 'patrol',
  jeffStunRemaining: 0,
  dangerLevel: 0,
  elapsedSec: 0,
  stunsLanded: 0,
  batteriesUsed: 0,
  isMuted: false,
  pointerLocked: false,
  isMultiplayer: false,
  roomCode: null,
  players: [],
  statusMessage: null,
  playerX: 31.5,
  playerZ: 57.6,
  playerYaw: 0,
  jeffX: 33,
  jeffZ: 6.9,
  exploredRooms: ['f1_foyer'],
  exitUnlocked: false,
  endStats: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const netRef = useRef<MultiplayerClient | null>(null);
  const voiceRef = useRef<VoiceChat | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [voiceState, setVoiceState] = useState<{
    enabled: boolean;
    muted: boolean;
    level: number;
    speaking: boolean;
    screaming: boolean;
    error: string | null;
  }>({
    enabled: false,
    muted: false,
    level: 0,
    speaking: false,
    screaming: false,
    error: null,
  });
  const [settings, setSettings] = useState<GraphicsSettings>(() => loadSavedSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [micPromptOpen, setMicPromptOpen] = useState(false);
  const micPromptShownRef = useRef(false);
  const pendingStartActionRef = useRef<(() => void) | null>(null);
  const [loadProgress, setLoadProgress] = useState(4);
  const [loadLabel, setLoadLabel] = useState('Opening Blackwood Manor');
  const [isLoading, setIsLoading] = useState(true);
  const [loadFading, setLoadFading] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth <= 960
    );
  });
  const [mpOpen, setMpOpen] = useState(false);
  const [mpConnected, setMpConnected] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [hostId, setHostId] = useState<string | null>(null);
  const [members, setMembers] = useState<RoomMemberInfo[]>([]);

  const playerIdRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);
  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  useEffect(() => {
    const updateMobile = () => {
      setIsMobileDevice(
        window.matchMedia('(pointer: coarse)').matches ||
          navigator.maxTouchPoints > 0 ||
          window.innerWidth <= 960
      );
    };
    window.addEventListener('resize', updateMobile);
    return () => window.removeEventListener('resize', updateMobile);
  }, []);

  // Mount Three.js GameEngine once in isolated sibling ref container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const voice = new VoiceChat({
      onSignal: (to, signal) => {
        netRef.current?.send({ type: 'rtc:signal', to, signal });
      },
      onNoise: (level, scream) => {
        engineRef.current?.triggerVoiceNoise(level, scream);
      },
      onStateChange: (state) => {
        setVoiceState(state);
      },
    });
    voiceRef.current = voice;

    const engine = new GameEngine(mount, {
      onHudUpdate: (snap) => setHud(snap),
      onNetPlayerUpdate: (state) => {
        netRef.current?.send({ type: 'player:update', ...state });
      },
      onNetPickup: (pickupId) => {
        netRef.current?.send({ type: 'pickup:take', pickupId });
      },
      onNetStun: (weapon, targetX, targetZ) => {
        netRef.current?.send({ type: 'weapon:stun', weapon, targetX, targetZ });
      },
      onNetNoise: (floor, level, scream, source) => {
        netRef.current?.send({ type: 'player:noise', floor, level, scream, source });
      },
      onNetDoorToggle: (doorId, open) => {
        netRef.current?.send({ type: 'door:toggle', doorId, open });
      },
      onNetEscape: () => {
        netRef.current?.send({ type: 'exit:escape' });
      },
      onToggleMic: () => {
        void voiceRef.current?.toggleMute(playerIdRef.current);
      },
    });
    engineRef.current = engine;

    const handleServerMessage = (msg: ServerMessage) => {
      if (msg.type === 'error') {
        setMpError(msg.message);
        return;
      }
      if (msg.type === 'room:joined') {
        setMpError(null);
        setRoomCode(msg.code);
        setPlayerId(msg.playerId);
        setHostId(msg.hostId);
        setMembers(msg.members);
        voiceRef.current?.setLocalId(msg.playerId);
        voiceRef.current?.syncPeers(
          msg.playerId,
          msg.members.map((m) => m.id)
        );
        return;
      }
      if (msg.type === 'room:members') {
        setHostId(msg.hostId);
        setMembers(msg.members);
        if (playerIdRef.current) {
          voiceRef.current?.syncPeers(
            playerIdRef.current,
            msg.members.map((m) => m.id)
          );
        }
        return;
      }
      if (msg.type === 'game:started') {
        setMpOpen(false);
        const code = roomCodeRef.current ?? 'COOP';
        const pid = playerIdRef.current ?? 'local';
        engine.startMultiplayer(
          code,
          pid,
          msg.jeff ?? createInitialJeffState(),
          msg.takenPickups,
          msg.escapeItems,
          msg.exitUnlocked,
          msg.openDoors
        );
        return;
      }
      if (msg.type === 'world:state') {
        engine.applyWorldState(
          msg.players,
          msg.jeff,
          msg.takenPickups,
          msg.escapeItems,
          msg.exitUnlocked,
          msg.openDoors
        );
        if (playerIdRef.current) {
          const me = msg.players.find((p) => p.id === playerIdRef.current);
          const others = msg.players.filter((p) => p.id !== playerIdRef.current);
          voiceRef.current?.syncPeers(
            playerIdRef.current,
            others.map((p) => p.id)
          );
          if (me) {
            voiceRef.current?.updatePeerVolumes(me.floor, me.x, me.z, others);
          }
        }
        return;
      }
      if (msg.type === 'door:changed') {
        engine.applyDoorChanged(msg.doorId, msg.open, msg.byJeff);
        return;
      }
      if (msg.type === 'pickup:taken') {
        engine.notifyPickupTaken(
          msg.pickupId,
          msg.byPlayerName,
          msg.escapeItems,
          msg.exitUnlocked
        );
        return;
      }
      if (msg.type === 'jeff:stunned') {
        engine.notifyJeffStunned(msg.duration, msg.byPlayerName, msg.weapon);
        return;
      }
      if (msg.type === 'voice:heard') {
        if (msg.playerId !== playerIdRef.current) {
          if (msg.scream) {
            engine.playRemoteJeffScream(msg.floor, msg.x, msg.z);
          }
          engine.showStatus(
            msg.scream
              ? `${msg.playerName} made too much noise — Jeff heard them!`
              : `${msg.playerName} spoke too loud!`
          );
        }
        return;
      }
      if (msg.type === 'rtc:signal') {
        void voiceRef.current?.handleSignal(msg.from, msg.signal);
        return;
      }
      if (msg.type === 'player:caught') {
        if (msg.playerId === playerIdRef.current) {
          engine.triggerLocalJumpscare();
        } else {
          engine.showStatus(`${msg.playerName} was caught by Jeff!`);
        }
        return;
      }
      if (msg.type === 'player:escaped') {
        if (msg.playerId === playerIdRef.current) {
          engine.triggerEscapeCutscene();
        } else {
          engine.showStatus(`${msg.playerName} escaped the manor!`);
        }
      }
    };

    netRef.current = new MultiplayerClient(handleServerMessage, (ok, err) => {
      setMpConnected(ok);
      if (err) setMpError(err);
    });

    let cancelled = false;
    let fadeTimer = 0;
    let doneTimer = 0;
    const saved = loadSavedSettings();
    void engine
      .init((pct, label) => {
        if (cancelled) return;
        setLoadProgress(pct);
        setLoadLabel(label);
      }, saved)
      .then(() => {
        if (cancelled) return;

        // Support ?autostart=1 skipping directly to active playing state, or scene preview flags
        const params = new URLSearchParams(window.location.search);
        const sceneParam = params.get('scene');
        const instantSkip = Boolean(sceneParam) || params.get('autostart') === '1';
        if (sceneParam === 'escaped') {
          engine.skipToEscaped();
        } else if (sceneParam === 'escape') {
          engine.triggerEscapeCutscene();
        } else if (sceneParam === 'stairs') {
          engine.previewStairs();
        } else if (sceneParam === 'floor2') {
          engine.previewFloor2();
        } else if (params.get('autostart') === '1') {
          engine.startSolo(true);
        }

        if (instantSkip) {
          setLoadFading(true);
          setIsLoading(false);
        } else {
          fadeTimer = window.setTimeout(() => {
            if (cancelled) return;
            setLoadFading(true);
            doneTimer = window.setTimeout(() => {
              if (!cancelled) setIsLoading(false);
            }, 520);
          }, 260);
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      voiceRef.current?.stop();
      voiceRef.current = null;
      netRef.current?.disconnect();
      netRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Enter / Space start handshake on Title screen (suppressed while loading or modals are open)
  useEffect(() => {
    if (isLoading || hud.phase !== 'title' || mpOpen || settingsOpen || micPromptOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        requestStartWithMicPrompt(() => engineRef.current?.startSolo(false));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLoading, hud.phase, mpOpen, settingsOpen, micPromptOpen]);

  const requestStartWithMicPrompt = (action: () => void) => {
    if (!micPromptShownRef.current && !voiceRef.current?.isEnabled()) {
      micPromptShownRef.current = true;
      pendingStartActionRef.current = action;
      setMicPromptOpen(true);
      return;
    }
    action();
  };

  const handleAllowMic = () => {
    setMicPromptOpen(false);
    const action = pendingStartActionRef.current;
    pendingStartActionRef.current = null;
    void voiceRef.current?.enable(playerIdRef.current).then(() => {
      if (playerIdRef.current && members.length > 1) {
        voiceRef.current?.syncPeers(
          playerIdRef.current,
          members.map((m) => m.id)
        );
      }
      action?.();
    });
  };

  const handleDeclineMic = () => {
    setMicPromptOpen(false);
    const action = pendingStartActionRef.current;
    pendingStartActionRef.current = null;
    action?.();
  };

  const handleSettingsChange = (next: GraphicsSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applyGraphicsSettings(next);
  };

  const openSettingsFromGame = () => {
    if (hud.phase === 'playing') {
      engineRef.current?.pauseGame();
    }
    setSettingsOpen(true);
  };

  const handleCreateRoom = (name: string) => {
    setMpError(null);
    netRef.current?.send({ type: 'room:create', name });
  };

  const handleJoinRoom = (code: string, name: string) => {
    setMpError(null);
    netRef.current?.send({ type: 'room:join', code, name });
  };

  const handleLeaveRoom = () => {
    netRef.current?.send({ type: 'room:leave' });
    voiceRef.current?.stop();
    setRoomCode(null);
    setMembers([]);
    setHostId(null);
    setMpError(null);
  };

  const handleStartMatch = () => {
    netRef.current?.send({ type: 'game:start' });
  };

  const touchControlsActive =
    settings.touchControls === 'on' ||
    (settings.touchControls === 'auto' && isMobileDevice);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070709]">
      {/* Isolated WebGL canvas mount — never torn down by HUD re-renders */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {hud.phase === 'title' && (
        <TitleScreen
          onStartSolo={() => requestStartWithMicPrompt(() => engineRef.current?.startSolo(false))}
          onOpenMultiplayer={() => {
            requestStartWithMicPrompt(() => {
              setMpOpen(true);
              void netRef.current?.connect().catch(() => {});
            });
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      <GameHUD
        hud={hud}
        filmGrain={settings.filmGrain}
        touchControlsActive={touchControlsActive}
        voiceState={voiceState}
        onToggleMic={() => {
          void voiceRef.current?.toggleMute(playerIdRef.current).then(() => {
            if (playerIdRef.current && members.length > 1) {
              voiceRef.current?.syncPeers(
                playerIdRef.current,
                members.map((m) => m.id)
              );
            }
          });
        }}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onPause={() => engineRef.current?.pauseGame()}
        onOpenSettings={openSettingsFromGame}
        onSkipCutscene={() => engineRef.current?.skipCutscene()}
      />

      <MobileControls
        hud={hud}
        visible={touchControlsActive && !settingsOpen && !mpOpen}
        onMoveChange={(x, y) => engineRef.current?.setVirtualMove(x, y)}
        onSprintChange={(s) => engineRef.current?.setVirtualSprint(s)}
        onInteract={() => engineRef.current?.triggerInteract()}
        onToggleFlashlight={() => engineRef.current?.triggerToggleFlashlight()}
        onToggleCrouch={() => engineRef.current?.triggerToggleCrouch()}
        onUseWeapon={() => engineRef.current?.triggerUseWeapon()}
      />

      <EndModal
        hud={hud}
        onResume={() => engineRef.current?.resumeGame()}
        onRestart={() => engineRef.current?.startSolo(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onTitle={() => {
          if (roomCode) handleLeaveRoom();
          engineRef.current?.returnToTitle();
        }}
      />

      <MultiplayerModal
        open={mpOpen}
        connected={mpConnected}
        roomCode={roomCode}
        playerId={playerId}
        hostId={hostId}
        members={members}
        error={mpError}
        onClose={() => setMpOpen(false)}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onLeaveRoom={handleLeaveRoom}
        onStartMatch={handleStartMatch}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      <MicPermissionModal
        open={micPromptOpen}
        error={voiceState.error}
        onAllow={handleAllowMic}
        onDecline={handleDeclineMic}
      />

      {isLoading && (
        <LoadingScreen
          progress={loadProgress}
          label={loadLabel}
          fadingOut={loadFading}
        />
      )}
    </main>
  );
}
