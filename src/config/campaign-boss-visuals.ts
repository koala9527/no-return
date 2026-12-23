/**
 * 四十位 Boss 外观辨识配置（严格遵循美术圣经：焦墨、淡墨、赭石、朱砂克制色板）。
 * - 30 位小 Boss：`scale: 1.0`，按章节主题与角色身份赋予差异化墨阶色调与称号。
 * - 9 位章节大 Boss：`scale: 1.22`，叠加气场脚环与深赭/朱砂称号铭牌。
 * - 终战裴照川：`scale: 1.3`，旧盟主压阵双环。
 */
export interface CampaignBossVisual {
  id: string;
  chapterId: string;
  role: 'mini-boss' | 'boss';
  epithet: string;
  displayName: string;
  tint: number;
  accentColor: number;
  scale: number;
}

const MINI_SCALE = 1.0;
const MAJOR_SCALE = 1.22;
const FINAL_SCALE = 1.3;

const BOSS_LIST: readonly CampaignBossVisual[] = [
  // 01 血夜 · 湿麻纸与朱砂焦墨
  { id: 'luo-hui', chapterId: 'blood-night', role: 'mini-boss', epithet: '守门', displayName: '罗回', tint: 0xb85e54, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'duan-su', chapterId: 'blood-night', role: 'mini-boss', epithet: '藏经', displayName: '段素', tint: 0x8f8378, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'a-que', chapterId: 'blood-night', role: 'mini-boss', epithet: '守钟', displayName: '阿阙', tint: 0xa47a56, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'shen-ji-ming', chapterId: 'blood-night', role: 'boss', epithet: '正殿主', displayName: '沈既明', tint: 0x9c3228, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 02 孤城 · 煤黑铁灰与淡赭锈痕
  { id: 'xu-zhen', chapterId: 'lone-city', role: 'mini-boss', epithet: '震砧', displayName: '许砧', tint: 0x76706a, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'liu-shuan', chapterId: 'lone-city', role: 'mini-boss', epithet: '掌岔', displayName: '柳栓', tint: 0x94795d, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'wei-bai-lian', chapterId: 'lone-city', role: 'mini-boss', epithet: '红铁', displayName: '魏百炼', tint: 0xb35d42, accentColor: 0xa6231a, scale: MINI_SCALE },
  { id: 'han-lu', chapterId: 'lone-city', role: 'boss', epithet: '铸炉督', displayName: '韩炉', tint: 0x664037, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 03 黑市 · 浓墨布帘与铜钱淡赭
  { id: 'huang-cheng', chapterId: 'black-market', role: 'mini-boss', epithet: '执秤', displayName: '黄秤', tint: 0xa98552, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'yin-shuang-yu', chapterId: 'black-market', role: 'mini-boss', epithet: '裁帘', displayName: '殷双鱼', tint: 0x8d7668, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'meng-huo', chapterId: 'black-market', role: 'mini-boss', epithet: '提灯', displayName: '孟火', tint: 0xb26646, accentColor: 0xa6231a, scale: MINI_SCALE },
  { id: 'ruan-qing-yi', chapterId: 'black-market', role: 'boss', epithet: '赊刀人', displayName: '阮青衣', tint: 0x5c4f49, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 04 北荒 · 霜灰枯笔与冷铁旧旗
  { id: 'wu-er-qin', chapterId: 'northern-wastes', role: 'mini-boss', epithet: '横骑', displayName: '乌尔沁', tint: 0x8a8e91, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'he-lan-dong', chapterId: 'northern-wastes', role: 'mini-boss', epithet: '顺旗', displayName: '贺兰冬', tint: 0x7b7f82, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'bai-sun', chapterId: 'northern-wastes', role: 'mini-boss', epithet: '鸣羽', displayName: '白隼', tint: 0xa9a296, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'zhuo-lie', chapterId: 'northern-wastes', role: 'boss', epithet: '立旗将', displayName: '卓烈', tint: 0x5f554f, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 05 皇城 · 石砖素墨与旧木淡赭
  { id: 'lu-xun', chapterId: 'imperial-city', role: 'mini-boss', epithet: '守宫', displayName: '陆循', tint: 0x9c8266, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'lou-jian-qiu', chapterId: 'imperial-city', role: 'mini-boss', epithet: '执档', displayName: '娄见秋', tint: 0x7e746a, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'bai-zhong', chapterId: 'imperial-city', role: 'mini-boss', epithet: '听殿', displayName: '柏钟', tint: 0x8f7755, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'wen-zong-heng', chapterId: 'imperial-city', role: 'boss', epithet: '掌印官', displayName: '闻宗衡', tint: 0x72322b, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 06 沉渡 · 淤泥淡灰与潮尺冷墨
  { id: 'qiao-lan', chapterId: 'sunken-ferry', role: 'mini-boss', epithet: '横缆', displayName: '乔缆', tint: 0x7f827c, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'xin-hui-lan', chapterId: 'sunken-ferry', role: 'mini-boss', epithet: '断碑闸', displayName: '辛回澜', tint: 0x6f7370, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'su-wei', chapterId: 'sunken-ferry', role: 'mini-boss', epithet: '芦网', displayName: '苏苇', tint: 0x958c78, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'cui-bo-zhou', chapterId: 'sunken-ferry', role: 'boss', epithet: '潮尺主', displayName: '崔泊舟', tint: 0x4f5557, accentColor: 0x9e6b3c, scale: MAJOR_SCALE },

  // 07 纸城 · 旧纸灰褐与墨迹深痕
  { id: 'yan-ye', chapterId: 'paper-city', role: 'mini-boss', epithet: '点名', displayName: '严页', tint: 0x9e9280, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'he-zhao', chapterId: 'paper-city', role: 'mini-boss', epithet: '造纸', displayName: '何照', tint: 0x8d8170, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'song-hui-mo', chapterId: 'paper-city', role: 'mini-boss', epithet: '悬签', displayName: '宋回墨', tint: 0x73695e, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'xie-ning-shu', chapterId: 'paper-city', role: 'boss', epithet: '验册使', displayName: '谢宁书', tint: 0x5c4b3f, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 08 赤盐 · 枯盐灰白与淡赭铁锈
  { id: 'shi-li', chapterId: 'red-salt', role: 'mini-boss', epithet: '盐滩', displayName: '石砾', tint: 0xa59482, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'tian-leng', chapterId: 'red-salt', role: 'mini-boss', epithet: '过秤', displayName: '田棱', tint: 0x967560, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'ge-huang', chapterId: 'red-salt', role: 'mini-boss', epithet: '井斗', displayName: '葛簧', tint: 0x7d6d5f, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'shao-ting', chapterId: 'red-salt', role: 'boss', epithet: '仓主', displayName: '邵廷', tint: 0x7d3f31, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 09 裂关 · 高崖苍灰与驿灯赭石
  { id: 'ji-heng', chapterId: 'split-pass', role: 'mini-boss', epithet: '守栈', displayName: '季衡', tint: 0x86837c, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'yan-hui-sheng', chapterId: 'split-pass', role: 'mini-boss', epithet: '传音', displayName: '燕回声', tint: 0x998874, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'tang-jie', chapterId: 'split-pass', role: 'mini-boss', epithet: '邮印', displayName: '唐节', tint: 0x8e725c, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'gu-zhao-ye', chapterId: 'split-pass', role: 'boss', epithet: '裂关守', displayName: '顾照野', tint: 0x574c48, accentColor: 0xa6231a, scale: MAJOR_SCALE },

  // 10 无归 · 拓碑冷墨与朱砂落印
  { id: 'pan-shou-cheng', chapterId: 'no-return', role: 'mini-boss', epithet: '外席', displayName: '潘守诚', tint: 0x877e73, accentColor: 0x9e6b3c, scale: MINI_SCALE },
  { id: 'qiu-zheng-yan', chapterId: 'no-return', role: 'mini-boss', epithet: '唱籍', displayName: '邱正言', tint: 0x756c64, accentColor: 0x6e655a, scale: MINI_SCALE },
  { id: 'cheng-di', chapterId: 'no-return', role: 'mini-boss', epithet: '合验', displayName: '程荻', tint: 0x9a6d56, accentColor: 0xa6231a, scale: MINI_SCALE },
  { id: 'pei-zhao-chuan', chapterId: 'no-return', role: 'boss', epithet: '旧盟主', displayName: '裴照川', tint: 0x61201a, accentColor: 0xa6231a, scale: FINAL_SCALE },
];

export const CAMPAIGN_BOSS_VISUALS: Readonly<Record<string, CampaignBossVisual>> = Object.fromEntries(
  BOSS_LIST.map((entry) => [entry.id, entry]),
);

export function getCampaignBossVisual(encounterId: string): CampaignBossVisual {
  return CAMPAIGN_BOSS_VISUALS[encounterId] ?? {
    id: encounterId,
    chapterId: 'unknown',
    role: 'mini-boss',
    epithet: '敌手',
    displayName: encounterId,
    tint: 0xc8645b,
    accentColor: 0xa6231a,
    scale: MINI_SCALE,
  };
}
