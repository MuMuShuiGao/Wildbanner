"use strict";

const SAVE_KEY = "wildbanner.v1";
const { width, height, minMapY, maxMapY } = WORLD;
const mapHeight = maxMapY - minMapY;
const camera = { x: 0, y: 0 };
const frame = document.querySelector("#frame");
const game = document.querySelector("#game");
const reference = document.querySelector("#reference");
const terrain = document.querySelector("#terrain");
const mapControl = document.querySelector("#map-control");
const mapButtons = document.querySelector("#map-hotspots");
const hudButtons = document.querySelector("#hud-hotspots");
const hudValues = document.querySelector("#hud-values");
const timerValues = document.querySelector("#timer-values");
const panel = document.querySelector("#panel");
const panelContent = document.querySelector("#panel-content");
const toast = document.querySelector("#toast");
const context = terrain.getContext("2d");
const terrainSource = document.createElement("canvas");
terrainSource.width = width;
terrainSource.height = height;

let state = load();
let scale = 1;
let activePanel;
let lastBattle;
let lastTrigger;
let drag;
let toastTimer;
let ready = false;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!raw) return structuredClone(initial);

    const saved = structuredClone(initial);
    for (const key of Object.keys(initial)) {
      if (typeof initial[key] === "number" && Number.isSafeInteger(raw[key]) && raw[key] >= 0) {
        saved[key] = raw[key];
      }
    }
    saved.energy = Math.min(saved.energy, 35);
    saved.level = Math.max(initial.level, saved.level);
    saved.clearedCamp = raw.clearedCamp === true;
    saved.mailRead = raw.mailRead === true;
    saved.alliance = raw.alliance === true;
    if (raw.claimed && typeof raw.claimed === "object") {
      for (const key of Object.keys(raw.claimed)) {
        if (raw.claimed[key] === true) saved.claimed[key] = true;
      }
    }
    return saved;
  } catch {
    return structuredClone(initial);
  }
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    announce("浏览器无法保存进度，本次游玩仍可继续。");
  }
}

