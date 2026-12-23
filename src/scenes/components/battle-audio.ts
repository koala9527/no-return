import Phaser from 'phaser';
import { AUDIO_CONFIG } from '@/config/audio-config';
import type { GameSession } from '@/gameplay/level/game-session';

export interface BattleAudioStartOptions {
  rate?: number;
  musicScale?: number;
}

/** 背景音乐和合成短音共用会话音量；关闭场景同时取消解锁回调。 */
export class BattleAudio {
  private music: Phaser.Sound.BaseSound | null = null;
  private level: number = AUDIO_CONFIG.battleMusic.volume;
  private musicScale = 1;
  private readonly play = (): void => {
    if (this.music && !this.music.isPlaying) this.music.play();
  };

  constructor(private readonly scene: Phaser.Scene, private readonly session: GameSession) {}

  /** 浏览器音频解锁之后再开始；静音也不影响游戏流程。 */
  start(options?: BattleAudioStartOptions): void {
    if (!this.scene.cache.audio.exists('music_battle_ink')) return;
    this.musicScale = options?.musicScale ?? 1;
    const config: Phaser.Types.Sound.SoundConfig = {
      loop: true,
      volume: this.level * this.musicScale * this.session.volume,
      ...(options?.rate !== undefined ? { rate: options.rate } : {}),
    };
    this.music = this.scene.sound.add('music_battle_ink', config);
    if (this.scene.sound.locked) this.scene.sound.once('unlocked', this.play);
    else this.play();
  }

  /** 氛围音量与主音量相乘，顿帧/暂停不会意外解除静音。 */
  setLevel(level: number): void {
    this.level = level;
    const sound = this.music as (Phaser.Sound.BaseSound & { setVolume?: (volume: number) => unknown }) | null;
    sound?.setVolume?.(level * this.musicScale * this.session.volume);
  }

  /** 音量分档，不引入难以触摸的微型滑杆。 */
  cycleVolume(): string {
    this.session.volume = this.session.volume === 1 ? 0.5 : this.session.volume === 0.5 ? 0.25 : this.session.volume === 0.25 ? 0 : 1;
    this.setLevel(this.level);
    return this.label;
  }

  /** 当前面板字样。 */
  get label(): string { return `声音：${this.session.volume === 0 ? '关闭' : `${this.session.volume * 100}%`}　·　点击切换`; }

  /** 战斗事件短音，0 音量时不创建振荡器。 */
  playSfx(kind: keyof typeof AUDIO_CONFIG.combatSfx & string): void {
    if (kind === 'volume' || this.session.volume === 0) return;
    const context = (this.scene.sound as unknown as { context?: AudioContext }).context;
    if (!context || context.state !== 'running') return;
    const spec = AUDIO_CONFIG.combatSfx[kind];
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = spec.wave;
    oscillator.frequency.setValueAtTime(spec.startHz, now);
    oscillator.frequency.exponentialRampToValueAtTime(spec.endHz, now + spec.durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.combatSfx.volume * this.session.volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.durationSec);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + spec.durationSec + 0.01);
  }

  /** 只读验收状态，不提供修改音频/战斗的测试后门。 */
  snapshot(): { volume: number; playing: boolean; locked: boolean } {
    return { volume: this.session.volume, playing: this.music?.isPlaying ?? false, locked: this.scene.sound.locked };
  }

  /** 切场景时一次性拆除音乐和全局解锁监听。 */
  destroy(): void {
    this.scene.sound.off('unlocked', this.play);
    this.music?.stop();
    this.music?.destroy();
    this.music = null;
  }
}
