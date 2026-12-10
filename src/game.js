"use strict";

const SAVE_KEY = "wildbanner.v1";
const { width, height, panX, panY } = WORLD;
const camera = { x: 0, y: 0 };
const frame = document.querySelector("#frame");
const game = document.querySelector("#game");
const world = document.querySelector("#world");
const mapControl = document.querySelector("#map-control");
const mapButtons = document.querySelector("#map-hotspots");
const hudButtons = document.querySelector("#hud-hotspots");
const panel = document.querySelector("#panel");
const panelContent = document.querySelector("#panel-content");
const backPanel = document.querySelector("#back-panel");
const toast = document.querySelector("#toast");
const hudControls = new Map();

let state = load();
let scale = 1;
let activePanel;
const panelHistory = [];
let lastTrigger;
let drag;
let toastTimer;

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
    if (saved.energy < 35 && (!saved.energyAt || saved.energyAt > Date.now())) saved.energyAt = Date.now();
    saved.battle = restoreBattle(raw.battle);
    for (const id of Object.keys(encounters)) {
      const record = raw.records?.[id];
      if (Number.isInteger(record) && record >= 1 && record <= 3) saved.records[id] = record;
    }
    if (raw.bounty?.day === dayKey()) {
      saved.bounty.day = raw.bounty.day;
      saved.bounty.claimed = Number.isInteger(raw.bounty.claimed) ? raw.bounty.claimed & 7 : 0;
      for (const id of Object.keys(encounters)) {
        if (raw.bounty.wins?.[id] === true) saved.bounty.wins[id] = true;
      }
    }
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

function caption(text, className) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  span.setAttribute("aria-hidden", "true");
  return span;
}

function addHudControl(id, name, style, rect, icon, color) {
  const handler = id === "field" ? () => moveCamera(0, 0) : open;
  const button = hotspot(hudButtons, id, name, rect, handler);
  button.classList.add(...style.split(" "));
  if (icon) {
    const art = id === "quest" ? "events" : id;
    const size = button.matches(".resource, .energy") ? 19
      : button.matches(".profile, .nav") ? 47 : button.matches(".rail") ? 44 : 25;
    button.append(makeIcon(icon, size, color, art));
  }
  const content = document.createElement("span");
  content.className = "hud-content";
  content.append(caption(name, "hud-label"));
  const value = caption("", "hud-number");
  value.hidden = true;
  content.append(value);
  button.append(content);
  hudControls.set(id, { button, value });
}

for (const [id, site] of Object.entries(sites)) {
  if (!site.rect) continue;
  const button = hotspot(mapButtons, id, site.name, site.rect, open);
  button.classList.add("site");
  const badge = caption(site.name, "site-sign");
  badge.prepend(makeIcon(site.icon, 16, "#ffe09d"));
  button.append(badge);
}

for (const [id, name, style, ...rect] of hud) {
  const icon = id === "power" ? "battle" : id === "vip" ? null : id;
  const color = style.includes("nav") ? "#e6f4ff" : id === "energy" ? "#bff296" : "#ffe09a";
  addHudControl(id, name, style, rect, icon, color);
}

for (const [id, { name, button, color }] of Object.entries(resources)) {
  addHudControl(id, name, "resource", button, id, color);
}

function resize() {
  scale = Math.min(window.innerWidth / width, window.innerHeight / height);
  frame.style.width = width * scale + "px";
  frame.style.height = height * scale + "px";
  game.style.setProperty("--scale", scale);
}
window.addEventListener("resize", resize);
resize();

function moveCamera(x, y) {
  camera.x = Math.round(Math.max(-panX, Math.min(panX, x)));
  camera.y = Math.round(Math.max(-panY, Math.min(panY, y)));
  world.style.transform = "translate(" + camera.x + "px, " + camera.y + "px)";
}

