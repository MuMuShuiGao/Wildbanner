"use strict";

const MAX_GROWTH = 20;
const MAX_GEAR_RANK = 5;
const gearSlots = { weapon: "武器", armor: "护甲", charm: "护符" };
const gearCatalog = {
  copper: { name: "赤铜短剑", slot: "weapon", site: "camp", art: 0, icon: "battle", stats: { attack: 4 } },
  bronze: { name: "青铜胸甲", slot: "armor", site: "hunt", art: 1, icon: "heroes", stats: { hp: 9, armor: 2 } },
  tide: { name: "潮汐护符", slot: "charm", site: "treasure", art: 2, icon: "gems", stats: { hp: 6, breakBonus: 3 } },
  magma: { name: "熔岩巨剑", slot: "weapon", site: "gate", art: 3, icon: "battle", stats: { attack: 3, breakBonus: 5 } },
  frost: { name: "霜脊重甲", slot: "armor", site: "ridge", art: 4, icon: "heroes", stats: { hp: 5, armor: 4 } },
  solar: { name: "日曜护符", slot: "charm", site: "sanctum", art: 5, icon: "gems", stats: { hp: 3, breakBonus: 4 }, opening: 2 },
};
const gearDrops = Object.fromEntries(Object.values(gearCatalog).map(item => [item.site, item.name]));
const lootNames = { merit: "战功", cores: "锻芯", packs: "领主补给" };
const statNames = { hp: "生命", attack: "突击伤害", armor: "护甲减伤", breakBonus: "破阵加伤" };

function heroStats(level, gear = {}, equipped = {}) {
  const growth = Math.min(MAX_GROWTH, Math.max(0, level - initial.level));
  const stats = { hp: 104 + growth * 3, attack: 20 + growth * 2, armor: 0, breakBonus: 0, focus: 1 };
  for (const slot of Object.keys(gearSlots)) {
    const id = equipped[slot];
    const item = gearCatalog[id];
    const rank = gear[id];
    if (!item || item.slot !== slot || !rank) continue;
    for (const [key, amount] of Object.entries(item.stats)) stats[key] += amount * rank;
    if (item.opening) stats.focus = item.opening;
  }
  return stats;
}

function trainingCost(level) {
  const growth = level - initial.level;
  return growth >= MAX_GROWTH ? null : { merit: 70 + growth * 20, food: 150000 + growth * 25000 };
}

function forgeCost(id, rank) {
  if (rank >= MAX_GEAR_RANK) return null;
  const advanced = gearCatalog[id].art >= 3;
  return { cores: (advanced ? 5 : 3) + rank * 3,
    ore: (advanced ? 24 : 12) + rank * 10, stone: (advanced ? 80 : 40) + rank * 40 };
}
