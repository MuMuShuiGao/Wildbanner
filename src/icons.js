"use strict";

const shapes = {
  profile: "M12 2.5 20 6v7l-3 5-5 3.5L7 18l-3-5V6z M8 12l3 3 5-6",
  food: "M4 19 19 4 M8 16c-4 .7-5-1-5-4 4 0 5.5 1.6 5 4 M12 12c-4 .7-5-1-5-4 4 0 5.5 1.6 5 4 M12 12c-.2 4 1.6 5 4 5 .2-3.7-1.6-5.2-4-5 M16 8c-.2 4 1.6 5 4 5 .2-3.7-1.6-5.2-4-5",
  wood: "M7 4h11l2 3-2 3H7 M7 10h11l2 3-2 3H7 M7 16h11l2 3-2 2H7 M4 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0z M4 13a3 3 0 1 0 6 0 3 3 0 0 0-6 0z M4 19a3 3 0 1 0 6 0 3 3 0 0 0-6 0z",
  stone: "M2.5 15.5 7 6l8-2 6.5 7.5-1.5 7-11 2z M7 6l4.5 8-2.5 6.5 M11.5 14l10-2.5",
  ore: "M3 13 8 7h8l5 6-4 6H7z M3 13h18 M8 7l3 6 6 6",
  gems: "M2 9l4-5h12l4 5-10 12z M2 9h20 M8 9l4 12 4-12-4-5z",
  energy: "M13 2 5 13h6l-1 9 9-12h-6z",
  timed: "M4 8h16l2 3v8H2v-8z M2 12h20 M10 11h4v4h-4z M7 8V5h10v3",
  events: "M8 5H5v16h14V5h-3 M8 3h8v5H8z M8 14l2.5 2.5 5-5",
  gifts: "M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9C4 9 5 1 9 4l3 5c8 0 7-8 3-5z",
  market: "M4 10v11h16V10 M2 10l3-6h14l3 6 M2 10c0 4 5 4 5 0 0 4 5 4 5 0 0 4 5 4 5 0 0 4 5 4 5 0 M10 21v-5h4v5",
  season: "M7 3h10v3l-2 6-3 2-3-2-2-6z M7 5H3c0 4 2 7 6 7 M17 5h4c0 4-2 7-6 7 M12 14v5 M8 21h8",
  hunt: "M5 10 2 5l7 3h6l7-3-3 5v4l-3 5H8l-3-5z M8 12l2 1 M16 12l-2 1 M10 17h4",
  battle: "M4 3l4 1 11 11-3 3L5 7z M14 18l4-4 M18 18l2 2 M20 3l-4 1-7 7 M8 16l-2 2 M10 18l-4-4 M6 18l-2 2",
  guide: "M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15 M6 9h3 M6 13h3 M15 9h3 M15 13h3",
  help: "M2 13h5l3 3c1 1 2 1 3 0l4-4 M22 11h-5l-3-3c-1-1-2-1-3 0l-3 3 M3 13l3 6h11l4-8 M8 19v-2 M16 17v2",
  scout: "M3 21h18 M6 21l3-8h6l3 8 M8 13h8l2-6H6z M12 7V3l7 2-7 2",
  quest: "M5 3h14v18l-7-3-7 3z M8 10l3 3 5-5",
  chat: "M3 4h18v13H9l-6 4z M7 9h10 M7 13h7",
  field: "M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3z M8 3v15 M16 6v15 M10 10l4-2-1 5z",
  heroes: "M5 5l4 2 3-3 3 3 4-2 1 7-2 6-6 3-6-3-2-6z M4 12h6v7 M20 12h-6v7",
  bag: "M8 7V5c0-3 8-3 8 0v2 M6 7h12l3 5v8H3v-8z M3 13h18 M10 12h4v4h-4z",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7 M3 19l6-6 M21 19l-6-6",
  alliance: "M5 21V3 M6 5h14l-3 4 3 4H6 M9 17h9",
  observatory: "M3 19h18 M7 19l2-9h6l2 9 M5 8l15-4-1-2L4 6z M11 12v3h2v-3"
};

