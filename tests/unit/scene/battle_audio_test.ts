import type Phaser from 'phaser';
import { BattleAudio } from '@/scenes/components/battle-audio';
import { LevelProgressStore } from '@/gameplay/level/level-progress';
import { CampaignProgressStore } from '@/gameplay/level/campaign-progress';

function audioFixture(locked = false) {
  const music = { play: jest.fn(), stop: jest.fn(), destroy: jest.fn(), setVolume: jest.fn(), isPlaying: false };
  const once = jest.fn();
  const off = jest.fn();
  const createOscillator = jest.fn(() => { throw new Error('Muted SFX must not allocate an oscillator'); });
  const scene = {
    scene: { isActive: () => false }, // Phaser's create() runs before status RUNNING.
    cache: { audio: { exists: () => true } }, sound: { add: () => music, locked, once, off, context: { state: 'running', createOscillator } },
  } as unknown as Phaser.Scene;
  const session = { progress: new LevelProgressStore(null), campaignProgress: new CampaignProgressStore(null), volume: 1 };
  return { audio: new BattleAudio(scene, session), music, once, off, session, createOscillator };
}

test('music starts during scene create even before Phaser marks the scene active', () => {
  const { audio, music } = audioFixture();
  audio.start();
  expect(music.play).toHaveBeenCalledTimes(1);
});

test('shutdown removes the same unlock callback and stops the music', () => {
  const { audio, once, off, music } = audioFixture(true);
  audio.start();
  const callback = once.mock.calls[0][1] as () => void;
  audio.destroy();
  expect(off).toHaveBeenCalledWith('unlocked', callback);
  callback();
  expect(music.play).not.toHaveBeenCalled();
  expect(music.destroy).toHaveBeenCalledTimes(1);
});

test('pause / hit-stop volume changes never unmute the session', () => {
  const { audio, music, session, createOscillator } = audioFixture();
  audio.start();
  audio.cycleVolume(); audio.cycleVolume(); audio.cycleVolume();
  expect(session.volume).toBe(0);
  audio.setLevel(0.24);
  expect(music.setVolume).toHaveBeenLastCalledWith(0);
  audio.playSfx('impact');
  expect(createOscillator).not.toHaveBeenCalled();
  audio.cycleVolume();
  expect(session.volume).toBe(1);
});
