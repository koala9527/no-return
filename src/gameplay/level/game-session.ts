import { LevelProgressStore } from './level-progress';
import { CampaignProgressStore } from './campaign-progress';

/** Game registry 所需的最小接口；测试不依赖 Phaser 或浏览器。 */
interface SessionRegistry {
  get(key: string): unknown;
  set(key: string, value: unknown): unknown;
}

/** 同一个游戏实例的会话；进度存储受阻时，切场景也保留内存记录。 */
export interface GameSession {
  progress: LevelProgressStore;
  campaignProgress: CampaignProgressStore;
  volume: number;
}

const KEY = 'no-return.session';

/** 场景通过注入的 registry 取得同一份会话，不创建模块级全局状态。 */
export function getGameSession(registry: SessionRegistry): GameSession {
  const existing = registry.get(KEY) as GameSession | undefined;
  if (existing !== undefined) return existing;
  const session: GameSession = {
    progress: new LevelProgressStore(),
    campaignProgress: new CampaignProgressStore(),
    volume: 1,
  };
  registry.set(KEY, session);
  return session;
}