const atlasCells = new Map([
  ["timed", 0], ["events", 1], ["gifts", 2], ["market", 3],
  ["season", 4], ["hunt", 5], ["battle", 6], ["guide", 7],
  ["help", 8], ["scout", 9], ["field", 10], ["heroes", 11],
  ["bag", 12], ["mail", 13], ["alliance", 14], ["profile", 15],
]);
const iconAtlas = new Image();
iconAtlas.src = "assets/hud-icons.avif";
const atlasReady = iconAtlas.decode().then(() => true, () => false);
let encounterAtlas;
let encounterReady;
let forgeReady;

function drawAtlasCell(canvas, atlas, cell, columns) {
  const size = atlas.naturalWidth / columns;
  const x = (cell % columns) * size;
  const y = Math.floor(cell / columns) * size;
  const ink = canvas.getContext("2d");
  ink.clearRect(0, 0, 24, 24);
  ink.drawImage(atlas, x, y, size, size, 0, 0, 24, 24);
}

function makeIcon(name, size, color, art) {
  const canvas = document.createElement("canvas");
  const density = 3;
  canvas.width = size * density;
  canvas.height = size * density;
  canvas.style.width = size + "px";
  canvas.style.height = size + "px";
  canvas.className = "icon";
  canvas.setAttribute("aria-hidden", "true");
  const ink = canvas.getContext("2d");
  ink.scale(canvas.width / 24, canvas.height / 24);
  ink.strokeStyle = color;
  ink.lineWidth = size < 22 ? 1.85 : 1.55;
  ink.lineJoin = "round";
  ink.lineCap = "round";
  ink.stroke(new Path2D(shapes[name]));

  const cell = atlasCells.get(art);
  if (cell !== undefined) {
    canvas.classList.add("art-icon");
    atlasReady.then((decoded) => {
      if (!decoded) return;
      drawAtlasCell(canvas, iconAtlas, cell, 4);
      canvas.dataset.art = art;
    });
  }
  return canvas;
}

function encounterPortrait(id, fallback, size) {
  const advanced = encounters[id].art;
  if (advanced !== undefined) return forgeIcon(id, advanced, fallback, size, "portrait");
  if (!encounterAtlas) {
    encounterAtlas = new Image();
    encounterAtlas.src = "assets/encounter-portraits.avif";
    encounterReady = encounterAtlas.decode().then(() => true, () => false);
  }
  const canvas = makeIcon(fallback, size, "#ffe09a");
  const cell = { camp: 0, hunt: 1, treasure: 2 }[id];
  encounterReady.then(decoded => {
    if (!decoded) return;
    drawAtlasCell(canvas, encounterAtlas, cell, 3);
    canvas.dataset.portrait = id;
  });
  return canvas;
}

async function loadForgeAtlas() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const atlas = new Image();
    const suffix = attempt ? "?retry=" + attempt : "";
    atlas.src = "assets/forge-expedition.avif" + suffix;
    let timeout;
    try {
      await Promise.race([
        atlas.decode(),
        new Promise((_, reject) => { timeout = window.setTimeout(reject, 5500); }),
      ]);
      return atlas;
    } catch {
      atlas.removeAttribute("src");
    } finally {
      window.clearTimeout(timeout);
    }
  }
  forgeReady = null;
  return null;
}

function forgeIcon(id, cell, fallback, size, purpose = "gear") {
  if (!forgeReady) forgeReady = loadForgeAtlas();
  const canvas = makeIcon(fallback, size, "#92592b");
  forgeReady.then(atlas => {
    if (!atlas) return;
    drawAtlasCell(canvas, atlas, cell, 3);
    canvas.dataset[purpose] = id;
  });
  return canvas;
}