function setRect(node, [x, y, w, h]) {
  Object.assign(node.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
  return node;
}

function hotspot(parent, key, name, rect, handler) {
  const node = setRect(document.createElement("button"), rect);
  node.className = "hotspot";
  node.type = "button";
  node.dataset.entry = key;
  node.setAttribute("aria-label", name);
  node.addEventListener("click", () => handler(key, node));
  parent.append(node);
  return node;
}

const siteButtons = new Map();
for (const [id, site] of Object.entries(sites)) {
  if (site.rect) siteButtons.set(id, hotspot(mapButtons, id, site.name, site.rect, open));
}
for (const [id, name, ...rect] of hud) {
  hotspot(hudButtons, id, name, rect, id === "field" ? () => moveCamera(0, 0) : open);
}
for (const [id, { name, button }] of Object.entries(resources)) {
  hotspot(hudButtons, id, name, button, open);
}

const fixedArt = document.querySelector("#hud-art");
for (const [x, y, w, h, mask] of hudArt) {
  const patch = setRect(document.createElement("div"), [x, y, w, h]);
  patch.className = "hud-patch";
  patch.style.backgroundPosition = `${-x}px ${-y}px`;
  if (mask) patch.style.clipPath = mask;
  fixedArt.append(patch);
}
fixedArt.hidden = true;

function sourceTerrain() {
  const source = terrainSource.getContext("2d");
  source.drawImage(reference, 0, 0);
  for (const [x, y, w, h, sampleX, sampleY, sampleWidth = w, sampleHeight = h] of terrainPatches) {
    const patch = document.createElement("canvas");
    patch.width = w;
    patch.height = h;
    const pixels = patch.getContext("2d");
    pixels.drawImage(reference, sampleX, sampleY, Math.min(sampleWidth, width - sampleX), sampleHeight, 0, 0, w, h);
    pixels.globalCompositeOperation = "destination-in";
    const fade = 9;
    for (const [axis, start, end, length] of [
      ["x", x !== 0, x + w < width, w],
      ["y", y > minMapY, y + h < maxMapY, h],
    ]) {
      if (!start && !end) continue;
      const mask = pixels.createLinearGradient(0, 0, axis === "x" ? length : 0, axis === "y" ? length : 0);
      mask.addColorStop(0, start ? "transparent" : "black");
      mask.addColorStop(fade / length, "black");
      mask.addColorStop(1 - fade / length, "black");
      mask.addColorStop(1, end ? "transparent" : "black");
      pixels.fillStyle = mask;
      pixels.fillRect(0, 0, w, h);
    }
    source.drawImage(patch, x, y);
  }
  ready = true;
}

if (reference.complete && reference.naturalWidth) sourceTerrain();
else reference.addEventListener("load", sourceTerrain, { once: true });

function resize() {
  scale = Math.min(window.innerWidth / width, window.innerHeight / height);
  frame.style.width = width * scale + "px";
  frame.style.height = height * scale + "px";
  game.style.setProperty("--scale", scale);
}
window.addEventListener("resize", resize);
resize();

function moveCamera(x, y) {
  if (!ready) return;
  camera.x = Math.round(Math.max(-86, Math.min(86, x)));
  camera.y = Math.round(Math.max(-86, Math.min(86, y)));
  const home = camera.x === 0 && camera.y === 0;
  terrain.hidden = home;
  fixedArt.hidden = home;

  if (!home) {
    context.clearRect(0, 0, width, height);
    context.save();
    context.beginPath();
    context.rect(0, minMapY, width, mapHeight);
    context.clip();
    const tile = (dx, dy) => context.drawImage(
      terrainSource, 0, minMapY, width, mapHeight, dx, minMapY + dy, width, mapHeight,
    );
    // Mirror the edge of the supplied terrain wherever panning exposes a margin.
    for (const col of [-1, 0, 1]) {
      for (const row of [-1, 0, 1]) {
        context.save();
        context.translate(camera.x + col * width, camera.y + row * mapHeight);
        if (col) {
          context.translate(width, 0);
          context.scale(-1, 1);
        }
        if (row) {
          context.translate(0, minMapY + maxMapY);
          context.scale(1, -1);
        }
        tile(0, 0);
        context.restore();
      }
    }
    context.restore();
  }

  for (const [id, button] of siteButtons) {
    button.style.transform = `translate(${camera.x}px, ${camera.y}px)`;
    const [px, py, boxWidth, boxHeight] = sites[id].rect;
    button.hidden = px + camera.x + boxWidth < 0 || px + camera.x > width
      || py + camera.y + boxHeight < minMapY || py + camera.y > maxMapY;
  }
}

mapControl.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, originX: event.clientX, originY: event.clientY, ...camera };
  mapControl.setPointerCapture(event.pointerId);
  mapControl.dataset.dragging = "";
});
mapControl.addEventListener("pointermove", (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  moveCamera(drag.x + (event.clientX - drag.originX) / scale, drag.y + (event.clientY - drag.originY) / scale);
});
mapControl.addEventListener("lostpointercapture", () => {
  drag = null;
  delete mapControl.dataset.dragging;
});
mapControl.addEventListener("keydown", (event) => {
  const step = 24;
  const movement = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (movement[event.key]) {
    event.preventDefault();
    const [dx, dy] = movement[event.key];
    moveCamera(camera.x + dx, camera.y + dy);
  } else if (event.key === "Home") {
    event.preventDefault();
    moveCamera(0, 0);
  }
});

const exact = new Intl.NumberFormat("zh-CN");
function compact(value) {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + "M";
  if (value >= 1000) return (value / 1000).toFixed(1) + "K";
  return String(value);
}

function addValue(text, rect, kind = "") {
  const value = setRect(document.createElement("span"), rect);
  value.className = "hud-value " + kind;
  value.textContent = text;
  hudValues.append(value);
}

function power() {
  return 7443862 + 18500 * (state.level - initial.level) + 140 * state.wins;
}