mapControl.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  drag = { id: event.pointerId, originX: event.clientX, originY: event.clientY, ...camera };
  mapControl.setPointerCapture(event.pointerId);
  mapControl.dataset.dragging = "";
});
window.addEventListener("pointermove", (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  moveCamera(drag.x + (event.clientX - drag.originX) / scale, drag.y + (event.clientY - drag.originY) / scale);
});

function endDrag(event) {
  if (!drag || (event.type !== "blur" && event.pointerId !== drag.id)) return;
  drag = null;
  delete mapControl.dataset.dragging;
}

window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
window.addEventListener("blur", endDrag);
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

function setHudValue(id, text) {
  const { value } = hudControls.get(id);
  if (value.textContent === text && !value.hidden) return;
  value.textContent = text;
  value.hidden = false;
}

function power() {
  return 7443862 + 18500 * (state.level - initial.level) + 140 * state.wins;
}

function regenerate(now = Date.now()) {
  if (state.energy >= 35) return false;
  const elapsed = Math.max(0, now - state.energyAt);
  const recovered = Math.floor(elapsed / STAMINA_INTERVAL);
  if (!recovered) return false;
  state.energy = Math.min(35, state.energy + recovered);
  state.energyAt = state.energy === 35 ? 0 : state.energyAt + recovered * STAMINA_INTERVAL;
  return true;
}

function dailyBounty() {
  const today = dayKey();
  if (state.bounty.day !== today) state.bounty = { day: today, wins: {}, claimed: 0 };
  return state.bounty;
}

function renderHud() {
  for (const [id, { name }] of Object.entries(resources)) {
    const exactAmount = exact.format(state[id]);
    const tooltip = name + " " + exactAmount;
    const { button } = hudControls.get(id);
    button.setAttribute("aria-label", tooltip);
    button.title = tooltip;
    setHudValue(id, id === "gems" ? exactAmount : compact(state[id]));
  }

  setHudValue("energy", state.energy + "/35");
  setHudValue("profile", "Lv. " + state.level);
  setHudValue("power", exact.format(power()));
  setHudValue("bag", String(state.packs));
  setHudValue("chat", "Ranran：我慢慢玩哈哈哈");
  const bounty = dailyBounty();
  const earned = Object.keys(bounty.wins).length;
  const available = bounties.some(({ count }, index) => earned >= count && !(bounty.claimed & (1 << index)));
  setHudValue("quest", available ? "每日悬赏 · 有奖励待领取" : state.claimed.quest
    ? "今日远征 · " + earned + "/3 据点"
    : "首次讨伐 · " + Number(state.clearedCamp) + "/1");
  hudControls.get("quest").button.classList.toggle("reward-ready", available || (state.clearedCamp && !state.claimed.quest));
  hudControls.get("mail").button.classList.toggle("unread", !state.mailRead);
  hudControls.get("gifts").button.classList.toggle("has-reward", !state.claimed.gift);
  hudControls.get("help").button.classList.toggle("has-reward", state.alliance && !state.claimed.help);
}

function secondsLeft(key) {
  const elapsed = state.startedAt ? Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000)) : 0;
  return Math.max(0, clocks[key] - elapsed);
}

function formatTime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  const clock = [hours, minutes, seconds % 60].map(part => String(part).padStart(2, "0")).join(":");
  return days ? days + "d " + clock : clock;
}

function renderTimers() {
  const newDay = state.bounty.day !== dayKey();
  const recovered = regenerate();
  if (newDay || recovered) {
    renderHud();
    save();
    const refreshEnergy = recovered && (activePanel === "energy" || activePanel === "market" || Object.hasOwn(encounters, activePanel));
    if (panel.open && (refreshEnergy || (newDay && (activePanel === "quest" || activePanel === "bounty")))) renderPanel();
  }
  for (const key of Object.keys(clocks)) setHudValue(key, formatTime(secondsLeft(key)));
  hudControls.get("timed").button.classList.toggle("has-reward", !state.claimed.timed && secondsLeft("timed") > 0);
  hudControls.get("season").button.classList.toggle("has-reward", state.wins >= 3 && !state.claimed.season && secondsLeft("season") > 0);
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
  if (panel.open && activePanel === id) return;
  if (panel.open) panelHistory.push(activePanel);
  if (!panel.open) {
    panelHistory.length = 0;
    lastTrigger = trigger;
    mapControl.inert = true;
    mapButtons.inert = true;
    hudButtons.inert = true;
    panel.show();
  }
  navigatePanel(id, panelHistory.length ? "forward" : "");
}

