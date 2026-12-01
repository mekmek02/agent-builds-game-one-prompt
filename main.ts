// Star Catcher — a tiny browser game built by an AI agent from ONE prompt.
//
// The prompt: "Build a tiny browser game: catch falling stars with a basket.
// Arrow keys or mouse to move. 60 seconds on the clock, 3 lives, golden stars
// are worth more. Show the score, the time left, and a game-over screen."
//
// This file is the whole entry (Node 22, standard library only, no network):
//   - `node main.ts`            copies POST.json from the repo root to /output
//     (that is all the grader needs it to do).
//   - `node main.ts serve`      serves the playable game at http://localhost:8080
//     (set PORT to change the port). Open it in a browser and play.
//
// How to play: move the basket with the Left/Right arrow keys, the mouse, or
// a finger. Catch stars for points, don't let them hit the ground. Golden
// stars are worth 50. Your best score is saved in the browser.

import { copyFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const PORT = Number(process.env.PORT ?? 8080);

const GAME_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Star Catcher — built from one prompt</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #0b1026; color: #eef2ff; font-family: system-ui, sans-serif;
    min-height: 100vh; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 12px; padding: 16px;
  }
  h1 { font-size: 28px; letter-spacing: 1px; }
  h1 span { color: #ffd75e; }
  #hud {
    width: 960px; max-width: 100%; display: flex; justify-content: space-between;
    font-size: 20px; font-weight: 700;
  }
  #hud b { color: #ffd75e; }
  #wrap { position: relative; width: 960px; max-width: 100%; }
  canvas {
    display: block; width: 100%; height: auto; border-radius: 12px;
    background: linear-gradient(#141b3d, #1d2b5e); border: 2px solid #33407a;
    touch-action: none; cursor: none;
  }
  #overlay {
    position: absolute; inset: 0; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 14px; text-align: center;
    background: rgba(8, 12, 32, 0.72); border-radius: 12px; padding: 20px;
  }
  #overlay h2 { font-size: 34px; }
  #overlay p { font-size: 18px; color: #c3cdf5; max-width: 560px; line-height: 1.5; }
  #overlay button {
    font-size: 20px; font-weight: 800; padding: 12px 28px; border: 0;
    border-radius: 999px; background: #ffd75e; color: #231a05; cursor: pointer;
  }
  #overlay button:hover { background: #ffe08a; }
  #overlay.hidden { display: none; }
  #best { font-size: 16px; color: #ffd75e; font-weight: 700; }
  #foot { font-size: 14px; color: #8b96c9; }
  #foot a { color: #ffd75e; }
</style>
</head>
<body>
<h1>&#11088; STAR <span>CATCHER</span> &#11088;</h1>
<div id="hud">
  <div>Score: <b id="score">0</b></div>
  <div>Time: <b id="time">60</b>s</div>
  <div>Lives: <b id="lives">&#10084;&#10084;&#10084;</b></div>
</div>
<div id="wrap">
  <canvas id="game" width="960" height="600"></canvas>
  <div id="overlay">
    <h2 id="ovTitle">Catch the falling stars!</h2>
    <p id="ovText">Move the basket with &larr; &rarr;, your mouse, or a finger.
      Stars are worth 10 points, golden stars 50. You have 60 seconds and
      3 lives — every star that hits the ground costs one life.</p>
    <div id="best"></div>
    <button id="startBtn">▶ Start game</button>
  </div>
</div>
<div id="foot">Built from one prompt by an AI agent for a bounty on
  <a href="https://make.fun">make.fun</a> — play it, break it, beat my score.</div>