function renderHud() {
  hudValues.replaceChildren();
  for (const [id, { name, value }] of Object.entries(resources)) {
    hudButtons.querySelector(`[data-entry="${id}"]`).setAttribute("aria-label", name + " " + exact.format(state[id]));
    if (state[id] !== initial[id]) addValue(id === "gems" ? exact.format(state[id]) : compact(state[id]), value);
  }
  if (state.energy !== 35) addValue(state.energy + "/35", [11, 160, 54, 16], "energy");
  if (state.level !== initial.level) addValue(state.level, [4, 61, 22, 20], "badge");
  if (state.wins || state.level !== initial.level) addValue(exact.format(power()), [234, 53, 100, 21], "power");
  if (state.packs !== initial.packs) addValue(state.packs, [302, 865, 21, 21], "badge");
  if (state.mailRead) addValue("✓", [394, 865, 21, 21], "badge");
  if (state.alliance) addValue("✓", [489, 865, 21, 21], "badge");
  if (state.clearedCamp) {
    const text = state.claimed.quest ? "首次讨伐 · 奖励已领取" : "成功击杀 1级怪物 (1/1)";
    addValue(text, [70, 743, 225, 32], "quest");
  }
}

function secondsLeft(key) {
  const elapsed = state.startedAt ? Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000)) : 0;
  return Math.max(0, clocks[key].seconds - elapsed);
}

function formatTime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  const clock = [hours, minutes, seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
  return days ? days + "d:" + clock : clock;
}

function renderTimers() {
  timerValues.replaceChildren();
  if (!state.startedAt) return;

  for (const [key, { rect }] of Object.entries(clocks)) {
    const timer = setRect(document.createElement("span"), rect);
    timer.className = "hud-timer";
    timer.textContent = formatTime(secondsLeft(key));
    timerValues.append(timer);
  }
  for (const timer of panelContent.querySelectorAll("[data-clock]")) {
    timer.textContent = formatTime(secondsLeft(timer.dataset.clock));
  }
}

function showClock(key, label) {
  const text = document.createElement("p");
  text.className = "summary";
  text.append(label + " ");
  const value = document.createElement("strong");
  value.dataset.clock = key;
  value.textContent = formatTime(secondsLeft(key));
  text.append(value);
  panelContent.append(text);
}

function open(id, trigger) {
  if (activePanel !== id || !panel.open) lastBattle = null;
  activePanel = id;
  if (!panel.open) {
    lastTrigger = trigger;
    mapControl.inert = true;
    mapButtons.inert = true;
    hudButtons.inert = true;
    panel.show();
  }
  renderPanel();
  document.querySelector("#close-panel").focus();
}