function navigatePanel(id, direction) {
  activePanel = id;
  renderPanel();
  panel.scrollTop = 0;
  backPanel.hidden = panelHistory.length === 0;
  if (direction && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const animation of panelContent.getAnimations()) animation.cancel();
    panelContent.animate([{ opacity: .45, transform: "translateX(" + (direction === "back" ? -14 : 14) + "px)" },
      { opacity: 1, transform: "translateX(0)" }], { duration: 210, easing: "ease-out" });
  }
  document.querySelector("#close-panel").focus();
}

backPanel.addEventListener("click", () => {
  if (panelHistory.length) navigatePanel(panelHistory.pop(), "back");
});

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
    const stops = [...panel.querySelectorAll("button:not(:disabled):not([hidden])")];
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
  save();
  renderHud();
  if (panel.open) {
    renderPanel();
    document.querySelector("#close-panel").focus();
  }
  renderTimers();
  if (message) announce(message);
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
  return Object.entries(reward).map(([id, amount]) => (resources[id]?.name ?? "领主补给") + " +" + exact.format(amount)).join(" · ");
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

function startBattle(id) {
  if (state.battle && !state.battle.result) {
    open("encounter");
    return;
  }
  regenerate();
  if (state.energy < sites[id].cost) return;
  if (state.energy === 35) state.energyAt = Date.now();
  state.energy -= sites[id].cost;
  state.battle = makeBattle(id, state.level);
  update();
  open("encounter");
}

function actInBattle(action) {
  const battle = state.battle;
  const priorHealth = battle?.hp;
  const priorEnemyHealth = battle?.enemyHp;
  if (!battle || !playRound(battle, action)) return;
  if (battle.result === "won") {
    const { id } = battle;
    const previous = state.records[id] || 0;
    battle.first = previous === 0;
    battle.mastery = battle.stars === 3 && previous < 3;
    state.records[id] = Math.max(previous, battle.stars);
    state.wins += 1;
    if (id === "camp") state.clearedCamp = true;
    dailyBounty().wins[id] = true;
    const rewards = [sites[id].reward];
    if (battle.first) rewards.push(encounters[id].first);
    if (battle.mastery) rewards.push(encounters[id].mastery);
    for (const reward of rewards) {
      for (const [key, amount] of Object.entries(reward)) battle.reward[key] = (battle.reward[key] || 0) + amount;
    }
    give(battle.reward);
  }
  update();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const [side, damaged] of [["ally", battle.hp < priorHealth], ["enemy", battle.enemyHp < priorEnemyHealth]]) {
      if (damaged) panelContent.querySelector(".fighter." + side)?.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-4px)", filter: "brightness(1.22)" },
          { transform: "translateX(3px)" }, { transform: "translateX(0)" }],
        { duration: 190, easing: "ease-out" });
    }
  }
  const next = panelContent.querySelector('[data-tactic="' + action + '"]:not(:disabled), .battle-result .action');
  (next ?? panelContent.querySelector("[data-tactic]"))?.focus({ preventScroll: true });
}

function fighter(name, portrait, hp, max, side) {
  const node = document.createElement("section");
  node.className = "fighter " + side;
  const title = document.createElement("h2");
  title.textContent = name;
  const health = document.createElement("progress");
  health.value = hp;
  health.max = max;
  health.setAttribute("aria-label", name + "生命");
  const number = document.createElement("strong");
  number.textContent = hp + " / " + max;
  node.append(portrait, title, health, number);
  return node;
}

