import type { PluginSettings } from './types.ts'

export const DEFAULT_SETTINGS: PluginSettings = {
  refreshIntervalSec: 5,
  colorScheme: 'cn',
  statusBarMode: 'pinned',
  showMacroBar: true,
  stealthMode: false,
}

export function normalizeSettings(raw: Record<string, unknown>): PluginSettings {
  const interval = Number(raw.refreshIntervalSec)
  return {
    refreshIntervalSec: Number.isFinite(interval)
      ? Math.max(3, Math.min(60, interval))
      : DEFAULT_SETTINGS.refreshIntervalSec,
    colorScheme: raw.colorScheme === 'global' ? 'global' : 'cn',
    statusBarMode: raw.statusBarMode === 'rotate' ? 'rotate' : 'pinned',
    showMacroBar:
      typeof raw.showMacroBar === 'boolean' ? raw.showMacroBar : DEFAULT_SETTINGS.showMacroBar,
    stealthMode:
      typeof raw.stealthMode === 'boolean' ? raw.stealthMode : DEFAULT_SETTINGS.stealthMode,
  }
}
