"use strict";

const encounters = {
  camp: {
    name: "赤岩哨兵", icon: "scout", hp: 59,
    moves: [["attack", 13], ["charge", 32], ["guard", 9]],
    first: { food: 400000, gems: 120 }, mastery: { stone: 200 },
  },
  hunt: {
    name: "铜牙劫掠者", icon: "hunt", hp: 88,
    moves: [["attack", 18], ["guard", 12], ["charge", 39], ["attack", 20]],
    first: { ore: 48, gems: 180 }, mastery: { ore: 36 },
  },
  treasure: {
    name: "潮石守卫", icon: "heroes", hp: 126,
    moves: [["guard", 15], ["charge", 46], ["attack", 21], ["charge", 38]],
    first: { stone: 600, gems: 300 }, mastery: { gems: 150 },
  },
};
const tactics = {
  strike: { name: "突击", icon: "battle", hint: "造成伤害，恢复 1 点斗志。" },
  brace: { name: "架盾", icon: "profile", hint: "抵挡约四分之三伤害，恢复 1 点斗志。" },
  break: { name: "破阵", icon: "energy", hint: "消耗 2 点斗志，穿甲并打断蓄力。" },
};
const bounties = [
  { count: 1, reward: { food: 350000, stone: 160 } },
  { count: 2, reward: { ore: 50, gems: 100 } },
  { count: 3, reward: { gems: 240, packs: 2 } },
];
const STAMINA_INTERVAL = 6 * 60 * 1000;
const MAX_ROUNDS = 12;

function makeBattle(id, level) {
  const growth = Math.min(20, level - initial.level);
  const hp = 104 + growth * 3;
  return { id, hp, maxHp: hp, attack: 20 + growth * 2, enemyHp: encounters[id].hp, turn: 1, focus: 1,
    result: null, stars: 0, reward: {}, first: false, mastery: false, log: [] };
}

function enemyMove(battle) {
  const { moves } = encounters[battle.id];
  return moves[(battle.turn - 1) % moves.length];
}

function playRound(battle, action) {
  if (battle.result || !Object.hasOwn(tactics, action) || (action === "break" && battle.focus < 2)) return false;
  const [intent, amount] = enemyMove(battle);
  const damage = action === "brace" ? 0
    : action === "break" ? battle.attack + 16
    : Math.max(1, battle.attack - (intent === "guard" ? amount : 0));
  battle.focus = action === "break" ? battle.focus - 2 : Math.min(3, battle.focus + 1);
  battle.enemyHp = Math.max(0, battle.enemyHp - damage);
  const interrupted = action === "break" && intent === "charge";
  const counter = !battle.enemyHp || interrupted || intent === "guard" ? 0
    : action === "brace" ? Math.ceil(amount / 4) : amount;
  battle.hp = Math.max(0, battle.hp - counter);
  battle.log.unshift("第 " + battle.turn + " 回合 · " + tactics[action].name
    + (damage ? "造成 " + damage + " 伤害" : "护住阵线")
    + (interrupted ? "，打断蓄力" : counter ? "，受到 " + counter + " 伤害" : "。"));
  battle.log.length = Math.min(4, battle.log.length);

  if (!battle.enemyHp) {
    battle.result = "won";
    battle.stars = battle.hp * 100 >= battle.maxHp * 70 && battle.turn <= 6 ? 3
      : battle.hp * 100 >= battle.maxHp * 40 ? 2 : 1;
  } else if (!battle.hp || battle.turn >= MAX_ROUNDS) {
    battle.result = "lost";
  } else {
    battle.turn += 1;
  }
  return true;
}

function restoreBattle(raw) {
  if (!raw || !Object.hasOwn(encounters, raw.id)) return null;
  const ranges = { hp: [1, 164], maxHp: [104, 164], attack: [20, 60],
    enemyHp: [1, encounters[raw.id].hp], turn: [1, MAX_ROUNDS], focus: [0, 3] };
  if (raw.result !== null || raw.hp > raw.maxHp
    || Object.entries(ranges).some(([key, [min, max]]) => !Number.isInteger(raw[key]) || raw[key] < min || raw[key] > max)) return null;
  const battle = makeBattle(raw.id, initial.level);
  for (const key of Object.keys(ranges)) battle[key] = raw[key];
  battle.log = Array.isArray(raw.log) ? raw.log.filter(line => typeof line === "string").slice(0, 4) : [];
  return battle;
}

function dayKey(now = Date.now()) {
  const date = new Date(now);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
