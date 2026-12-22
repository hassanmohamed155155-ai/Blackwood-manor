import { X } from 'lucide-react';
import {
  applyQualityPreset,
  createDefaultSettings,
  type GraphicsSettings,
  type QualityPreset,
} from '../game/settings';

interface SettingsModalProps {
  open: boolean;
  settings: GraphicsSettings;
  onChange: (next: GraphicsSettings) => void;
  onClose: () => void;
}

const PRESET_OPTIONS: Array<{ id: QualityPreset; label: string; hint: string }> = [
  { id: 'low', label: 'Low', hint: 'Fastest' },
  { id: 'medium', label: 'Medium', hint: 'Balanced' },
  { id: 'high', label: 'High', hint: 'Sharp' },
  { id: 'ultra', label: 'Ultra', hint: 'Cinematic' },
];

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  if (!open) return null;

  const update = <K extends keyof GraphicsSettings>(key: K, val: GraphicsSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 3, 5, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#120f11] border border-[#3d332a] p-6 text-[#e8e2d9]"
        style={{ boxShadow: '0 24px 64px rgba(0, 0, 0, 0.88)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2b231d]">
          <div>
            <h2 id="settings-title" className="font-display text-xl tracking-[0.14em] text-[#ece5d9]">
              Graphics &amp; Settings
            </h2>
            <p className="text-xs text-[#9e9487] mt-1">
              Tune visual quality, lighting, and controls for your device.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-[#9e9487] hover:text-[#f0d8a8] border border-transparent hover:border-[#4d3f33] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quality Preset Selector */}
        <div className="mt-5">
          <div className="text-[11px] uppercase tracking-[0.12em] text-[#b8ae9f] mb-2">
            Quality Preset
          </div>
          <div className="grid grid-cols-4 gap-2">
            {PRESET_OPTIONS.map((p) => {
              const active = settings.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChange(applyQualityPreset(settings, p.id))}
                  className={`py-2 px-2 text-center border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#d4ab62] border-[#e5bf78] text-[#0e0a09]'
                      : 'bg-[#191517] border-[#352b24] text-[#d6cec2] hover:border-[#9e7f48]'
                  }`}
                >
                  <div className="text-xs font-semibold uppercase tracking-[0.08em]">
                    {p.label}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      active ? 'text-[#2c2112]' : 'text-[#8c8276]'
                    }`}
                  >
                    {p.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders */}
        <div className="mt-5 space-y-4 border-t border-[#2b231d] pt-5">
          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#cfc6b8]">Render Scale</span>
              <span className="font-mono-num text-[#e7bf6d]">
                {Math.round(settings.renderScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={65}
              max={125}
              step={5}
              value={Math.round(settings.renderScale * 100)}
              onChange={(e) => update('renderScale', Number(e.target.value) / 100)}
              className="w-full accent-[#d4ab62] cursor-pointer"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#cfc6b8]">Field of View</span>
              <span className="font-mono-num text-[#e7bf6d]">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={58}
              max={82}
              step={1}
              value={settings.fov}
              onChange={(e) => update('fov', Number(e.target.value))}
              className="w-full accent-[#d4ab62] cursor-pointer"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#cfc6b8]">Mouse Sensitivity</span>
              <span className="font-mono-num text-[#e7bf6d]">
                {settings.mouseSensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => update('mouseSensitivity', Number(e.target.value))}
              className="w-full accent-[#d4ab62] cursor-pointer"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#cfc6b8]">Master Volume</span>
              <span className="font-mono-num text-[#e7bf6d]">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.masterVolume * 100)}
              onChange={(e) => update('masterVolume', Number(e.target.value) / 100)}
              className="w-full accent-[#d4ab62] cursor-pointer"
            />
          </label>
        </div>

        {/* Lighting & Atmosphere Controls */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#2b231d] pt-5">
          {/* Dynamic Lights */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
              Dynamic Lights
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['minimal', 'balanced', 'full'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('dynamicLights', mode)}
                  className={`py-1.5 text-[11px] capitalize border cursor-pointer ${
                    settings.dynamicLights === mode
                      ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                      : 'bg-[#171315] border-[#2e2620] text-[#9b9184] hover:border-[#6e5a44]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Fog Atmosphere */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
              Fog Density
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['low', 'standard', 'dense'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('fogAtmosphere', mode)}
                  className={`py-1.5 text-[11px] capitalize border cursor-pointer ${
                    settings.fogAtmosphere === mode
                      ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                      : 'bg-[#171315] border-[#2e2620] text-[#9b9184] hover:border-[#6e5a44]'
                  }`}
                >
                  {mode === 'standard' ? 'Med' : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Dust Motes */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
              Dust Motes
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['off', 'half', 'full'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('dustParticles', mode)}
                  className={`py-1.5 text-[11px] capitalize border cursor-pointer ${
                    settings.dustParticles === mode
                      ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                      : 'bg-[#171315] border-[#2e2620] text-[#9b9184] hover:border-[#6e5a44]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Feature Toggles */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
              Effects
            </span>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                aria-pressed={settings.shadows}
                onClick={() => update('shadows', !settings.shadows)}
                className={`py-1.5 text-[11px] border cursor-pointer ${
                  settings.shadows
                    ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                    : 'bg-[#171315] border-[#2e2620] text-[#857c71]'
                }`}
              >
                Shadows
              </button>
              <button
                type="button"
                aria-pressed={settings.volumetricBeam}
                onClick={() => update('volumetricBeam', !settings.volumetricBeam)}
                className={`py-1.5 text-[11px] border cursor-pointer ${
                  settings.volumetricBeam
                    ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                    : 'bg-[#171315] border-[#2e2620] text-[#857c71]'
                }`}
              >
                Beam
              </button>
              <button
                type="button"
                aria-pressed={settings.filmGrain}
                onClick={() => update('filmGrain', !settings.filmGrain)}
                className={`py-1.5 text-[11px] border cursor-pointer ${
                  settings.filmGrain
                    ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                    : 'bg-[#171315] border-[#2e2620] text-[#857c71]'
                }`}
              >
                Grain
              </button>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[11px] uppercase tracking-[0.08em] text-[#b4ab9e]">
              Mobile Joystick &amp; Touch Controls
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['auto', 'on', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('touchControls', mode)}
                  className={`py-1.5 text-[11px] capitalize border cursor-pointer ${
                    settings.touchControls === mode
                      ? 'bg-[#2b231a] border-[#d4ab62] text-[#f0d8a8]'
                      : 'bg-[#171315] border-[#2e2620] text-[#9b9184] hover:border-[#6e5a44]'
                  }`}
                >
                  {mode === 'auto' ? 'Auto (Mobile)' : mode === 'on' ? 'Always On' : 'Off'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-[#2b231d] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChange(createDefaultSettings())}
            className="px-4 py-2 text-xs uppercase tracking-[0.1em] text-[#a69c8e] hover:text-[#ece5d9] cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-7 py-2 text-xs font-semibold uppercase tracking-[0.12em] bg-[#d4ab62] text-[#0e0a09] hover:bg-[#e5bf78] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
