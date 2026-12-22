import type { FloorIndex, PlayerNetState } from '../game/types';

export interface VoiceSignalPayload {
  kind: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface VoiceChatCallbacks {
  onSignal: (toPeerId: string, signal: VoiceSignalPayload) => void;
  onNoise: (level: number, scream: boolean) => void;
  onStateChange: (state: {
    enabled: boolean;
    muted: boolean;
    level: number;
    speaking: boolean;
    screaming: boolean;
    error: string | null;
  }) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

// Meter-aligned thresholds: Green (<0.40), Yellow (0.40–0.71), Red (>=0.72 = scream alert!)
const TALK_THRESHOLD = 0.36;
const SCREAM_THRESHOLD = 0.72;

export class VoiceChat {
  private callbacks: VoiceChatCallbacks;
  private localId: string | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sampleBuf: Uint8Array<ArrayBuffer> | null = null;
  private pollTimer = 0;

  private enabled = false;
  private muted = false;
  private level = 0;
  private lastNoiseSentAt = 0;
  private lastScreamSentAt = 0;
  private lastUiEmitAt = 0;
  private error: string | null = null;

  private peers = new Map<
    string,
    {
      pc: RTCPeerConnection;
      audioEl: HTMLAudioElement;
      remoteDescSet: boolean;
      pendingIce: RTCIceCandidateInit[];
    }
  >();

  constructor(callbacks: VoiceChatCallbacks) {
    this.callbacks = callbacks;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isMuted(): boolean {
    return this.muted;
  }

  async enable(localId: string | null): Promise<boolean> {
    this.localId = localId;
    if (this.enabled && this.stream) {
      if (this.muted) this.setMuted(false);
      return true;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.error = 'Microphone unavailable in this browser.';
      this.emitState(true);
      return false;
    }

    try {
      let stream: MediaStream;
      try {
        // Keep gain natural so screams are clearly louder than whispers
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      this.stream = stream;
      this.enabled = true;
      this.muted = false;
      this.error = null;

      // Setup Web Audio loudness analyser
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
        if (this.audioCtx.state === 'suspended') {
          void this.audioCtx.resume().catch(() => {});
        }
        const source = this.audioCtx.createMediaStreamSource(stream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.25;
        this.sampleBuf = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
        source.connect(this.analyser);
      }

      this.startPolling();
      this.attachLocalTracksToExistingPeers();
      this.emitState(true);
      return true;
    } catch {
      this.error = 'Microphone access denied.';
      this.enabled = false;
      this.emitState(true);
      return false;
    }
  }

  setLocalId(id: string | null): void {
    this.localId = id;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.stream) {
      for (const track of this.stream.getAudioTracks()) {
        track.enabled = !mute;
      }
    }
    if (mute) this.level = 0;
    this.emitState(true);
  }

  async toggleMute(localId: string | null): Promise<void> {
    if (!this.enabled) {
      await this.enable(localId);
      return;
    }
    this.setMuted(!this.muted);
  }

  /**
   * Synchronize WebRTC mesh connections with current multiplayer peer IDs.
   * Uses deterministic localId > peerId initiator tie-breaking to avoid glare.
   */
  syncPeers(localId: string, peerIds: string[]): void {
    this.localId = localId;
    const wanted = new Set(peerIds.filter((id) => id && id !== localId));

    // Close departed peers
    for (const id of Array.from(this.peers.keys())) {
      if (!wanted.has(id)) {
        this.removePeer(id);
      }
    }

    // Create connections for new peers (only negotiate if local mic is active or to receive audio)
    if (!this.enabled && !this.stream) return;
    for (const id of wanted) {
      if (!this.peers.has(id)) {
        const shouldOffer = localId > id;
        void this.ensurePeer(id, shouldOffer);
      }
    }
  }

  async handleSignal(fromPeerId: string, rawSignal: unknown): Promise<void> {
    if (!rawSignal || typeof rawSignal !== 'object') return;
    const sig = rawSignal as VoiceSignalPayload;
    if (sig.kind !== 'offer' && sig.kind !== 'answer' && sig.kind !== 'ice') return;

    const entry = this.ensurePeer(fromPeerId, false);
    const { pc } = entry;

    try {
      if (sig.kind === 'offer' && sig.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        entry.remoteDescSet = true;
        await this.flushPendingIce(entry);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.callbacks.onSignal(fromPeerId, { kind: 'answer', sdp: pc.localDescription ?? answer });
      } else if (sig.kind === 'answer' && sig.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          entry.remoteDescSet = true;
          await this.flushPendingIce(entry);
        }
      } else if (sig.kind === 'ice' && sig.candidate) {
        if (entry.remoteDescSet) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        } else if (entry.pendingIce.length < 32) {
          entry.pendingIce.push(sig.candidate);
        }
      }
    } catch {
      // Ignore transient negotiation race errors
    }
  }

  /**
   * Attenuate incoming teammate voice audio by 3D distance & floor difference.
   */
  updatePeerVolumes(
    localFloor: FloorIndex,
    localX: number,
    localZ: number,
    remotePlayers: PlayerNetState[]
  ): void {
    if (this.peers.size === 0) return;
    for (const p of remotePlayers) {
      const entry = this.peers.get(p.id);
      if (!entry) continue;
      if (!p.alive || p.escaped) {
        entry.audioEl.volume = 0;
        continue;
      }
      const d = Math.hypot(p.x - localX, p.z - localZ);
      const floorPenalty = p.floor === localFloor ? 1 : 0.45;
      const vol = Math.max(0.08, Math.min(1, (1 - d / 38) * floorPenalty));
      entry.audioEl.volume = vol;
    }
  }

  removePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    this.peers.delete(peerId);
    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch {
      // Ignore close errors
    }
    entry.audioEl.pause();
    entry.audioEl.srcObject = null;
    entry.audioEl.remove();
  }