function close() {
  panel.close();
  mapControl.inert = false;
  mapButtons.inert = false;
  hudButtons.inert = false;
  lastTrigger?.focus();
  lastTrigger = null;
}
document.querySelector("#close-panel").addEventListener("click", close);
game.addEventListener("pointerdown", (event) => {
  if (panel.open && !panel.contains(event.target)) close();
});
document.addEventListener("keydown", (event) => {
  if (!panel.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    close();
  }
  if (event.key === "Tab") {
    const stops = [...panel.querySelectorAll("button:not(:disabled)")];
    const first = stops[0];
    const last = stops.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

function announce(message) {
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.textContent = ""; }, 2800);
}

function update(message) {
  if (!state.startedAt) state.startedAt = Date.now();
  renderHud();
  if (panel.open) {
    renderPanel();
    document.querySelector("#close-panel").focus();
  }
  renderTimers();
  if (message) announce(message);
  save();
}

function heading(kicker, title, summary) {
  document.querySelector("#panel-kicker").textContent = kicker;
  document.querySelector("#panel-title").textContent = title;
  panelContent.replaceChildren();
  if (summary) {
    const text = document.createElement("p");
    text.className = "summary";
    text.textContent = summary;
    panelContent.append(text);
  }
}

function card(title, details, label, callback, disabled = false) {
  const element = document.createElement("section");
  element.className = "card";
  const name = document.createElement("h2");
  name.textContent = title;
  const description = document.createElement("p");
  description.textContent = details;
  element.append(name, description);
  if (label) {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "action";
    action.textContent = label;
    action.disabled = disabled;
    if (callback) action.addEventListener("click", callback);
    element.append(action);
  }
  panelContent.append(element);
}

function rewardText(reward) {
  return Object.entries(reward).map(([id, amount]) => resources[id].name + " +" + exact.format(amount)).join(" · ");
}

function give(reward) {
  for (const [id, amount] of Object.entries(reward)) state[id] += amount;
}

function claim(id, reward) {
  if (state.claimed[id] || (Object.hasOwn(clocks, id) && !secondsLeft(id))) return;
  state.claimed[id] = true;
  give(reward);
  update("已领取 · " + rewardText(reward));
}

function claimCard(id, title, reward, detail = "") {
  const claimed = Boolean(state.claimed[id]);
  const expired = Object.hasOwn(clocks, id) && secondsLeft(id) === 0;
  const label = claimed ? "已领取" : expired ? "已结束" : "领取奖励";
  card(title, [detail, rewardText(reward)].filter(Boolean).join(" "), label,
    () => claim(id, reward), claimed || expired);
}

function fight(id) {
  const target = sites[id];
  if (state.energy < target.cost) return;
  state.energy -= target.cost;
  if (state.level < target.difficulty) {
    lastBattle = { won: false, detail: "本次消耗 " + target.cost + " 点体力。升级英雄后可重新挑战。" };
    update("讨伐失败 · 提升英雄等级后再来挑战");
    return;
  }
  state.wins += 1;
  if (id === "camp") state.clearedCamp = true;
  give(target.reward);
  lastBattle = { won: true, detail: rewardText(target.reward) };
  update("讨伐胜利 · " + rewardText(target.reward));
}

function renderSite(id) {
  const target = sites[id];
  heading("野外据点", target.name, target.details);
  if (!target.cost) {
    claimCard(id, "据点奖励", target.reward);
    return;
  }
  if (lastBattle) card(lastBattle.won ? "讨伐胜利" : "讨伐失败", lastBattle.detail);
  card("目标等级 " + target.difficulty,
    "消耗 " + target.cost + " 体力 · 当前体力 " + state.energy + "/35 · " + rewardText(target.reward),
    state.energy < target.cost ? "体力不足" : "派遣英雄", () => fight(id), state.energy < target.cost);
}

function restoreEnergy() {
  if (state.energy === 35 || state.gems < 60) return;
  state.gems -= 60;
  state.energy = Math.min(35, state.energy + 10);
  update("已补充体力 · " + state.energy + "/35");
}

function upgrade() {
  if (state.food < 500000 || state.ore < 20) return;
  state.food -= 500000;
  state.ore -= 20;
  state.level += 1;
  update("英雄已提升至 " + state.level + " 级");
}

function openPack() {
  if (!state.packs) return;
  state.packs -= 1;
  const reward = { food: 200000, wood: 100000, ore: 15 };
  give(reward);
  update("补给已打开 · " + rewardText(reward));
}

function renderPanel() {
  if (Object.hasOwn(sites, activePanel)) {
    renderSite(activePanel);
    return;
  }
  if (Object.hasOwn(resources, activePanel)) {
    const { name, details } = resources[activePanel];
    heading("资源", name, details);
    card("当前持有", exact.format(state[activePanel]));
    return;
  }
  screens[activePanel]();
}

const screens = {
  profile() {
    heading("领主资料", "玩家 " + state.level + " 级");
    card("领主战力", exact.format(power()));
    card("野外战绩", "已完成 " + state.wins + " 场胜利");
  },
  vip() {
    heading("领主特权", "VIP 1");
    claimCard("vip", "今日补给", { food: 80000, wood: 40000 });
  },
  power() {
    heading("战力", exact.format(power()));
    card("英雄训练", "升级英雄可增加战力。", "前往英雄", () => open("heroes"));
  },
  energy() {
    heading("军队补给", "体力 " + state.energy + "/35");
    card("体力补充", "消耗 60 宝石，恢复最多 10 点体力。", "补充体力", restoreEnergy,
      state.energy === 35 || state.gems < 60);
  },
  timed() {
    heading("野外补给", "限时宝箱");
    showClock("timed", "剩余时间");
    claimCard("timed", "远征补给", { food: 50000, ore: 12 });
  },
  events() {
    heading("活动中心", "进行中的活动");
    card("哥布林大搜捕", "挑战峡谷边缘的哥布林。", "前往", () => open("hunt"));
    card("赛季活动", "查看赛季奖励。", "前往", () => open("season"));
  },
  gifts() {
    heading("福利", "超值福利");
    claimCard("gift", "野外开拓礼", { gems: 120, food: 100000 });
  },
  market() {
    heading("交易", "野外商店");
    showClock("market", "商店开放剩余");
    card("行军口粮", "60 宝石换取最多 10 点体力。", "购买",
      () => { if (secondsLeft("market")) restoreEnergy(); },
      !secondsLeft("market") || state.energy === 35 || state.gems < 60);
  },
  season() {
    heading("活动", "赛季活动", "赢得 3 场野外讨伐，解锁赛季补给。");
    showClock("season", "赛季剩余");
    if (state.wins < 3) card("远征进度", state.wins + "/3", "前往蛮兵营", () => open("camp"));
    else claimCard("season", "赛季补给", { gems: 300, ore: 50 });
  },
  battle() {
    heading("野外", "交战");
    for (const id of ["camp", "hunt", "treasure"]) {
      const target = sites[id];
      card(target.name, "目标等级 " + target.difficulty + " · " + target.cost + " 体力", "查看", () => open(id));
    }
  },
  guide() {
    heading("征战手册", "野外行动");
    card("探索", "拖动野外地图移动视野，选择标注的据点。点击「野外」可以回到初始视野。");
    card("交战", "派遣英雄会消耗体力。英雄等级达到目标等级时可赢得挑战。");
    card("成长", "打开背包补给可获得资源。完成首次讨伐后，到任务面板领取奖励。");
  },
  help() {
    heading("同盟", "援助");
    if (!state.alliance) card("同盟援助", "加入同盟后即可领取援助物资。", "查看同盟", () => open("alliance"));
    else claimCard("help", "同盟的支援", { food: 150000, wood: 100000 });
  },
  scout() {
    heading("侦察", "野外行军");
    for (const id of ["observatory", "camp", "treasure", "outpost"]) {
      card(sites[id].name, sites[id].details, "查看", () => open(id));
    }
  },
  quest() {
    heading("任务", "首次野外讨伐", "成功击杀 1 级怪物。");
    if (!state.clearedCamp) card("讨伐进度 0/1", "蛮兵营有适合首次讨伐的目标。", "前往蛮兵营", () => open("camp"));
    else claimCard("quest", "讨伐进度 1/1", { gems: 250, food: 500000 });
  },
  chat() {
    heading("聊天记录", "野外频道");
    card("Ranran", "？");
    card("Ranran", "我慢慢玩哈哈哈");
  },
  heroes() {
    heading("英雄", "等级 " + state.level, "升级英雄可以挑战更高等级的野外目标。");
    card("训练英雄", "消耗粮食 500,000 和矿石 20。", "提升等级", upgrade,
      state.food < 500000 || state.ore < 20);
  },
  bag() {
    heading("物资", "背包");
    card("领主补给 × " + state.packs, "每份包含粮食、木材和矿石。", "打开补给", openPack, !state.packs);
  },
  mail() {
    heading("邮件", state.mailRead ? "已读邮件" : "未读邮件");
    card("峡谷远征指令", "先前往蛮兵营完成首次野外讨伐，再到任务面板领取奖励。",
      state.mailRead ? "已读" : "标为已读", () => {
        state.mailRead = true;
        update("邮件已读");
      }, state.mailRead);
  },
  alliance() {
    heading("同盟", state.alliance ? "峡谷守望" : "寻找同盟");
    if (!state.alliance) {
      card("峡谷守望", "加入后解锁木材捐献和援助物资。", "加入同盟", () => {
        state.alliance = true;
        update("已加入峡谷守望");
      });
      return;
    }
    card("木材捐献", "已捐献 " + exact.format(state.donated) + " 木材。", "捐献 50,000 木材", () => {
      state.wood -= 50000;
      state.donated += 50000;
      update("捐献成功");
    }, state.wood < 50000);
    card("援助物资", "领取一次同盟补给。", "查看援助", () => open("help"));
  },
};

renderHud();
renderTimers();
window.setInterval(renderTimers, 1000);