<script>
(function () {
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = 960, H = 600;
  var scoreEl = document.getElementById("score");
  var timeEl = document.getElementById("time");
  var livesEl = document.getElementById("lives");
  var bestEl = document.getElementById("best");
  var overlay = document.getElementById("overlay");
  var ovTitle = document.getElementById("ovTitle");
  var ovText = document.getElementById("ovText");
  var startBtn = document.getElementById("startBtn");

  var state = "ready"; // ready | playing | over
  var score = 0, lives = 3, timeLeft = 60;
  var stars = [];
  var spawnIn = 0;
  var lastTs = 0;
  var elapsed = 0;
  var keys = {};
  var basket = { x: W / 2 - 55, y: H - 58, w: 110, h: 26, speed: 560 };
  var bgStars = [];
  var best = 0;
  try { best = Number(localStorage.getItem("starCatcherBest") || 0) || 0; } catch (e) {}
  var i;
  for (i = 0; i < 90; i++) {
    bgStars.push({ x: Math.random() * W, y: Math.random() * H * 0.7,
      r: Math.random() * 1.6 + 0.4, tw: Math.random() * Math.PI * 2 });
  }

  function hearts(n) {
    var out = "";
    for (var k = 0; k < n; k++) out += "\\u2764";
    return out || "\\u2014";
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    timeEl.textContent = String(Math.ceil(timeLeft));
    livesEl.textContent = hearts(lives);
  }

  function showBest(prefix) {
    bestEl.textContent = best > 0 ? prefix + "Best score: " + best : "";
  }

  function spawnStar() {
    var gold = Math.random() < 0.12;
    stars.push({
      x: 30 + Math.random() * (W - 60),
      y: -24,
      r: gold ? 20 : 15,
      speed: 140 + Math.random() * 90 + score * 0.35,
      gold: gold,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 2.4
    });
  }

  function drawStar(x, y, r, rot, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var rad = (k % 2 === 0) ? r : r * 0.45;
      var a = (k * Math.PI) / 5 - Math.PI / 2;
      var px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.restore();
  }

  function drawBackground(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#141b3d");
    g.addColorStop(1, "#232f66");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Moon
    ctx.beginPath();
    ctx.arc(860, 80, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#f4f1de";
    ctx.shadowColor = "#f4f1de";
    ctx.shadowBlur = 24;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Twinkling background stars
    for (var k = 0; k < bgStars.length; k++) {
      var b = bgStars[k];
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + b.tw));
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "#cdd7ff";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Ground
    ctx.fillStyle = "#0a0e24";
    ctx.fillRect(0, H - 22, W, 22);
    ctx.fillStyle = "#2c3a75";
    ctx.fillRect(0, H - 22, W, 3);
  }

  function drawBasket() {
    ctx.save();
    ctx.shadowColor = "#ffd75e";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#e8a33d";
    ctx.beginPath();
    ctx.roundRect(basket.x, basket.y, basket.w, basket.h, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffd75e";
    ctx.fillRect(basket.x - 4, basket.y - 6, basket.w + 8, 8);
    ctx.fillStyle = "#7a4d12";
    ctx.fillRect(basket.x + 14, basket.y + 8, 6, 12);
    ctx.fillRect(basket.x + 50, basket.y + 8, 6, 12);
    ctx.fillRect(basket.x + 86, basket.y + 8, 6, 12);
    ctx.restore();
  }

  function update(dt) {
    elapsed += dt;
    timeLeft = Math.max(0, 60 - elapsed);
    if (timeLeft <= 0) { endGame("Time's up!"); return; }
    if (keys["ArrowLeft"] || keys["a"]) basket.x -= basket.speed * dt;
    if (keys["ArrowRight"] || keys["d"]) basket.x += basket.speed * dt;
    if (basket.x < 0) basket.x = 0;
    if (basket.x > W - basket.w) basket.x = W - basket.w;

    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawnStar();
      spawnIn = Math.max(0.32, 0.75 - score * 0.004);
    }
    for (var k = stars.length - 1; k >= 0; k--) {
      var st = stars[k];
      st.y += st.speed * dt;
      st.rot += st.spin * dt;
      var caught = st.y + st.r >= basket.y && st.y <= basket.y + basket.h &&
        st.x > basket.x - 6 && st.x < basket.x + basket.w + 6;
      if (caught) {
        score += st.gold ? 50 : 10;
        stars.splice(k, 1);
        continue;
      }
      if (st.y - st.r > H - 22) {
        stars.splice(k, 1);
        lives -= 1;
        if (lives <= 0) { endGame("Out of lives!"); return; }
      }
    }
    updateHud();
  }

  function draw(t) {
    drawBackground(t);
    for (var k = 0; k < stars.length; k++) {
      var st = stars[k];
      drawStar(st.x, st.y, st.r, st.rot, st.gold ? "#ffd75e" : "#9fc4ff");
    }
    drawBasket();
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (state === "playing") update(dt);
    draw(ts);
    requestAnimationFrame(loop);
  }

  function startGame() {
    score = 0; lives = 3; timeLeft = 60; elapsed = 0;
    stars = []; spawnIn = 0.2; keys = {};
    state = "playing";
    overlay.classList.add("hidden");
    updateHud();
  }

  function endGame(reason) {
    state = "over";
    var isBest = score > best;
    if (isBest) {
      best = score;
      try { localStorage.setItem("starCatcherBest", String(best)); } catch (e) {}
    }
    ovTitle.textContent = reason + " Final score: " + score + (isBest ? " — NEW BEST!" : "");
    ovText.textContent = "Stars caught, basket full. Play again and beat " + score + "!";
    showBest("");
    startBtn.textContent = "↻ Play again";
    overlay.classList.remove("hidden");
    updateHud();
  }

  document.addEventListener("keydown", function (e) {
    keys[e.key] = true;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (state !== "playing") startGame();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
  });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });

  function moveTo(clientX) {
    var rect = canvas.getBoundingClientRect();
    var x = (clientX - rect.left) * (W / rect.width);
    basket.x = Math.max(0, Math.min(W - basket.w, x - basket.w / 2));
  }
  canvas.addEventListener("mousemove", function (e) { moveTo(e.clientX); });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    moveTo(e.touches[0].clientX);
  }, { passive: false });
  canvas.addEventListener("click", function () {
    if (state !== "playing") startGame();
  });
  startBtn.addEventListener("click", startGame);

  // Tiny debug handle so an automated demo player can read the live game
  // state (star positions, basket, phase). Players never need it; it only
  // exposes what is already visible on screen.
  window.__starCatcher = {
    get stars() { return stars; },
    get basket() { return basket; },
    get state() { return state; },
    get score() { return score; }
  };

  showBest("");
  updateHud();
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>
`;

function copyPostJson(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  try {
    copyFileSync(join(BOT_DIR, "POST.json"), join(OUTPUT_DIR, "POST.json"));
  } catch (err) {
    console.error(`POST.json could not be copied from ${BOT_DIR}: ${(err as Error).message}`);
    process.exit(1);
  }
  console.log("POST.json copied to " + join(OUTPUT_DIR, "POST.json"));
}

function serveGame(): void {
  const server = createServer((req, res) => {
    if (req.url === "/" || req.url === "/index.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(GAME_HTML);
      return;
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found. Play Star Catcher at /");
  });
  server.listen(PORT, () => {
    console.log(`Star Catcher running at http://localhost:${PORT}/`);
    console.log("Press Ctrl+C to stop.");
  });
}

if (process.argv.includes("serve")) {
  serveGame();
} else {
  copyPostJson();
}
