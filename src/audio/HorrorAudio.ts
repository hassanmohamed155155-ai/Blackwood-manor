/**
 * 100% Procedural Web Audio API horror sound engine.
 * Zero external audio files — every drone, heartbeat, screech, footstep,
 * thunderclap, knife slash, and weapon sound is synthesized in real time.
 */
export class HorrorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer = 0;
  private musicStep = 0;
  private muted = false;
  private masterVolume = 0.75;
  private unlocked = false;
  private noiseBuffer: AudioBuffer | null = null;
  private nextHeartbeatTime = 0;
  private nextBreathTime = 0;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for rain, thunder, footsteps, slashes, flares
      const len = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = Math.random() * 2 - 1;
      }

      this.startAmbience();
      this.unlocked = true;
    } catch {
      // Headless or blocked audio context — fail silently
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // Deep sub-rumble drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.12;
    this.droneGain.connect(this.masterGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 36.7; // low D1
    const lp1 = this.ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = 95;
    osc1.connect(lp1);
    lp1.connect(this.droneGain);
    osc1.start();

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 38.9; // eerie beating minor second
    osc2.connect(lp1);
    osc2.start();

    // Bowed metallic tension layer (swells when Jeff is close!)
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.value = 0.0;
    this.tensionGain.connect(this.masterGain);
    const tOsc = this.ctx.createOscillator();
    tOsc.type = 'sawtooth';
    tOsc.frequency.value = 110;
    const tOsc2 = this.ctx.createOscillator();
    tOsc2.type = 'sawtooth';
    tOsc2.frequency.value = 116.54; // Bb2 dissonance
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 380;
    bp.Q.value = 4.5;
    tOsc.connect(bp);
    tOsc2.connect(bp);
    bp.connect(this.tensionGain);
    tOsc.start();
    tOsc2.start();

    // Mansion whistling wind
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.035;
    this.windGain.connect(this.masterGain);
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const wFilter = this.ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.value = 420;
    wFilter.Q.value = 6.0;
    wind.connect(wFilter);
    wFilter.connect(this.windGain);
    wind.start();

    this.startHorrorScore();
  }

  /** Haunting procedural D-harmonic-minor music box & bowed cello horror score */
  private startHorrorScore(): void {
    if (!this.ctx || !this.masterGain) return;
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.14;
    this.musicGain.connect(this.masterGain);

    // D harmonic minor arpeggio sequence (unsettling tritone/augmented-second intervals)
    const melody = [
      293.66, 0, 349.23, 0, 440.0, 415.3, 0, 349.23,
      277.18, 0, 329.63, 466.16, 0, 440.0, 349.23, 0,
      293.66, 587.33, 0, 554.37, 466.16, 0, 440.0, 349.23,
      233.08, 0, 277.18, 0, 220.0, 0, 0, 0,
    ];
    const celloRoots = [73.42, 58.27, 49.0, 55.0]; // D2 -> Bb1 -> G1 -> A1

    const playTick = () => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % melody.length;
      const freq = melody[step];

      // Eerie slightly-detuned music-box / decaying manor piano note
      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        const detune = (step % 5 === 2 ? -9 : 6) + (Math.random() - 0.5) * 4;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime(detune, now);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.003, now);
        osc2.detune.setValueAtTime(-detune * 0.6, now);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1650, now);
        lp.frequency.exponentialRampToValueAtTime(420, now + 1.4);

        const amp = step % 8 === 0 ? 0.24 : 0.14;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.65);

        osc.connect(lp);
        osc2.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 1.72);
        osc2.stop(now + 1.72);
      }

      // Bowed cello pedal swelling every 8 steps
      if (step % 8 === 0) {
        const root = celloRoots[Math.floor(step / 8) % celloRoots.length];
        const cOsc = this.ctx.createOscillator();
        const cSub = this.ctx.createOscillator();
        const cLp = this.ctx.createBiquadFilter();
        const cGain = this.ctx.createGain();
        cOsc.type = 'sawtooth';
        cOsc.frequency.setValueAtTime(root, now);
        cSub.type = 'triangle';
        cSub.frequency.setValueAtTime(root * 0.5, now);
        cLp.type = 'lowpass';
        cLp.frequency.setValueAtTime(240, now);
        cLp.frequency.linearRampToValueAtTime(360, now + 1.8);
        cLp.frequency.linearRampToValueAtTime(160, now + 3.9);
        cGain.gain.setValueAtTime(0.0001, now);
        cGain.gain.linearRampToValueAtTime(0.22, now + 0.9);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 4.1);

        cOsc.connect(cLp);
        cSub.connect(cLp);
        cLp.connect(cGain);
        cGain.connect(this.musicGain);
        cOsc.start(now);
        cSub.start(now);
        cOsc.stop(now + 4.2);
        cSub.stop(now + 4.2);
      }

      this.musicStep += 1;
    };

    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = window.setInterval(playTick, 520);
  }

  /** Called each frame to smoothly modulate tension drone, music score, heartbeat & panicked breathing */
  updateTension(dangerLevel: number, hiding: boolean, inPlay: boolean): void {
    if (!this.ctx || !this.masterGain || !this.tensionGain || !this.droneGain) return;
    const t = this.ctx.currentTime;
    const targetTension = inPlay ? dangerLevel * (hiding ? 0.16 : 0.28) : 0.02;
    this.tensionGain.gain.setTargetAtTime(targetTension, t, 0.22);
    this.droneGain.gain.setTargetAtTime(inPlay ? 0.11 + dangerLevel * 0.11 : 0.08, t, 0.35);
    if (this.musicGain) {
      // Rich eerie score while exploring, slightly ducked during extreme chase terror
      const targetMusic = inPlay ? (hiding ? 0.13 : Math.max(0.075, 0.17 - dangerLevel * 0.08)) : 0.14;
      this.musicGain.gain.setTargetAtTime(targetMusic, t, 0.45);
    }

    if (inPlay && dangerLevel > 0.18 && t >= this.nextHeartbeatTime) {
      const bpm = 60 + dangerLevel * 108;
      const vol = 0.14 + dangerLevel * 0.5;
      this.playHeartbeat(vol);
      this.nextHeartbeatTime = t + 60 / bpm;
    }

    if (inPlay && dangerLevel > 0.42 && t >= this.nextBreathTime) {
      this.playPanicBreath((dangerLevel - 0.35) * (hiding ? 0.9 : 1.0));
      this.nextBreathTime = t + Math.max(1.05, 2.35 - dangerLevel * 1.15);
    }
  }

  private playPanicBreath(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.14, 0.05 + intensity * 0.11);
    const makeBreath = (offset: number, startF: number, endF: number, dur: number, amp: number) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(startF, t + offset);
      bp.frequency.exponentialRampToValueAtTime(endF, t + offset + dur);
      bp.Q.value = 3.2;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain!);
      src.start(t + offset);
      src.stop(t + offset + dur + 0.04);
    };
    makeBreath(0, 520, 920, 0.42, vol);
    makeBreath(0.46, 780, 410, 0.52, vol * 0.78);
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const thump = (offset: number, freq: number, amp: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.16);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.24);
    };
    thump(0, 74, volume);
    thump(0.2, 62, volume * 0.7);
  }

  playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  playFootstep(sprinting: boolean, crouching: boolean, pan = 0, volume = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = (sprinting ? 480 : 320) * (0.9 + Math.random() * 0.22);
    const g = this.ctx.createGain();
    const amp = (crouching ? 0.05 : sprinting ? 0.24 : 0.13) * volume;
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(lp);
    lp.connect(g);
    g.connect(panner);
    panner.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.12);
  }

  playJeffFootstep(distance: number, pan: number, floorDiff = 0): void {
    const maxDist = floorDiff > 0 ? 22 : 30;
    const base = Math.max(0, Math.min(1.2, 1.2 - distance / maxDist));
    const vol = base * (floorDiff > 0 ? 0.68 : 1.38);
    if (vol <= 0.03) return;
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const t = this.ctx.currentTime;
    const uneven = Math.random() > 0.5;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = floorDiff > 0 ? (uneven ? 170 : 140) : (uneven ? 340 : 250);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(Math.min(0.45, vol * (uneven ? 0.34 : 0.24)), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + (uneven ? 0.2 : 0.14));

    // Heavy boot/heel sub thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(floorDiff > 0 ? 74 : (uneven ? 92 : 78), t);
    thump.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(Math.min(0.38, vol * (uneven ? 0.28 : 0.19)), t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(lp);
    lp.connect(g);
    g.connect(panner);
    thump.connect(tg);
    tg.connect(panner);
    panner.connect(this.masterGain);

    src.start(t);
    src.stop(t + 0.22);
    thump.start(t);
    thump.stop(t + 0.2);
  }

  /** Low, wet, raspy breathing from Jeff scaling louder as he draws close on either floor */
  playJeffRaspyBreath(distance: number, pan: number, floorDiff = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const maxDist = floorDiff > 0 ? 17 : 22;
    const prox = Math.max(0, 1 - distance / maxDist);
    if (prox <= 0.04) return;
    const vol = Math.min(0.24, prox * prox * (floorDiff > 0 ? 0.15 : 0.26));
    const t = this.ctx.currentTime;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    const makeRasp = (offset: number, startF: number, endF: number, dur: number, amp: number) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(startF, t + offset);
      bp.frequency.exponentialRampToValueAtTime(endF, t + offset + dur);
      bp.Q.value = floorDiff > 0 ? 2.4 : 4.2;

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(panner);
      src.start(t + offset);
      src.stop(t + offset + dur + 0.04);
    };

    // Gravelly inhale + long dragging exhale
    makeRasp(0, 290, 560, 0.56, vol);
    makeRasp(0.62, 520, 210, 0.78, vol * 0.85);
  }

  /** Brief distorted static tear + metallic sting when player flashlight beam hits Jeff */
  playJeffBeamReaction(pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    // Harsh distorted static burst
    const staticSrc = this.ctx.createBufferSource();
    staticSrc.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + 0.36);
    bp.Q.value = 1.6;
    const shaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      curve[i] = Math.tanh(x * 5.5);
    }
    shaper.curve = curve;

    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.18, t + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    staticSrc.connect(bp);
    bp.connect(shaper);
    shaper.connect(sg);
    sg.connect(panner);
    staticSrc.start(t);
    staticSrc.stop(t + 0.42);

    // Sharp eerie dissonance sting
    [622.25, 659.25].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, t + 0.48);
      const hp = this.ctx!.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 480;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(hp);
      hp.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  playHideCreak(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.42);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playPickup(important: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const freqs = important ? [330, 440, 659.25] : [480, 640];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.08);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.16, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.38);
    });
  }

  /** Discordant string screech + sub-bass terror drop when Jeff locks eyes on you */
  playSpottedSting(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.75);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(0.55, t + 0.02);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.9);

    [493.88, 523.25, 554.37, 740.0, 987.77].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.1, t + 1.0);
      const hp = this.ctx!.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 340;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
      osc.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  playWeapon(kind: 'flare_gun' | 'taser' | 'flashbulb' | 'bat', hit: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    if (kind === 'flare_gun') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + 0.7);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.82);
    } else if (kind === 'taser') {
      for (let i = 0; i < 6; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(180 + Math.random() * 520, t + i * 0.045);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.18, t + i * 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.04);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + i * 0.045);
        osc.stop(t + i * 0.045 + 0.042);
      }
    } else if (kind === 'flashbulb') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.18);
      // High capacitor whine
      const whine = this.ctx.createOscillator();
      whine.type = 'sine';
      whine.frequency.setValueAtTime(2200, t + 0.1);
      whine.frequency.exponentialRampToValueAtTime(5200, t + 1.1);
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.05, t + 0.1);
      wg.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      whine.connect(wg);
      wg.connect(this.masterGain);
      whine.start(t + 0.1);
      whine.stop(t + 1.2);
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hit ? 140 : 210, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(hit ? 0.5 : 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }

    if (hit) {
      // Stun feedback shriek
      const stun = this.ctx.createOscillator();
      stun.type = 'sawtooth';
      stun.frequency.setValueAtTime(420, t + 0.06);
      stun.frequency.exponentialRampToValueAtTime(110, t + 0.85);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.22, t + 0.06);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      stun.connect(sg);
      sg.connect(this.masterGain);
      stun.start(t + 0.06);
      stun.stop(t + 0.92);
    }
  }

  playIntroThunderAndSlam(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Thunder roll
    const thunder = this.ctx.createBufferSource();
    thunder.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.exponentialRampToValueAtTime(55, t + 2.8);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.001, t);
    tg.gain.linearRampToValueAtTime(0.45, t + 0.25);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 3.0);
    thunder.connect(lp);
    lp.connect(tg);
    tg.connect(this.masterGain);
    thunder.start(t);
    thunder.stop(t + 3.1);

    // Delayed heavy front door slam
    const slamT = t + 3.4;
    const slamOsc = this.ctx.createOscillator();
    slamOsc.type = 'sine';
    slamOsc.frequency.setValueAtTime(98, slamT);
    slamOsc.frequency.exponentialRampToValueAtTime(24, slamT + 0.45);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.75, slamT);
    sg.gain.exponentialRampToValueAtTime(0.001, slamT + 0.55);
    slamOsc.connect(sg);
    sg.connect(this.masterGain);
    slamOsc.start(slamT);
    slamOsc.stop(slamT + 0.6);
  }

  /** Massive terrifying jump scare audio when Jeff catches you */
  playJumpscare(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = 1.85;

    // Brutal discordant shriek cluster
    [185, 196, 370, 587, 622, 932, 1174].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * 1.1, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + dur);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });

    // Sub bass impact + white-noise slash tear
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 0.65);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.9, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.9);

    const tear = this.ctx.createBufferSource();
    tear.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(600, t + 0.55);
    const tearG = this.ctx.createGain();
    tearG.gain.setValueAtTime(0.45, t);
    tearG.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    tear.connect(bp);
    bp.connect(tearG);
    tearG.connect(this.masterGain);
    tear.start(t);
    tear.stop(t + 0.65);
  }

  /** Chains snapping + heavy door groaning open + haunting dawn chord */
  playEscapeCutscene(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    // Resolving minor-to-major haunting piano chord
    [146.83, 220, 293.66, 369.99, 440].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + 0.9 + idx * 0.22);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t + 0.9 + idx * 0.22);
      g.gain.linearRampToValueAtTime(0.14, t + 0.96 + idx * 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, t + 4.8);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + 0.9 + idx * 0.22);
      osc.stop(t + 5.0);
    });
    this.playHideCreak();
  }

  /** Random distant floorboard creak or metallic groan for ambient dread */
  playDistantCreak(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const pan = (Math.random() - 0.5) * 1.6;
    const startFreq = 95 + Math.random() * 65;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.linearRampToValueAtTime(startFreq * (0.62 + Math.random() * 0.25), t + 0.75);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340 + Math.random() * 280;
    bp.Q.value = 10;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.connect(bp);
    bp.connect(g);
    g.connect(panner);
    panner.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.9);
  }

  /** Subtle rolling thunderclap synced with exterior lightning flash */
  playLightningCrack(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const thunder = this.ctx.createBufferSource();
    thunder.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, t);
    lp.frequency.exponentialRampToValueAtTime(52, t + 2.4);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.001, t);
    tg.gain.linearRampToValueAtTime(0.24, t + 0.08);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
    thunder.connect(lp);
    lp.connect(tg);
    tg.connect(this.masterGain);
    thunder.start(t);
    thunder.stop(t + 2.6);
  }

  /** Haunting stereo-panned grandfather clock tick/tock attenuated by distance */
  playClockTick(isTick: boolean, distance: number, pan: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const vol = Math.max(0, 1 - distance / 24);
    if (vol <= 0.03) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isTick ? 1180 : 880;
    bp.Q.value = 12;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol * vol * 0.22, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    panner.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.075);
  }

  /** Deep echoing grandfather clock funeral chime toll */
  playClockChime(distance: number, pan: number): void {
    if (!this.ctx || !this.masterGain) return;
    const vol = Math.max(0.08, 1 - distance / 46);
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);
    // Rich dissonant bronze bell overtones
    [130.81, 261.63, 311.13, 392.0, 523.25].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.992, t + 4.2);
      const g = this.ctx!.createGain();
      const amp = (idx === 0 ? 0.2 : 0.08 / idx) * vol;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 4.2 - idx * 0.35);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 4.3);
    });
  }

  /** Unnerving distant airy whisper breath panning softly across the dark */
  playWhisperCreep(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, t);
    bp.frequency.exponentialRampToValueAtTime(1450, t + 0.55);
    bp.frequency.exponentialRampToValueAtTime(580, t + 1.3);
    bp.Q.value = 5.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.random() > 0.5 ? 0.78 : -0.78;
    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    panner.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.5);
  }

  /** Chilling distant metallic knife drag echoing down the corridor */
  playKnifeScrape(pan = 0, vol = 0.09): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100 + Math.random() * 600, t);
    bp.frequency.linearRampToValueAtTime(3400 + Math.random() * 500, t + 0.55);
    bp.frequency.linearRampToValueAtTime(1600, t + 1.05);
    bp.Q.value = 18;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    panner.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.2);
  }

  /** Eerie low breathless rasping chuckle from Jeff when stalking nearby */
  playJeffChuckle(distance: number, pan: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const vol = Math.max(0, Math.min(0.18, (1 - distance / 24) * 0.2));
    if (vol <= 0.02) return;
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);
    for (let i = 0; i < 4; i++) {
      const off = i * 0.16;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 + (i % 2) * 160, t + off);
      bp.Q.value = 4.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(vol * (1 - i * 0.15), t + off + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.13);
      src.connect(bp);
      bp.connect(g);
      g.connect(panner);
      src.start(t + off);
      src.stop(t + off + 0.15);
    }
  }

  /** Ominous distant triple knock echoing from another room */
  playDoorKnock(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.random() > 0.5 ? 0.72 : -0.72;
    panner.connect(this.masterGain);
    [0, 0.24, 0.52].forEach((off, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118 - idx * 8, t + off);
      osc.frequency.exponentialRampToValueAtTime(38, t + off + 0.14);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.2 - idx * 0.02, t + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.18);
      osc.connect(g);
      g.connect(panner);
      osc.start(t + off);
      osc.stop(t + off + 0.2);
    });
  }

  /** Subtle electric interference crackle when Jeff makes the flashlight flicker */
  playFlashBuzz(vol = 0.06): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.06);
  }

  /** Terrifying layered vocal shriek when Jeff hears loud noise or screaming */
  playJeffScream(distance: number, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const distGain = Math.max(0.32, Math.min(1.0, 1.05 - distance / 58));

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    // Sub horror punch
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.55);
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(0.45 * distGain, t + 0.03);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    sub.connect(subG);
    subG.connect(panner);
    sub.start(t);
    sub.stop(t + 0.76);

    // Vocal formant shriek (detuned sawtooth pair + warbling LFO)
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    lfo.frequency.setValueAtTime(19, t);
    lfoG.gain.setValueAtTime(42, t);
    lfo.connect(lfoG);
    lfo.start(t);
    lfo.stop(t + 1.35);

    const makeVoice = (startF: number, peakF: number, endF: number, det: number, amp: number) => {
      const o = this.ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(startF, t);
      o.frequency.exponentialRampToValueAtTime(peakF, t + 0.14);
      o.frequency.exponentialRampToValueAtTime(endF, t + 1.25);
      o.detune.setValueAtTime(det, t);
      lfoG.connect(o.frequency);

      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, t);
      bp.frequency.exponentialRampToValueAtTime(1850, t + 0.25);
      bp.frequency.exponentialRampToValueAtTime(760, t + 1.22);
      bp.Q.value = 3.6;

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp * distGain, t + 0.06);
      g.gain.setValueAtTime(amp * 0.85 * distGain, t + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);

      o.connect(bp);
      bp.connect(g);
      g.connect(panner);
      o.start(t);
      o.stop(t + 1.34);
    };
    makeVoice(480, 980, 560, -14, 0.24);
    makeVoice(515, 1140, 620, 18, 0.2);

    // Harsh raspy breathy scream burst
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const nBp = this.ctx.createBiquadFilter();
    nBp.type = 'bandpass';
    nBp.frequency.setValueAtTime(1600, t);
    nBp.frequency.exponentialRampToValueAtTime(2900, t + 0.22);
    nBp.frequency.exponentialRampToValueAtTime(920, t + 1.15);
    nBp.Q.value = 2.0;
    const nG = this.ctx.createGain();
    nG.gain.setValueAtTime(0.001, t);
    nG.gain.linearRampToValueAtTime(0.28 * distGain, t + 0.04);
    nG.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    n.connect(nBp);
    nBp.connect(nG);
    nG.connect(panner);
    n.start(t);
    n.stop(t + 1.24);
  }

  /** Realistic wooden manor door hinge creak & latch click */
  playDoorCreak(opening: boolean, distance = 1, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const vol = Math.max(0.03, Math.min(0.26, (1 - distance / 28) * 0.28));
    if (vol <= 0.035) return;
    const t = this.ctx.currentTime;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    // Latch click
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const cBp = this.ctx.createBiquadFilter();
    cBp.type = 'bandpass';
    cBp.frequency.value = opening ? 1450 : 950;
    cBp.Q.value = 4;
    const cG = this.ctx.createGain();
    cG.gain.setValueAtTime(vol * 0.65, t);
    cG.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    click.connect(cBp);
    cBp.connect(cG);
    cG.connect(panner);
    click.start(t);
    click.stop(t + 0.065);

    // Hinge groan
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 132 : 185, t + 0.04);
    osc.frequency.linearRampToValueAtTime(opening ? 248 : 112, t + 0.34);
    osc.frequency.linearRampToValueAtTime(opening ? 168 : 96, t + 0.62);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opening ? 620 : 480, t + 0.04);
    bp.Q.value = 9.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t + 0.04);
    g.gain.linearRampToValueAtTime(vol * 0.42, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.66);
    osc.connect(bp);
    bp.connect(g);
    g.connect(panner);
    osc.start(t + 0.04);
    osc.stop(t + 0.7);
  }

  /** Heavy oak door slam/shove when Jeff forces a door open */
  playDoorSlam(distance = 1, pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const vol = Math.max(0.05, Math.min(0.45, (1 - distance / 34) * 0.48));
    if (vol <= 0.055) return;
    const t = this.ctx.currentTime;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(108, t);
    thud.frequency.exponentialRampToValueAtTime(29, t + 0.24);
    const tG = this.ctx.createGain();
    tG.gain.setValueAtTime(vol, t);
    tG.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    thud.connect(tG);
    tG.connect(panner);
    thud.start(t);
    thud.stop(t + 0.3);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const nG = this.ctx.createGain();
    nG.gain.setValueAtTime(vol * 0.55, t);
    nG.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    n.connect(lp);
    lp.connect(nG);
    nG.connect(panner);
    n.start(t);
    n.stop(t + 0.18);
  }

  /** Subtle cold minor piano sting when entering a new unvisited room */
  playRoomSting(pan = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.masterGain);

    [220, 261.63, 311.13].forEach((f, idx) => {
      const o = this.ctx!.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * (idx === 2 ? 0.996 : 1), t + idx * 0.045);
      const lp = this.ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t + idx * 0.045);
      g.gain.linearRampToValueAtTime(0.085, t + idx * 0.045 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.55);
      o.connect(lp);
      lp.connect(g);
      g.connect(panner);
      o.start(t + idx * 0.045);
      o.stop(t + 1.62);
    });
  }

  dispose(): void {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
