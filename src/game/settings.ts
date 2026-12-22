export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsSettings {
  preset: QualityPreset;
  renderScale: number; // 0.65 .. 1.25
  shadows: boolean;
  dynamicLights: 'minimal' | 'balanced' | 'full';
  fogAtmosphere: 'low' | 'standard' | 'dense';
  volumetricBeam: boolean;
  dustParticles: 'off' | 'half' | 'full';
  filmGrain: boolean;
  fov: number; // 58 .. 82
  mouseSensitivity: number; // 0.4 .. 2.2
  masterVolume: number; // 0 .. 1
  touchControls: 'auto' | 'on' | 'off';
}

export const SETTINGS_STORAGE_KEY = 'blackwood_manor_graphics_v1';

export const QUALITY_PRESETS: Record<
  QualityPreset,
  Omit<GraphicsSettings, 'fov' | 'mouseSensitivity' | 'masterVolume' | 'touchControls'>
> = {
  low: {
    preset: 'low',
    renderScale: 0.72,
    shadows: false,
    dynamicLights: 'minimal',
    fogAtmosphere: 'low',
    volumetricBeam: false,
    dustParticles: 'off',
    filmGrain: false,
  },
  medium: {
    preset: 'medium',
    renderScale: 0.9,
    shadows: false,
    dynamicLights: 'balanced',
    fogAtmosphere: 'standard',
    volumetricBeam: true,
    dustParticles: 'half',
    filmGrain: true,
  },
  high: {
    preset: 'high',
    renderScale: 1.0,
    shadows: true,
    dynamicLights: 'full',
    fogAtmosphere: 'standard',
    volumetricBeam: true,
    dustParticles: 'full',
    filmGrain: true,
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.2,
    shadows: true,
    dynamicLights: 'full',
    fogAtmosphere: 'dense',
    volumetricBeam: true,
    dustParticles: 'full',
    filmGrain: true,
  },
};

export function createDefaultSettings(): GraphicsSettings {
  return {
    ...QUALITY_PRESETS.high,
    fov: 66,
    mouseSensitivity: 1.0,
    masterVolume: 0.75,
    touchControls: 'auto',
  };
}

export function applyQualityPreset(
  current: GraphicsSettings,
  preset: QualityPreset
): GraphicsSettings {
  return {
    ...current,
    ...QUALITY_PRESETS[preset],
  };
}

export function clampSettings(s: Partial<GraphicsSettings>): GraphicsSettings {
  const base = createDefaultSettings();
  const preset: QualityPreset =
    s.preset && s.preset in QUALITY_PRESETS ? s.preset : base.preset;
  return {
    preset,
    renderScale: Math.max(0.65, Math.min(1.25, Number(s.renderScale) || base.renderScale)),
    shadows: typeof s.shadows === 'boolean' ? s.shadows : base.shadows,
    dynamicLights:
      s.dynamicLights === 'minimal' ||
      s.dynamicLights === 'balanced' ||
      s.dynamicLights === 'full'
        ? s.dynamicLights
        : base.dynamicLights,
    fogAtmosphere:
      s.fogAtmosphere === 'low' ||
      s.fogAtmosphere === 'standard' ||
      s.fogAtmosphere === 'dense'
        ? s.fogAtmosphere
        : base.fogAtmosphere,
    volumetricBeam:
      typeof s.volumetricBeam === 'boolean' ? s.volumetricBeam : base.volumetricBeam,
    dustParticles:
      s.dustParticles === 'off' || s.dustParticles === 'half' || s.dustParticles === 'full'
        ? s.dustParticles
        : base.dustParticles,
    filmGrain: typeof s.filmGrain === 'boolean' ? s.filmGrain : base.filmGrain,
    fov: Math.max(58, Math.min(82, Math.round(Number(s.fov) || base.fov))),
    mouseSensitivity: Math.max(
      0.4,
      Math.min(2.2, Number(s.mouseSensitivity) || base.mouseSensitivity)
    ),
    masterVolume: Math.max(0, Math.min(1, s.masterVolume ?? base.masterVolume)),
    touchControls:
      s.touchControls === 'auto' || s.touchControls === 'on' || s.touchControls === 'off'
        ? s.touchControls
        : base.touchControls,
  };
}

export function loadSavedSettings(): GraphicsSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      const base = createDefaultSettings();
      const isMobileOrLight =
        typeof window !== 'undefined' &&
        (navigator.maxTouchPoints > 0 ||
          window.innerWidth < 900 ||
          (navigator.hardwareConcurrency ?? 8) <= 4);
      return isMobileOrLight ? applyQualityPreset(base, 'medium') : base;
    }
    return clampSettings(JSON.parse(raw) as Partial<GraphicsSettings>);
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(s: GraphicsSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clampSettings(s)));
  } catch {
    // Storage unavailable — ignore
  }
}
