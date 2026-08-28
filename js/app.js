/* Vital — app logic. All data lives in localStorage. */

(() => {
  "use strict";

  /* ================= storage ================= */

  const STORE_KEY = "vital-data-v1";

  const DEFAULT_VITAMINS = [
    { id: "vd", name: "Vitamin D3", emoji: "☀️" },
    { id: "vc", name: "Vitamin C", emoji: "🍊" },
    { id: "b12", name: "Vitamin B12", emoji: "⚡" },
    { id: "om3", name: "Omega-3", emoji: "🐟" },
    { id: "mg", name: "Magnesium", emoji: "🌙" },
    { id: "multi", name: "Multivitamin", emoji: "💊" },
  ];

  function freshData() {
    return {
      v: 1,
      settings: { sex: "male", waterGoal: 2500, calGoal: 2200, stepGoal: 8000 },
      workouts: [],
      waterLog: [],
      calLog: [],
      steps: {},
      vitamins: DEFAULT_VITAMINS.slice(),
      vitTaken: {},
    };
  }

  let data = freshData();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) data = Object.assign(freshData(), JSON.parse(raw));
  } catch (e) { /* corrupted storage — start fresh */ }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* full */ }
    }, 120);
  }

  /* ================= date utils ================= */

  const DAY_MS = 86400000;
  const pad2 = (n) => String(n).padStart(2, "0");
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const todayKey = () => dayKey(new Date());
  const DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  function daysAgoKey(n) { return dayKey(addDays(new Date(), -n)); }

  function fmtDate(key) {
    const [y, m, dd] = key.split("-").map(Number);
    return new Date(y, m - 1, dd).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function relDay(key) {
    const t = todayKey();
    if (key === t) return "Today";
    if (key === daysAgoKey(1)) return "Yesterday";
    return fmtDate(key);
  }

  /* ================= ui state ================= */

  const ui = {
    page: "fitness",
    sex: data.settings.sex,
    view: "front",
    draft: null,               // workout being logged
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const el = {
    pageTitle: $("#page-title"),
    todayLabel: $("#today-label"),
    pages: { fitness: $("#page-fitness"), hydration: $("#page-hydration"), vitamins: $("#page-vitamins") },
    bodyStage: $("#body-stage"),
    cupStage: $("#cup-stage"),
    sheet: $("#sheet"),
    sheetBody: $("#sheet-body"),
    backdrop: $("#sheet-backdrop"),
    toast: $("#toast"),
  };

  /* ================= toast ================= */

  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 1800);
  }

  /* ================= sheet ================= */

  function openSheet(html) {
    el.sheetBody.innerHTML = html;
    el.sheet.classList.remove("hidden");
    el.backdrop.classList.remove("hidden");
  }
  function closeSheet() {
    el.sheet.classList.add("hidden");
    el.backdrop.classList.add("hidden");
    el.sheetBody.innerHTML = "";
  }
  el.backdrop.addEventListener("click", closeSheet);

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ================= muscle scoring ================= */

  // sets in the last 7 days per muscle (primary = 1×, secondary = 0.5×)
  function muscleWeekScores() {
    const cutoff = daysAgoKey(6);
    const scores = {};
    for (const id in MUSCLES) scores[id] = 0;
    for (const w of data.workouts) {
      if (w.date < cutoff) continue;
      for (const ex of w.exercises) {
        for (const m of ex.muscles.p) scores[m] = (scores[m] || 0) + ex.sets;
        for (const m of ex.muscles.s) scores[m] = (scores[m] || 0) + ex.sets * 0.5;
      }
    }
    return scores;
  }

  function heatLevel(score) {
    if (score >= 12) return 5;
    if (score >= 9) return 4;
    if (score >= 6) return 3;
    if (score >= 3) return 2;
    if (score >= 1) return 1;
    return 0;
  }

  /* ================= fitness page ================= */

  function renderBody() {
    el.bodyStage.innerHTML = BodyMap.build(ui.sex, ui.view);
    applyHeat();
  }

  function applyHeat(pulseMuscles) {
    const scores = muscleWeekScores();
    $$("#body-stage .muscle").forEach((g) => {
      const id = g.dataset.m;
      g.classList.remove("h1", "h2", "h3", "h4", "h5", "pulse");
      const lvl = heatLevel(scores[id] || 0);
      if (lvl) g.classList.add(`h${lvl}`);
      if (pulseMuscles && pulseMuscles.has(id)) {
        requestAnimationFrame(() => g.classList.add("pulse"));
      }
    });
  }

  function todayCalories() {
    const t = todayKey();
    return data.calLog.filter((e) => dayKey(new Date(e.ts)) === t)
      .reduce((s, e) => s + e.kcal, 0);
  }

  function renderStats() {
    const cal = todayCalories();
    const calGoal = data.settings.calGoal;
    $("#cal-value").textContent = cal.toLocaleString();
    $("#cal-sub").textContent = `of ${calGoal.toLocaleString()} kcal`;
    $("#cal-meter").style.width = `${Math.min(100, (cal / calGoal) * 100)}%`;

    const steps = data.steps[todayKey()] || 0;
    const stepGoal = data.settings.stepGoal;
    $("#steps-value").textContent = steps.toLocaleString();
    $("#steps-sub").textContent = `of ${stepGoal.toLocaleString()}`;
    $("#steps-meter").style.width = `${Math.min(100, (steps / stepGoal) * 100)}%`;
  }

  function setsOnDay(key) {
    return data.workouts.filter((w) => w.date === key)
      .reduce((s, w) => s + w.exercises.reduce((a, e) => a + e.sets, 0), 0);
  }

  function renderWeekChart() {
    const values = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(new Date(), -i);
      values.push({ label: i === 0 ? "Today" : DOW[d.getDay()], value: setsOnDay(dayKey(d)) });
    }
    const total = values.reduce((s, v) => s + v.value, 0);
    const nWorkouts = data.workouts.filter((w) => w.date >= daysAgoKey(6)).length;
    $("#week-total").textContent = total ? `${total} sets · ${nWorkouts} workout${nWorkouts === 1 ? "" : "s"}` : "";
    const color = getComputedStyle(document.documentElement).getPropertyValue("--heat").trim();
    Charts.bars($("#chart-week"), { values, color, fmt: (v) => `${v} sets` });
  }

  function renderWorkoutList() {
    const list = $("#workout-list");
    const recent = data.workouts.slice()
      .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1)))
      .slice(0, 6);
    if (!recent.length) {
      list.innerHTML = `<p class="empty">No workouts yet — log your first one! 💪</p>`;
      return;
    }
    list.innerHTML = recent.map((w) => {
      const sets = w.exercises.reduce((a, e) => a + e.sets, 0);
      const muscles = [...new Set(w.exercises.flatMap((e) => e.muscles.p))]
        .map((m) => MUSCLES[m]?.name).filter(Boolean).slice(0, 4).join(", ");
      return `<div class="list-item">
        <div class="li-main">
          <div class="li-title">${esc(w.name)}</div>
          <div class="li-sub">${w.exercises.length} exercise${w.exercises.length === 1 ? "" : "s"} · ${sets} sets · ${esc(muscles)}</div>
        </div>
        <div class="li-aside">${relDay(w.date)}</div>
        <button class="li-x" data-del-workout="${w.id}" aria-label="Delete workout">✕</button>
      </div>`;
    }).join("");
  }

  function renderFitness() {
    renderStats();
    renderBody();
    renderWeekChart();
    renderWorkoutList();
  }

  /* ---------- workout logging ---------- */

  function newDraft() {
    return {
      name: `Workout · ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      items: [],
      query: "",
      filter: null,
    };
  }

  function openWorkoutSheet() {
    if (!ui.draft) ui.draft = newDraft();
    renderWorkoutSheet();
  }

  function renderWorkoutSheet() {
    const d = ui.draft;
    const chips = Object.entries(MUSCLES).map(([id, m]) =>
      `<button class="chip ${d.filter === id ? "active" : ""}" data-filter="${id}">${m.name}</button>`).join("");

    const q = d.query.trim().toLowerCase();
    const matches = EXERCISES.filter((ex) => {
      if (d.filter && !ex.p.includes(d.filter) && !ex.s.includes(d.filter)) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const exRows = matches.map((ex, i) => {
      const tags = ex.p.map((m) => MUSCLES[m].name).join(", ");
      return `<button class="ex-row" data-add-ex="${esc(ex.name)}">
        <span><span class="ex-name">${esc(ex.name)}</span><div class="ex-muscles">${tags}${ex.cardio ? " · cardio" : ""}</div></span>
        <span class="ex-add">＋</span>
      </button>`;
    }).join("") || `<p class="empty">No matches — try "Custom exercise" below</p>`;

    const items = d.items.map((it, i) => `
      <div class="sesh-item">
        <div class="sesh-top">
          <span class="li-title">${esc(it.name)}</span>
          <button class="li-x" data-rm-item="${i}">✕</button>
        </div>
        <div class="sesh-controls">
          <div class="stp-wrap"><div class="stepper">
            <button data-st="${i}|sets|-1">−</button><span class="stv">${it.sets}</span><button data-st="${i}|sets|1">＋</button>
          </div><span class="stl">sets</span></div>
          <div class="stp-wrap"><div class="stepper">
            <button data-st="${i}|reps|-1">−</button><span class="stv">${it.reps}</span><button data-st="${i}|reps|1">＋</button>
          </div><span class="stl">reps</span></div>
          <div class="stp-wrap"><div class="stepper">
            <button data-st="${i}|weight|-2.5">−</button><span class="stv">${it.weight || "—"}</span><button data-st="${i}|weight|2.5">＋</button>
          </div><span class="stl">kg</span></div>
        </div>
      </div>`).join("");

    openSheet(`
      <h3 class="sheet-title">Log workout</h3>
      <p class="sheet-sub">Pick exercises — the muscles you hit light up on the map</p>
      <div class="field"><label>Workout name</label><input id="wk-name" value="${esc(d.name)}" autocomplete="off"></div>
      ${d.items.length ? `<div class="field"><label>Session — ${d.items.length} exercise${d.items.length === 1 ? "" : "s"}</label>${items}</div>` : ""}
      <div class="field ex-search"><label>Add exercises</label><input id="wk-search" placeholder="Search exercises…" value="${esc(d.query)}" autocomplete="off"></div>
      <div class="chip-row" style="margin-bottom:10px">${chips}</div>
      <div class="ex-list">${exRows}</div>
      <button class="ghost-btn full" id="wk-custom">＋ Custom exercise</button>
      <div class="sheet-actions">
        <button class="ghost-btn" id="wk-cancel">Cancel</button>
        <button class="primary-btn" id="wk-save">Save workout</button>
      </div>
    `);

    $("#wk-name").addEventListener("input", (e) => { d.name = e.target.value; });
    const search = $("#wk-search");
    search.addEventListener("input", (e) => {
      d.query = e.target.value;
      renderWorkoutSheet();
      const s2 = $("#wk-search");
      s2.focus();
      s2.setSelectionRange(s2.value.length, s2.value.length);
    });

    el.sheetBody.querySelectorAll("[data-filter]").forEach((b) =>
      b.addEventListener("click", () => { d.filter = d.filter === b.dataset.filter ? null : b.dataset.filter; renderWorkoutSheet(); }));

    el.sheetBody.querySelectorAll("[data-add-ex]").forEach((b) =>
      b.addEventListener("click", () => {
        const ex = EXERCISES.find((x) => x.name === b.dataset.addEx);
        if (!ex) return;
        d.items.push({ name: ex.name, muscles: { p: ex.p.slice(), s: ex.s.slice() }, sets: 3, reps: 10, weight: 0 });
        renderWorkoutSheet();
      }));

    el.sheetBody.querySelectorAll("[data-st]").forEach((b) =>
      b.addEventListener("click", () => {
        const [i, field, delta] = b.dataset.st.split("|");
        const it = d.items[+i];
        if (!it) return;
        const min = field === "weight" ? 0 : 1;
        it[field] = Math.max(min, Math.round((it[field] + parseFloat(delta)) * 10) / 10);
        renderWorkoutSheet();
      }));

    el.sheetBody.querySelectorAll("[data-rm-item]").forEach((b) =>
      b.addEventListener("click", () => { d.items.splice(+b.dataset.rmItem, 1); renderWorkoutSheet(); }));

    $("#wk-custom").addEventListener("click", renderCustomExerciseSheet);
    $("#wk-cancel").addEventListener("click", () => { ui.draft = null; closeSheet(); });
    $("#wk-save").addEventListener("click", saveWorkout);
  }

  function renderCustomExerciseSheet() {
    const chips = Object.entries(MUSCLES).map(([id, m]) =>
      `<button class="chip" data-cm="${id}">${m.name}</button>`).join("");
    openSheet(`
      <h3 class="sheet-title">Custom exercise</h3>
      <p class="sheet-sub">Name it and pick the muscles it works</p>
      <div class="field"><label>Exercise name</label><input id="cx-name" placeholder="e.g. Sled Push" autocomplete="off"></div>
      <div class="field"><label>Muscles worked</label><div class="chip-row">${chips}</div></div>
      <div class="sheet-actions">
        <button class="ghost-btn" id="cx-back">Back</button>
        <button class="primary-btn" id="cx-add">Add to session</button>
      </div>
    `);
    const selected = new Set();
    el.sheetBody.querySelectorAll("[data-cm]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.cm;
        selected.has(id) ? selected.delete(id) : selected.add(id);
        b.classList.toggle("active");
      }));
    $("#cx-back").addEventListener("click", renderWorkoutSheet);
    $("#cx-add").addEventListener("click", () => {
      const name = $("#cx-name").value.trim();
      if (!name) return toast("Give the exercise a name");
      if (!selected.size) return toast("Pick at least one muscle");
      ui.draft.items.push({ name, muscles: { p: [...selected], s: [] }, sets: 3, reps: 10, weight: 0 });
      renderWorkoutSheet();
    });
  }

  function saveWorkout() {
    const d = ui.draft;
    if (!d.items.length) return toast("Add at least one exercise");
    const workout = {
      id: `w${Date.now()}`,
      date: todayKey(),
      name: d.name.trim() || "Workout",
      exercises: d.items,
    };
    data.workouts.push(workout);
    save();
    ui.draft = null;
    closeSheet();
    const hit = new Set(d.items.flatMap((it) => [...it.muscles.p, ...it.muscles.s]));
    renderFitness();
    applyHeat(hit);
    toast("Workout logged 💪");
  }

  /* ---------- muscle detail ---------- */

  function weeklySets(muscleId, weeks = 8) {
    // buckets ending today, 7-day windows
    const out = [];
    for (let wI = weeks - 1; wI >= 0; wI--) {
      const from = daysAgoKey(wI * 7 + 6);
      const to = daysAgoKey(wI * 7);
      let sum = 0;
      for (const w of data.workouts) {
        if (w.date < from || w.date > to) continue;
        for (const ex of w.exercises) {
          if (ex.muscles.p.includes(muscleId)) sum += ex.sets;
          else if (ex.muscles.s.includes(muscleId)) sum += ex.sets * 0.5;
        }
      }
      out.push({ label: wI === 0 ? "Now" : `-${wI}w`, value: Math.round(sum * 10) / 10 });
    }
    return out;
  }

  function openMuscleSheet(muscleId) {
    const m = MUSCLES[muscleId];
    if (!m) return;
    let lastDate = null, totalSets = 0, volume = 0;
    const exCount = {};
    for (const w of data.workouts) {
      for (const ex of w.exercises) {
        const hit = ex.muscles.p.includes(muscleId) || ex.muscles.s.includes(muscleId);
        if (!hit) continue;
        if (!lastDate || w.date > lastDate) lastDate = w.date;
        totalSets += ex.sets;
        volume += ex.sets * ex.reps * (ex.weight || 0);
        exCount[ex.name] = (exCount[ex.name] || 0) + ex.sets;
      }
    }
    const top = Object.entries(exCount).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const score = muscleWeekScores()[muscleId] || 0;

    openSheet(`
      <h3 class="sheet-title">${esc(m.name)}</h3>
      <p class="sheet-sub">${lastDate ? `Last trained ${relDay(lastDate).toLowerCase()}` : "Not trained yet — pick an exercise that targets it"}</p>
      <div class="md-stats">
        <div class="md-stat"><div class="v">${Math.round(score * 10) / 10}</div><div class="l">sets this week</div></div>
        <div class="md-stat"><div class="v">${totalSets}</div><div class="l">sets all time</div></div>
        <div class="md-stat"><div class="v">${Charts.fmtCompact(Math.round(volume))}</div><div class="l">kg volume</div></div>
      </div>
      <div class="card-head"><h2 style="font-size:14px">Weekly sets — last 8 weeks</h2></div>
      <div class="chart" id="chart-muscle"></div>
      ${top.length ? `<div class="card-head" style="margin-top:14px"><h2 style="font-size:14px">Top exercises</h2></div>
        <div class="list">${top.map(([n, s]) => `<div class="list-item"><div class="li-main"><div class="li-title">${esc(n)}</div></div><div class="li-aside">${s} sets</div></div>`).join("")}</div>` : ""}
      <div class="sheet-actions single"><button class="primary-btn" id="md-close">Done</button></div>
    `);
    const color = getComputedStyle(document.documentElement).getPropertyValue("--heat").trim();
    Charts.bars($("#chart-muscle"), { values: weeklySets(muscleId), color, fmt: (v) => `${v} sets` });
    $("#md-close").addEventListener("click", closeSheet);
  }

  /* ---------- calories & steps ---------- */

  function openCalorieSheet() {
    const t = todayKey();
    const entries = data.calLog.filter((e) => dayKey(new Date(e.ts)) === t).reverse();
    const rows = entries.map((e) => `
      <div class="list-item">
        <div class="li-main"><div class="li-title">${esc(e.name)}</div>
        <div class="li-sub">${new Date(e.ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</div></div>
        <div class="li-aside">${e.kcal} kcal</div>
        <button class="li-x" data-del-cal="${e.ts}">✕</button>
      </div>`).join("") || `<p class="empty">Nothing logged today</p>`;

    openSheet(`
      <h3 class="sheet-title">Calories</h3>
      <p class="sheet-sub">${todayCalories().toLocaleString()} of ${data.settings.calGoal.toLocaleString()} kcal today</p>
      <div class="field"><label>What did you eat?</label><input id="cal-name" placeholder="e.g. Chicken bowl" autocomplete="off"></div>
      <div class="field"><label>Calories</label><input id="cal-kcal" type="number" inputmode="numeric" placeholder="450"></div>
      <div class="chip-row" style="margin-bottom:12px">
        <button class="chip" data-qcal="150">Snack · 150</button>
        <button class="chip" data-qcal="350">Light meal · 350</button>
        <button class="chip" data-qcal="650">Full meal · 650</button>
      </div>
      <div class="card-head"><h2 style="font-size:14px">Today</h2></div>
      <div class="list">${rows}</div>
      <div class="card-head" style="margin-top:12px"><h2 style="font-size:14px">Last 7 days</h2></div>
      <div class="chart" id="chart-cal"></div>
      <div class="sheet-actions">
        <button class="ghost-btn" id="cal-close">Close</button>
        <button class="primary-btn" id="cal-add">Add</button>
      </div>
    `);

    const calValues = [];
    for (let i = 6; i >= 0; i--) {
      const k = daysAgoKey(i);
      const d = addDays(new Date(), -i);
      const v = data.calLog.filter((e) => dayKey(new Date(e.ts)) === k).reduce((s, e) => s + e.kcal, 0);
      calValues.push({ label: i === 0 ? "Today" : DOW[d.getDay()], value: v });
    }
    const color = getComputedStyle(document.documentElement).getPropertyValue("--heat").trim();
    Charts.bars($("#chart-cal"), { values: calValues, color, goal: data.settings.calGoal });

    const doAdd = (name, kcal) => {
      if (!kcal || kcal <= 0) return toast("Enter the calories");
      data.calLog.push({ ts: Date.now(), name: name || "Food", kcal: Math.round(kcal) });
      save(); renderStats(); openCalorieSheet(); toast(`＋${Math.round(kcal)} kcal`);
    };
    $("#cal-add").addEventListener("click", () => doAdd($("#cal-name").value.trim(), parseFloat($("#cal-kcal").value)));
    el.sheetBody.querySelectorAll("[data-qcal]").forEach((b) =>
      b.addEventListener("click", () => doAdd(b.textContent.split("·")[0].trim(), +b.dataset.qcal)));
    el.sheetBody.querySelectorAll("[data-del-cal]").forEach((b) =>
      b.addEventListener("click", () => {
        data.calLog = data.calLog.filter((e) => e.ts !== +b.dataset.delCal);
        save(); renderStats(); openCalorieSheet();
      }));
    $("#cal-close").addEventListener("click", closeSheet);
  }

  function openStepsSheet() {
    const t = todayKey();
    openSheet(`
      <h3 class="sheet-title">Steps</h3>
      <p class="sheet-sub">Enter today's steps from your phone or watch</p>
      <div class="field"><label>Steps today</label><input id="st-input" type="number" inputmode="numeric" value="${data.steps[t] || ""}" placeholder="0"></div>
      <div class="chip-row" style="margin-bottom:12px">
        <button class="chip" data-qst="1000">＋1,000</button>
        <button class="chip" data-qst="2500">＋2,500</button>
        <button class="chip" data-qst="5000">＋5,000</button>
      </div>
      <div class="card-head"><h2 style="font-size:14px">Last 7 days</h2></div>
      <div class="chart" id="chart-steps"></div>
      <div class="sheet-actions">
        <button class="ghost-btn" id="st-close">Close</button>
        <button class="primary-btn" id="st-save">Save</button>
      </div>
    `);

    const stValues = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(new Date(), -i);
      stValues.push({ label: i === 0 ? "Today" : DOW[d.getDay()], value: data.steps[daysAgoKey(i)] || 0 });
    }
    const color = getComputedStyle(document.documentElement).getPropertyValue("--steps-c").trim();
    Charts.bars($("#chart-steps"), { values: stValues, color, goal: data.settings.stepGoal });

    el.sheetBody.querySelectorAll("[data-qst]").forEach((b) =>
      b.addEventListener("click", () => {
        const inp = $("#st-input");
        inp.value = (parseInt(inp.value) || 0) + +b.dataset.qst;
      }));
    $("#st-save").addEventListener("click", () => {
      const v = parseInt($("#st-input").value) || 0;
      data.steps[t] = v;
      save(); renderStats(); closeSheet(); toast("Steps updated 👟");
    });
    $("#st-close").addEventListener("click", closeSheet);
  }

  /* ================= hydration page ================= */

  const CUP = { top: 34, bottom: 246, xTL: 57, xTR: 163, xBL: 70, xBR: 150 };

  function buildCup() {
    const { top, bottom, xTL, xTR, xBL, xBR } = CUP;
    const glass = `M ${xTL} ${top} L ${xTR} ${top} L ${xBR} ${bottom - 10} Q ${xBR - 1} ${bottom} ${xBR - 11} ${bottom} L ${xBL + 11} ${bottom} Q ${xBL + 1} ${bottom} ${xBL} ${bottom - 10} Z`;
    // seamless wave: wavelength 60, extends 3× cup width; CSS slides it -180px
    let wave = `M 0 8`;
    for (let x = 0; x < 560; x += 60) wave += ` Q ${x + 15} 0 ${x + 30} 8 Q ${x + 45} 16 ${x + 60} 8`;
    wave += ` L 560 320 L 0 320 Z`;

    el.cupStage.innerHTML = `
      <svg viewBox="0 0 220 260" xmlns="http://www.w3.org/2000/svg" aria-label="Water glass">
        <defs>
          <clipPath id="cupclip"><path d="${glass}"/></clipPath>
          <linearGradient id="waterfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="var(--water-lite)"/>
            <stop offset="1" stop-color="var(--water-deep)"/>
          </linearGradient>
        </defs>
        <path d="${glass}" fill="var(--surface-2)" opacity="0.55"/>
        <g clip-path="url(#cupclip)">
          <g class="water-shift" id="water-shift" transform="translate(0,300)">
            <g class="wave-host" transform="translate(-160,-8)">
              <path class="wave back" d="${wave}" fill="var(--water-lite)"/>
            </g>
            <g class="wave-host" transform="translate(-60,-2)">
              <path class="wave" d="${wave}" fill="url(#waterfill)"/>
            </g>
            <g id="bubble-layer"></g>
          </g>
        </g>
        <path d="${glass}" fill="none" stroke="var(--axis)" stroke-width="3.5" stroke-linejoin="round"/>
        <line x1="${xTR + 6}" y1="${top + (bottom - top) * 0.25}" x2="${xTR + 12}" y2="${top + (bottom - top) * 0.25}" stroke="var(--axis)" stroke-width="1.5"/>
        <line x1="${xTR + 6}" y1="${top + (bottom - top) * 0.5}" x2="${xTR + 12}" y2="${top + (bottom - top) * 0.5}" stroke="var(--axis)" stroke-width="1.5"/>
        <line x1="${xTR + 6}" y1="${top + (bottom - top) * 0.75}" x2="${xTR + 12}" y2="${top + (bottom - top) * 0.75}" stroke="var(--axis)" stroke-width="1.5"/>
      </svg>`;
  }

  function todayWater() {
    const t = todayKey();
    return data.waterLog.filter((e) => dayKey(new Date(e.ts)) === t).reduce((s, e) => s + e.ml, 0);
  }

  function renderHydration() {
    if (!el.cupStage.firstChild) buildCup();
    const total = todayWater();
    const goal = data.settings.waterGoal;
    $("#water-amount").textContent = total.toLocaleString();
    $("#water-goal-label").textContent = `of ${goal.toLocaleString()} ml`;

    const frac = Math.min(total / goal, 1);
    const shift = $("#water-shift");
    if (shift) {
      const surfaceY = total <= 0 ? 300 : CUP.bottom - frac * (CUP.bottom - CUP.top - 8);
      shift.style.transform = `translate(0, ${surfaceY}px)`;
    }
    $("#goal-chip").classList.toggle("hidden", total < goal);

    const values = [];
    for (let i = 6; i >= 0; i--) {
      const k = daysAgoKey(i);
      const d = addDays(new Date(), -i);
      const v = data.waterLog.filter((e) => dayKey(new Date(e.ts)) === k).reduce((s, e) => s + e.ml, 0);
      values.push({ label: i === 0 ? "Today" : DOW[d.getDay()], value: v });
    }
    const week = values.reduce((s, v) => s + v.value, 0);
    $("#water-avg").textContent = week ? `avg ${(Math.round(week / 7 / 10) * 10).toLocaleString()} ml/day` : "";
    const color = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    Charts.bars($("#chart-water"), { values, color, goal, fmt: (v) => v >= 1000 ? `${(v / 1000).toFixed(1)}L` : `${v}ml` });
  }

  function addWater(ml) {
    const before = todayWater();
    data.waterLog.push({ ts: Date.now(), ml });
    save();
    renderHydration();
    spawnBubbles();
    const total = before + ml;
    if (before < data.settings.waterGoal && total >= data.settings.waterGoal) toast("Daily water goal reached! 🎉");
    else toast(`＋${ml} ml 💧`);
  }

  function spawnBubbles() {
    const layer = $("#bubble-layer");
    if (!layer) return;
    for (let i = 0; i < 5; i++) {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      const x = 80 + Math.random() * 60;
      const r = 2 + Math.random() * 3;
      c.setAttribute("cx", x); c.setAttribute("cy", 30 + Math.random() * 40);
      c.setAttribute("r", r);
      c.setAttribute("fill", "rgba(255,255,255,0.5)");
      layer.appendChild(c);
      c.animate(
        [{ transform: "translateY(60px)", opacity: 0 }, { opacity: 0.8, offset: 0.3 }, { transform: "translateY(-15px)", opacity: 0 }],
        { duration: 900 + Math.random() * 600, easing: "ease-out" }
      ).onfinish = () => c.remove();
    }
  }

  function openWaterCustomSheet() {
    openSheet(`
      <h3 class="sheet-title">Add water</h3>
      <p class="sheet-sub">Log a custom amount</p>
      <div class="field"><label>Amount (ml)</label><input id="wt-ml" type="number" inputmode="numeric" placeholder="400"></div>
      <div class="sheet-actions">
        <button class="ghost-btn" id="wt-close">Cancel</button>
        <button class="primary-btn" id="wt-add">Add</button>
      </div>
    `);
    $("#wt-add").addEventListener("click", () => {
      const v = parseInt($("#wt-ml").value);
      if (!v || v <= 0) return toast("Enter an amount");
      closeSheet(); addWater(v);
    });
    $("#wt-close").addEventListener("click", closeSheet);
  }

  /* ================= vitamins page ================= */

  function vitStreak(vitId) {
    let streak = 0;
    let i = (data.vitTaken[todayKey()] || []).includes(vitId) ? 0 : 1;
    for (; ; i++) {
      if ((data.vitTaken[daysAgoKey(i)] || []).includes(vitId)) streak++;
      else break;
      if (i > 3650) break;
    }
    return streak;
  }

  function renderVitamins() {
    const t = todayKey();
    const taken = data.vitTaken[t] || [];
    const list = $("#vitamin-list");
    if (!data.vitamins.length) {
      list.innerHTML = `<p class="empty">No supplements yet — add what you take daily</p>`;
    } else {
      list.innerHTML = data.vitamins.map((v) => {
        const done = taken.includes(v.id);
        const streak = vitStreak(v.id);
        return `<div class="vit-item ${done ? "done" : ""}" data-vit="${v.id}">
          <span class="vit-check">✓</span>
          <span class="vit-emoji">${v.emoji || "💊"}</span>
          <span class="vit-name">${esc(v.name)}</span>
          <span class="vit-streak">${streak > 0 ? `🔥 ${streak}d` : ""}</span>
        </div>`;
      }).join("");
    }
    $("#vit-count").textContent = data.vitamins.length ? `${taken.filter((id) => data.vitamins.some((v) => v.id === id)).length} of ${data.vitamins.length} taken` : "";

    // 7-day grid
    const head = ["", ...Array.from({ length: 7 }, (_, i) => {
      const d = addDays(new Date(), i - 6);
      return i === 6 ? "Today" : DOW[d.getDay()];
    })];
    let grid = `<div class="vit-grid"><div class="vit-grid-row">${head.map((h) => `<span class="vit-grid-head">${h}</span>`).join("")}</div>`;
    for (const v of data.vitamins) {
      grid += `<div class="vit-grid-row"><span class="g-name">${v.emoji || "💊"} ${esc(v.name)}</span>`;
      for (let i = 6; i >= 0; i--) {
        const on = (data.vitTaken[daysAgoKey(i)] || []).includes(v.id);
        grid += `<span class="vit-dot ${on ? "on" : ""}"></span>`;
      }
      grid += `</div>`;
    }
    grid += `</div>`;
    $("#vitamin-grid").innerHTML = grid;

    list.querySelectorAll("[data-vit]").forEach((row) =>
      row.addEventListener("click", () => {
        const id = row.dataset.vit;
        const arr = data.vitTaken[t] || (data.vitTaken[t] = []);
        const idx = arr.indexOf(id);
        idx >= 0 ? arr.splice(idx, 1) : arr.push(id);
        save(); renderVitamins();
      }));
  }

  function openVitaminSheet() {
    const rows = data.vitamins.map((v) => `
      <div class="list-item">
        <span class="vit-emoji">${v.emoji || "💊"}</span>
        <div class="li-main"><div class="li-title">${esc(v.name)}</div></div>
        <button class="li-x" data-del-vit="${v.id}">✕</button>
      </div>`).join("") || `<p class="empty">Nothing yet</p>`;
    openSheet(`
      <h3 class="sheet-title">Supplements</h3>
      <p class="sheet-sub">Add what you take daily — check them off each day</p>
      <div class="field"><label>Name</label><input id="vit-name" placeholder="e.g. Zinc" autocomplete="off"></div>
      <div class="field"><label>Emoji (optional)</label><input id="vit-emoji" placeholder="💊" maxlength="4" autocomplete="off"></div>
      <div class="sheet-actions" style="margin-top:4px">
        <button class="ghost-btn" id="vit-close">Close</button>
        <button class="primary-btn" id="vit-add">Add</button>
      </div>
      <div class="card-head" style="margin-top:16px"><h2 style="font-size:14px">Your list</h2></div>
      <div class="list">${rows}</div>
    `);
    $("#vit-add").addEventListener("click", () => {
      const name = $("#vit-name").value.trim();
      if (!name) return toast("Give it a name");
      data.vitamins.push({ id: `v${Date.now()}`, name, emoji: $("#vit-emoji").value.trim() });
      save(); renderVitamins(); openVitaminSheet(); toast("Added ✓");
    });
    el.sheetBody.querySelectorAll("[data-del-vit]").forEach((b) =>
      b.addEventListener("click", () => {
        data.vitamins = data.vitamins.filter((v) => v.id !== b.dataset.delVit);
        save(); renderVitamins(); openVitaminSheet();
      }));
    $("#vit-close").addEventListener("click", closeSheet);
  }

  /* ================= settings ================= */

  function openSettingsSheet() {
    openSheet(`
      <h3 class="sheet-title">Settings</h3>
      <p class="sheet-sub">Goals & data</p>
      <div class="set-row"><span class="l">Body type</span>
        <div class="seg" id="set-sex">
          <button data-sex="male" class="${ui.sex === "male" ? "active" : ""}">Male</button>
          <button data-sex="female" class="${ui.sex === "female" ? "active" : ""}">Female</button>
        </div>
      </div>
      <div class="set-row"><span class="l">Water goal (ml)</span><input id="set-water" type="number" inputmode="numeric" value="${data.settings.waterGoal}"></div>
      <div class="set-row"><span class="l">Calorie goal (kcal)</span><input id="set-cal" type="number" inputmode="numeric" value="${data.settings.calGoal}"></div>
      <div class="set-row"><span class="l">Step goal</span><input id="set-steps" type="number" inputmode="numeric" value="${data.settings.stepGoal}"></div>
      <div class="sheet-actions" style="margin-top:14px">
        <button class="ghost-btn" id="set-export">Export data</button>
        <button class="ghost-btn" id="set-import">Import data</button>
      </div>
      <input type="file" id="set-import-file" accept="application/json" class="hidden">
      <div class="sheet-actions single" style="margin-top:10px">
        <button class="primary-btn" id="set-save">Save</button>
      </div>
      <button class="ghost-btn full" id="set-reset" style="margin-top:10px;color:#d03b3b">Reset all data</button>
    `);

    el.sheetBody.querySelectorAll("#set-sex button").forEach((b) =>
      b.addEventListener("click", () => {
        ui.sex = b.dataset.sex;
        el.sheetBody.querySelectorAll("#set-sex button").forEach((x) => x.classList.toggle("active", x === b));
      }));

    $("#set-save").addEventListener("click", () => {
      data.settings.sex = ui.sex;
      data.settings.waterGoal = Math.max(500, parseInt($("#set-water").value) || 2500);
      data.settings.calGoal = Math.max(800, parseInt($("#set-cal").value) || 2200);
      data.settings.stepGoal = Math.max(1000, parseInt($("#set-steps").value) || 8000);
      save();
      syncSexSeg();
      closeSheet();
      renderAll();
      toast("Saved ✓");
    });

    $("#set-export").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `vital-backup-${todayKey()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    $("#set-import").addEventListener("click", () => $("#set-import-file").click());
    $("#set-import-file").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || typeof parsed !== "object" || !parsed.settings) throw new Error("bad");
          data = Object.assign(freshData(), parsed);
          ui.sex = data.settings.sex;
          save(); syncSexSeg(); closeSheet(); renderAll(); toast("Data imported ✓");
        } catch (err) { toast("That file doesn't look like a Vital backup"); }
      };
      reader.readAsText(file);
    });

    $("#set-reset").addEventListener("click", () => {
      if (!confirm("Delete ALL workouts, water, calorie, steps and vitamin data? This cannot be undone.")) return;
      data = freshData();
      ui.sex = data.settings.sex;
      save(); syncSexSeg(); closeSheet(); renderAll(); toast("Fresh start ✨");
    });
  }

  function syncSexSeg() {
    $$("#seg-sex button").forEach((b) => b.classList.toggle("active", b.dataset.sex === ui.sex));
  }

  /* ================= navigation & wiring ================= */

  function switchPage(page) {
    ui.page = page;
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.page === page));
    Object.entries(el.pages).forEach(([k, p]) => p.classList.toggle("active", k === page));
    el.pageTitle.textContent = page === "fitness" ? "Fitness" : page === "hydration" ? "Hydration" : "Vitamins";
    renderPage(page);
    window.scrollTo({ top: 0 });
  }

  function renderPage(page) {
    if (page === "fitness") renderFitness();
    else if (page === "hydration") renderHydration();
    else renderVitamins();
  }

  function renderAll() { renderPage(ui.page); }

  function wire() {
    $$(".tab").forEach((t) => t.addEventListener("click", () => switchPage(t.dataset.page)));

    $$("#seg-sex button").forEach((b) =>
      b.addEventListener("click", () => {
        ui.sex = b.dataset.sex;
        data.settings.sex = ui.sex;
        save(); syncSexSeg(); renderBody();
      }));

    $$("#seg-view button").forEach((b) =>
      b.addEventListener("click", () => {
        ui.view = b.dataset.view;
        $$("#seg-view button").forEach((x) => x.classList.toggle("active", x === b));
        renderBody();
      }));

    el.bodyStage.addEventListener("click", (e) => {
      const g = e.target.closest(".muscle");
      if (g) openMuscleSheet(g.dataset.m);
    });
    el.bodyStage.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const g = e.target.closest(".muscle");
      if (g) { e.preventDefault(); openMuscleSheet(g.dataset.m); }
    });

    $("#btn-log-workout").addEventListener("click", openWorkoutSheet);
    $("#tile-calories").addEventListener("click", openCalorieSheet);
    $("#tile-steps").addEventListener("click", openStepsSheet);
    $("#btn-settings").addEventListener("click", openSettingsSheet);

    $$("#water-quick .quick-btn").forEach((b) =>
      b.addEventListener("click", () => addWater(+b.dataset.ml)));
    $("#btn-water-custom").addEventListener("click", openWaterCustomSheet);
    $("#btn-water-undo").addEventListener("click", () => {
      const t = todayKey();
      for (let i = data.waterLog.length - 1; i >= 0; i--) {
        if (dayKey(new Date(data.waterLog[i].ts)) === t) {
          const removed = data.waterLog.splice(i, 1)[0];
          save(); renderHydration(); toast(`Removed ${removed.ml} ml`);
          return;
        }
      }
      toast("Nothing to undo today");
    });

    $("#btn-add-vitamin").addEventListener("click", openVitaminSheet);

    // workout deletes (delegated — list re-renders)
    $("#workout-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-del-workout]");
      if (!b) return;
      if (!confirm("Delete this workout?")) return;
      data.workouts = data.workouts.filter((w) => w.id !== b.dataset.delWorkout);
      save(); renderFitness();
    });

    // re-render on theme change (chart colors are read from CSS)
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", renderAll);

    // refresh when returning to the app (new day rollover)
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) { renderAll(); updateTodayLabel(); }
    });
  }

  function updateTodayLabel() {
    el.todayLabel.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  }

  /* ================= boot ================= */

  updateTodayLabel();
  syncSexSeg();
  wire();
  switchPage("fitness");

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
