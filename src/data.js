"use strict";

const WORLD = { width: 531, height: 945, panX: 34, panY: 51 };
const initial = {
  food: 307100000,
  wood: 156400000,
  stone: 1000,
  ore: 483,
  gems: 1841420,
  energy: 35,
  level: 19,
  merit: 0,
  cores: 0,
  gear: {},
  equipped: {},
  wins: 0,
  clearedCamp: false,
  packs: 32,
  mailRead: false,
  alliance: false,
  donated: 0,
  startedAt: 0,
  energyAt: 0,
  battle: null,
  records: {},
  bounty: { day: "", wins: {}, claimed: 0 },
  claimed: {},
};

const clocks = { timed: 4008, market: 51133, season: 578937 };

const resources = {
  food: { name: "粮食", details: "用于补给与英雄训练。", button: [83, 14, 81, 37], color: "#ffd188" },
  wood: { name: "木材", details: "用于营地建设与同盟捐献。", button: [168, 14, 81, 37], color: "#f3be87" },
  stone: { name: "石料", details: "挑战野外据点可以获取石料。", button: [253, 14, 76, 37], color: "#d4deea" },
  ore: { name: "矿石", details: "用于提升英雄装备。", button: [333, 14, 71, 37], color: "#d5dfe7" },
  gems: { name: "宝石", details: "可在野外商店换取补给。", button: [408, 14, 111, 37], color: "#8ee7e6" },
};

const hud = [
  ["profile", "玩家资料", "profile", 12, 13, 60, 65],
  ["vip", "VIP 1", "vip", 83, 55, 66, 25],
  ["power", "战力", "power", 163, 55, 205, 28],
  ["energy", "体力", "energy", 12, 93, 93, 32],
  ["timed", "限时宝箱", "rail", 447, 103, 72, 57],
  ["events", "活动中心", "rail", 447, 169, 72, 57],
  ["gifts", "超值福利", "rail", 447, 235, 72, 57],
  ["market", "商店", "rail", 447, 301, 72, 57],
  ["season", "赛季活动", "rail", 447, 367, 72, 57],
  ["hunt", "哥布林大搜捕", "rail tool hunt", 431, 499, 88, 57],
  ["battle", "交战", "rail tool", 447, 565, 72, 57],
  ["guide", "征战手册", "rail tool", 447, 631, 72, 57],
  ["help", "同盟援助", "rail tool", 447, 697, 72, 57],
  ["scout", "侦察", "rail tool", 12, 680, 65, 61],
  ["quest", "任务", "quest", 12, 775, 407, 42],
  ["chat", "野外频道", "chat", 12, 822, 507, 31],
  ["field", "野外", "nav current", 10, 862, 99, 73],
  ["heroes", "英雄", "nav", 113, 862, 99, 73],
  ["bag", "背包", "nav", 216, 862, 99, 73],
  ["mail", "邮件", "nav", 319, 862, 99, 73],
  ["alliance", "同盟", "nav", 422, 862, 99, 73],
];

const sites = {
  observatory: { name: "占星台", icon: "observatory", rect: [45, 197, 147, 156], details: "登上占星台，寻找一份藏在遗迹中的星图。", reward: { gems: 60 } },
  camp: { name: "蛮兵营", icon: "battle", rect: [26, 527, 134, 143], details: "击退营地外的巡逻怪物，完成首次野外讨伐。", cost: 5, difficulty: 19, reward: { food: 180000, stone: 120, merit: 90, cores: 4 } },
  treasure: { name: "宝藏试炼", icon: "gems", rect: [224, 714, 127, 59], details: "打通试炼通道，带回守卫的矿石。", cost: 8, difficulty: 20, reward: { ore: 45, gems: 180, merit: 145, cores: 6 } },
  chest: { name: "遗落宝箱", icon: "timed", rect: [145, 465, 92, 73], details: "旅途中遗落的补给箱，打开可获得物资。", reward: { wood: 250000 } },
  outpost: { name: "峡谷哨站", icon: "scout", rect: [329, 360, 115, 62], details: "沿峡谷侦察，领取哨站提供的木材。", reward: { wood: 160000 } },
  hunt: { name: "哥布林大搜捕", details: "搜索峡谷边缘，击败带走营地补给的哥布林。", cost: 6, difficulty: 20, reward: { ore: 24, gems: 80, merit: 115, cores: 5 } },
  gate: { name: "赤焰关", details: "熔岩守关者擅长交替重击与格挡。", requires: "treasure", cost: 9, difficulty: 22, reward: { ore: 54, stone: 160, gems: 200, merit: 180, cores: 8 } },
  ridge: { name: "霜脊堡", details: "霜脊领主会连续进攻，用架盾保住生命。", requires: "gate", cost: 10, difficulty: 23, reward: { ore: 65, stone: 200, gems: 240, merit: 225, cores: 10 } },
  sanctum: { name: "日曜圣殿", details: "日曜巨像开场便会蓄力，随后转入坚固的防守。", requires: "ridge", cost: 11, difficulty: 25, reward: { ore: 80, stone: 260, gems: 300, merit: 270, cores: 13 } },
};