  stop(): void {
    if (this.pollTimer) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = 0;
    }
    for (const id of Array.from(this.peers.keys())) {
      this.removePeer(id);
    }
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.sampleBuf = null;
    this.enabled = false;
    this.muted = false;
    this.level = 0;
    this.error = null;
    this.emitState(true);
  }

  private ensurePeer(peerId: string, initiateOffer: boolean) {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.style.display = 'none';
    audioEl.volume = 0.85;
    document.body.appendChild(audioEl);

    const entry = {
      pc,
      audioEl,
      remoteDescSet: false,
      pendingIce: [] as RTCIceCandidateInit[],
    };
    this.peers.set(peerId, entry);

    if (this.stream) {
      for (const track of this.stream.getAudioTracks()) {
        pc.addTrack(track, this.stream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.callbacks.onSignal(peerId, { kind: 'ice', candidate: ev.candidate.toJSON() });
      }
    };

    pc.ontrack = (ev) => {
      const [remoteStream] = ev.streams;
      if (remoteStream) {
        audioEl.srcObject = remoteStream;
        void audioEl.play().catch(() => {});
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(peerId);
      }
    };

    if (initiateOffer && this.localId) {
      void (async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          this.callbacks.onSignal(peerId, {
            kind: 'offer',
            sdp: pc.localDescription ?? offer,
          });
        } catch {
          // Ignore negotiation error
        }
      })();
    }

    return entry;
  }

  private attachLocalTracksToExistingPeers(): void {
    if (!this.stream) return;
    for (const [peerId, entry] of this.peers.entries()) {
      const senders = entry.pc.getSenders();
      let added = false;
      for (const track of this.stream.getAudioTracks()) {
        if (!senders.some((s) => s.track === track)) {
          entry.pc.addTrack(track, this.stream);
          added = true;
        }
      }
      if (added && this.localId && this.localId > peerId) {
        void (async () => {
          try {
            const offer = await entry.pc.createOffer();
            await entry.pc.setLocalDescription(offer);
            this.callbacks.onSignal(peerId, {
              kind: 'offer',
              sdp: entry.pc.localDescription ?? offer,
            });
          } catch {
            // Ignore negotiation error
          }
        })();
      }
    }
  }

  private async flushPendingIce(entry: {
    pc: RTCPeerConnection;
    pendingIce: RTCIceCandidateInit[];
  }): Promise<void> {
    while (entry.pendingIce.length > 0) {
      const cand = entry.pendingIce.shift()!;
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale ICE candidate
      }
    }
  }

  private startPolling(): void {
    if (this.pollTimer) window.clearInterval(this.pollTimer);
    this.pollTimer = window.setInterval(() => {
      if (!this.analyser || !this.sampleBuf || !this.enabled || this.muted) {
        if (this.level !== 0) {
          this.level = 0;
          this.emitState(false);
        }
        return;
      }

      if (this.audioCtx?.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }

      this.analyser.getByteTimeDomainData(this.sampleBuf);
      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < this.sampleBuf.length; i++) {
        const v = (this.sampleBuf[i] - 128) / 128;
        const abs = Math.abs(v);
        if (abs > peak) peak = abs;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / this.sampleBuf.length);
      // Blend RMS and peak slightly so sudden screams catch immediately
      const rawLevel = Math.min(1, rms * 2.15 + peak * 0.32);
      this.level = this.level * 0.52 + rawLevel * 0.48;

      const now = performance.now();
      if (rawLevel >= SCREAM_THRESHOLD && now - this.lastScreamSentAt >= 1000) {
        this.lastScreamSentAt = now;
        this.lastNoiseSentAt = now;
        this.callbacks.onNoise(rawLevel, true);
      } else if (this.level >= TALK_THRESHOLD && now - this.lastNoiseSentAt >= 1200) {
        this.lastNoiseSentAt = now;
        this.callbacks.onNoise(this.level, false);
      }

      this.emitState(false);
    }, 70);
  }

  private emitState(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastUiEmitAt < 90) return;
    this.lastUiEmitAt = now;
    this.callbacks.onStateChange({
      enabled: this.enabled,
      muted: this.muted,
      level: this.level,
      speaking: !this.muted && this.level >= TALK_THRESHOLD,
      screaming: !this.muted && this.level >= SCREAM_THRESHOLD,
      error: this.error,
    });
  }
}