function renderEncounter() {
  const battle = state.battle;
  if (!battle) {
    screens.battle();
    return;
  }
  const { id } = battle;
  const enemy = encounters[id];
  heading(sites[id].name, battle.result ? "远征结算" : "迎战" + enemy.name);
  const scene = document.createElement("div");
  scene.className = "battle-scene";
  scene.append(fighter("出战英雄", makeIcon("profile", 78, "#ffe09a", "profile"), battle.hp, battle.maxHp, "ally"),
    fighter(enemy.name, encounterPortrait(id, enemy.icon, 78), battle.enemyHp, enemy.hp, "enemy"));
  panelContent.append(scene);
  if (battle.result) {
    const won = battle.result === "won";
    const title = won ? "讨伐胜利　" + "★".repeat(battle.stars) + "☆".repeat(3 - battle.stars)
      : battle.result === "withdrawn" ? "已撤退" : "讨伐失败";
    card(title, won ? "已入账 · " + rewardText(battle.reward)
      : "本次体力已消耗。可先训练英雄，或调整架盾与破阵的时机。",
    "返回据点", () => {
      panelHistory.length = 0;
      navigatePanel(id, "back");
    });
    panelContent.lastElementChild.classList.add("battle-result");
    if (won) panelContent.lastElementChild.classList.add("victory");
    if (won && battle.first) card("据点首胜", rewardText(enemy.first));
    if (won && battle.mastery) card("三星精通", rewardText(enemy.mastery));
    return;
  }

  const [intent, amount] = enemyMove(battle);
  const intentText = { attack: "挥击 · " + amount + " 伤害", charge: "蓄力重击 · " + amount + " 伤害，可用破阵打断",
    guard: "防守 · 抵消 " + amount + " 点突击伤害" };
  const status = document.createElement("p");
  status.className = "battle-intent " + intent;
  status.textContent = "第 " + battle.turn + " / " + MAX_ROUNDS + " 回合　" + intentText[intent];
  const focus = document.createElement("p");
  focus.className = "battle-focus";
  focus.textContent = "斗志　" + "◆".repeat(battle.focus) + "◇".repeat(3 - battle.focus);
  const actions = document.createElement("div");
  actions.className = "battle-actions";
  for (const [key, tactic] of Object.entries(tactics)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "action";
    button.dataset.tactic = key;
    button.disabled = key === "break" && battle.focus < 2;
    button.append(makeIcon(tactic.icon, 32, "#724520", tactic.icon === "battle" ? "battle" : undefined),
      document.createTextNode(tactic.name));
    const effect = document.createElement("small");
    effect.textContent = key === "break" ? "消耗 2 斗志" : key === "brace" ? "抵挡大部分伤害" : "恢复 1 斗志";
    button.append(effect);
    button.setAttribute("aria-label", tactic.name + "。" + tactic.hint);
    button.title = tactic.hint;
    button.addEventListener("click", () => actInBattle(key));
    actions.append(button);
  }
  const hint = document.createElement("p");
  hint.className = "round-feedback";
  hint.setAttribute("role", "status");
  hint.textContent = battle.log[0] || "突击与架盾积攒斗志，破阵穿甲并打断蓄力。";
  const withdraw = document.createElement("button");
  withdraw.className = "battle-withdraw";
  withdraw.type = "button";
  withdraw.textContent = "撤退";
  withdraw.addEventListener("click", () => open("withdraw"));
  panelContent.append(status, focus, actions, hint, withdraw);
}

function renderSite(id) {
  const target = sites[id];
  heading("野外据点", target.name, target.details);
  if (!target.cost) {
    claimCard(id, "据点奖励", target.reward);
    return;
  }
  const enemy = encounters[id];
  const ongoing = state.battle && !state.battle.result;
  card(enemy.name + " · 推荐等级 " + target.difficulty,
    "消耗 " + target.cost + " 体力 · 当前 " + state.energy + "/35 · 战利品 " + rewardText(target.reward),
    ongoing ? "继续未完战斗" : state.energy < target.cost ? "体力不足" : "派遣英雄",
    () => startBattle(id), !ongoing && state.energy < target.cost);
  const best = state.records[id] || 0;
  card("据点战绩", best ? "最高 " + best + " 星 · 三星要求六回合内胜利并保留七成生命。"
    : "首胜 " + rewardText(enemy.first) + " · 三星精通 " + rewardText(enemy.mastery));
}

