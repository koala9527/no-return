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
    switch_toggle: { wave: 'triangle', startHz: 310, endHz: 465, durationSec: 0.095 },
    secret_found: { wave: 'sine', startHz: 660, endHz: 990, durationSec: 0.28 },
    gate_open: { wave: 'sawtooth', startHz: 140, endHz: 220, durationSec: 0.34 },
    phase_shift: { wave: 'triangle', startHz: 290, endHz: 580, durationSec: 0.32 },
    third_bell: { wave: 'sine', startHz: 246, endHz: 196, durationSec: 0.95 },
    player_death: { wave: 'sawtooth', startHz: 165, endHz: 62, durationSec: 0.42 },
  },
} as const;

export interface ChapterAudioTheme {
  label: string;
  rate: number;
  musicScale: number;
}

/** 十章氛围音色微调（共享水墨底乐，以播放率与混音比例区分章节气质）。 */
export const CHAPTER_AUDIO_THEMES: Readonly<Record<string, ChapterAudioTheme>> = {
  'blood-night': { label: '夜雨山钟', rate: 0.96, musicScale: 1.0 },
  'lone-city': { label: '铁砧夜雾', rate: 0.91, musicScale: 0.95 },
  'black-market': { label: '灯桥铜币', rate: 1.04, musicScale: 0.9 },
  'northern-wastes': { label: '风雪古旗', rate: 0.88, musicScale: 0.88 },
  'imperial-city': { label: '竹笏空殿', rate: 0.98, musicScale: 0.92 },
  'sunken-ferry': { label: '三潮冷岸', rate: 0.92, musicScale: 0.9 },
  'paper-city': { label: '纸屏翻墨', rate: 1.02, musicScale: 0.88 },
  'red-salt': { label: '盐壳井斗', rate: 0.94, musicScale: 0.94 },
  'split-pass': { label: '高崖双哨', rate: 1.05, musicScale: 0.96 },
  'no-return': { label: '旧盟听证', rate: 0.9, musicScale: 1.05 },
};
