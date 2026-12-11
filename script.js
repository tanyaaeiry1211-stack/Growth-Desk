"use strict";
const KEY = "growthDesk.v1";
const $ = (s, r = document) => r.querySelector(s);
const today = (d = new Date()) => d.toISOString().slice(0, 10);

const blank = () => ({ xp: 0, goals: [], mins: {}, checks: [], badges: [], theme: "light" });
let S = (() => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return blank(); } })();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("show"), 2200);
}
function addXP(n, why) {
  const before = stageOf(S.xp);
  S.xp = Math.max(0, S.xp + n); save(); render();
  if (n > 0) toast(`+${n} XP · ${why}`);
  if (stageOf(S.xp) > before) { confetti(); setTimeout(() => toast(`Level up! Your plant is now a ${STAGES[stageOf(S.xp)].name}`), 2300); }
}

/* ---------- Plant ---------- */
const STAGES = [
  { name: "Seed", at: 0 }, { name: "Sprout", at: 50 }, { name: "Sapling", at: 150 },
  { name: "Young tree", at: 300 }, { name: "Blooming tree", at: 500 }
];
const stageOf = xp => STAGES.reduce((a, s, i) => (xp >= s.at ? i : a), 0);
function drawPlant(level) {
  const h = [0, 40, 90, 140, 170][level];
  const top = 210 - h;
  let leaves = "";
  for (let i = 1; i <= level * 2; i++) {
    const y = 210 - (h / (level * 2 + 1)) * i, side = i % 2 ? 1 : -1, s = 10 + level * 4;
    leaves += `<ellipse cx="${150 + side * (s + 4)}" cy="${y}" rx="${s}" ry="${s / 2}" fill="var(--leaf)" transform="rotate(${side * -25} ${150 + side * (s + 4)} ${y})"/>`;
  }
  const crown = level >= 3 ? `<circle cx="150" cy="${top}" r="${level * 18}" fill="var(--leaf)" opacity=".9"/>` : "";
  const bloom = level === 4 ? [[120, top - 10], [170, top - 25], [150, top + 15], [185, top + 5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="var(--mark)"/>`).join("") : "";
  const seed = level === 0 ? `<ellipse cx="150" cy="204" rx="9" ry="6" fill="#8a5a32"/>` : "";
  $("#plant").innerHTML = `<svg viewBox="0 0 300 260"><ellipse cx="150" cy="232" rx="90" ry="22" fill="#8a5a32"/><ellipse cx="150" cy="226" rx="90" ry="18" fill="#a06a3c"/>${seed}
    ${h ? `<rect x="146" y="${top}" width="8" height="${h}" rx="4" fill="#6b4a2b"/>` : ""}${leaves}${crown}${bloom}</svg>`;
}

/* ---------- Goals ---------- */
let filter = "all";
function renderGoals() {
  const list = $("#goalList"); list.innerHTML = "";
  const items = S.goals.filter(g => filter === "all" || (filter === "done") === g.done);
  items.forEach(g => {
    const li = document.createElement("li");
    const late = g.due && !g.done && g.due < today();
    li.className = "goal" + (g.done ? " done" : "") + (late ? " late" : "");
    const cb = Object.assign(document.createElement("input"), { type: "checkbox", checked: g.done });
    cb.setAttribute("aria-label", "Mark done");
    cb.onchange = () => { g.done = cb.checked; save(); addXP(g.done ? 20 : -20, "Goal completed"); };
    const t = Object.assign(document.createElement("span"), { className: "t", textContent: g.text });
    const tag = Object.assign(document.createElement("span"), { className: "tag", textContent: g.cat });
    const due = g.due ? Object.assign(document.createElement("span"), { className: "tag due", textContent: (late ? "Overdue " : "Due ") + g.due.slice(5) }) : "";
    const del = Object.assign(document.createElement("button"), { textContent: "Delete" });
    del.setAttribute("aria-label", "Delete goal");
    del.onclick = () => { S.goals = S.goals.filter(x => x.id !== g.id); save(); render(); };
    li.append(cb, t, tag, ...(due ? [due] : []), del); list.append(li);
  });
  $("#goalEmpty").hidden = items.length > 0;
}
$("#goalForm").onsubmit = e => {
  e.preventDefault();
  const text = $("#goalInput").value.trim(); if (!text) return;
  S.goals.unshift({ id: Date.now(), text, cat: $("#goalCat").value, due: $("#goalDue").value, done: false });
  $("#goalInput").value = ""; $("#goalDue").value = ""; save(); render();
};
document.querySelectorAll(".filters .chip").forEach(b => b.onclick = () => {
  filter = b.dataset.f;
  document.querySelectorAll(".filters .chip").forEach(x => x.classList.toggle("on", x === b)); renderGoals();
});

/* ---------- Focus timer ---------- */
let mins = 25, left = 25 * 60, tick = null, isBreak = false;
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
function showTime() { $("#time").textContent = fmt(left); document.title = tick ? `${fmt(left)} · Growth Desk` : "Growth Desk – Student Growth Tracker"; }
function stop() { clearInterval(tick); tick = null; $("#startBtn").textContent = "Start"; showTime(); }
$("#startBtn").onclick = () => {
  if (tick) { stop(); return; }
  $("#startBtn").textContent = "Pause";
  tick = setInterval(() => {
    left--; showTime();
    if (left <= 0) {
      stop();
      if (!isBreak) {
        S.mins[today()] = (S.mins[today()] || 0) + mins; save(); addXP(mins, "Focus session done");
      } else toast("Break over. Ready for the next round?");
      left = mins * 60; showTime();
    }
  }, 1000);
};
$("#resetBtn").onclick = () => { stop(); left = mins * 60; showTime(); };
document.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
  mins = +b.dataset.m; isBreak = mins === 10; left = mins * 60; stop();
  document.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("on", x === b));
});

function drawChart() {
  const c = $("#chart"), g = c.getContext("2d"), css = getComputedStyle(document.documentElement);
  g.clearRect(0, 0, c.width, c.height);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
  const vals = days.map(d => S.mins[today(d)] || 0), max = Math.max(30, ...vals), w = c.width / 7;
  g.font = "14px system-ui"; g.textAlign = "center";
  vals.forEach((v, i) => {
    const bh = (v / max) * 140, x = i * w + 14;
    g.fillStyle = css.getPropertyValue("--leaf"); g.fillRect(x, 160 - bh, w - 28, bh);
    g.fillStyle = css.getPropertyValue("--muted");
    g.fillText(days[i].toLocaleDateString("en", { weekday: "short" }), x + (w - 28) / 2, 185);
    if (v) g.fillText(v, x + (w - 28) / 2, 154 - bh);
  });
}

/* ---------- Streak ---------- */
function streak() {
  let n = 0; const d = new Date();
  if (!S.checks.includes(today(d))) d.setDate(d.getDate() - 1);
  while (S.checks.includes(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
$("#checkBtn").onclick = () => {
  if (S.checks.includes(today())) return toast("Already checked in today. See you tomorrow!");
  S.checks.push(today()); save(); addXP(10, "Daily check-in");
};
function renderWeek() {
  const w = $("#week"); w.innerHTML = "";
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const el = document.createElement("div");
    el.textContent = d.toLocaleDateString("en", { weekday: "short" });
    if (S.checks.includes(today(d))) el.className = "on";
    w.append(el);
  }
  $("#checkBtn").disabled = S.checks.includes(today());
  $("#checkBtn").textContent = S.checks.includes(today()) ? "Checked in today" : "Check in for today";
}

/* ---------- Marks calculator ---------- */
function addSubject(name = "", got = "", max = 100) {
  const r = document.createElement("div"); r.className = "sub";
  r.innerHTML = `<input placeholder="Subject" value="${name}" aria-label="Subject"><input type="number" min="0" placeholder="Marks" value="${got}" aria-label="Marks obtained"><input type="number" min="1" placeholder="Out of" value="${max}" aria-label="Maximum marks"><button class="ghost" aria-label="Remove subject">✕</button>`;
  r.querySelector("button").onclick = () => r.remove();
  $("#subjects").append(r);
}
$("#addSub").onclick = () => addSubject();
$("#calcBtn").onclick = () => {
  let got = 0, max = 0;
  document.querySelectorAll(".sub").forEach(r => {
    const [, a, b] = r.querySelectorAll("input"); const x = +a.value, y = +b.value;
    if (a.value !== "" && y > 0) { got += x; max += y; }
  });
  $("#result").textContent = max ? `Overall: ${(got / max * 100).toFixed(1)}% (${got}/${max})` : "Enter marks for at least one subject.";
};

/* ---------- Theme, data ---------- */
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  $("#themeBtn").textContent = S.theme === "dark" ? "Light mode" : "Dark mode";
  drawChart();
}
$("#themeBtn").onclick = () => { S.theme = S.theme === "dark" ? "light" : "dark"; save(); applyTheme(); };
$("#exportBtn").onclick = () => {
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" })), download: "growth-desk-backup.json"
  });
  a.click(); URL.revokeObjectURL(a.href);
};
$("#resetAll").onclick = () => {
  if (confirm("Erase all goals, XP and streaks on this device? This cannot be undone.")) { S = blank(); save(); location.reload(); }
};

/* ---------- Render ---------- */
function render() {
  const lvl = stageOf(S.xp), next = STAGES[lvl + 1];
  const pct = next ? ((S.xp - STAGES[lvl].at) / (next.at - STAGES[lvl].at)) * 100 : 100;
  $("#xpfill").style.width = pct + "%";
  $("#xpText").textContent = `${S.xp} XP` + (next ? ` · ${next.at - S.xp} to ${next.name}` : "");
  $("#stageName").textContent = STAGES[lvl].name;
  drawPlant(lvl); renderGoals(); renderWeek(); drawChart();
  $("#sGoals").textContent = S.goals.filter(g => g.done).length;
  $("#sMins").textContent = Object.values(S.mins).reduce((a, b) => a + b, 0);
  $("#sStreak").textContent = streak();
  renderBadges();
}
/* ---------- Badges ---------- */
const BADGES = [
  ["🌱", "First goal", s => s.goals >= 1], ["✅", "5 goals done", s => s.goals >= 5],
  ["⏱️", "1 hour focused", s => s.mins >= 60], ["🧠", "5 hours focused", s => s.mins >= 300],
  ["🔥", "3-day streak", s => s.streak >= 3], ["🏆", "7-day streak", s => s.streak >= 7],
  ["🌳", "500 XP", s => s.xp >= 500]
];
function renderBadges() {
  const s = { goals: S.goals.filter(g => g.done).length, mins: Object.values(S.mins).reduce((a, b) => a + b, 0), streak: streak(), xp: S.xp };
  const grid = $("#badgeGrid"); grid.innerHTML = "";
  BADGES.forEach(([icon, name, test]) => {
    const ok = test(s);
    if (ok && !S.badges.includes(name)) { S.badges.push(name); save(); toast(`Badge unlocked: ${name}`); }
    const d = document.createElement("div"); d.className = "badge" + (ok ? " on" : "");
    d.innerHTML = `<b>${icon}</b><span>${name}</span>`; grid.append(d);
  });
}

/* ---------- Confetti ---------- */
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = $("#confetti"), g = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
  const cols = ["#ffd84d", "#2f9e63", "#4f6bff", "#ff7b7b"];
  const ps = [...Array(110)].map(() => ({ x: Math.random() * c.width, y: -20 - Math.random() * 200, vx: Math.random() * 4 - 2, vy: 2 + Math.random() * 4, s: 5 + Math.random() * 6, c: cols[Math.random() * 4 | 0] }));
  let f = 0;
  (function loop() {
    g.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s * .6); });
    if (++f < 150) requestAnimationFrame(loop); else g.clearRect(0, 0, c.width, c.height);
  })();
}

/* ---------- Quote, import, shortcuts, offline ---------- */
const QUOTES = ["Small steps every day add up to big results.", "You don't have to be perfect, just consistent.", "Learning never exhausts the mind.", "Start where you are. Use what you have.", "Discipline is choosing what you want most over what you want now.", "Mistakes are proof that you are trying.", "The expert in anything was once a beginner.", "Done is better than perfect."];
$("#quote").textContent = QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length];
$("#importBtn").onclick = () => $("#importFile").click();
$("#importFile").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => { S = { ...blank(), ...JSON.parse(t) }; save(); location.reload(); }).catch(() => toast("That file is not a valid backup."));
};
document.addEventListener("keydown", e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey) return;
  if (e.key === "n") { e.preventDefault(); $("#goalInput").focus(); $("#goals").scrollIntoView(); }
  if (e.key === "d") $("#themeBtn").click();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

addSubject("Subject 1"); addSubject("Subject 2");
applyTheme(); render(); showTime();
