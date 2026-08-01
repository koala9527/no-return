/** 战斗音频混音旋钮。音量均为 [0,1]，场景只切换状态不硬编码幅度。 */
export const AUDIO_CONFIG = {
  battleMusic: {
    volume: 0.24,
    pausedVolume: 0.08,
    hitDuckVolume: 0.11,
    deathVolume: 0.05,
  },
  combatSfx: {
    volume: 0.12,
    impact: { wave: 'sine', startHz: 96, endHz: 48, durationSec: 0.085 },
    kill_ring: { wave: 'triangle', startHz: 520, endHz: 980, durationSec: 0.22 },
    parry: { wave: 'sine', startHz: 1180, endHz: 1760, durationSec: 0.16 },
    block: { wave: 'square', startHz: 210, endHz: 132, durationSec: 0.07 },
  },
} as const;