function restoreEnergy() {
  if (state.energy === 35 || state.gems < 60) return;
  state.gems -= 60;
  state.energy = Math.min(35, state.energy + 10);
  if (state.energy === 35) state.energyAt = 0;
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
  encounter: renderEncounter,
  withdraw() {
    heading("野外远征", "撤退确认");
    card("结束这场战斗", "已消耗的体力会计入本次出征。",
      "确认撤退", () => {
        if (!state.battle || state.battle.result) return;
        state.battle.result = "withdrawn";
        panelHistory.pop();
        update();
        navigatePanel("encounter", "back");
      });
    card("继续作战", "回到当前回合。", "回到战斗", () => backPanel.click());
  },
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
    card("自然回复", "每 6 分钟恢复 1 点，最多持有 35 点。");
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
    if (state.battle && !state.battle.result) {
      card("未完战斗", sites[state.battle.id].name + " · 第 " + state.battle.turn + " 回合", "继续战斗", () => open("encounter"));
    }
    for (const id of Object.keys(encounters)) {
      const target = sites[id];
      card(target.name, "推荐等级 " + target.difficulty + " · " + target.cost + " 体力" +
        (state.records[id] ? " · 最高 " + state.records[id] + " 星" : ""), "查看", () => open(id));
    }
  },
  guide() {
    heading("征战手册", "野外行动");
    card("探索", "拖动野外地图移动视野，选择标注的据点。点击「野外」可以回到初始视野。");
    card("交战", "先看敌方的招式预告。遇到重击，可以架盾抵挡，也可以消耗 2 点斗志破阵打断。");
    card("成长", "出战消耗体力。胜利自动结算战利品，首次胜利和首次三星额外奖励。到任务面板领取每日悬赏。");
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
    heading("远征", "任务");
    card("每日悬赏", "今日已击败 " + Object.keys(dailyBounty().wins).length + " / 3 个不同据点。",
      "查看悬赏", () => open("bounty"));
    if (!state.clearedCamp) card("讨伐进度 0/1", "蛮兵营有适合首次讨伐的目标。", "前往蛮兵营", () => open("camp"));
    else claimCard("quest", "讨伐进度 1/1", { gems: 250, food: 500000 });
  },
  bounty() {
    const today = dailyBounty();
    const wins = Object.keys(today.wins);
    heading("每日任务", "远征悬赏", "每天记录不同据点的胜利，本地时间零点刷新。");
    card("今日战绩 " + wins.length + "/3", wins.length ? wins.map(id => sites[id].name).join("、") : "从蛮兵营开始挑战。",
      "查看交战", () => open("battle"));
    bounties.forEach(({ count, reward }, index) => {
      const bit = 1 << index;
      const claimed = Boolean(today.claimed & bit);
      const ready = wins.length >= count;
      card("击败 " + count + " 个据点", rewardText(reward), claimed ? "已领取" : ready ? "领取悬赏" : "尚未达成", () => {
        const live = dailyBounty();
        if (live.day !== today.day || Object.keys(live.wins).length < count || (live.claimed & bit)) return;
        live.claimed |= bit;
        give(reward);
        update("悬赏已领取 · " + rewardText(reward));
      }, !ready || claimed);
    });
  },
  chat() {
    heading("聊天记录", "野外频道");
    card("Ranran", "？");
    card("Ranran", "我慢慢玩哈哈哈");
  },
  heroes() {
    const stats = makeBattle("camp", state.level);
    heading("英雄", "等级 " + state.level, "出战生命 " + stats.maxHp + " · 突击伤害 " + stats.attack);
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

regenerate();
renderHud();
renderTimers();
window.setInterval(renderTimers, 1000);
