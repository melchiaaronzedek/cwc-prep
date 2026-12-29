/* ══════════════════════════════════════════════════════════════════
   CWC Compass: Central Warehousing Corporation 2026, Junior Executive (General) and
   Assistant Manager (General), 31 December 2026.
   Vanilla SPA, no build step. The study data is one sealed file (p/data.bin,
   AES-GCM, gzip inside); its key arrives once in the private link (#key=…)
   and stays in this browser. Progress lives in this browser only.
   Look and engine forked from CGL Compass.
   ══════════════════════════════════════════════════════════════════ */
(function () {
"use strict";

var EXAM = new Date(2026, 11, 31, 13, 0, 0);     // reporting time on the JE (General) call letter
var VER = "c77aa2b79b";
var BRAND = "CWC Compass";

/* ── helpers ── */
function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function el(s, r) { return (r || document).querySelector(s); }
function els(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
function pc(a, b) { return b ? Math.round(a / b * 100) : 0; }
function arr() { return '<i>&#8250;</i>'; }
// keep the current section's tab in view when the row is wider than a phone
function showTab(host) { var r = el(".ex-secs", host), on = r && el(".on", r); if (on) r.scrollLeft = Math.max(0, on.offsetLeft - r.offsetLeft - 12); }
function reduceMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
function dayOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function daysTo(d) { var n = Math.round((dayOnly(d) - dayOnly(new Date())) / 864e5); return n > 0 ? n : 0; }
function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

/* ── state, this browser only ── */
var SKEYS = ["prac", "log", "att", "learn", "plan", "seen", "wr"];
function fresh() { var o = {}; SKEYS.forEach(function (k) { o[k] = {}; }); return o; }
var ST = (function () { try { var s = JSON.parse(localStorage.getItem("cw-state") || "null"); if (s) { SKEYS.forEach(function (k) { s[k] = s[k] || {}; }); return s; } } catch (e) {} return fresh(); })();
var saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(function () { lsSet("cw-state", JSON.stringify(ST)); }, 120); }
window.addEventListener("pagehide", function () { lsSet("cw-state", JSON.stringify(ST)); });

/* ── data ── */
var D = null, QIDX = null, PIDX = null;
function b64u(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function takeKey() {
  var m = /[#&?]key=([A-Za-z0-9_-]{40,})/.exec(location.hash);
  if (m) { lsSet("cw-key", m[1]); history.replaceState(null, "", location.pathname + location.search + "#/"); }
  return lsGet("cw-key", "");
}
function loadData() {
  var k = takeKey();
  if (!k) return Promise.reject(new Error("nokey"));
  var key;
  return crypto.subtle.importKey("raw", b64u(k), "AES-GCM", false, ["decrypt"]).then(function (x) { key = x; return fetch("p/data.bin?v=" + VER); })
    .then(function (r) { if (!r.ok) throw new Error("The study data did not download (" + r.status + ")."); return r.arrayBuffer(); })
    .then(function (buf) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12)).catch(function () { throw new Error("badkey"); }); })
    .then(function (pt) { return new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream("gzip"))).json(); })
    .then(function (j) { D = j; QIDX = null; PIDX = null; });
}
function qById(id) { if (!QIDX) { QIDX = {}; D.qs.forEach(function (q) { QIDX[q.id] = q; }); } return QIDX[id]; }
/* "je-1~R" is one section of mock je-1, sat alone; it keeps its own attempt */
function paper(id) {
  var x = String(id).split("~"), p = D.papers.filter(function (y) { return y.id === x[0]; })[0];
  if (!p || !x[1]) return p;
  if (p.secs.indexOf(x[1]) < 0) return undefined;
  return { id: id, of: p.id, label: TN[x[1]], note: "", post: p.post, secs: [x[1]], clock: p.clock, mins: p.clock[x[1]], typed: x[1] === "D" ? p.typed : null,
    qids: x[1] === "D" ? [] : p.qids.filter(function (i) { var q = qById(i); return q && tk(q) === x[1]; }) };
}
/* the exam test a question belongs to: computer sits inside Reasoning, warehousing inside General Awareness */
function tk(q) { return q.s === "C" ? "R" : q.s === "W" ? "G" : q.s; }
function paperQs(p) { return p.qids.map(qById).filter(Boolean); }
function paperOf(q) {
  if (!PIDX) { PIDX = {}; D.papers.forEach(function (p) { p.qids.forEach(function (id) { PIDX[id] = p; }); }); }
  return PIDX[q.id];
}

/* ── sections and marks ── */
function SECS() { return D.secs; }
function secOf(k) { return D.secs.filter(function (s) { return s.k === k; })[0] || { k: k, name: k, short: k, tone: "q", topics: [] }; }
function secsOf(pp) { return D.secs.filter(function (s) { return pp === "pre" ? !!s.pre : pp === "mainsonly" ? !s.pre : !!(s.mains || s.desc); }); }
/* CWC: 1 mark each, a quarter off for a wrong answer */
function plusOf(q, kind) { return q.m || 1; }
function minusOf(q, kind) { return plusOf(q, kind) / 4; }
function fmtM(x) { return (Math.round(x * 100) / 100).toString(); }

/* ── answers and stats ── */
function logAnswer(q, v) {
  if (v == null) return;
  var e = ST.log[q.id] || { n: 0, w: 0, ok: 0 };
  e.n++; if (v !== q.a) { e.w++; e.ok = 0; } else if (e.w) e.ok++;
  e.t = Date.now(); ST.log[q.id] = e;
}
function errList() {
  var out = [];
  Object.keys(ST.log).forEach(function (id) { var e = ST.log[id], q = qById(id); if (q && e.w && e.ok < 2) out.push({ q: q, e: e }); });
  return out.sort(function (a, b) { return b.e.t - a.e.t; });
}
function topicQs(sk, t) { return D.qs.filter(function (q) { return q.s === sk && q.t === t && q.kind !== "mock"; }); }
function secQs(sk) { return D.qs.filter(function (q) { return q.s === sk && q.kind !== "mock"; }); }
function statOf(qs) {
  var done = 0, right = 0;
  qs.forEach(function (q) { var v = ST.prac[q.id]; if (v != null) { done++; if (v === q.a) right++; } });
  return { n: qs.length, done: done, right: right, acc: done ? Math.round(right / done * 100) : null };
}
function totals() { return statOf(D.qs.filter(function (q) { return q.kind !== "book"; })); }
function tkey(sk, t) { return sk + "|" + t; }
function learned(sk, t) { return !!ST.learn[tkey(sk, t)]; }
function nTopics() { return D.secs.reduce(function (a, s) { return a + s.topics.length; }, 0); }
function nLearned() { var n = 0; D.secs.forEach(function (s) { s.topics.forEach(function (t) { if (learned(s.k, t.n)) n++; }); }); return n; }
function learnHref(sk, t) { return "#/learn/" + sk + "/" + encodeURIComponent(t); }
function pracHref(sk, t) { return "#/practice/" + sk + (t ? "/" + encodeURIComponent(t) : ""); }
function score(qs, ans, kind) {
  var s = { lost: 0, right: 0, wrong: 0, done: 0, total: qs.length, marks: 0, max: 0, bySec: {} };
  qs.forEach(function (q) {
    var b = s.bySec[tk(q)] = s.bySec[tk(q)] || { right: 0, wrong: 0, done: 0, total: 0, marks: 0, max: 0 };
    var v = ans[q.id], p = plusOf(q, kind), m = minusOf(q, kind);
    b.total++; s.max += p; b.max += p;
    if (v == null) return;
    s.done++; b.done++;
    if (v === q.a) { s.right++; b.right++; s.marks += p; b.marks += p; } else { s.wrong++; b.wrong++; s.lost += m; s.marks -= m; b.marks -= m; }
  });
  return s;
}
function att(pid) { return ST.att[pid] || null; }
function paperScore(pid) { var p = paper(pid), a = att(pid); return p && a ? score(paperQs(p), a.ans || {}, p.kind) : null; }
function mockHistory() {
  return Object.keys(ST.att).map(function (id) { var a = ST.att[id], p = a && a.done ? paper(id) : null; return p && p.qids.length ? { p: p.of ? Object.assign({}, p, { label: paper(p.of).label + ", " + p.label }) : p, a: a, s: paperScore(id) } : null; })
    .filter(Boolean).sort(function (x, y) { return x.a.ts - y.a.ts; });
}

/* ── rings ── */
function rings(items, size) {
  var R = [86, 63.5, 41], W = 17;
  var body = items.slice(0, 3).map(function (it, i) {
    var r = R[i], c = (2 * Math.PI * r).toFixed(2), p = Math.max(0, Math.min(1, it.p));
    return '<circle class="trk r' + (i + 1) + '" cx="100" cy="100" r="' + r + '"/>' +
      '<circle class="arc r' + (i + 1) + '" cx="100" cy="100" r="' + r + '" style="--c:' + c + ';--p:' + p.toFixed(4) + '"/>';
  }).join("");
  return '<svg class="rings" viewBox="0 0 200 200" width="' + (size || 200) + '" height="' + (size || 200) + '" role="img" aria-label="' + h(items.map(function (i) { return i.k + " " + i.v; }).join(", ")) + '">' +
    '<g transform="rotate(-90 100 100)" stroke-width="' + W + '" fill="none" stroke-linecap="round">' + body + '</g></svg>';
}
function ringLegend(items) {
  return '<ul class="legend">' + items.slice(0, 3).map(function (it, i) {
    return '<li class="r' + (i + 1) + '"><i></i><span class="k">' + h(it.k) + '</span><b data-count="' + it.n + '"' + (it.suffix ? ' data-suffix="' + h(it.suffix) + '"' : '') + '>' + h(it.v) + '</b></li>';
  }).join("") + '</ul>';
}
function miniRing(p, size, cls) {
  var r = 42, c = (2 * Math.PI * r).toFixed(1);
  return '<svg class="mring ' + (cls || '') + '" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' +
    '<circle cx="50" cy="50" r="' + r + '" class="mr-t"/><circle cx="50" cy="50" r="' + r + '" class="mr-a" style="stroke-dasharray:' + c + ';stroke-dashoffset:' + (c * (1 - Math.max(0, Math.min(1, p)))).toFixed(1) + '"/></svg>';
}
function countUp(scope) {
  els("[data-count]", scope || document).forEach(function (x) {
    var to = parseFloat(x.dataset.count);
    if (!isFinite(to) || to <= 0 || reduceMotion()) return;
    var suffix = x.dataset.suffix || "", t0 = 0, dur = 900;
    function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); x.textContent = Math.round(to * e) + suffix; if (k < 1) requestAnimationFrame(step); }
    x.textContent = "0" + suffix; requestAnimationFrame(step);
  });
}

/* ── question text ── */
function stemHTML(q) { return '<p>' + h(q.q).replace(/\n/g, "<br>") + '</p>'; }
function optHTML(o) { return h(o); }
function srcLabel(q) { return q.src || ""; }
function srcChip(q) {
  if (q.kind === "pyq") return ' <span class="pyq' + (/CWC/.test(q.src || "") ? ' y26' : '') + '" title="Recalled from a CWC paper">' + h(q.src) + '</span>';
  return '';
}

/* ── quiz engine (practice) ── */
function quiz(cfg) {
  var i = cfg.startAt ? cfg.startAt() : 0;
  var host = document.createElement("div");
  host.className = "quiz";
  function draw(refocus) {
    var q = cfg.qs[i], picked = cfg.get(i), shown = (picked != null || cfg.locked) && !cfg.hide;
    var brief = q.dir ? '<div class="brief"><span class="t">Directions</span>' + dirHTML(q.dir) + '</div>' : '';
    var sm = { r: 0, w: 0, d: 0 };
    if (!cfg.hide) cfg.qs.forEach(function (x, k) { var v = cfg.get(k); if (v != null) { sm.d++; if (v === x.a) sm.r++; else sm.w++; } });
    host.classList.toggle("pq", !cfg.hide);
    host.innerHTML =
      '<a class="kicker" href="' + cfg.back + '">&#8592; ' + h(cfg.backLabel) + '</a>' + (cfg.head || '') +
      (!cfg.hide ? '<div class="pq-prog" aria-hidden="true"><i class="r" style="--w:' + (sm.r / cfg.qs.length) + '"></i><i class="w" style="--w:' + (sm.w / cfg.qs.length) + '"></i></div>' +
        '<div class="pq-sum"><span><b>' + sm.d + '</b> of ' + cfg.qs.length + ' done</span><span class="ok"><b>' + sm.r + '</b> right</span><span class="no"><b>' + sm.w + '</b> wrong</span>' +
        (sm.d ? '<span><b>' + Math.round(sm.r / sm.d * 100) + '%</b> accuracy</span>' : '') + '<span class="pq-keys"><kbd>1</kbd>–<kbd>5</kbd> answer · <kbd>→</kbd> next · <kbd>N</kbd> next unanswered</span></div>' : '') +
      '<div class="qbar" style="margin-top:16px"><span class="c">Question ' + (i + 1) + ' of ' + cfg.qs.length +
        (!cfg.hide && q.t ? ' · ' + h(q.t) : '') + (!cfg.hide ? srcChip(q) : '') + '</span></div>' +
      brief + '<div class="qstem">' + stemHTML(q) + '</div>' +
      '<div class="opts">' + q.o.map(function (o, k) {
        var c = "opt";
        if (shown) { if (k === q.a) c += " ok"; else if (k === picked) c += " no"; }
        else if (picked === k) c += " picked";
        return '<button class="' + c + '" data-p="' + k + '"' + (shown || cfg.locked ? " disabled" : "") + '><em>' + "ABCDE"[k] + '</em><span>' + optHTML(o) + '</span>' +
          (shown && k === q.a ? '<b class="mk ok" aria-label="Correct">✓</b>' : shown && k === picked ? '<b class="mk no" aria-label="Your answer">✕</b>' : '') + '</button>';
      }).join("") + '</div>' +
      (shown ? '<div class="why ' + (picked === q.a ? "ok" : "no") + '"><span class="t">' + (picked === q.a ? "Correct" : (picked == null ? "Not attempted. Answer is " : "Answer is ") + "ABCDE"[q.a]) + '</span><p>' +
        (q.e ? h(q.e).replace(/\n/g, "<br>") : optHTML(q.o[q.a])) + '</p>' + (q.t && q.s && D.notes[tkey(q.s, q.t)] ? '<a class="why-n" href="' + learnHref(q.s, q.t) + '">Notes: ' + h(q.t) + arr() + '</a>' : '') + '</div>' : '') +
      '<div class="qnav"><button class="btn quiet sm" data-n="-1"' + (i === 0 ? " disabled" : "") + '>&#8592; Prev</button>' +
        '<button class="btn sm" data-n="1"' + (i === cfg.qs.length - 1 ? " disabled" : "") + '>Next' + arr() + '</button><span style="flex:1"></span>' +
        '<button class="btn quiet sm" data-fin="1">' + (cfg.finLabel || 'Finish') + arr() + '</button></div>';
    els("[data-p]", host).forEach(function (b) { b.addEventListener("click", function () { cfg.set(i, +b.dataset.p); draw(b.dataset.p); }); });
    els("[data-n]", host).forEach(function (b) { b.addEventListener("click", function () { go(i + +b.dataset.n); }); });
    el("[data-fin]", host).addEventListener("click", function () { cfg.done(false); });
    drawPads();
    if (refocus != null) { var onward = el('[data-n="1"]:not([disabled])', host) || el('[data-fin]', host); if (onward) onward.focus({ preventScroll: true }); }
  }
  function go(k) { if (k < 0 || k >= cfg.qs.length) return; i = k; if (cfg.onMove) cfg.onMove(k); draw(); window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }); }
  function drawPads() {
    var a = el("#pads"); if (!a) return;
    a.innerHTML = cfg.qs.map(function (q, k) {
      var v = cfg.get(k), c = "pad";
      if (v != null) c += cfg.hide ? " picked" : (v === q.a ? " ok" : " no");
      if (k === i) c += " here";
      return '<button class="' + c + '" data-j="' + k + '">' + (k + 1) + '</button>';
    }).join("");
    els("[data-j]", a).forEach(function (b) { b.addEventListener("click", function () { go(+b.dataset.j); }); });
    els("[data-jump]").forEach(function (b) { if (b.__w) return; b.__w = 1; b.addEventListener("click", function () {
      if (b.dataset.jump === "open") { var j = nextOpen(); if (j >= 0) go(j); return; }
      for (var k = 1; k <= cfg.qs.length; k++) { var x = (i + k) % cfg.qs.length, v = cfg.get(x); if (v != null && v !== cfg.qs[x].a) return go(x); }
    }); });
  }
  function nextOpen() { for (var k = 1; k <= cfg.qs.length; k++) { var j = (i + k) % cfg.qs.length; if (cfg.get(j) == null) return j; } return -1; }
  if (!cfg.hide) document.addEventListener("keydown", function qk(e) {
    if (!document.body.contains(host)) return document.removeEventListener("keydown", qk);
    if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName || "")) return;
    var q = cfg.qs[i], k = e.key, pick = /^[1-5]$/.test(k) ? +k - 1 : -1;
    if (pick >= 0 && pick < q.o.length && cfg.get(i) == null && !cfg.locked) { cfg.set(i, pick); draw(pick); e.preventDefault(); }
    else if (k === "ArrowRight" || (k === "Enter" && cfg.get(i) != null && e.target.tagName !== "BUTTON")) { e.preventDefault(); go(i + 1); }
    else if (k === "ArrowLeft") { e.preventDefault(); go(i - 1); }
    else if (k === "n" || k === "N") { var j = nextOpen(); if (j >= 0) go(j); }
  });
  host.__pads = function () {
    if (cfg.hide) return '<h4>Questions</h4><div class="pads" id="pads"></div>';
    var side = '<div class="pq-side"><button class="btn quiet sm" data-jump="open">Next unanswered</button><button class="btn quiet sm" data-jump="wrong">Review a wrong one</button></div>' +
      '<p class="pq-legend"><i class="ok"></i>Right <i class="no"></i>Wrong <i></i>Not tried</p>';
    if (innerWidth <= 900) return side + '<details class="pads-fold"><summary><h4>All ' + cfg.qs.length + ' questions</h4></summary><div class="pads" id="pads"></div></details>';
    return '<h4>Questions</h4><div class="pads" id="pads"></div>' + side;
  };
  host.__drawPads = drawPads;
  draw();
  return host;
}

/* ══════════ the exam hall ══════════
   The exam screen: one clock for the paper (the clock comes from the caller), a palette with the five
   exam states, and answers that count only after Save & Next. */
var EXFS = +lsGet("cw-exfs", 1);
function examHall(cfg) {
  var qs = cfg.qs, n = qs.length, i = Math.min(cfg.startAt ? cfg.startAt() : 0, n - 1), pend = null, timer = null, shownAt = Date.now();
  var host = document.createElement("div");
  host.className = "exam";
  document.body.classList.add("examining");
  var ST_ = { a: "Answered", na: "Not answered", nv: "Not visited", m: "Marked for review", am: "Answered and marked (will be evaluated)" };
  function state(k) { var v = cfg.get(k), m = cfg.getMark(k), vis = cfg.visited(k) || k === i; if (v != null && m) return "am"; if (v != null) return "a"; if (m) return "m"; return vis ? "na" : "nv"; }
  function counts() { var c = { a: 0, na: 0, nv: 0, m: 0, am: 0 }; for (var k = 0; k < n; k++) c[state(k)]++; return c; }
  function fmt(s) { s = Math.max(0, s); var m = Math.floor(s / 60), x = s % 60; return (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x; }
  function spent() { return Math.round(((cfg.timeOn(i) || 0) + (Date.now() - shownAt)) / 1000); }
  function keep() { cfg.addTime(i, Date.now() - shownAt); shownAt = Date.now(); }
  var secStart = {}; qs.forEach(function (q, k) { if (secStart[tk(q)] == null) secStart[tk(q)] = k; });
  var secList = Object.keys(secStart).sort(function (a, b) { return secStart[a] - secStart[b]; });
  function paint() {
    var q = qs[i], c = counts(), saved = cfg.get(i);
    if (pend === undefined) pend = saved;
    var dirty = pend !== saved;
    host.style.setProperty("--exfs", EXFS);
    host.innerHTML =
      '<div class="ex-top"><div class="ex-id"><b>' + h(cfg.title) + '</b><span>' + h(cfg.sub) + '</span></div>' +
        '<div class="ex-secs" role="tablist" aria-label="Sections">' + (cfg.secTabs ? cfg.secTabs.map(function (x) { return '<span class="' + x.st + '">' + (x.st === "gone" ? '&#128274; ' : '') + h(x.short) + '</span>'; }).join("") : secList.length > 1 ? secList.map(function (s) {
          return '<span class="' + (s === q.s ? "on" : "next") + '" data-sec="' + s + '" role="tab" tabindex="0">' + h(secOf(s).short) + '</span>'; }).join("") : '') + '</div>' +
        '<div class="ex-tools"><div class="ex-clock" id="exclk" role="timer" aria-live="off"><small>Time left</small><b>--:--</b></div>' +
          '<button class="ex-ib" data-x="fs-" aria-label="Smaller text">A−</button><button class="ex-ib" data-x="fs+" aria-label="Larger text">A+</button>' +
          '<button class="ex-ib" data-x="full" aria-label="Full screen">' + (document.fullscreenElement ? '⤡' : '⤢') + '</button>' +
          '<button class="ex-ib" data-x="help" aria-label="Instructions">?</button>' +
          '<button class="ex-ib ex-pal-b" data-x="pal" aria-label="Question palette">' + (c.a + c.am) + '/' + n + '</button></div></div>' +
      '<div class="ex-body"><div class="ex-main">' +
          '<div class="ex-qh"><b>Question ' + (i + 1) + '</b><span class="ex-mk">Marks <em class="p">+' + fmtM(plusOf(q, cfg.kind)) + '</em> <em class="m">−' + fmtM(minusOf(q, cfg.kind)) + '</em></span>' +
            '<span class="ex-tq">Time on this question <b id="extq">' + fmt(spent()) + '</b></span></div>' +
          '<div class="ex-q">' + (q.dir ? '<div class="brief"><span class="t">Directions</span>' + dirHTML(q.dir) + '</div>' : '') +
            '<div class="qstem">' + stemHTML(q) + '</div>' +
            '<div class="ex-opts" role="radiogroup" aria-label="Options">' + q.o.map(function (o, k) {
              return '<label class="ex-opt' + (pend === k ? ' on' : '') + '"><input type="radio" name="exo" value="' + k + '"' + (pend === k ? ' checked' : '') + '><i>' + "ABCDE"[k] + '</i><span>' + optHTML(o) + '</span></label>'; }).join("") + '</div>' +
            (dirty ? '<p class="ex-warn">' + (pend == null ? 'Response cleared but not saved.' : 'Not saved yet.') + ' Press <b>Save &amp; Next</b> to keep it.</p>' : '') + '</div>' +
          '<div class="ex-act"><button class="ex-b mark" data-x="mark">Mark for Review &amp; Next</button><button class="ex-b" data-x="clear">Clear Response</button><span class="ex-sp"></span>' +
            '<button class="ex-b" data-x="prev"' + (i ? '' : ' disabled') + '>Previous</button><button class="ex-b save" data-x="save">Save &amp; Next</button></div></div>' +
        '<div class="ex-side" id="exside"><div class="ex-who"><span>C</span><div><b>Candidate</b><small>' + TN[tk(q)] + '</small></div></div>' +
          '<ul class="ex-leg">' + ["a", "na", "nv", "m", "am"].map(function (s) { return '<li><i class="st ' + s + '">' + c[s] + '</i>' + ST_[s] + '</li>'; }).join("") + '</ul>' +
          '<div class="ex-grid">' + qs.map(function (x, k) { return tk(x) === tk(q) ? '<button class="st ' + state(k) + (k === i ? ' here' : '') + '" data-j="' + k + '" aria-label="Question ' + (k + 1) + ', ' + ST_[state(k)] + '">' + (k + 1) + '</button>' : ''; }).join("") + '</div>' +
          '<button class="ex-b save ex-sub" data-x="submit">' + h(cfg.finLabel || 'Submit paper') + '</button><a class="ex-exit" href="' + cfg.exit + '">Leave for now · the clock keeps running</a></div></div>';
    showTab(host); tick();
  }
  function go(k, save) { if (k < 0 || k >= n) return; keep(); if (save) cfg.set(i, pend); cfg.markVisited(i); i = k; pend = undefined; cfg.onMove(i); cfg.markVisited(i); paint(); var m = el(".ex-main", host); if (m) m.scrollTop = 0; }
  function saveNext() { cfg.set(i, pend); keep(); if (i < n - 1) go(i + 1); else { pend = undefined; paint(); summary(); } }
  function markNext() { cfg.set(i, pend); cfg.setMark(i, true); keep(); if (i < n - 1) go(i + 1); else { pend = undefined; paint(); } }
  function modal(html, wire) { var m = document.createElement("div"); m.className = "ex-modal"; m.innerHTML = '<div class="ex-mb" role="dialog" aria-modal="true">' + html + '</div>'; host.appendChild(m); wire(m, function () { m.remove(); }); var f = el("button", m); if (f) f.focus(); }
  function summary(timedOut) {
    var c = counts();
    if (timedOut) { finish(true); return; }
    var rows = [["Total questions", n], ["Answered", c.a], ["Not answered", c.na], ["Marked for review", c.m], ["Answered and marked", c.am], ["Not visited", c.nv]];
    modal('<h3>' + h(cfg.finLabel || 'Submit the paper') + '?</h3><p>' + h(cfg.lockNote || 'This ends the paper and scores it.') + '</p><table class="ex-sum"><tbody>' +
      rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join("") + '</tbody></table>' +
      '<div class="ex-mact"><button class="ex-b" data-m="no">No, go back</button><button class="ex-b save" data-m="yes">Yes, submit</button></div>', function (m, close) {
      el('[data-m="no"]', m).addEventListener("click", close);
      el('[data-m="yes"]', m).addEventListener("click", function () { close(); finish(false); });
    });
  }
  function finish(timedOut) { keep(); clearInterval(timer); document.removeEventListener("keydown", onKey); cfg.submit(timedOut); }
  function help() {
    modal('<h3>Instructions</h3><ul class="ex-help"><li>Pick an option, then press <b>Save &amp; Next</b>. A pick you do not save is not counted, as in the exam.</li>' +
      '<li><b>Mark for Review &amp; Next</b> saves your pick and flags the question. Answered and marked questions are evaluated.</li>' +
      '<li>' + (cfg.secTabs ? 'Each section has its own clock. When you submit a section or its time runs out, it locks and the next one starts.' : 'One clock for the paper. Move between sections with the tabs at the top.') + '</li>' +
      '<li>A wrong answer loses 0.25. A blank loses nothing.</li><li>Jumping with the number palette does not save your pick. To clear a pick, click it again.</li><li><b>Mouse only.</b> The CWC handout warns that pressing keys in the objective part locks the exam, so there are no keyboard shortcuts here.</li></ul>' +
      '<div class="ex-mact"><button class="ex-b save" data-m="ok">Back to the paper</button></div>', function (m, close) { el('[data-m="ok"]', m).addEventListener("click", close); });
  }
  function full() { if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {}); }
  function size(d) { EXFS = Math.max(0.85, Math.min(1.4, +(EXFS + d).toFixed(2))); lsSet("cw-exfs", EXFS); host.style.setProperty("--exfs", EXFS); }
  host.addEventListener("click", function (e) {
    var t = e.target.closest("[data-x],[data-j],[data-sec],input[name=exo]");
    if (!t) return;
    if (t.name === "exo") { pend = pend === +t.value ? null : +t.value; paint(); return; }
    if (t.dataset.j != null) { go(+t.dataset.j, false); host.classList.remove("pal-open"); return; }
    if (t.dataset.sec) { go(secStart[t.dataset.sec], false); return; }
    var x = t.dataset.x;
    if (x === "save") saveNext(); else if (x === "mark") markNext();
    else if (x === "clear") { pend = null; cfg.set(i, null); cfg.setMark(i, false); paint(); }
    else if (x === "prev") go(i - 1, false); else if (x === "submit") summary(false);
    else if (x === "full") full(); else if (x === "help") help();
    else if (x === "fs+") size(.05); else if (x === "fs-") size(-.05);
    else if (x === "pal") host.classList.toggle("pal-open");
  });
  function onKey(e) {
    if (!document.body.contains(host)) { document.removeEventListener("keydown", onKey); return; }
    if (el(".ex-modal", host)) { if (e.key === "Escape") { var mm = el(".ex-modal", host); if (mm) mm.remove(); } return; }
  }
  document.addEventListener("keydown", onKey);
  function tick() {
    var c = el("#exclk", host), s = Math.round((cfg.deadline() - Date.now()) / 1000);
    if (c) { el("b", c).textContent = fmt(s); c.classList.toggle("low", s < 300); c.classList.toggle("crit", s < 60); }
    var tq = el("#extq", host); if (tq) tq.textContent = fmt(spent());
    if (s <= 0) finish(true);
  }
  timer = setInterval(function () { if (!document.body.contains(host)) { clearInterval(timer); document.removeEventListener("keydown", onKey); return; } tick(); }, 500);
  cfg.markVisited(i);
  pend = undefined; paint();
  return host;
}

/* ══════════ notes ══════════ */
var PYQ_RE = /\s*((?:\{(?:PYQ|CWC)(?: [\d, ]+)?\}\s*)+)$/;
function hx(s) {
  s = s == null ? "" : String(s);
  var m = s.match(PYQ_RE);
  if (!m) return { t: hb(s), hot: false };
  var tags = "", re = /\{(PYQ|CWC)(?: ([\d, ]+))?\}/g, x, uiic = false;
  while ((x = re.exec(m[1]))) {
    var ys = x[2] ? x[2].split(/,\s*/).filter(Boolean) : [];
    if (x[1] === "CWC") { uiic = true; tags += ' <span class="pyq y26" title="Asked in CWC' + (ys.length ? ": " + ys.join(", ") : "") + '">CWC' + (ys.length ? " " + ys.map(function (y) { return "’" + y.slice(2); }).join(" ") : "") + '</span>'; continue; }
    tags += ' <span class="pyq" title="Asked in another exam' + (ys.length ? ": " + ys.join(", ") : "") + '">' + (ys.length ? "Asked " + ys.map(function (y) { return "’" + y.slice(2); }).join(" ") : "Asked") + '</span>';
  }
  return { t: hb(s.replace(PYQ_RE, "")) + tags, hot: true, uiic: uiic };
}
function nb(b) {
  var t = b.title || b.imp ? '<h4 class="nb-t">' + (b.imp ? '<span class="mr">Must read</span>' : '') + hb(b.title || "") + '</h4>' : '';
  var any = false;
  function li(x) { var r = hx(x); any = any || r.hot; return '<li' + (r.hot ? ' class="hot"' : '') + '>' + r.t + '</li>'; }
  var out = "";
  switch (b.type) {
    case "points": out = '<ul class="pts">' + (b.items || []).map(li).join("") + '</ul>'; break;
    case "table": out = '<div class="nt-scroll"><table><thead><tr>' + (b.cols || []).map(function (c) { return '<th>' + h(c) + '</th>'; }).join("") + '</tr></thead><tbody>' +
      (b.rows || []).map(function (r) {
        var hot = false, cells = r.map(function (c, i) { var x = hx(c); hot = hot || x.hot; return i ? '<td>' + x.t + '</td>' : '<th scope="row">' + x.t + '</th>'; }).join("");
        any = any || hot; return '<tr' + (hot ? ' class="hot"' : '') + '>' + cells + '</tr>'; }).join("") + '</tbody></table></div>'; break;
    case "timeline": out = '<ol>' + (b.items || []).map(function (x) { var r = hx(x.what); any = any || r.hot;
      return '<li' + (r.hot ? ' class="hot"' : '') + '><b>' + h(x.when) + '</b><span>' + r.t + '</span></li>'; }).join("") + '</ol>'; break;
    case "pairs": out = '<div class="np">' + (b.items || []).map(function (x) { var r = hx(x.b); any = any || r.hot;
      return '<div' + (r.hot ? ' class="hot"' : '') + '><b>' + h(x.a) + '</b><i aria-hidden="true"></i><span>' + r.t + '</span></div>'; }).join("") + '</div>'; break;
    case "compare": out = '<div class="nc" style="--n:' + (b.items || []).length + '">' + (b.items || []).map(function (x) { return '<div><h5>' + h(x.title) + '</h5><ul class="pts">' + (x.points || []).map(li).join("") + '</ul></div>'; }).join("") + '</div>'; break;
    case "chain": out = '<div class="chn">' + (b.items || []).map(function (x) {
      var r = hx(x.note || ""), nodes = (x.nodes || []).slice(), last = hx(nodes.pop()); any = any || r.hot || last.hot;
      return '<div class="chn-r' + (r.hot || last.hot ? ' hot' : '') + '"><div class="chn-n">' + nodes.map(function (n) { return '<span>' + h(n) + '</span>'; }).join('<i aria-hidden="true"></i>') +
        (nodes.length ? '<i aria-hidden="true"></i>' : '') + '<span>' + last.t + '</span></div>' + (x.note ? '<p>' + r.t + '</p>' : '') + '</div>'; }).join("") + '</div>'; break;
    case "flow": out = '<ol>' + (b.steps || []).map(function (x) { var r = hx(x); any = any || r.hot; return '<li><span>' + r.t + '</span></li>'; }).join("") + '</ol>'; break;
    case "mnemonic": return '<div class="nb nb-mn' + (b.imp ? ' imp' : '') + '"><h4 class="nb-t">' + h(b.title || "Mnemonic") + '</h4><div class="mn-k">' + h(b.key) + '</div><div class="mn-l' + ((b.lines || []).some(function (x) { return String(x.l).length > 2; }) ? ' mn-w' : '') + '">' +
      (b.lines || []).map(function (x) { return '<div><b>' + h(x.l) + '</b><span>' + h(x.t) + '</span></div>'; }).join("") + '</div>' + (b.note ? '<p class="mn-n">' + h(b.note) + '</p>' : '') + '</div>';
    case "callout": var tone = { remember: "Remember", tip: "Tip", trap: "Trap", story: "The story" }[b.tone] || "Note", cb = hx(b.body);
      return '<div class="nb nb-co co-' + h(b.tone || "remember") + (cb.hot ? ' has-hot' : '') + '"><span class="co-k">' + hb(b.title || tone) + '</span><p>' + cb.t + '</p></div>';
    case "formula": out = '<div class="fxg">' + (b.items || []).map(function (f) { return '<div class="fxc"><code class="fxm">' + mx(f.f) + '</code>' + (f.note ? '<span>' + mx(f.note) + '</span>' : '') + '</div>'; }).join("") + '</div>'; break;
    case "fig": return '<figure class="nb nb-fig">' + (b.title ? '<h4 class="nb-t">' + hb(b.title) + '</h4>' : '') + '<div class="fig-s">' + svgSafe(b.svg) + '</div>' + (b.cap ? '<figcaption>' + hx(b.cap).t + '</figcaption>' : '') + '</figure>';
    case "solve": return solveHTML(b);
    case "work": return workHTML(b);
    case "method": return '<div class="nb nb-method' + (b.imp ? ' imp' : '') + '">' + (b.title ? '<h4 class="nb-t">' + hb(b.title) + '</h4>' : '<h4 class="nb-t">Method</h4>') +
      '<ol class="mth">' + (b.steps || []).map(function (x, i) { return '<li><span class="mth-n">' + (i + 1) + '</span><span class="mth-t">' + mx(x) + '</span></li>'; }).join("") + '</ol>' + (b.note ? '<p class="mth-note">' + mx(b.note) + '</p>' : '') + '</div>';
    case "text": return '<div class="nb nb-text' + (b.imp ? ' imp' : '') + '">' + t + (b.paras || []).map(function (x) { var r = hx(x); return '<p' + (r.hot ? ' class="hot"' : '') + '>' + r.t + '</p>'; }).join("") + '</div>';
    default: return "";
  }
  var cls = { points: "nb-pts", table: "nb-tab", timeline: "nb-tl", pairs: "nb-pairs", compare: "nb-cmp", chain: "nb-chain", flow: "nb-flow", formula: "nb-fx" }[b.type];
  return '<div class="nb ' + cls + (b.imp ? ' imp' : '') + (any ? ' has-hot' : '') + '">' + t + out + '</div>';
}
/* maths, written the way it is on a whiteboard: [[a/b]] is a stacked fraction, ==x== is highlighted, `x` is a maths run */
function mx(s) {
  var r = hx(s), t = r.t;
  t = t.replace(/\[\[([^\]\/]+)\/([^\]]+)\]\]/g, '<span class="fr"><i>$1</i><i>$2</i></span>')
       .replace(/==([^=]+)==/g, '<mark>$1</mark>')
       .replace(/`([^`]+)`/g, '<span class="mm">$1</span>');
  return t;
}
/* a worked example as a whiteboard: the question, one line per step (big maths, a few words on what was done), the answer boxed.
   rows with "hide" stay covered until tapped, for "Your turn" examples */
function workHTML(b) {
  var turn = (b.rows || []).some(function (x) { return x.hide; });
  return (b.title ? '<h4 class="nb-t sol-g">' + hb(b.title) + '</h4>' : '') + '<div class="nb nb-work' + (turn ? ' turn' : '') + (/CWC/i.test(b.src || "") ? ' has-hot' : '') + '">' +
    (b.src || turn ? '<div class="wk-h">' + (turn ? '<span class="wk-k">Your turn</span>' : '<span class="wk-k">Worked example</span>') + (b.src ? '<span class="pyq' + (/CWC/i.test(b.src) ? ' y26' : '') + '">' + h(b.src) + '</span>' : '') + '</div>' : '') +
    (b.q ? '<p class="wk-q">' + mx(b.q) + '</p>' : '') +
    (b.fig ? '<div class="fig-s wk-fig">' + svgSafe(b.fig) + '</div>' : '') +
    '<ol class="wk">' + (b.rows || []).map(function (x, i) {
      var inner = '<span class="wk-m">' + mx(x.m) + '</span>' + (x.n ? '<span class="wk-n">' + mx(x.n) + '</span>' : '');
      return '<li class="' + (x.ans ? 'ans' : '') + (x.hide ? ' hide' : '') + '"' + (x.hide ? ' tabindex="0" role="button" aria-label="Tap to reveal this step"' : '') + '>' +
        '<span class="wk-i">' + (x.ans ? '✓' : i + 1) + '</span><div class="wk-b">' + inner + '</div></li>';
    }).join("") + '</ol>' +
    (b.tip ? '<p class="wk-tip"><span>Shortcut</span>' + mx(b.tip) + '</p>' : '') + '</div>';
}
document.addEventListener("click", function (e) { var li = e.target.closest && e.target.closest(".nb-work li.hide"); if (li) li.classList.remove("hide"); });
var SVG_EL = /^(svg|g|line|path|circle|ellipse|rect|polygon|polyline|text|tspan|title)$/,
  SVG_AT = /^(viewBox|class|d|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|points|transform|text-anchor|dominant-baseline|dx|dy|stroke-dasharray|role|aria-label)$/;
function svgSafe(src) {
  if (!src || typeof DOMParser === "undefined") return "";
  try {
    var doc = new DOMParser().parseFromString(String(src), "image/svg+xml"), root = doc.documentElement;
    if (!root || root.nodeName !== "svg" || doc.getElementsByTagName("parsererror").length) return "";
    (function clean(n) {
      Array.prototype.slice.call(n.children).forEach(function (c) { if (!SVG_EL.test(c.nodeName)) n.removeChild(c); else clean(c); });
      Array.prototype.slice.call(n.attributes).forEach(function (a) { if (!SVG_AT.test(a.name)) n.removeAttribute(a.name); });
      var c = n.getAttribute && n.getAttribute("class"); if (c) n.setAttribute("class", c.replace(/\bbar(2?)\b/g, "cbar$1"));
    })(root);
    root.setAttribute("xmlns", "http://www.w3.org/2000/svg"); root.setAttribute("role", "img");
    root.removeAttribute("width"); root.removeAttribute("height");
    return new XMLSerializer().serializeToString(root);
  } catch (e) { return ""; }
}
document.addEventListener("click", function (e) {
  var s = e.target.closest ? e.target.closest(".fig-s") : null;
  if (!s || s.closest(".figzoom") || e.target.closest("a,button")) return;
  var svg = s.querySelector("svg"); if (!svg) return;
  var z = document.createElement("div"); z.className = "figzoom"; z.setAttribute("role", "dialog"); z.setAttribute("aria-label", "Diagram, enlarged");
  var wrap = s.closest("figure, .nb-sol"), cap = wrap && (wrap.querySelector("figcaption") || wrap.querySelector(".nb-t") || wrap.querySelector(".sol-q"));
  z.innerHTML = '<button class="fz-x" type="button">Close</button><div class="fz-in fig-s"></div><p class="fz-c"></p>';
  z.querySelector(".fz-in").appendChild(svg.cloneNode(true));
  if (cap) z.querySelector(".fz-c").textContent = cap.textContent;
  function close() { z.remove(); document.removeEventListener("keydown", onk); }
  function onk(ev) { if (ev.key === "Escape") close(); }
  z.addEventListener("click", function (ev) { if (ev.target === z || ev.target.classList.contains("fz-x") || ev.target.classList.contains("fz-c")) close(); });
  document.addEventListener("keydown", onk);
  document.body.appendChild(z); z.querySelector(".fz-x").focus();
});
document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-print]")) window.print(); });
function solveHTML(b) {
  var L = "ABCDE", a = String(b.a || "").trim(), o = b.o || [];
  var ok = o.findIndex ? o.findIndex(function (x) { return String(x).trim() === a; }) : -1;
  var pyq = b.src && !/^practice/i.test(b.src);
  return (b.title ? '<h4 class="nb-t sol-g">' + hb(b.title) + '</h4>' : '') + '<div class="nb nb-sol has-hot">' +
    '<div class="sol-h"><span class="sol-k">' + (pyq ? "Solved PYQ" : "Worked example") + '</span>' + (pyq ? '<span class="pyq' + (/CWC/i.test(b.src) ? ' y26' : '') + '">' + h(b.src) + '</span>' : '') + '</div>' +
    '<p class="sol-q">' + mx(b.q) + '</p>' + (b.svg ? '<div class="fig-s sol-fig">' + svgSafe(b.svg) + '</div>' : '') +
    (o.length ? '<ol class="sol-o">' + o.map(function (x, i) { return '<li' + (i === ok ? ' class="ok"' : '') + '><b>' + L[i] + '</b><span>' + h(x) + '</span></li>'; }).join("") + '</ol>' : '') +
    '<details class="sol-d"><summary><span>Show the full solution</span></summary><ol class="sol-st">' + (b.steps || []).map(function (x) { return '<li>' + mx(x) + '</li>'; }).join("") + '</ol>' +
      '<p class="sol-a"><span>Answer</span><b>' + h(a) + '</b></p>' + (b.trick ? '<p class="sol-tr"><span>Shortcut</span>' + h(b.trick) + '</p>' : '') + '</details></div>';
}
var YLD = { high: "Asked often", med: "Asked sometimes", medium: "Asked sometimes" };
var noteMode = lsGet("cw-note-mode", "recap"), noteLens = "", tocOff = lsGet("cw-toc", "on") === "off";
function notesV4(N) {
  var R = N.recap || {}, C = N.chapters || [];
  var SH = (N.short || {}).blocks || [];
  var recap = SH.length ? '<div class="nv-recap nv-short">' + SH.map(nb).join("") + '</div>' : '<div class="nv-recap"><ol class="rc-lines">' + (R.lines || []).map(function (x) { var r = hx(x); return '<li' + (r.hot ? ' class="hot"' : '') + '>' + r.t + '</li>'; }).join("") + '</ol></div>';
  var full = '<div class="nv-full">' +
    '<div class="nv-pick"><button class="nv-prev" aria-label="Previous chapter">&#8249;</button>' +
      '<button class="nv-pk" aria-haspopup="dialog"><span class="nv-pn">Chapter 1 of ' + C.length + '</span><b class="nv-pt">' + h((C[0] || {}).h || "") + '</b><i aria-hidden="true">&#9662;</i></button>' +
      '<button class="nv-next" aria-label="Next chapter">&#8250;</button></div>' +
    '<div class="nv-sheet" hidden><div class="nv-sh-bg"></div><div class="nv-sh-in" role="dialog" aria-label="Chapters"><div class="nv-sh-h"><b>Chapters</b><button class="nv-sh-x" aria-label="Close">&#215;</button></div>' +
      C.map(function (c, i) { return '<button data-go="' + i + '"><span>' + (i + 1) + '</span>' + h(c.h) + '</button>'; }).join("") + '</div></div>' +
    '<button class="nv-tocb" data-toct aria-label="Show chapters"><span aria-hidden="true">&#9776;</span> Chapters</button>' +
    '<nav class="nv-toc" aria-label="Chapters"><div class="nv-toch"><b>Chapters</b><button data-toct aria-label="Hide chapters">&#8249;</button></div>' + C.map(function (c, i) { return '<a href="#nch-' + i + '" data-nch="' + i + '"' + (c.yield === "high" ? ' class="hy" title="Asked often"' : '') + '><span>' + (i + 1) + '</span>' + h(c.h) + '</a>'; }).join("") + '</nav>' +
    '<div class="nv-chs">' + C.map(function (c, i) {
      return '<article class="nch' + (/\{PYQ|\{CWC|"type":"solve"/.test(JSON.stringify(c.blocks || [])) ? ' has-hot' : '') + '" id="nch-' + i + '"><header><span class="nch-n">Chapter ' + (i + 1) + (YLD[c.yield] ? '<em class="yl yl-' + (c.yield === "med" ? "medium" : c.yield) + '">' + YLD[c.yield] + '</em>' : '') + '</span><h3>' + h(c.h) + '</h3></header>' +
        (c.intro ? '<p class="nch-in">' + h(c.intro) + '</p>' : '') + (c.blocks || []).map(nb).join("") + '</article>'; }).join("") + '</div></div>';
  var CS = JSON.stringify(C), hot1 = (CS.match(/\{(PYQ|CWC)/g) || []).length, nu = (CS.match(/\{CWC/g) || []).length + (CS.match(/"src":"[^"]*CWC/g) || []).length, hot = hot1 + (CS.match(/"type":"solve"/g) || []).length, nimp = (CS.match(/"imp":true/g) || []).length;
  var mode = noteMode === "recap" ? "recap" : "full";
  var L = [["", "All notes"]].concat(nu ? [["y26", "Asked by CWC · " + nu]] : [], hot ? [["asked", "Asked in exams"]] : [], nimp ? [["imp", "Must read · " + nimp]] : []);
  var lens = L.some(function (x) { return x[0] === noteLens; }) ? noteLens : "";
  return '<div class="nv" data-mode="' + mode + '" data-lens="' + lens + '" data-toc="' + (tocOff ? "off" : "on") + '">' +
    (L.length > 1 ? '<div class="nv-lens"><span class="nv-lk">' + (hot1 ? '<span class="pyq">Asked</span> ' + hot1 + ' lines asked in CWC and other papers' : 'Solved questions in the chapters') + '</span>' +
      '<div class="nv-lseg" role="radiogroup" aria-label="Show">' + L.map(function (x) { return '<button role="radio" data-lens="' + x[0] + '" aria-checked="' + (x[0] === lens) + '"' + (x[0] === "imp" ? ' class="limp"' : x[0] === "y26" ? ' class="l26"' : '') + '>' + h(x[1]) + '</button>'; }).join("") + '</div></div>' : '') +
    '<div class="nv-seg" role="tablist" aria-label="Notes view" style="--n:2"><button role="tab" data-nm="recap" aria-selected="' + (mode === "recap") + '">Short notes <small>' + (SH.length ? 'one sheet' : (R.lines || []).length + ' lines') + '</small></button>' +
      '<button role="tab" data-nm="full" aria-selected="' + (mode === "full") + '">Full notes <small>' + C.length + ' chapters</small></button><i aria-hidden="true"></i></div>' +
    '<div class="nv-body">' + recap + full + '</div></div>';
}
/* easy words: the first time a hard word appears in a view it gets a dotted line; tapping it opens a plain meaning */
var GL = null;
function glIndex() {
  if (GL) return GL;
  var T = (D.easy || {}).terms || [], map = {}, alts = [];
  T.forEach(function (t, i) { t.a.forEach(function (w) { map[w.toLowerCase()] = i; alts.push(w); }); });
  alts.sort(function (a, b) { return b.length - a.length; });
  GL = { T: T, map: map, re: alts.length ? new RegExp("(^|[^A-Za-z-])(" + alts.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(s?)(?![A-Za-z-])", "i") : null };
  return GL;
}
function glMark(root) {
  var G = glIndex(); if (!G.re || !root) return;
  var seen = {}, W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
    return n.parentElement.closest("h1,h2,h3,h4,button,a,summary,svg,code,.pyq,.nch-n,.mm,.fr,.nv-pick,.nv-toc,.nv-sheet,thead") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), L = [], n;
  while ((n = W.nextNode())) L.push(n);
  L.forEach(function (n) {
    var from = 0, m;
    while ((m = n.data.slice(from).match(G.re))) {
      var at = from + m.index + m[1].length, len = m[2].length + m[3].length, i = G.map[m[2].toLowerCase()];
      if (seen[i]) { from = at + len; continue; }
      seen[i] = 1;
      var w = n.splitText(at), rest = w.splitText(len), b = document.createElement("button");
      b.type = "button"; b.className = "gl"; b.dataset.gl = i; b.setAttribute("aria-label", w.data + ", show the easy meaning"); b.textContent = w.data;
      w.parentNode.replaceChild(b, w); n = rest; from = 0;
    }
  });
}
function glClose() { var p = el(".glp"); if (p) p.remove(); els(".gl.on").forEach(function (x) { x.classList.remove("on"); }); }
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest(".gl"), was = b && b.classList.contains("on");
  if (e.target.closest && e.target.closest(".glp") && !e.target.closest(".glp-x")) return;
  glClose(); if (!b || was) return;
  var t = glIndex().T[+b.dataset.gl], p = document.createElement("div");
  p.className = "glp"; p.setAttribute("role", "status");
  p.innerHTML = '<button class="glp-x" aria-label="Close">&#215;</button><b>' + h(t.w) + '</b><p>' + h(t.m) + '</p>' + (t.e ? '<p class="glp-e"><i>Example</i> ' + h(t.e) + '</p>' : '');
  document.body.appendChild(p); b.classList.add("on");
  if (innerWidth > 720) { var r = b.getBoundingClientRect(); p.style.left = Math.max(12, Math.min(innerWidth - 352, r.left)) + "px"; p.style.top = (r.bottom + p.offsetHeight + 16 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - p.offsetHeight - 8)) + "px"; }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") glClose(); });
window.addEventListener("hashchange", glClose);
function wireNotes() {
  var nv = el(".nv"); if (!nv) return;
  els("[data-toct]", nv).forEach(function (b) { b.addEventListener("click", function () { tocOff = !tocOff; nv.dataset.toc = tocOff ? "off" : "on"; lsSet("cw-toc", tocOff ? "off" : "on"); }); });
  els(".nv-chs .nb.imp", nv).forEach(function (b) { var c = b.closest(".nch"); if (c) c.classList.add("hasimp"); });
  // what CWC itself asked: the "Asked by CWC" view keeps just those lines, blocks and chapters
  els(".nv-chs .pyq.y26", nv).forEach(function (p) {
    var line = p.closest(".pts li, tr, .np > div, .nb-tl li, .chn-r, .nb-co, .nb-sol, .nb-text p"); if (line) line.classList.add("y26");
    var b = p.closest(".nb"); if (b) b.classList.add("has26");
    var c = p.closest(".nch"); if (c) c.classList.add("has26");
  });
  els("[data-lens]", el(".nv-lens", nv) || nv).forEach(function (b) { if (b === nv) return; b.addEventListener("click", function () {
    noteLens = b.dataset.lens; nv.dataset.lens = noteLens;
    els(".nv-lseg [data-lens]", nv).forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
    if (noteLens && noteMode !== "full") { var fb = el('[data-nm="full"]', nv); if (fb) fb.click(); }
    refreshPicker();
  }); });
  els("[data-nm]", nv).forEach(function (b) { b.addEventListener("click", function () {
    noteMode = b.dataset.nm; nv.dataset.mode = noteMode; lsSet("cw-note-mode", noteMode);
    els("[data-nm]", nv).forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); });
    var M = window.Motion, body = el(noteMode === "recap" ? ".nv-recap" : ".nv-full", nv);
    if (M && !reduceMotion()) M.animate(body, { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0)"] }, { duration: 0.3, ease: [0.23, 1, 0.32, 1] });
  }); });
  var links = els("[data-nch]", nv);
  links.forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); var t = document.getElementById("nch-" + a.dataset.nch); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }); });
  var chs = els(".nch", nv), cur = 0, pn = el(".nv-pn", nv), pt = el(".nv-pt", nv), sheet = el(".nv-sheet", nv);
  function shown() { return chs.filter(function (c) { return getComputedStyle(c).display !== "none"; }); }
  function go(i) { var t = chs[Math.max(0, Math.min(chs.length - 1, i))]; if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function step(d) {
    var v = shown(), k = v.indexOf(chs[cur]);
    if (k < 0) { k = v.findIndex(function (c) { return chs.indexOf(c) > cur; }); k = k < 0 ? v.length - 1 : d > 0 ? k - 1 : k; }
    var t = v[Math.max(0, Math.min(v.length - 1, k + d))]; if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function mark(i) {
    cur = i; var v = shown(), k = v.indexOf(chs[i]);
    links.forEach(function (a) { a.classList.toggle("on", +a.dataset.nch === i); });
    if (pn) { pn.textContent = "Chapter " + (i + 1) + (v.length < chs.length && k >= 0 ? " · " + (k + 1) + " of " + v.length + " shown" : " of " + chs.length); pt.textContent = (el("h3", chs[i]) || {}).textContent || ""; }
    els("[data-go]", nv).forEach(function (b) { b.classList.toggle("on", +b.dataset.go === i); });
    var pv = el(".nv-prev", nv), nx = el(".nv-next", nv); if (pv) pv.disabled = k <= 0; if (nx) nx.disabled = k < 0 || k >= v.length - 1;
  }
  function refreshPicker() {
    var v = shown();
    links.forEach(function (a) { a.hidden = v.indexOf(chs[+a.dataset.nch]) < 0; });
    els("[data-go]", nv).forEach(function (b) { b.hidden = v.indexOf(chs[+b.dataset.go]) < 0; });
    mark(v.indexOf(chs[cur]) >= 0 || !v.length ? cur : chs.indexOf(v[0]));
  }
  function openSheet(on) {
    if (!sheet) return;
    var M = window.Motion, box = el(".nv-sh-in", sheet);
    if (on) { sheet.hidden = false; document.body.style.overflow = "hidden"; var cb = el('[data-go="' + cur + '"]', sheet); if (cb) cb.scrollIntoView({ block: "center" });
      if (M && !reduceMotion()) { M.animate(box, { transform: ["translateY(100%)", "translateY(0)"] }, { type: "spring", bounce: 0, duration: 0.4 }); M.animate(el(".nv-sh-bg", sheet), { opacity: [0, 1] }, { duration: 0.2 }); } }
    else { document.body.style.overflow = ""; if (M && !reduceMotion()) M.animate(box, { transform: "translateY(100%)" }, { duration: 0.22, ease: [0.23, 1, 0.32, 1] }).then(function () { sheet.hidden = true; }); else sheet.hidden = true; }
  }
  var pk = el(".nv-pk", nv);
  if (pk) {
    pk.addEventListener("click", function () { openSheet(true); });
    el(".nv-prev", nv).addEventListener("click", function () { step(-1); });
    el(".nv-next", nv).addEventListener("click", function () { step(1); });
    el(".nv-sh-bg", nv).addEventListener("click", function () { openSheet(false); });
    el(".nv-sh-x", nv).addEventListener("click", function () { openSheet(false); });
    els("[data-go]", nv).forEach(function (b) { b.addEventListener("click", function () { openSheet(false); go(+b.dataset.go); }); });
    document.addEventListener("keydown", function esc(e) { if (!document.body.contains(nv)) return document.removeEventListener("keydown", esc); if (e.key === "Escape" && !sheet.hidden) openSheet(false); });
  }
  var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) mark(chs.indexOf(x.target)); }); }, { rootMargin: "-30% 0px -60% 0px" });
  chs.forEach(function (c) { io.observe(c); });
  refreshPicker();
}

/* ══════════ views ══════════ */
var V = {};
function blank(msg) { return '<div class="blank"><b>Not found</b><p>' + h(msg || "That page does not exist.") + '</p><a class="btn key" href="#/" style="margin-top:20px">Home' + arr() + '</a></div>'; }
function foot() {
  return '<footer class="foot">CWC 2026, Advertisement CWC/I-Manpower/DR/Rectt/2026/01. Junior Executive (General) and Assistant Manager (General).<br>' +
    'Written for this site from the official notice and public sources. Rebuilt papers use new wording and numbers. Your call letter and cwceportal.com have the last word. Not affiliated with CWC or IBPS.</footer>';
}
function secTone(k) { return secOf(k).tone || "q"; }

/* ── home ── */
function todayPlan() {
  var t = ymd(new Date()), P = D.plan || [];
  // the latest entry on or before today
  var k = -1; for (var i = 0; i < P.length; i++) if (P[i].date <= t) k = i;
  if (k < 0) k = 0;
  return P.length ? { d: P[k], i: k } : null;
}
/* ── the two posts ── */
var PAT = {
  JE: { code: "07", name: "Junior Executive (General)", short: "Junior Executive", ab: "JE", posts: "78 posts, 11 for SC", pay: "Rs 29,000 to 93,000 (S-V)", bond: "Rs 50,000 for two years",
    secs: [["R", "Reasoning & Computer Aptitude", 50, 45, "Hindi and English"], ["Q", "Data Analysis & Interpretation and Quantitative Aptitude", 50, 45, "Hindi and English"], ["G", "General Awareness", 50, 25, "Hindi and English"], ["E", "English Language", 50, 35, "English"], ["D", "Descriptive: Language & Comprehension", 2, 30, "English"]] },
  AM: { code: "01", name: "Assistant Manager (General)", short: "Assistant Manager", ab: "AM", posts: "70 posts, 9 for SC", pay: "Rs 40,000 to 1,40,000 (E-1)", bond: "Rs 1,00,000 for two years",
    secs: [["R", "Reasoning & Computer Aptitude", 60, 50, "Hindi and English"], ["E", "English Language", 40, 25, "English"], ["Q", "Data Analysis & Interpretation and Quantitative Aptitude", 60, 50, "Hindi and English"], ["G", "General Awareness", 40, 25, "Hindi and English"], ["D", "Descriptive: Language & Comprehension", 2, 30, "English"]] }
};
var TN = { R: "Reasoning & Computer", Q: "Quant & DI", E: "English", G: "General Awareness", D: "Descriptive" }, TS = { R: "Reasoning", Q: "Quant", E: "English", G: "GA", D: "Typed" };
var POST = lsGet("cw-post", "JE") === "AM" ? "AM" : "JE";
function seg() { return '<div class="seg reveal" role="group" aria-label="Choose the post">' + ["JE", "AM"].map(function (k) { return '<button data-post="' + k + '" aria-pressed="' + (POST === k) + '">' + PAT[k].short + '</button>'; }).join("") + '</div>'; }
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-post]"); if (!b || b.dataset.post === POST) return;
  POST = b.dataset.post; lsSet("cw-post", POST); var y = scrollY; route(); window.scrollTo(0, y);
  var n = el('[data-post="' + POST + '"]'); if (n) n.focus({ preventScroll: true });
});
/* 180 minutes drawn to scale: each block is one locked section */
function clockBar(k) {
  return '<div class="cbar reveal" role="img" aria-label="' + h(PAT[k].secs.map(function (s) { return TN[s[0]] + " " + s[3] + " minutes"; }).join(", ")) + '">' + PAT[k].secs.map(function (s) {
    return '<div class="cb t-' + (secOf(s[0]).tone || "q") + (s[0] === "D" ? " cb-d" : "") + '" style="flex-grow:' + s[3] + '"><b>' + TS[s[0]] + '</b><span>' + s[2] + ' Q</span><em>' + s[3] + '<small> min</small></em></div>'; }).join("") + '</div>';
}
function hallTimes() { return (D.target || {}).when || {}; }

V[""] = function () {
  var t = totals(), d = daysTo(EXAM), hist = mockHistory(), last = hist[hist.length - 1], P = PAT[POST], T = ((D.target || {}).posts || {})[POST], nErr = errList().length;
  var full = D.papers.filter(function (p) { return p.post === POST && p.full; }), nx = full.filter(function (p) { var a = att(p.id); return !a || !a.done; })[0] || full[0];
  var tp = todayPlan(), next = [];
  if (tp) tp.d.tasks.forEach(function (x, k) { var id = tp.d.date + "t" + k; if (!ST.plan[id] && next.length < 4) next.push([x.href || "#/plan", x.t, x.d || "", x.when]); });
  function card(href, k, b, dd) { return '<a class="ld-band reveal ex-band" href="' + href + '"><span class="ld-k">' + k + '</span><b>' + b + '</b><span class="d">' + dd + '</span></a>'; }
  return '<section class="head home-h"><span class="kicker reveal">Central Warehousing Corporation · 31 December 2026</span>' +
      '<h1 class="page-h reveal">' + (d ? d + ' day' + (d === 1 ? '' : 's') + ' left.' : 'Exam day.') + '</h1>' +
      '<p class="lede reveal">Two posts, one syllabus. Pick a post to see its clock, its mocks and its target. Everything you study counts for both.</p>' + seg() + clockBar(POST) +
      '<p class="muted reveal cb-n">' + P.name + ': 200 marks of questions and 30 marks typed, in 3 hours. Each section locks when its time ends.</p>' +
      '<div class="reveal hb">' + (nx ? '<a class="btn key" href="#/mock/' + nx.id + '">' + (att(nx.id) && !att(nx.id).done ? 'Resume ' : 'Start ') + h(nx.label) + arr() + '</a>' : '') + '<a class="btn quiet" href="#/short">Short notes' + arr() + '</a></div></section>' +
    ((D.asked || []).length ? '<a class="ld-band reveal ex-band" style="margin-top:22px" href="#/asked"><span class="ld-k">New: reports from 28 and 29 December</span><b>The typed paper had a letter</b><span class="d">Candidates of the Technical posts report an essay for 20 marks and a letter for 10. See what else came this week.</span></a>' : '') +
    (next.length ? '<section class="band next-up"><div class="band-h"><h2 class="sec-h reveal">' + h(tp.d.t) + '</h2><a class="muted reveal" href="#/plan">The plan' + arr() + '</a></div><div class="list" style="margin-top:18px">' + next.map(function (x, i) {
      return '<a class="item reveal" href="' + x[0] + '"><span class="num">' + (i + 1) + '</span><span><span class="t">' + h(x[1]) + '</span>' + (x[2] || x[3] ? '<span class="d">' + (x[3] ? '<b>' + h(x[3]) + '</b> ' : '') + h(x[2]) + '</span>' : '') + '</span></a>'; }).join("") + '</div></section>' : '') +
    '<div class="two" style="margin-top:6px">' + card("#/lastday", "One page", "Last-day sheet", "The lines, formulas and traps to read on the 30th and on the way to the centre.") +
      card("#/target", "SC category", "Cut-off and target", T ? h(T.line) : "What earlier exams needed and what to aim for.") +
      card("#/exam", "Official", "Pattern and hall rules", "What is the same for both posts, what differs, and what to carry.") +
      card("#/write", "30 marks, own pass mark", "Typed answers", "One essay and one letter in 30 minutes, with models to compare.") + '</div>' +
    '<div class="stats reveal">' +
      '<div class="stat"><div class="k">Last mock</div><div class="v">' + (last ? fmtM(last.s.marks) + '<small> / ' + fmtM(last.s.max) + '</small>' : '–') + '</div><div class="s">' + (last ? h(last.p.label) : 'none yet') + '</div></div>' +
      '<div class="stat"><div class="k">Accuracy</div><div class="v">' + (t.acc == null ? '–' : t.acc + '%') + '</div><div class="s">' + (t.done ? t.right + ' right of ' + t.done + ' in practice' : 'nothing practised yet') + '</div></div>' +
      '<a class="stat" href="#/errors" style="color:inherit;text-decoration:none"><div class="k">Error log</div><div class="v">' + nErr + '</div><div class="s">questions still to clear</div></a>' +
      '<div class="stat"><div class="k">Typing speed</div><div class="v">' + (ST.wr._wpm ? ST.wr._wpm + '<small> wpm</small>' : '–') + '</div><div class="s">' + (ST.wr._wpm ? 'while composing' : 'type one answer to see it') + '</div></div>' +
    '</div>' + foot();
};

V["target"] = function () {
  var T = D.target; if (!T) return blank("Being written.");
  var X = T.posts[POST];
  return '<section class="head"><span class="kicker reveal">SC category · ' + PAT[POST].posts + '</span><h1 class="page-h reveal">Aim for ' + X.aim + ' of 230.</h1><p class="lede reveal">' + h(X.lede) + '</p>' + seg() + '</section>' +
    '<div class="stats reveal">' + X.stats.map(function (s) { return '<div class="stat"><div class="k">' + h(s[0]) + '</div><div class="v">' + h(s[1]) + '</div><div class="s">' + h(s[2]) + '</div></div>'; }).join("") + '</div>' +
    X.blocks.concat(T.blocks).map(function (b) { return '<section class="band"><h2 class="sec-h reveal">' + h(b.h) + '</h2>' + (b.p ? '<p class="muted reveal" style="margin-top:8px">' + h(b.p) + '</p>' : '') + (b.rows ? tbl(b.cols.map(h), b.rows.map(function (r) { return r.map(h); })) : '') + (b.pts ? '<div class="note reveal" style="margin-top:14px"><ul class="pts">' + b.pts.map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ul></div>' : '') + '</section>'; }).join("") +
    '<div class="reveal hb"><a class="btn key" href="#/plan">The plan' + arr() + '</a><a class="btn quiet" href="#/mocks">Test yourself' + arr() + '</a></div>' + foot();
};

/* ── plan ── */
V["plan"] = function () {
  var P = D.plan || [], ids = [], M = D.planmeta;
  P.forEach(function (s) { s.tasks.forEach(function (t, k) { ids.push(s.date + "t" + k); }); });
  var done = ids.filter(function (k) { return ST.plan[k]; }).length, tp = todayPlan();
  return '<section class="head"><span class="kicker reveal">' + done + ' of ' + ids.length + ' done</span><h1 class="page-h reveal">The two-day plan.</h1>' +
      '<p class="lede reveal">' + h(M.lede) + '</p><div class="track reveal" style="max-width:320px;margin-top:22px"><i style="--p:' + (pc(done, ids.length) / 100) + '"></i></div></section>' +
    '<div class="plan">' + P.map(function (s, i) {
      var today = tp && tp.i === i;
      return '<details class="sess reveal"' + (today ? " open" : "") + '><summary><span class="sd">' + h(s.label) + '</span><span class="st">' + h(s.t) + '</span>' + (today ? '<span class="tag key">Now</span>' : '<span class="tag">' + s.tasks.length + ' steps</span>') + '</summary>' +
        '<div class="body"><p class="goal">' + h(s.goal) + '</p><div class="blk">' + s.tasks.map(function (t, k) {
          var id = s.date + "t" + k;
          return '<label class="task"><input type="checkbox" data-plan="' + id + '"' + (ST.plan[id] ? " checked" : "") + '><span>' + (t.when ? '<b>' + h(t.when) + '</b> ' : '') + (t.href ? '<a href="' + t.href + '">' + h(t.t) + '</a>' : h(t.t)) + (t.d ? ' <small class="muted">' + h(t.d) + '</small>' : '') + '</span></label>';
        }).join("") + '</div></div></details>'; }).join("") + '</div>' +
    '<section class="band"><h2 class="sec-h reveal">How to spend each clock</h2><p class="muted reveal" style="margin-top:8px">' + h(M.paceNote) + '</p>' + seg() + tbl(["Section", "Time", "Attempt", "How"], M.pace[POST].map(function (r) { return [h(r[0]), h(r[1]), '<b>' + h(r[2]) + '</b>', h(r[3])]; }), "tight") + '</section>' +
    '<section class="band"><div class="note reveal"><h3>In the hall</h3><ul class="pts">' + M.hall.map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ul></div></section>' + foot();
};

/* ── learn ── */
var learnSec = "", GRPN = { tR: "Reasoning test", tQ: "Quant test", tE: "English test", tG: "GA test", tD: "Typed paper" };
V["learn"] = function (sk, topic) {
  if (sk && topic) return topicPage(sk, decodeURIComponent(topic));
  if (sk) { learnSec = sk; }
  var nl = nLearned(), nt = nTopics();
  function paperBand(pp, title) {
    return secsOf(pp).map(function (x) {
      var done = x.topics.filter(function (t) { return learned(x.k, t.n); }).length;
      return '<section class="band lsec t-' + x.tone + '" id="sec-' + x.k + '"><div class="band-h"><h2 class="sec-h reveal"><i class="sdot"></i>' + h(x.name) + '</h2>' +
        '<span class="muted reveal">' + GRPN[x.grp] + ' · ' + done + ' of ' + x.topics.length + ' read</span></div>' +
        (x.official ? '<details class="offic reveal"><summary>Official syllabus wording</summary><p>' + h(x.official) + '</p></details>' : '') +
        '<div class="tgrid">' + x.topics.map(function (t) {
          var N = D.notes[tkey(x.k, t.n)], qs = topicQs(x.k, t.n), st = statOf(qs), NS = N ? JSON.stringify(N) : "", asked = (NS.match(/\{(PYQ|CWC)/g) || []).length, uq = (NS.match(/\{CWC/g) || []).length + qs.filter(function (q) { return /CWC/.test(q.src || ""); }).length;
          return '<a class="tcard reveal' + (learned(x.k, t.n) ? " done" : "") + '" href="' + learnHref(x.k, t.n) + '" data-tn="' + h((t.n + " " + x.name).toLowerCase()) + '" data-ts="' + x.k + '"' + (learned(x.k, t.n) ? ' data-tl="1"' : '') + '>' +
            '<span class="tc-top"><span class="tc-w">' + (N ? '<b>' + (N.chapters || []).length + '</b> chapters' : 'Notes coming') + '</span>' +
              (learned(x.k, t.n) ? '<span class="tag key">Read</span>' : asked ? '<span class="tag">Asked ×' + asked + '</span>' : '') + '</span>' +
            '<span class="tc-t">' + h(t.n) + (uq ? ' <span class="pyq y26" title="Asked in CWC papers">CWC · ' + uq + '</span>' : '') + '</span>' +
            '<span class="tc-bar"><i style="--p:' + (st.n ? Math.max(0.04, st.done / st.n) : 0) + '"></i></span>' +
            '<span class="tc-d">' + st.n + ' question' + (st.n === 1 ? '' : 's') + (st.done ? ' · ' + st.done + ' done' : '') + '</span></a>';
        }).join("") + '</div></section>';
    }).join("");
  }
  return '<section class="lhero reveal"><div class="lh-t"><span class="kicker">' + nl + ' of ' + nt + ' topics read</span>' +
      '<h1 class="page-h">Learn.</h1><p class="lede">Every topic counts for both posts. Each one opens on its short sheet; switch to the full notes when something is not clear.</p></div>' +
      '<div class="lh-ring">' + miniRing(nt ? nl / nt : 0, 168, "big") + '<div class="lh-n"><b>' + pc(nl, nt) + '%</b><span>read</span></div></div></section>' +
    '<div class="stiles">' + D.secs.map(function (x) {
      var done = x.topics.filter(function (t) { return learned(x.k, t.n); }).length;
      return '<button class="stile t-' + x.tone + (learnSec === x.k ? ' on' : '') + ' reveal" data-fsec="' + x.k + '"><span class="st-k">' + h(x.short) + '</span><b>' + done + '<small> / ' + x.topics.length + '</small></b>' +
        '<span class="st-d">' + GRPN[x.grp] + ' · ' + secQs(x.k).length + ' questions</span><span class="st-bar"><i style="--p:' + (x.topics.length ? done / x.topics.length : 0) + '"></i></span></button>';
    }).join("") + '</div>' +
    '<div class="finder reveal" id="finder"><label class="fsearch"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>' +
      '<input id="tq" type="search" placeholder="Find a topic: syllogism, WDRA, DI…" autocomplete="off" aria-label="Find a topic"></label>' +
      '<div class="chips" role="tablist">' + [["", "All"], ["tR", "Reasoning"], ["tQ", "Quant"], ["tE", "English"], ["tG", "GA"], ["tD", "Typed"]].map(function (c) { return '<button class="chip' + (c[0] === learnSec ? ' on' : '') + '" data-fsec="' + c[0] + '">' + c[1] + '</button>'; }).join("") + '</div></div>' +
    '<p class="muted fempty" id="fempty" hidden>No topic matches. Try a shorter word.</p>' +
    paperBand("pre", "") + foot();
};
function applyFinder() {
  var q = ((el("#tq") || {}).value || "").trim().toLowerCase(), any = false;
  els(".band[id^='sec-']").forEach(function (b) {
    var vis = 0, bk = b.id.slice(4), pp = secOf(bk).grp;
    var secOk = !learnSec || learnSec === bk || learnSec === pp;
    els("[data-tn]", b).forEach(function (it) {
      var ok = secOk && (!q || q.split(/\s+/).every(function (w) { return it.dataset.tn.indexOf(w) >= 0; }));
      it.hidden = !ok; if (ok) vis++;
    });
    b.hidden = !vis; if (vis) any = true;
  });
  var e = el("#fempty"); if (e) e.hidden = any;
}
function topicPage(sk, t) {
  var sec = secOf(sk), list = sec.topics, idx = list.map(function (x) { return x.n; }).indexOf(t);
  if (idx < 0) return blank();
  var N = D.notes[tkey(sk, t)] || null, qs = topicQs(sk, t), st = statOf(qs);
  lsSet("cw-last", JSON.stringify({ s: sk, t: t }));
  var prev = list[idx - 1], next = list[idx + 1], steps = [];
  function step(id, title, body) { steps.push([id, title]); return '<section class="band tstep" id="' + id + '"><h2 class="sec-h reveal"><span class="sn">' + steps.length + '</span>' + title + '</h2>' + body + '</section>'; }
  function ul(a) { return '<ul class="pts">' + a.map(function (x) { var r = hx(x); return '<li' + (r.hot ? ' class="hot"' : '') + '>' + r.t + '</li>'; }).join("") + '</ul>'; }
  var body = "";
  if (N) {
    var ez = ((D.easy || {}).simple || {})[tkey(sk, t)];
    body += step("notes", "Learn", (ez ? '<div class="ezb reveal"><h3>In simple words</h3><p>' + h(ez) + '</p></div>' : '') + notesV4(N));
    if ((N.formulas || []).length) body += step("formulas", "Formulas, rules and numbers", '<div class="fxg">' + N.formulas.map(function (f) { return '<div class="fxc reveal"><code class="fxm">' + mx(f.f) + '</code>' + (f.note ? '<span>' + mx(f.note) + '</span>' : '') + '</div>'; }).join("") + '</div>');
    if ((N.traps || []).length || (N.method || []).length) body += step("traps", "Traps", '<div class="two">' +
      ((N.method || []).length ? '<div class="note reveal"><h3>How to answer</h3><ol class="pts">' + N.method.map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ol></div>' : '') +
      ((N.traps || []).length ? '<div class="note trap reveal"><h3>Where marks are lost</h3>' + ul(N.traps) + '</div>' : '') + '</div>');
    if ((N.examples || []).length) body += step("examples", "Worked examples", '<p class="muted reveal" style="margin-top:10px">Try each one first. The answer stays hidden until you ask.</p><div class="exs">' + N.examples.map(function (e, k) {
      return '<details class="ex reveal"><summary><span class="exn">' + (k + 1) + '</span><span class="exq">' + h(e.q) + '</span></summary><div class="exa"><b>' + h(e.a) + '</b><p>' + mx(e.how) + '</p></div></details>'; }).join("") + '</div>');
  } else body += step("notes", "Learn", '<p class="muted reveal" style="margin-top:12px">The notes for this topic are being written and will appear here on the next update. Its questions below are ready.</p>');
  var vids = (D.videos || {})[tkey(sk, t)] || [];
  if (vids.length) body += step("watch", "Watch", '<p class="muted reveal" style="margin-top:10px">The best classes we found for this topic, best first. Tap to play here.</p><div class="vgrid">' + vids.map(vidCard).join("") + '</div>');
  body += step("practise", "Practise", '<div class="cta reveal"><div><b>' + qs.length + ' question' + (qs.length === 1 ? '' : 's') + '</b><span>' + srcSplit(qs) + '. ' + (st.done ? st.done + ' done, ' + st.acc + '% right.' : 'None attempted yet.') + '</span></div>' +
      '<div class="cta-b">' + (qs.length ? '<a class="btn key" href="' + pracHref(sk, t) + '">' + (st.done ? 'Continue practice' : 'Start practice') + arr() + '</a>' : '') +
      '<label class="lchk"><input type="checkbox" data-learn="' + h(tkey(sk, t)) + '"' + (learned(sk, t) ? ' checked' : '') + '><span>I have read this topic</span></label></div></div>' +
    (N && (N.revise || []).length ? '<div class="note reveal" style="margin-top:16px"><h3>Before the exam, read only this</h3>' + ul(N.revise) + '</div>' : ''));
  var tbar = '<div class="tbar" id="tbar"><a class="tb-back" href="#/learn" aria-label="All topics">&#8592;</a><span class="tb-tt">' + h(sec.short) + ' · ' + h(t) + '</span>' +
    '<div class="tb-r"><button class="tb-b" data-rs="-1" aria-label="Smaller text">A−</button><button class="tb-b" data-rs="1" aria-label="Larger text">A+</button><button class="tb-b tb-aa" data-rs="cycle" aria-label="Text size">Aa</button></div><i class="tb-prog" id="tprog"></i></div>';
  return tbar + '<article class="study t-' + sec.tone + '"><section class="thero reveal"><div class="th-t"><a class="kicker" href="#/learn">&#8592; ' + h(sec.short) + ' · topic ' + (idx + 1) + ' of ' + list.length + '</a>' +
      '<h1 class="page-h">' + h(t) + '</h1><p class="lede">' + hb(N ? N.why : "") + '</p>' +
      '<div class="pills">' + (learned(sk, t) ? '<span class="tag key">Read</span>' : '') + '</div></div>' +
      '<div class="th-stats"><div class="th-s"><b>' + (N ? (N.chapters || []).length : 0) + '</b><span>chapters</span></div><div class="th-s"><b>' + qs.length + '</b><span>questions</span></div>' +
        '<div class="th-s ring">' + miniRing(st.acc == null ? 0 : st.acc / 100, 62) + '<div><b>' + (st.acc == null ? '—' : st.acc + '%') + '</b><span>' + (st.acc == null ? 'not practised' : 'your accuracy') + '</span></div></div></div>' +
      '<nav class="steps" aria-label="On this page">' + steps.map(function (x, k) { return '<a href="#' + x[0] + '" data-jump="' + x[0] + '"><span class="sn">' + (k + 1) + '</span>' + x[1] + '</a>'; }).join("") + '</nav></section>' + body +
    '<nav class="tnav reveal">' + (prev ? '<a class="btn quiet" href="' + learnHref(sk, prev.n) + '">&#8592; ' + h(prev.n) + '</a>' : '<span></span>') +
      (next ? '<a class="btn quiet" href="' + learnHref(sk, next.n) + '">' + h(next.n) + arr() + '</a>' : '') + '</nav></article>' + foot();
}
/* a YouTube class: thumbnail first, the player only loads when tapped */
function vidCard(v) {
  var mins = v.mins ? (v.mins >= 60 ? Math.floor(v.mins / 60) + " h " + (v.mins % 60) + " min" : v.mins + " min") : "";
  return '<div class="vcard reveal"><button class="vthumb" data-yt="' + h(v.id) + '" aria-label="Play ' + h(v.t) + '"><img src="https://i.ytimg.com/vi/' + h(v.id) + '/hqdefault.jpg" alt="" loading="lazy"><i aria-hidden="true"></i>' + (mins ? '<em>' + mins + '</em>' : '') + '</button>' +
    '<div class="vmeta"><b>' + h(v.t) + '</b><span>' + h(v.ch || "") + (v.lang ? ' · ' + h({ en: "English", hi: "Hindi", hinglish: "Hinglish" }[v.lang] || v.lang) : '') + '</span>' + (v.why ? '<p>' + h(v.why) + '</p>' : '') +
    '<a href="https://www.youtube.com/watch?v=' + h(v.id) + '" target="_blank" rel="noopener">Open in YouTube' + arr() + '</a></div></div>';
}
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-yt]"); if (!b) return;
  var f = document.createElement("iframe");
  f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(b.dataset.yt) + "?autoplay=1&rel=0";
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.className = "vframe"; f.title = "Video";
  b.replaceWith(f);
});
function srcSplit(qs) {
  var by = {}; qs.forEach(function (q) { var k = q.kind === "pyq" ? "recalled from CWC papers" : q.kind === "pq" ? "from practice quizzes" : "written for this site"; by[k] = (by[k] || 0) + 1; });
  return Object.keys(by).map(function (k) { return by[k] + " " + k; }).join(", ") || "No questions yet";
}

/* ── practice ── */
function orderQs(qs) {
  var rank = { pyq: 0, own: 1, pq: 2 };
  return qs.map(function (q, i) { return [q, i]; }).sort(function (a, b) { return (rank[a[0].kind] || 3) - (rank[b[0].kind] || 3) || (b[0].y || 0) - (a[0].y || 0) || a[1] - b[1]; }).map(function (x) { return x[0]; });
}
V["practice"] = function (sk, topic) {
  if (sk && topic) {
    var t = decodeURIComponent(topic), qs, label, grp = /^t[RQEG]$/.test(sk);
    if (grp && t === "*") { qs = D.qs.filter(function (q) { return secOf(q.s).grp === sk && q.kind !== "mock"; }); label = GRPN[sk] + ", all questions"; }
    else if (t === "*") { qs = secQs(sk); label = secOf(sk).short + ", all topics"; }
    else { qs = topicQs(sk, t); label = t; }
    qs = orderQs(qs);
    if (!qs.length) return blank("No questions here yet.");
    var back = "#/practice" + (grp ? "" : "/" + sk);
    var host = quiz({
      qs: qs, back: back, backLabel: grp ? "Practice" : secOf(sk).short,
      head: !grp && t !== "*" && D.notes[tkey(sk, t)] ? '<a class="notes-link" href="' + learnHref(sk, t) + '">' + (learned(sk, t) ? "Notes for " : "Read ") + h(t) + ' first' + arr() + '</a>' : '<h1 class="page-h" style="font-size:clamp(24px,3vw,32px);margin:8px 0 0">' + h(label) + '</h1>',
      get: function (k) { var v = ST.prac[qs[k].id]; return v == null ? null : v; },
      set: function (k, v) { ST.prac[qs[k].id] = v; logAnswer(qs[k], v); save(); },
      startAt: function () { for (var k = 0; k < qs.length; k++) if (ST.prac[qs[k].id] == null) return k; return 0; },
      done: function () { location.hash = back; }
    });
    setAside(host.__pads());
    return host;
  }
  if (sk) {
    var x = secOf(sk), all = statOf(secQs(sk));
    return '<section class="head"><a class="kicker" href="#/practice">&#8592; Practice</a><h1 class="page-h reveal">' + h(x.name) + '.</h1>' +
      '<p class="lede reveal">' + all.n + ' questions, ' + all.done + ' done' + (all.acc != null ? ', ' + all.acc + '% right' : '') + '.</p>' +
      '<div class="reveal" style="margin-top:22px"><a class="btn key" href="' + pracHref(sk, "*") + '">All ' + all.n + ' in one run' + arr() + '</a></div></section>' +
      '<div class="list" style="margin-top:8px">' + x.topics.map(function (t) {
        var s = statOf(topicQs(sk, t.n));
        return s.n ? '<a class="item reveal" href="' + pracHref(sk, t.n) + '"><span class="num">' + s.n + '</span><span><span class="t">' + h(t.n) + '</span><span class="d">' + s.done + ' of ' + s.n + ' attempted</span></span><span class="end">' + (s.acc != null ? '<b>' + s.acc + '%</b>' : '') + '</span></a>' : '';
      }).join("") + '</div>' + foot();
  }
  return '<section class="head"><span class="kicker reveal">' + D.qs.filter(function (q) { return q.kind !== "mock" && q.kind !== "book"; }).length.toLocaleString("en-IN") + ' questions</span>' +
      '<h1 class="page-h reveal">Practice.</h1><p class="lede reveal">Untimed, with the answer and its reason shown as soon as you pick. Wrong answers go to the error log. Questions from mocks are kept out of here so the mocks stay fresh.</p>' +
      '<div class="reveal hb"><a class="btn key" href="#/practice/tG/*">General Awareness run' + arr() + '</a><a class="btn quiet" href="#/errors">Error log' + arr() + '</a></div></section>' +
    (bookSets().length ? '<div class="list reveal"><a class="item" href="#/book" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><span><span class="t">From your books</span><span class="d">' + bookQs().length.toLocaleString("en-IN") + ' questions: current affairs by month, calendar and clocks</span></span><span class="end">' + arr() + '</span></a></div>' : '') +
    [["", "By subject"]].map(function (pp) {
      return '<section class="band"><h2 class="sec-h reveal">' + pp[1] + '</h2><div class="tgrid" style="margin-top:18px">' + D.secs.filter(function (x) { return x.k !== "D"; }).map(function (x) {
        var s = statOf(secQs(x.k));
        return '<a class="tcard t-' + x.tone + ' reveal" href="#/practice/' + x.k + '"><span class="tc-top"><span class="tc-w"><b>' + s.n + '</b> questions</span>' + (s.acc != null ? '<span class="tag">' + s.acc + '%</span>' : '') + '</span>' +
          '<span class="tc-t">' + h(x.name) + '</span><span class="tc-bar"><i style="--p:' + (s.n ? Math.max(0.04, s.done / s.n) : 0) + '"></i></span><span class="tc-d">' + s.done + ' done</span></a>';
      }).join("") + '</div></section>';
    }).join("") + foot();
};

/* ── questions from the owner's own books ── */
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function bookQs(t) { return D.qs.filter(function (q) { return q.kind === "book" && (!t || q.t === t); }); }
function bookSets() {
  var M = ["November", "October", "September", "August", "July", "June", "May", "April", "March", "February", "January", "Calendar", "Clocks"], n = {};
  bookQs().forEach(function (q) { n[q.t] = 1; });
  return M.filter(function (m) { return n[m]; });
}
V["book"] = function (t, mode) {
  var S = bookSets(); if (!S.length) return blank("Nothing here yet.");
  var maths = function (m) { return m === "Calendar" || m === "Clocks"; };
  if (t === "mix" || (t && mode === "quiz")) {
    if (t !== "mix" && S.indexOf(t) < 0) return blank();
    var qs = t === "mix" ? shuffle(bookQs().filter(function (q) { return !maths(q.t) && ST.prac[q.id] == null; })).slice(0, 25) : bookQs(t);
    if (!qs.length) return blank("You have done every question here.");
    var back = t === "mix" ? "#/book" : "#/book/" + t;
    var host = quiz({ qs: qs, back: back, backLabel: "From your books", head: '<h1 class="page-h" style="font-size:clamp(24px,3vw,32px);margin:8px 0 0">' + (t === "mix" ? "25 mixed questions" : h(t)) + '</h1>',
      get: function (k) { var v = ST.prac[qs[k].id]; return v == null ? null : v; },
      set: function (k, v) { ST.prac[qs[k].id] = v; logAnswer(qs[k], v); save(); },
      startAt: function () { for (var k = 0; k < qs.length; k++) if (ST.prac[qs[k].id] == null) return k; return 0; },
      done: function () { location.hash = back; } });
    setAside(host.__pads()); return host;
  }
  if (t) {
    if (S.indexOf(t) < 0) return blank();
    var L = bookQs(t), s = statOf(L), R = (D.bookRules || {})[t], F = (D.bookFacts || []).filter(function (x) { return x.m === t; });
    return '<section class="head"><a class="kicker" href="#/book">&#8592; From your books</a><h1 class="page-h reveal">' + h(t) + (maths(t) ? "" : " 2026") + '.</h1><p class="lede reveal">' + (maths(t) ? "Learn the rules, then try the questions." : "Cover the bold answer, say it aloud, then check. Reading once through is faster than the quiz.") + '</p>' +
        '<div class="reveal hb"><a class="btn key" href="#/book/' + t + '/quiz">' + (s.done ? "Carry on, " + s.done + " of " + s.n + " done" : "Quiz, " + s.n + " questions") + arr() + '</a></div></section>' +
      (R ? '<div class="note reveal"><h3>Rules</h3><ul class="pts">' + R.map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ul></div>' : "") +
      (maths(t) ? "" : '<ol class="bkl">' + L.map(function (q) { return '<li>' + h(q.q) + ' <b>' + h(q.o[q.a]) + '</b></li>'; }).join("") + '</ol>' +
        (F.length ? '<section class="band"><h2 class="sec-h">Headlines</h2><ol class="bkl">' + F.map(function (x) { return '<li>' + h(x.q) + '. <b>' + h(x.a) + '</b></li>'; }).join("") + '</ol></section>' : "")) + foot();
  }
  return '<section class="head"><span class="kicker reveal">' + bookQs().length.toLocaleString("en-IN") + ' questions</span><h1 class="page-h reveal">From your books.</h1>' +
      '<p class="lede reveal">Current affairs from January to November, then calendar and clocks. Start with the newest months.</p>' +
      '<div class="reveal hb"><a class="btn key" href="#/book/mix">25 mixed questions' + arr() + '</a></div></section>' +
    '<div class="list">' + S.map(function (m) { var s = statOf(bookQs(m));
      return '<a class="item reveal" href="#/book/' + m + '"><span class="num">' + s.n + '</span><span><span class="t">' + m + '</span><span class="d">' + s.done + ' of ' + s.n + ' done</span></span><span class="end">' + (s.acc != null ? '<b>' + s.acc + '%</b>' : '') + '</span></a>'; }).join("") + '</div>' +
    '<div class="note reveal" style="margin-top:22px"><h3>Before you trust an answer</h3><ul class="pts"><li>These are the book\'s answers. Only some have been checked against other sources.</li><li>Each fact was true in its own month. The repo rate, forecasts and office holders may have changed since. The site\'s own current affairs notes are newer and win.</li><li>December is not in the book. Read it in the current affairs notes.</li></ul></div>' + foot();
};

/* ── the short-notes book, section by section ── */
V["short"] = function (sk) {
  var L = D.secs, S = sk ? L.filter(function (s) { return s.k === sk; }) : []; if (sk && !S.length) return blank();
  var head = '<section class="head">' + (sk ? '<a class="kicker" href="#/short">&#8592; Short notes</a>' : '<span class="kicker reveal">One sheet a topic</span>') +
    '<h1 class="page-h reveal">' + (sk ? h(S[0].name) + '.' : 'Short notes.') + '</h1><p class="lede reveal">' + (sk ? h(S[0].tagline || "") : 'One phone-length sheet for every topic. If you are short of time, read these and skip the full notes.') + '</p>' +
    '<div class="ld-nav reveal">' + L.map(function (s) { return '<a href="#/short/' + s.k + '"' + (s.k === sk ? ' aria-current="page" style="border-color:var(--accent);color:var(--accent)"' : '') + '>' + h(s.short) + '</a>'; }).join("") + (sk ? '<button class="btn quiet sm" data-print>Print</button>' : '') + '</div></section>';
  if (!sk) return head + L.map(function (s) {
    return '<section class="band"><div class="band-h"><h2 class="sec-h reveal">' + h(s.name) + '</h2><a class="muted reveal" href="#/short/' + s.k + '">Read as one page' + arr() + '</a></div><div class="list" style="margin-top:16px">' + s.topics.map(function (t, j) {
      var N = D.notes[tkey(s.k, t.n)];
      return '<a class="item reveal' + (learned(s.k, t.n) ? ' done' : '') + '" href="' + learnHref(s.k, t.n) + '"><span class="num">' + (j + 1) + '</span><span><span class="t">' + h(t.n) + '</span>' + (N ? '' : '<span class="d">Being written</span>') + '</span><span class="end">' + (learned(s.k, t.n) ? 'Read' : arr()) + '</span></a>'; }).join("") + '</div></section>';
  }).join("") + foot();
  return head + S[0].topics.map(function (t) {
    var N = D.notes[tkey(sk, t.n)], B = N && ((N.short || {}).blocks || []) || [];
    if (N && !B.length) B = [{ type: "points", items: (N.recap || {}).lines || [] }];
    return '<section class="band sheet"><h2 class="sec-h"><a href="' + learnHref(sk, t.n) + '">' + h(t.n) + '</a></h2>' + (B.length ? B.map(nb).join("") : '<p class="muted">Being written.</p>') + '</section>';
  }).join("") + foot();
};

/* ── typed answers ──
   Single tasks (#/write/<id>) with a running clock. Whole 30-minute papers are the last section of each mock. */
function wc(t) { return (String(t || "").match(/\S+/g) || []).length; }
function mmss(s) { s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60), x = s % 60; return (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x; }
function desc(id) { return (D.desc || []).filter(function (q) { return q.id === id; })[0]; }
function writtenCount() { var n = 0; Object.keys(ST.wr).forEach(function (k) { var x = ST.wr[k]; if (!x || typeof x !== "object") return; if (x.ans) Object.keys(x.ans).forEach(function (i) { if (wc(x.ans[i]) > 40) n++; }); else if (x.done && wc(x.t) > 40) n++; }); return n; }
var WK = { essay: "Essays", letter: "Letters", comprehension: "Comprehension" };
function wTarget(q) { return q.kind === "comprehension" ? 150 : q.kind === "letter" ? 150 : 235; }
function wMins(q) { return q.kind === "essay" ? 17 : q.kind === "letter" ? 10 : 13; }
// directions: lines with " | " become a table, the rest stay as text
function dirHTML(d) {
  var out = "", txt = [], rows = [];
  function ft() { if (txt.length) { out += "<p>" + txt.join("<br>") + "</p>"; txt = []; } }
  function fr() {
    if (rows.length > 1) { ft(); out += '<div class="dt-w"><table class="dt"><thead><tr>' + rows[0].map(function (c) { return "<th>" + h(c).replace(/pplications/g, "ppli&shy;cations").replace(/pproved/g, "p&shy;proved").replace(/nvestment/g, "nvest&shy;ment").replace(/egistrations/g, "egis&shy;trations") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.slice(1).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + h(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"; }
    else if (rows.length) txt.push(h(rows[0].join(" | ")));
    rows = [];
  }
  String(d).split("\n").forEach(function (l) {
    if (l.indexOf(" | ") > 0) { var c = l.split(" | ").map(function (x) { return x.trim(); }); if (rows.length && rows[0].length !== c.length) fr(); rows.push(c); }
    else { fr(); txt.push(h(l)); }
  });
  fr(); ft(); return out;
}
function hb(x) { return h(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[\[([^\]\/]+)\/([^\]]+)\]\]/g, '<span class="fr"><i>$1</i><i>$2</i></span>').replace(/\s*\{(PYQ|CWC)(?: ([\d, ]+))?\}/g, function (_, k, y) { return ' <span class="pyq' + (k === "CWC" ? ' y26' : '') + '">' + (k === "CWC" ? "CWC" : "Asked") + (y ? " " + y.split(/,\s*/).filter(Boolean).map(function (v) { return "’" + v.slice(2); }).join(" ") : "") + '</span>'; }); }
function modelHTML(q, long) { var L = long ? q.modelLong : q.model; return '<div class="wm">' + (L || []).map(function (x) { return /^[•\-]\s/.test(x) ? '<p class="wm-b">' + hb(x.replace(/^[•\-]\s/, "")) + '</p>' : '<p>' + hb(x).replace(/\n/g, "<br>") + '</p>'; }).join("") + '</div>'; }
function skelHTML(q) { return '<ol class="pts">' + (q.skeleton || []).map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ol>'; }
function wSrc(q) { return q.src ? ' <span class="pyq y26">' + h(q.src) + '</span>' : ''; }
function compareHTML(q, text, sc, key) {
  return '<div class="wcmp"><div class="note"><h3>Your answer <small class="muted">' + wc(text) + ' words</small></h3><div class="wm">' + (text ? h(text).split(/\n+/).map(function (x) { return '<p>' + x + '</p>'; }).join("") : '<p class="muted">Not attempted.</p>') + '</div></div>' +
    '<div class="note"><h3>Model answer <small class="muted">' + wc((q.model || []).join(" ")) + ' words</small></h3>' + modelHTML(q) + (q.modelLong ? '<details style="margin-top:10px"><summary>The longer version, ' + wc(q.modelLong.join(" ")) + ' words</summary>' + modelHTML(q, true) + '</details>' : '') + '</div></div>' +
    '<div class="note"><h3>Mark yourself out of ' + q.m + '</h3>' + ((q.marks || []).length ? '<ul class="pts">' + q.marks.map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ul>' : '') +
    '<div class="wsc" data-wsc="' + h(key) + '" data-qid="' + h(q.id) + '">' + scoreSteps(q.m).map(function (n) { return '<button class="chip' + (sc === n ? ' on' : '') + '" data-v="' + n + '">' + n + '</button>'; }).join("") + '</div><p class="muted" style="font-size:13.5px;margin-top:8px">Be strict: half marks for a point without a reason or an example.</p></div>';
}
function scoreSteps(m) { var a = [], st = m > 20 ? 5 : m > 10 ? 2.5 : 2; for (var x = 0; x < m; x += st) a.push(x); a.push(m); return a; }
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-wsc] [data-v]"); if (!b) return;
  var box = b.closest("[data-wsc]"), k = box.dataset.wsc, v = +b.dataset.v, x = ST.wr[k];
  if (!x) return;
  if (x.ans) { x.sc = x.sc || {}; x.sc[box.dataset.qid] = v; } else x.sc = v;
  save(); els("[data-v]", box).forEach(function (y) { y.classList.toggle("on", y === b); });
  var tot = el("[data-wtot]"); if (tot && x.ans) tot.textContent = fmtM(setScore(x));
});
function setScore(x) { var n = 0; Object.keys(x.sc || {}).forEach(function (k) { n += x.sc[k]; }); return n; }
V["write"] = function (id) {
  if (id) return writeTask(decodeURIComponent(id));
  var L = D.desc || [], full = D.papers.filter(function (p) { return p.typed; });
  function row(q) { var x = ST.wr[q.id], dn = x && x.done, first = q.kind === "comprehension" ? (q.title || q.q.split(/(?<=[.?!])\s/)[0]) : q.q.split("\n")[0];
    return '<a class="item reveal' + (dn ? ' done' : '') + '" href="#/write/' + encodeURIComponent(q.id) + '"><span class="num">' + q.m + '</span><span><span class="t">' + h(first.slice(0, 170)) + '</span><span class="d">about ' + wTarget(q) + ' words · ' + wMins(q) + ' min</span></span><span class="end">' + (dn ? (x.sc != null ? '<b>' + x.sc + '</b>of ' + q.m : 'Done') : arr()) + '</span></a>'; }
  return '<section class="head"><span class="kicker reveal">' + (L.length + full.length * 2) + ' questions with model answers</span><h1 class="page-h reveal">Typed answers.</h1>' +
      '<p class="lede reveal">The last 30 minutes of both exams: two questions, 30 marks, in English. Candidates of 28 and 29 December report an essay for 20 marks and a letter for 10. CWC\'s own sample shows an essay and a passage, so read one passage too. SC candidates need at least 10.5 of 30, and the marks count in the total.</p>' +
      '<div class="ld-nav reveal">' + [["w-set", "30-minute papers"], ["w-essay", "Essays"], ["w-letter", "Letters"], ["w-comprehension", "Passages"]].map(function (x) { return '<a href="#' + x[0] + '" data-jump="' + x[0] + '">' + x[1] + '</a>'; }).join("") + ((D.efacts || []).length ? '<a href="#/facts">Facts to quote</a>' : '') + '<a href="' + learnHref("D", "Essay Writing") + '">How to write</a></div></section>' +
    '<section class="band" id="w-set"><h2 class="sec-h reveal">30-minute papers</h2><p class="muted reveal" style="margin-top:8px">The typed paper of each full mock, on its own clock.</p><div class="list" style="margin-top:16px">' + full.map(function (p) { var a = att(p.id + "~D"), s = a && a.done ? typedScore(p.id + "~D") : null;
      return '<a class="item reveal' + (s ? ' done' : '') + '" href="#/mock/' + p.id + '~D"><span class="num">30</span><span><span class="t">' + h(p.typed[0].topics.join(" or ")) + '</span><span class="d">' + h(p.label) + ' · one essay and one ' + (p.typed[1].kind === "letter" ? 'letter' : 'passage') + '</span></span><span class="end">' + (s ? s.n ? '<b>' + fmtM(s.m) + '</b>of 30' : 'To mark' : arr()) + '</span></a>'; }).join("") + '</div></section>' +
    ["essay", "letter", "comprehension"].map(function (k) {
      var A = L.filter(function (q) { return q.kind === k; }); return A.length ? '<section class="band" id="w-' + k + '"><h2 class="sec-h reveal">' + WK[k] + '</h2>' + (k === "comprehension" ? '<p class="muted reveal" style="margin-top:8px">Shown in the official handout, but not reported this week. Do one, in case the General paper differs.</p>' : '') + (k === "letter" ? '<p class="muted reveal" style="margin-top:8px">Reported for 10 marks this week. Learn one official layout and one friendly layout.</p>' : '') + '<div class="list" style="margin-top:16px">' + A.map(row).join("") + '</div></section>' : ''; }).join("") + foot();
};
V["facts"] = function () {
  var F = D.efacts || []; if (!F.length) return blank("Being written.");
  return '<section class="head"><a class="kicker" href="#/write">&#8592; Typed answers</a><h1 class="page-h reveal">Facts to quote.</h1><p class="lede reveal">One real number makes an essay look informed. Learn two from each theme.</p></section>' + F.map(function (x) { return '<section class="band"><h2 class="sec-h reveal">' + h(x.t) + '</h2><div class="note reveal" style="margin-top:12px"><ul class="pts">' + x.facts.map(function (f) { return '<li>' + h(f) + '</li>'; }).join("") + '</ul></div></section>'; }).join("") + foot();
};
V["interview"] = function () {
  var F = D.interview || []; if (!F.length) return blank("Being written.");
  return '<section class="head"><span class="kicker reveal">Assistant Manager only · 30 marks, 15% weight</span><h1 class="page-h reveal">Interview questions.</h1><p class="lede reveal">For after the 31st. SC candidates need 40% in the interview, which is 12 of 30. The Junior Executive post has no interview.</p></section><div class="exs">' + F.map(function (x, k) { return '<details class="ex reveal"><summary><span class="exn">' + (k + 1) + '</span><span class="exq">' + h(x.q) + '</span></summary><div class="exa"><p>' + h(x.a) + '</p></div></details>'; }).join("") + '</div>' + foot();
};
function writeTask(id) {
  var q = desc(id); if (!q) return blank("This question is not here.");
  var x = ST.wr[id] = ST.wr[id] || { t: "", ms: 0 }, last = 0, host = document.createElement("div"); host.className = "wtask";
  var L = (D.desc || []).filter(function (y) { return y.kind === q.kind && (q.kind !== "p3" || y.s === q.s); }), i = L.indexOf(q), nx = L[i + 1];
  function draw() {
    host.innerHTML = '<a class="kicker" href="#/write">&#8592; Typed answers</a>' +
      '<div class="qbar" style="margin-top:12px"><span class="c">' + (q.kind === "p3" ? h(secOf(q.s).short) + ' · ' + h(q.t) : h(WK[q.kind] || q.t)) + ' · ' + q.m + ' marks' + wSrc(q) + '</span></div>' +
      '<div class="qstem wq">' + h(q.q).split(/\n+/).map(function (p) { return '<p>' + p + '</p>'; }).join("") + '</div>' +
      ((q.skeleton || []).length ? '<details class="note wsk"><summary>Show the skeleton</summary>' + skelHTML(q) + '</details>' : '') +
      (x.done ? compareHTML(q, x.t, x.sc, id) + '<div class="qnav"><button class="btn quiet sm" data-again>Write it again</button><span style="flex:1"></span>' + (nx ? '<a class="btn sm" href="#/write/' + encodeURIComponent(nx.id) + '">Next question' + arr() + '</a>' : '') + '</div>'
        : '<div class="wbar"><span><b data-w>0</b> of about ' + wTarget(q) + ' words</span><span><b data-t>00:00</b> of ' + wMins(q) + ':00</span><span><b data-s>0</b> wpm</span></div>' +
          '<textarea class="wta" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="Type your answer here. The clock starts with your first key."></textarea>' +
          '<div class="qnav"><span class="muted" style="font-size:13.5px">Saved as you type. No spell check, as in the hall.</span><span style="flex:1"></span><button class="btn key sm" data-fin>Done, compare with the model' + arr() + '</button></div>');
    var ta = el(".wta", host);
    if (ta) {
      ta.value = x.t || ""; stats();
      ta.addEventListener("input", function () { var n = Date.now(); if (last) x.ms += Math.min(n - last, 60000); last = n; x.t = ta.value; save(); stats(); });
      el("[data-fin]", host).addEventListener("click", function () { x.done = 1; if (x.ms > 30000) ST.wr._wpm = Math.round(wc(x.t) / (x.ms / 60000)); save(); draw(); window.scrollTo(0, 0); });
    }
    var ag = el("[data-again]", host); if (ag) ag.addEventListener("click", function () { x = ST.wr[id] = { t: "", ms: 0 }; last = 0; save(); draw(); window.scrollTo(0, 0); });
  }
  function stats() { var w = wc(x.t), m = x.ms / 60000, W = el("[data-w]", host); W.textContent = w; W.parentNode.classList.toggle("ok", w >= wTarget(q) * .85); el("[data-t]", host).textContent = mmss(x.ms / 1000); el("[data-t]", host).parentNode.classList.toggle("low", m > wMins(q)); el("[data-s]", host).textContent = m > .2 ? Math.round(w / m) : 0; }
  draw(); return host;
}

V["asked"] = function () {
  var A = D.asked || []; if (!A.length) return blank("Being written.");
  return '<section class="head"><span class="kicker reveal">From candidates\' memory · CWC publishes no papers</span><h1 class="page-h reveal">What CWC asked.</h1><p class="lede reveal">Topics candidates recalled after CWC exams, in our own words. This week comes first, with answers to the facts where we could check them.</p>' + (D.papers.some(function (p) { return p.prev; }) ? '<div class="hb reveal"><a class="btn key" href="#/mocks">Sit the rebuilt papers' + arr() + '</a></div>' : '') + '</section>' +
    A.map(function (y) { return '<section class="band"><h2 class="sec-h reveal">' + h(y.t) + '</h2>' + (y.note ? '<p class="muted reveal" style="margin-top:8px">' + h(y.note) + '</p>' : '') + y.groups.map(function (g) {
      return '<h3 class="reveal" style="margin:20px 0 10px">' + h(g.t) + '</h3><div class="note reveal"><ul class="pts">' + g.items.map(function (x) { return '<li>' + h(x.q) + (x.sure === "several" ? ' <span class="tag">several sources</span>' : '') + (x.a ? '<br><b class="ak">' + h(x.a) + '</b>' : '') + '</li>'; }).join("") + '</ul></div>'; }).join("") + '</section>'; }).join("") + foot();
};

/* ── real papers: the PDF stays where it was published; here are only the answer sheet and our own key ── */
function realScore(x, a) {
  var s = { right: 0, wrong: 0, n: 0, by: {} };
  x.key.forEach(function (q) { if (q.x) return; s.n++; var b = s.by[q.s] = s.by[q.s] || { r: 0, w: 0, n: 0 }, v = a.a[q.l]; b.n++; if (v == null) return; if (v === q.a) { s.right++; b.r++; } else { s.wrong++; b.w++; } });
  s.marks = s.right - s.wrong * x.neg; return s;
}
V["real"] = function (id) {
  var L = D.real || [], S = ST.real = ST.real || {}, x = L.filter(function (y) { return y.id === id; })[0];
  if (!id) return '<section class="head"><a class="kicker" href="#/mocks">&#8592; Mocks</a><h1 class="page-h reveal">Real papers.</h1><p class="lede reveal">Papers that were really printed. Open the PDF, start the clock, and tap your answers here. CWC has never published a full paper, so the closest ones are from another warehousing corporation and FCI.</p><p class="memo-note reveal">No official answer key is public for these. The answers were worked out for this site. Where an answer can be argued, the working says so.</p></section>' +
    '<section class="band"><div class="list">' + L.map(function (y, i) { var a = S[y.id], s = a && a.done ? realScore(y, a) : null;
      return '<a class="item reveal' + (s ? ' done' : '') + '" href="#/real/' + y.id + '" style="grid-template-columns:28px minmax(0,1fr) auto"><span class="num">' + (i + 1) + '</span><span><span class="t">' + h(y.label) + '</span><span class="d">' + h(y.sub) + ', ' + y.mins + ' min' + (a && a.t && !a.done ? ' · in progress' : '') + '</span></span><span class="end">' + (s ? '<b>' + fmtM(s.marks) + '</b>of ' + s.n : arr()) + '</span></a>'; }).join("") + '</div></section>' + foot();
  if (!x) return blank();
  var host = document.createElement("div"), a = S[id] = S[id] || { a: {} };
  function draw() {
    var s = a.done ? realScore(x, a) : null;
    host.innerHTML = '<section class="head"><a class="kicker" href="#/real">&#8592; Real papers</a><h1 class="page-h">' + h(x.label) + '</h1><p class="lede">' + h(x.note) + '</p>' + (x.warn ? '<p class="memo-note">' + h(x.warn) + '</p>' : '') +
      '<p class="muted" style="margin-top:12px">File on the laptop: ' + h(x.file) + '. ' + (x.neg ? 'A wrong answer costs a quarter mark.' : 'The real paper had no negative marks, so none here.') + '</p>' +
      '<div class="hb"><a class="btn quiet" href="' + h(x.url) + '" target="_blank" rel="noopener">Open the PDF' + arr() + '</a>' + (a.t || a.done ? '' : '<button class="btn key" data-ra="start">Start the clock, ' + x.mins + ' min</button>') + '</div></section>' +
      (s ? '<section class="band"><h2 class="sec-h">' + fmtM(s.marks) + ' of ' + s.n + '</h2><p class="muted" style="margin-top:8px">' + s.right + ' right, ' + s.wrong + ' wrong, ' + (s.n - s.right - s.wrong) + ' left.</p><ul class="pts" style="margin-top:12px">' + Object.keys(s.by).map(function (k) { var b = s.by[k]; return '<li>' + TN[k] + ': ' + b.r + ' right, ' + b.w + ' wrong, of ' + b.n + '</li>'; }).join("") + '</ul><div class="hb"><button class="btn quiet" data-ra="again">Clear and sit again</button></div></section>' : '') +
      '<section class="band"><div class="rs-bar"><b data-rt></b><span data-rn></span>' + (a.done ? '' : '<button class="btn key sm" data-ra="done">Submit and check</button>') + '</div><ol class="rs">' + x.key.map(function (q) {
        var v = a.a[q.l];
        return '<li><b class="rs-n">' + h(q.l) + '</b>' + (q.x ? '<span class="rs-x">Not scored</span>' : '<span class="rs-o" role="group" aria-label="Question ' + h(q.l) + '">' + [0, 1, 2, 3, 4].slice(0, x.opts).map(function (k) {
          return '<button data-rq="' + h(q.l) + '" data-rk="' + k + '" aria-pressed="' + (v === k) + '"' + (a.done ? ' disabled class="' + (k === q.a ? 'ok' : v === k ? 'no' : '') + '"' : '') + '>' + (id === "pswc" ? "abcd"[k] : k + 1) + '</button>'; }).join("") + '</span>' + (a.done ? '<p>' + h(q.e).replace(/\n/g, "<br>") + '</p>' : '')) + '</li>'; }).join("") + '</ol></section>' + foot();
    tick();
  }
  function tick() {
    var t = el("[data-rt]", host), n = Object.keys(a.a).length; if (!t) return;
    var tp = el(".top"); t.parentNode.style.top = (tp ? tp.offsetHeight : 0) + "px";
    el("[data-rn]", host).textContent = n + " of " + x.key.filter(function (q) { return !q.x; }).length + " marked";
    if (a.done) { t.textContent = "Checked"; return; }
    if (!a.t) { t.textContent = x.mins + ":00"; return; }
    var r = a.t + x.mins * 60000 - Date.now(); t.textContent = r > 0 ? mmss(r / 1000) : "Time is up"; t.classList.toggle("low", r < 300000);
  }
  host.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rq],[data-ra]"); if (!b) return;
    if (b.dataset.rq) {
      if (a.done) return; var k = +b.dataset.rk; if (a.a[b.dataset.rq] === k) delete a.a[b.dataset.rq]; else a.a[b.dataset.rq] = k;
      els("button", b.parentNode).forEach(function (y) { y.setAttribute("aria-pressed", String(a.a[b.dataset.rq] === +y.dataset.rk)); }); save(); tick(); return;
    }
    if (b.dataset.ra === "start") a.t = Date.now();
    else if (b.dataset.ra === "done") { if (!confirm("Submit and see the answers?")) return; a.done = 1; }
    else if (b.dataset.ra === "again") { if (!confirm("Clear your answers for this paper?")) return; a = S[id] = { a: {} }; }
    save(); draw(); window.scrollTo(0, 0);
  });
  var born = Date.now(), T = setInterval(function () { if (!document.body.contains(host) && Date.now() - born > 1500) return clearInterval(T); if (a.t && !a.done) tick(); }, 1000);
  draw(); return host;
};

/* ── error log ── */
V["errors"] = function (run) {
  var list = errList();
  if (run) {
    if (!list.length) { location.hash = "#/errors"; return blank(); }
    var qs = list.map(function (x) { return x.q; }), local = {};
    var host = quiz({ qs: qs, back: "#/errors", backLabel: "Error log",
      get: function (k) { var v = local[qs[k].id]; return v == null ? null : v; },
      set: function (k, v) { local[qs[k].id] = v; ST.prac[qs[k].id] = v; logAnswer(qs[k], v); save(); },
      done: function () { location.hash = "#/errors"; } });
    setAside(host.__pads());
    return host;
  }
  var by = {}; list.forEach(function (x) { (by[x.q.s] = by[x.q.s] || []).push(x); });
  return '<section class="head"><span class="kicker reveal">Clears after two right in a row</span><h1 class="page-h reveal">Error log.</h1>' +
      '<p class="lede reveal">' + (list.length ? list.length + ' question' + (list.length === 1 ? '' : 's') + ' you have got wrong and not yet got right twice.' : 'Empty. Every miss from a mock or practice lands here automatically.') + '</p>' +
      (list.length ? '<div class="reveal" style="margin-top:24px"><a class="btn key" href="#/errors/run">Work through all ' + list.length + arr() + '</a></div>' : '') + '</section>' +
    D.secs.concat([{ k: "B", short: "From your books" }]).filter(function (x) { return by[x.k]; }).map(function (x) {
      return '<section class="band"><h2 class="sec-h reveal">' + h(x.short) + ' · ' + by[x.k].length + '</h2><div class="list" style="margin-top:18px">' + by[x.k].slice(0, 40).map(function (e) {
        return '<div class="item reveal" style="grid-template-columns:38px minmax(0,1fr) auto"><span class="num">' + e.e.w + '×</span><span><span class="t">' + h(e.q.q.length > 150 ? e.q.q.slice(0, 150) + '…' : e.q.q) + '</span>' +
          '<span class="d">' + h(e.q.t || "") + (e.q.src ? ' · ' + h(e.q.src) : '') + ' · answer ' + "ABCDE"[e.q.a] + ': ' + h(e.q.o[e.q.a]) + '</span></span><span class="end">' + (e.e.ok ? e.e.ok + ' of 2' : '') + '</span></div>';
      }).join("") + '</div></section>';
    }).join("") + foot();
};

/* ── mocks ── */
function mockRow(p) {
  var a = att(p.id), s = a && a.done ? paperScore(p.id) : null, ty = s && p.typed ? typedScore(p.id) : null;
  return '<div class="item mrow reveal' + (s ? " done" : "") + '"><a class="mr-main" href="#/mock/' + encodeURIComponent(p.id) + '"><span class="num">' + h(p.n || "") + '</span>' +
    '<span><span class="t">' + h(p.label) + '</span><span class="d">' + h(p.sub || "") + (a && !a.done ? ' · in progress' : '') + '</span></span>' +
    '<span class="end">' + (s ? '<b>' + fmtM(s.marks + (ty ? ty.m : 0)) + '</b>of ' + fmtM(s.max + (ty && ty.n ? 30 : 0)) : arr()) + '</span></a></div>';
}
V["mocks"] = function () {
  var L = D.papers.filter(function (p) { return p.post === POST || p.prev; }), g = [["new", "New full mocks", "Written for this exam, with fresh questions."], ["prev", "Earlier papers, rebuilt", D.prevNote || ""], ["fci", "Pattern sets", "New questions on the topics of real warehousing and FCI papers. They are not the real questions."], ["bank", "Extra full mocks", "Put together from our bank of checked questions of the same level. If you used our other sites, some will look familiar."]];
  return '<section class="head"><span class="kicker reveal">' + D.papers.filter(function (p) { return p.group !== "real"; }).length + ' full mocks</span><h1 class="page-h reveal">Mocks.</h1>' +
      '<p class="lede reveal">The same clocks as the hall: each section has its own time and locks when it ends. A wrong answer costs a quarter mark. No three hours free? Open a mock and sit one section.</p>' + seg() + clockBar(POST) + '</section>' +
    ((D.real || []).length ? '<section class="band"><h2 class="sec-h reveal">Real papers</h2><p class="muted reveal" style="margin-top:8px">Read the original PDF, mark your answers here, and get your score with the working.</p><div class="hb reveal"><a class="btn key" href="#/real">Open the real papers' + arr() + '</a></div></section>' : '') +
    g.map(function (x) { var A = L.filter(function (p) { return p.group === x[0]; }); return A.length ? '<section class="band"><h2 class="sec-h reveal">' + x[1] + '</h2><p class="muted reveal" style="margin-top:8px">' + h(x[2]) + '</p><div class="list" style="margin-top:16px">' + A.map(mockRow).join("") + '</div></section>' : ''; }).join("") +
    ((D.outside || []).length ? '<section class="band"><h2 class="sec-h reveal">Free papers and tests elsewhere</h2><div class="list" style="margin-top:16px">' + D.outside.map(function (x) {
      return '<a class="item reveal" href="' + h(x.url) + '" target="_blank" rel="noopener" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t">' + h(x.t) + '</span><span class="d">' + h(x.d) + '</span></span><span class="end">' + arr() + '</span></a>'; }).join("") + '</div></section>' : '') + foot();
};
V["mock"] = function (pid) {
  var p = paper(pid); if (!p) return blank();
  var a = att(pid), s = a && a.done ? paperScore(pid) : null, one = p.of, E_ = encodeURIComponent(pid), onlyD = one && p.secs[0] === "D";
  return '<section class="head"><a class="kicker" href="' + (one ? '#/mock/' + encodeURIComponent(one) : '#/mocks') + '">&#8592; ' + (one ? h(paper(one).label) : 'All mocks') + '</a><h1 class="page-h reveal">' + h(p.label) + '</h1>' +
    '<p class="lede reveal">' + (onlyD ? (p.typed[1].kind === "letter" ? 'One essay for 20 marks and one letter for 10, from the same set, in 30 minutes.' : 'One essay and one comprehension passage in 30 minutes.') : (p.qids.length + ' questions' + (p.typed ? ' and the typed paper' : '') + ' in ' + p.mins + ' minutes.')) + '</p>' + (p.note ? '<p class="memo-note reveal">' + h(p.note) + '</p>' : '') +
    (s ? '<p class="muted reveal" style="margin-top:14px">Last attempt: ' + (onlyD ? '' : fmtM(s.marks) + ' of ' + fmtM(s.max) + ', ' + s.right + ' right, ' + s.wrong + ' wrong.') + '</p>' : '') +
    '<div class="reveal hb"><a class="btn key" href="#/mock/' + E_ + '/run">' + (a && !a.done ? "Resume" : (a ? "Sit it again, " : "Start, ") + p.mins + " min") + arr() + '</a>' +
      (s ? '<a class="btn quiet" href="#/mock/' + E_ + '/result">See the result' + arr() + '</a>' : '') +
      (onlyD ? '' : '<a class="btn quiet" href="#/mock/' + E_ + '/practice">Practise untimed' + arr() + '</a><a class="btn quiet" href="#/mock/' + E_ + '/paper">Read with answers' + arr() + '</a>') + '</div>' +
    (a ? '<button class="btn quiet sm reveal" style="margin-top:18px" data-clear-paper="' + h(pid) + '">Clear this attempt</button>' : '') + '</section>' +
    (one ? '' : '<section class="band"><h2 class="sec-h reveal">One section at a time</h2><p class="muted reveal" style="margin-top:8px">Same questions, same clock. It is saved apart from the full mock. Do not use a section here if you want to sit the full mock fresh later.</p><div class="list" style="margin-top:16px">' + p.secs.map(function (k) {
      var id = pid + "~" + k, b = att(id), r = b && b.done ? (k === "D" ? null : paperScore(id)) : null;
      return '<a class="item reveal' + (b && b.done ? ' done' : '') + '" href="#/mock/' + encodeURIComponent(id) + '"><span class="num">' + p.clock[k] + '</span><span><span class="t">' + TN[k] + '</span><span class="d">' + (k === "D" ? '2 questions, 30 marks' : paperQs(paper(id)).length + ' questions') + ' · ' + p.clock[k] + ' min</span></span><span class="end">' + (r ? '<b>' + fmtM(r.marks) + '</b>of ' + r.max : b && b.done ? 'Done' : arr()) + '</span></a>'; }).join("") + '</div></section>') + foot();
};
V["mockpaper"] = function (pid) {
  var p = paper(pid); if (!p) return blank();
  var qs = paperQs(p), by = {}, ord = [], n = 0;
  qs.forEach(function (q) { var k = tk(q); if (!by[k]) { by[k] = []; ord.push(k); } by[k].push(q); });
  return '<section class="head"><a class="kicker" href="#/mock/' + encodeURIComponent(pid) + '">&#8592; ' + h(p.label) + '</a><h1 class="page-h reveal">Question paper with answers.</h1>' +
      '<p class="lede reveal">' + qs.length + ' questions, the right option marked and the reason under each.</p>' +
      '<div class="kp-act reveal"><a class="btn key" href="#/mock/' + encodeURIComponent(pid) + '/run">Take it as a mock' + arr() + '</a><a class="btn quiet" href="#/mock/' + encodeURIComponent(pid) + '/practice">Practise, answers hidden' + arr() + '</a></div>' +
      (ord.length > 1 ? '<nav class="kp-nav reveal" aria-label="Sections">' + ord.map(function (k) { return '<a href="#kp-' + k + '" data-kp="' + k + '">' + TS[k] + ' <small>' + by[k].length + '</small></a>'; }).join("") + '</nav>' : '') + '</section>' +
    ord.map(function (k) {
      return '<section class="band kp-sec" id="kp-' + k + '"><h2 class="sec-h">' + TN[k] + '</h2>' + by[k].map(function (q) {
        n++;
        return '<article class="kp-q"><div class="qbar"><span class="c">Q' + n + (q.t ? ' · ' + h(q.t) : '') + '</span></div>' + (q.dir ? '<div class="brief"><span class="t">Directions</span>' + dirHTML(q.dir) + '</div>' : '') +
          '<div class="qstem">' + stemHTML(q) + '</div><div class="opts kp-o">' + q.o.map(function (o, j) {
            return '<div class="opt' + (j === q.a ? ' ok' : '') + '"><em>' + "ABCDE"[j] + '</em><span>' + optHTML(o) + '</span>' + (j === q.a ? '<b class="mk ok" aria-label="Correct answer">✓</b>' : '') + '</div>'; }).join("") + '</div>' +
          '<div class="why ok"><span class="t">Answer ' + "ABCDE"[q.a] + '</span><p>' + (q.e ? h(q.e).replace(/\n/g, "<br>") : optHTML(q.o[q.a])) + '</p></div></article>';
      }).join("") + '</section>';
    }).join("") + foot();
};
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("[data-kp]"); if (!a) return;
  e.preventDefault(); var t = document.getElementById("kp-" + a.dataset.kp); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
});
/* Every section has its own clock, as the IBPS handout for CWC says: it locks when submitted or out of time, and the
   typed paper opens by itself after the last objective section. The clock runs on while the page is closed; a mock
   left for over two hours starts its current section again. */
V["mockrun"] = function (pid) {
  var p = paper(pid); if (!p) return blank();
  var all = paperQs(p), S = p.secs, a = ST.att[pid];
  if (!a || a.done || a.sec == null) { a = ST.att[pid] = { ans: {}, w: {}, done: false, ts: Date.now(), sec: 0, end: 0 }; save(); }
  if (a.end && Date.now() - a.end > 2 * 36e5) a.end = 0;
  while (a.end && a.end <= Date.now() && a.sec < S.length) { var ended = a.end; a.sec++; a.i = 0; a.end = a.sec < S.length ? ended + p.clock[S[a.sec]] * 60000 : 0; }
  function finish() { if (a.done) return; a.done = true; a.ts = Date.now(); all.forEach(function (q) { logAnswer(q, a.ans[q.id]); }); lsSet("cw-state", JSON.stringify(ST)); location.hash = "#/mock/" + encodeURIComponent(pid) + "/result"; }
  function nextSec() { if (a.sec >= S.length - 1) return finish(); a.sec++; a.end = 0; a.i = 0; lsSet("cw-state", JSON.stringify(ST)); setTimeout(route, 0); }
  if (a.sec >= S.length) { setTimeout(finish, 0); return '<div class="blank"><b>Time is up</b><p>Scoring your paper.</p></div>'; }
  var k = S[a.sec], qs = all.filter(function (q) { return tk(q) === k; });
  if (!a.end) a.end = Date.now() + p.clock[k] * 60000;
  a.mk = a.mk || {}; a.vis = a.vis || {}; a.tq = a.tq || {}; a.w = a.w || {}; save();
  var last = a.sec >= S.length - 1, nk = S[a.sec + 1];
  var tabs = S.length > 1 ? S.map(function (x, j) { return { short: TS[x], st: j < a.sec ? "gone" : j === a.sec ? "on" : "next" }; }) : null;
  if (k === "D") return typedHall(p, a, finish, tabs);
  return examHall({
    qs: qs, kind: p.kind, title: p.of ? paper(p.of).label : p.label, sub: TN[k] + ", " + p.clock[k] + " min", exit: "#/mock/" + encodeURIComponent(pid), secTabs: tabs || [{ short: TS[k], st: "on" }],
    finLabel: last ? "Submit paper" : "End this section",
    lockNote: (last ? "This ends the paper and scores it." : "You cannot come back to " + TN[k] + ". " + TN[nk] + " starts its own clock at once.") + " In the real hall you cannot end early: use spare time to check.",
    get: function (j) { var v = a.ans[qs[j].id]; return v == null ? null : v; },
    set: function (j, v) { if (v == null) delete a.ans[qs[j].id]; else a.ans[qs[j].id] = v; save(); },
    getMark: function (j) { return !!a.mk[qs[j].id]; }, setMark: function (j, b) { if (b) a.mk[qs[j].id] = 1; else delete a.mk[qs[j].id]; save(); },
    visited: function (j) { return !!a.vis[qs[j].id]; }, markVisited: function (j) { if (!a.vis[qs[j].id]) { a.vis[qs[j].id] = 1; save(); } },
    timeOn: function (j) { return a.tq[qs[j].id] || 0; }, addTime: function (j, ms) { a.tq[qs[j].id] = (a.tq[qs[j].id] || 0) + ms; },
    startAt: function () { return a.i || 0; }, onMove: function (j) { a.i = j; save(); },
    deadline: function () { return a.end; }, submit: nextSec
  });
};
/* the typed paper: one question on screen at a time, a word count, no spell check */
function typedHall(p, a, finish, tabs) {
  document.body.classList.add("examining");
  var W = a.w, Q = p.typed, i = Math.min(a.i || 0, 1), host = document.createElement("div"); host.className = "exam wex";
  host.innerHTML = '<div class="ex-top"><div class="ex-id"><b>' + h(p.of ? paper(p.of).label : p.label) + '</b><span>Descriptive, 30 marks, 30 min</span></div><div class="ex-secs">' + (tabs || []).map(function (x) { return '<span class="' + x.st + '">' + (x.st === "gone" ? '&#128274; ' : '') + x.short + '</span>'; }).join("") + '</div><div class="ex-tools"><div class="ex-clock" id="wclk" role="timer"><small>Time left</small><b>--:--</b></div></div></div><div class="wtabs"></div><div class="wbody"></div>';
  var LT = Q[1].kind === "letter";
  function words(k) { return k === 0 ? wc(W.e) : LT ? wc(W.l) : wc((W.c || []).join(" ")); }
  function tabsHTML() { el(".wtabs", host).innerHTML = Q.map(function (q, k) { var n = words(k); return '<button data-i="' + k + '" class="' + (k === i ? 'on ' : '') + (n > 5 ? 'has' : '') + '">Q' + (k + 1) + ' ' + (k ? (LT ? 'Letter' : 'Passage') : 'Essay') + ' <small>' + n + ' words</small></button>'; }).join(""); }
  function body() {
    var q = Q[i], B = el(".wbody", host), act = '<div class="ex-act"><button class="ex-b" data-go="' + (i ? 0 : 1) + '">' + (i ? 'Back to the essay' : LT ? 'Go to the letter' : 'Go to the passage') + '</button><span class="ex-sp"></span><button class="ex-b save" data-sub>Submit</button></div>';
    var ta = 'class="wta" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"';
    var pick = '<div class="etop" role="radiogroup" aria-label="' + (LT ? 'Question set' : 'Essay topic') + '">' + Q[0].topics.map(function (t, j) { return '<label class="ex-opt' + (W.t === j ? ' on' : '') + '"><input type="radio" name="etop" value="' + j + '"' + (W.t === j ? ' checked' : '') + '><i>' + (j + 1) + '</i><span>' + (LT ? '<b>Essay:</b> ' + h(t) + '<br><b>Letter:</b> ' + h(Q[1].topics[j]) : h(t)) + '</span></label>'; }).join("") + '</div>';
    if (!i) B.innerHTML = '<p class="qstem">' + (LT ? 'Choose one set. Write the essay here and the letter of the same set in the second tab.' : h(q.q)) + '</p>' + pick + '<div class="wbar"><span><b data-w>' + wc(W.e) + '</b> words</span><span class="muted">' + (LT ? '20 marks, 215 to 250 words, about 17 minutes' : '15 marks, 230 to 280 words, about 16 minutes') + '</span></div><textarea ' + ta + ' aria-label="Essay"></textarea>' + act;
    else if (LT) B.innerHTML = (W.t == null ? '<p class="qstem">Choose one set first. In this mock the essay and the letter go together.</p>' + pick : '<p class="qstem">Set ' + (W.t + 1) + '. ' + h(q.topics[W.t]) + '</p>') + '<div class="wbar"><span><b data-w>' + wc(W.l) + '</b> words</span><span class="muted">10 marks, 150 to 170 words, about 10 minutes</span></div><textarea ' + ta + ' data-l aria-label="Letter"></textarea>' + act;
    else B.innerHTML = '<p class="qstem">' + h(q.q) + '</p><div class="brief psg">' + h(q.passage).split(/\n+/).map(function (x) { return '<p>' + x + '</p>'; }).join("") + '</div>' + q.subs.map(function (s, j) { return '<div class="wsub"><p class="qstem">(' + ["i", "ii", "iii", "iv", "v"][j] + ') ' + h(s.q) + '</p><textarea ' + ta + ' data-c="' + j + '" aria-label="Answer ' + (j + 1) + '"></textarea></div>'; }).join("") + '<div class="wbar"><span><b data-w>' + words(1) + '</b> words</span><span class="muted">15 marks, 40 to 70 words each, about 12 minutes</span></div>' + act;
    els("textarea", B).forEach(function (t) { var c = t.dataset.c, L = t.dataset.l != null; t.value = L ? (W.l || "") : c == null ? (W.e || "") : ((W.c || [])[+c] || "");
      t.addEventListener("input", function () { if (L) W.l = t.value; else if (c == null) W.e = t.value; else { W.c = W.c || ["", "", ""]; W.c[+c] = t.value; } save(); el("[data-w]", B).textContent = words(i); tabsHTML(); }); });
    els("[name=etop]", B).forEach(function (r) { r.addEventListener("change", function () { W.t = +r.value; save(); if (LT && i) { body(); return; } els(".etop .ex-opt", B).forEach(function (x, j) { x.classList.toggle("on", j === W.t); }); }); });
    B.scrollTop = 0;
  }
  function goTo(k) { i = k; a.i = k; save(); tabsHTML(); body(); }
  setTimeout(function () { showTab(host); }, 60);
  host.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.i != null) goTo(+b.dataset.i); else if (b.dataset.go != null) goTo(+b.dataset.go); else if (b.dataset.sub != null && confirm("Submit the typed paper? You have typed " + (words(0) + words(1)) + " words.")) { clearInterval(T); finish(); } });
  function tick() { var r = (a.end - Date.now()) / 1000, c = el("#wclk", host); el("b", c).textContent = mmss(r); c.classList.toggle("low", r < 300); if (r <= 0) { clearInterval(T); finish(); } }
  var born = Date.now(), T = setInterval(function () { if (!document.body.contains(host) && Date.now() - born > 1500) { clearInterval(T); return; } tick(); }, 1000);
  tabsHTML(); body(); tick(); return host;
}
function typedScore(pid) { var a = att(pid), sc = a && a.w && a.w.sc || {}, m = 0, n = 0; Object.keys(sc).forEach(function (k) { m += sc[k]; n++; }); return { m: m, n: n }; }
function mlines(L) { return L.map(function (x) { return '<p>' + h(x).replace(/\n/g, "<br>") + '</p>'; }).join(""); }
function typedReview(pid, p, a) {
  var W = a.w || {}, Q = p.typed, t = W.t || 0, e = Q[0], c = Q[1];
  function para(x) { return x ? h(x).split(/\n+/).map(function (y) { return '<p>' + y + '</p>'; }).join("") : '<p class="muted">Not attempted.</p>'; }
  function mark(k, q) { return '<div class="note"><h3>Mark yourself out of ' + q.m + '</h3><ul class="pts">' + (q.marks || []).map(function (x) { return '<li>' + h(x) + '</li>'; }).join("") + '</ul><div class="wsc" data-tsc="' + h(pid) + '" data-k="' + k + '">' + scoreSteps(q.m).map(function (n) { return '<button class="chip' + ((W.sc || {})[k] === n ? ' on' : '') + '" data-v="' + n + '">' + n + '</button>'; }).join("") + '</div><p class="muted" style="font-size:13.5px;margin-top:8px">Be strict. ' + (c.kind === "letter" ? 'The split of 20 and 10 comes from candidates who sat CWC papers on 28 and 29 December.' : 'The split of 15 and 15 is our assumption; CWC has not published one.') + '</p></div>'; }
  return '<section class="band" id="typed"><h2 class="sec-h">Essay: ' + h(e.topics[t]) + '</h2><div class="wcmp"><div class="note"><h3>Your essay <small class="muted">' + wc(W.e) + ' words</small></h3><div class="wm">' + para(W.e) + '</div></div><div class="note"><h3>Model essay <small class="muted">' + wc(e.models[t].join(" ")) + ' words</small></h3><div class="wm">' + e.models[t].map(function (x) { return '<p>' + h(x) + '</p>'; }).join("") + '</div></div></div>' + mark("e", e) +
    '<details class="note wsk"><summary>The other topic: ' + h(e.topics[1 - t]) + '</summary><div class="wm" style="margin-top:12px">' + e.models[1 - t].map(function (x) { return '<p>' + h(x) + '</p>'; }).join("") + '</div></details></section>' +
    (c.kind === "letter" ? '<section class="band"><h2 class="sec-h">Letter</h2><p class="muted" style="margin-top:8px">' + h(c.topics[t]) + '</p><div class="wcmp"><div class="note"><h3>Your letter <small class="muted">' + wc(W.l) + ' words</small></h3><div class="wm">' + para(W.l) + '</div></div><div class="note"><h3>Model letter <small class="muted">' + wc(c.models[t].join(" ")) + ' words</small></h3><div class="wm">' + mlines(c.models[t]) + '</div></div></div>' + mark("l", c) + '<details class="note wsk"><summary>The other letter: ' + h(c.topics[1 - t]) + '</summary><div class="wm" style="margin-top:12px">' + mlines(c.models[1 - t]) + '</div></details></section>' :
    '<section class="band"><h2 class="sec-h">Comprehension</h2><details class="note wsk"><summary>Read the passage again</summary><div class="wm" style="margin-top:12px">' + para(c.passage) + '</div></details>' + c.subs.map(function (s, j) { return '<h3 style="margin:22px 0 0">(' + ["i", "ii", "iii", "iv", "v"][j] + ') ' + h(s.q) + '</h3><div class="wcmp"><div class="note"><h3>Yours</h3><div class="wm">' + para((W.c || [])[j]) + '</div></div><div class="note"><h3>Model</h3><div class="wm"><p>' + h(s.model) + '</p></div></div></div>'; }).join("") + '<div style="height:14px"></div>' + mark("c", c) + '</section>');
}
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-tsc] [data-v]"); if (!b) return;
  var box = b.closest("[data-tsc]"), a = att(box.dataset.tsc); if (!a) return;
  a.w = a.w || {}; a.w.sc = a.w.sc || {}; a.w.sc[box.dataset.k] = +b.dataset.v; save();
  els("[data-v]", box).forEach(function (y) { y.classList.toggle("on", y === b); });
  var t = el("[data-ttl]"); if (t) { var y = scrollY; route(); window.scrollTo(0, y); }
});
V["mockresult"] = function (pid) {
  var p = paper(pid), a = att(pid), s = paperScore(pid); if (!p || !a || !a.done) return blank("No finished attempt here yet.");
  var ord = p.secs.filter(function (k) { return k !== "D"; }), ty = p.typed && p.secs.indexOf("D") >= 0 ? typedScore(pid) : null, onlyD = !ord.length, tot = s.marks + (ty ? ty.m : 0), E_ = encodeURIComponent(pid);
  var X = p.full && ((D.target || {}).posts || {})[p.post], by = {};
  paperQs(p).forEach(function (q) { var k = q.s + "|" + q.t, b = by[k] = by[k] || { s: q.s, t: q.t, n: 0, r: 0, w: 0, ms: 0 }, v = (a.ans || {})[q.id]; b.n++; b.ms += (a.tq || {})[q.id] || 0; if (v === q.a) b.r++; else if (v != null) b.w++; });
  var weak = Object.keys(by).map(function (k) { return by[k]; }).filter(function (b) { return b.t && b.r < b.n; }).sort(function (x, y) { return (y.w * 1.25 + (y.n - y.r - y.w)) - (x.w * 1.25 + (x.n - x.r - x.w)); }).slice(0, 6);
  var head = onlyD ? 'Mark your typed paper.' : fmtM(tot) + ' of ' + fmtM(s.max + (ty && ty.n ? 30 : 0));
  return '<section class="head"><a class="kicker" href="#/mocks">&#8592; All mocks</a><h1 class="page-h reveal" data-ttl>' + head + '</h1>' +
    '<p class="lede reveal">' + (onlyD ? (ty.n ? 'You gave yourself ' + fmtM(ty.m) + ' of 30. The SC pass mark is 10.5.' : 'Compare with the models below, then give yourself marks.') : s.right + ' right, ' + s.wrong + ' wrong, ' + (s.total - s.done) + ' blank.' + (s.lost ? ' Wrong answers cost ' + fmtM(s.lost) + ' marks.' : '') + (ty ? ty.n ? ' Typed paper: ' + fmtM(ty.m) + ' of 30, marked by you.' : ' The typed paper is not marked yet: compare and mark it below.' : '')) + '</p>' +
    (X ? '<p class="reveal rs-t ' + (tot >= X.aim ? 'ok' : 'no') + '">' + (tot >= X.aim ? 'At or above the target of ' + X.aim + '.' : 'Target: ' + X.aim + ' of 230. You are ' + fmtM(X.aim - tot) + ' short' + (ty && !ty.n ? ' before typed marks' : '') + '.') + '</p>' : '') + '</section>' +
    (onlyD ? '' : '<div class="stats reveal">' + ord.map(function (k) { var b = s.bySec[k];
      return '<div class="stat"><div class="k">' + TN[k] + '</div><div class="v">' + fmtM(b.marks) + '<small> / ' + fmtM(b.max) + '</small></div><div class="s">' + b.right + ' right · ' + b.wrong + ' wrong · ' + (b.total - b.done) + ' blank' + (b.done ? ' · ' + Math.round(b.right / b.done * 100) + '% accurate' : '') + '</div></div>'; }).join("") + '</div>' +
    '<div class="reveal hb"><a class="btn key" href="#/mock/' + E_ + '/review">Review every answer' + arr() + '</a>' + (s.wrong ? '<a class="btn quiet" href="#/errors">Error log' + arr() + '</a>' : '') + '</div>' +
    (weak.length ? '<section class="band"><h2 class="sec-h reveal">Where the marks went</h2><p class="muted reveal" style="margin-top:8px">Weakest topics first. Read the short sheet, then try ten questions.</p><div class="list" style="margin-top:16px">' + weak.map(function (b) {
      return '<a class="item reveal" href="' + (D.notes[tkey(b.s, b.t)] ? learnHref(b.s, b.t) : pracHref(b.s, b.t)) + '"><span class="num">' + b.r + '/' + b.n + '</span><span><span class="t">' + h(b.t) + '</span><span class="d">' + b.w + ' wrong, ' + (b.n - b.r - b.w) + ' blank' + (b.ms > 5000 ? ' · ' + Math.round(b.ms / 1000 / b.n) + ' s a question' : '') + '</span></span><span class="end">' + arr() + '</span></a>'; }).join("") + '</div></section>' : '')) +
    (ty ? typedReview(pid, p, a) : '') + foot();
};
V["mockreview"] = function (pid, practice) {
  var p = paper(pid); if (!p) return blank();
  var qs = paperQs(p), host;
  if (practice) host = quiz({ qs: qs, back: "#/mock/" + encodeURIComponent(pid), backLabel: p.label,
    get: function (k) { var v = ST.prac[qs[k].id]; return v == null ? null : v; },
    set: function (k, v) { ST.prac[qs[k].id] = v; logAnswer(qs[k], v); save(); },
    done: function () { location.hash = "#/mock/" + encodeURIComponent(pid); } });
  else { var a = att(pid) || { ans: {} }; host = quiz({ qs: qs, back: "#/mock/" + encodeURIComponent(pid) + "/result", backLabel: "Result",
    get: function (k) { var v = a.ans[qs[k].id]; return v == null ? null : v; }, set: function () {}, locked: true,
    done: function () { location.hash = "#/mock/" + encodeURIComponent(pid) + "/result"; } }); }
  setAside(host.__pads());
  return host;
};

/* ── exam pattern and syllabus: everything from the official notice on one page ── */
function tbl(cols, rows, cls) {
  return '<div class="nb nb-tab' + (cls ? ' ' + cls : '') + '"><div class="nt-scroll"><table><thead><tr>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join("") + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i ? '<td>' + c + '</td>' : '<th scope="row">' + c + '</th>'; }).join("") + '</tr>'; }).join("") + '</tbody></table></div></div>';
}
V["exam"] = function () {
  var P = PAT[POST];
  function chips(x) { return '<div class="ex-chips">' + x.topics.map(function (t) { return '<a href="' + learnHref(x.k, t.n) + '">' + h(t.n) + '</a>'; }).join("") + '</div>'; }
  function pts(a) { return '<ul class="pts">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join("") + '</ul>'; }
  return '<section class="head"><span class="kicker reveal">CWC advertisement 2026/01 of 17 October 2026 · conducted by IBPS</span><h1 class="page-h reveal">Pattern and syllabus.</h1>' +
      '<p class="lede reveal">From the official advertisement, the notice of 26 October and the Information Handout. Both exams have 200 questions, 30 typed marks and 3 hours. Only the split differs.</p>' + seg() + clockBar(POST) +
      '<div class="ld-nav reveal">' + [["ex-paper", "The paper"], ["ex-diff", "JE and AM"], ["ex-mark", "Marking"], ["ex-hall", "Checklist"], ["ex-con", "The screen"], ["ex-syl", "Syllabus"], ["ex-dates", "Dates"]].map(function (x) { return '<a href="#' + x[0] + '" data-jump="' + x[0] + '">' + x[1] + '</a>'; }).join("") + '<button class="btn quiet sm" data-print>Print</button></div></section>' +
    '<section class="band" id="ex-paper"><h2 class="sec-h reveal">' + P.name + '</h2>' + tbl(["Test", "Qs", "Marks", "Time", "Each"], P.secs.map(function (s) { return [h(s[1]), s[2], s[0] === "D" ? 30 : s[2], s[3] + " min", s[0] === "D" ? "" : Math.round(s[3] * 60 / s[2]) + " s"]; }).concat([["<b>Total</b>", "<b>202</b>", "<b>230</b>", "<b>180 min</b>", ""]]), "tight nw") +
      '<p class="muted reveal" style="margin-top:10px">The official list says "not by sequence", so the sections may come in another order. All tests are in Hindi and English except English Language and the typed paper.</p></section>' +
    '<section class="band" id="ex-diff"><h2 class="sec-h reveal">What is the same, what differs</h2>' + tbl(["", "Junior Executive", "Assistant Manager"], [["Reasoning & Computer", "50 in 45 min", "60 in 50 min"], ["Quant & DI", "50 in 45 min", "60 in 50 min"], ["General Awareness", "<b>50 in 25 min</b>", "40 in 25 min"], ["English", "50 in 35 min", "<b>40 in 25 min</b>"], ["Typed paper", "30 marks, 30 min", "30 marks, 30 min"], ["Posts", "78 (SC 11)", "70 (SC 9)"], ["Called per post", "3", "5"], ["After the test", "Document check only", "Document check and interview (30 marks)"], ["Final merit", "Online test alone", "85% test, 15% interview"], ["Pay scale", P === PAT.JE ? P.pay : PAT.JE.pay, PAT.AM.pay], ["Bond", PAT.JE.bond, PAT.AM.bond]], "tight") +
      '<div class="note reveal" style="margin-top:14px"><h3>What this means for you</h3>' + pts(["For JE, General Awareness gives 50 marks in 25 minutes: the cheapest marks of the day, with no interview to correct a bad test.", "For AM, Reasoning and Quant carry 120 of 200 marks, so data interpretation and puzzles decide it.", "The advertisement prints a syllabus only for posts with a subject paper. For the General posts it gives test names, so our topics come from the handout samples, earlier CWC papers and IBPS papers of this level."]) + '</div></section>' +
    '<section class="band" id="ex-mark"><h2 class="sec-h reveal">Marking and cut-offs</h2><div class="note reveal" style="margin-top:14px">' + pts(["Five options, one right. One mark each. A wrong answer loses 0.25. A blank loses nothing.", "If you can rule out even one option, an answer pays on average. A pure blind guess among five gains nothing.", "There is a minimum in <b>every section</b> as well as in the total. CWC decides those cut-offs after the exam. Never leave a section empty.", "<b>Typed paper, reported this week:</b> essay 20 marks and letter 10 marks, two of each on the screen and you write one of each. Candidates differ on whether the letter must match the essay's set, so read the instruction. The handout shows an essay and a passage instead, so be ready for either.", "The typed paper has a fixed pass mark: 40% for unreserved, <b>35% for SC, ST, OBC, EWS and PwBD, which is 10.5 of 30</b>.", "If the exam runs in more than one session, scores are adjusted for difficulty (equi-percentile method).", "Equal scores: the older candidate is placed first."]) + '</div></section>' +
    '<section class="band" id="ex-hall"><h2 class="sec-h reveal">Exam-day checklist</h2><p class="muted reveal" style="margin-top:8px">From the call letter and the handout. If you sit both posts, you need a separate call letter, photograph and ID photocopy for each.</p><div class="two" style="margin-top:14px"><div class="note reveal"><h3>Carry</h3><div class="blk">' + ["Call letter, printed, with your recent 4 × 6 inch colour photograph pasted on it. The face, both ears and both shoulders must show. Use the uploaded photo if you can.", "One original photo ID that is valid now: PAN, Aadhaar, passport, voter card, permanent driving licence. The name must match the call letter exactly. A ration card or a learner's licence is not accepted.", "A photocopy of the same ID, stapled to the call letter. You hand both in.", "A ball-point pen.", "Your own blue or black stamp pad, if you like."].map(function (x, i) { var id = "hall" + i; return '<label class="task"><input type="checkbox" data-plan="' + id + '"' + (ST.plan[id] ? ' checked' : '') + '><span>' + x + '</span></label>'; }).join("") + '</div></div>' +
      '<div class="note reveal"><h3>Wear and do</h3>' + pts(["Half sleeves, light clothes, no big buttons, badges or metal.", "Sandals or slippers with open toes. No shoes, no socks.", "Tie long hair so that your ears are not covered.", "Reach the centre at least 15 minutes before the printed reporting time. Latecomers are not let in.", "Clean, dry fingers for the thumb print: no mehndi, no ink.", "Look like your uploaded photo.", "No phone, watch, calculator, bag, food or water bottle inside. The centre may not store them.", "Sign and give the thumb print only in front of the invigilator."]) + '</div></div></section>' +
    '<section class="band" id="ex-con"><h2 class="sec-h reveal">How the screen works</h2><div class="note reveal" style="margin-top:14px">' + pts(["<b>Save &amp; Next</b> saves your answer. Jumping with the number palette does <b>not</b> save it.", "<b>Mark for Review &amp; Next</b> also saves the answer, and it is counted.", "To clear an answer, click the chosen option again or press Clear Response.", "You cannot submit early. The section ends by itself when its clock ends.", "<b>Do not touch the keyboard</b> in the objective part. The handout warns that this locks the exam. Use only the mouse.", "The typed paper opens by itself after the objective part. One question shows at a time.", "While typing, press Enter straight after the last word. Space and then Enter does not move to a new line."]) + '</div></section>' +
    '<section class="band" id="ex-syl"><h2 class="sec-h reveal">Syllabus, by test</h2>' + D.secs.map(function (x) { return '<div class="note ex-syl reveal t-' + x.tone + '"><div class="ex-sh"><h3>' + h(x.name) + '</h3><span class="tag">' + h(x.tagline || "") + '</span></div>' + chips(x) + '<a class="ex-go" href="' + (x.k === "D" ? '#/write' : '#/practice/' + x.k) + '">' + (x.k === "D" ? 'Type an answer' : 'Practise ' + secQs(x.k).length + ' questions') + arr() + '</a></div>'; }).join("") + '</section>' +
    '<section class="band" id="ex-dates"><h2 class="sec-h reveal">Dates</h2>' + tbl(["Stage", "Date"], (D.dates || []).map(function (r) { return r.map(function (x) { return x; }); })) + '</section>' + foot();
};


/* ── last-day sheet ── */
V["lastday"] = function () {
  var L = D.lastday; if (!L) return blank("The last-day sheet is being written.");
  return '<section class="head"><span class="kicker reveal">' + h(L.kicker || "Final revision") + '</span><h1 class="page-h reveal">The last-day sheet.</h1><p class="lede reveal">' + h(L.lede || "") + '</p>' +
      '<div class="ld-nav reveal">' + L.parts.map(function (x, i) { return '<a href="#ld-' + i + '" data-jump="ld-' + i + '">' + h(x.t) + '</a>'; }).join("") + '<button class="btn quiet sm" data-print>Print</button></div></section>' +
    L.parts.map(function (x, i) {
      return '<section class="band" id="ld-' + i + '"><h2 class="sec-h reveal">' + h(x.t) + '</h2>' + (x.blocks || []).map(nb).join("") + '</section>';
    }).join("") + foot();
};

/* ── progress ── */
V["progress"] = function () {
  var hist = mockHistory();
  return '<section class="head"><h1 class="page-h reveal">Progress.</h1><p class="lede reveal">Mock scores in the order you sat them, and accuracy by subject.</p></section>' +
    '<section class="band"><h2 class="sec-h reveal">Mocks</h2><div class="list" style="margin-top:18px">' + (hist.length ? hist.map(function (x, i) {
      return '<a class="item reveal" href="#/mock/' + encodeURIComponent(x.p.id) + '/result"><span class="num">' + (i + 1) + '</span><span><span class="t">' + h(x.p.label) + '</span><span class="d">' + new Date(x.a.ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + ' · ' + x.s.right + ' right, ' + x.s.wrong + ' wrong</span></span><span class="end"><b>' + fmtM(x.s.marks) + '</b>of ' + fmtM(x.s.max) + '</span></a>';
    }).join("") : '<p class="muted">No mock taken yet.</p>') + '</div></section>' +
    '<section class="band"><h2 class="sec-h reveal">By subject</h2><div class="list" style="margin-top:18px">' + D.secs.map(function (x) {
      var s = statOf(secQs(x.k));
      return '<a class="item reveal" href="#/practice/' + x.k + '"><span class="num">' + (s.acc == null ? '·' : s.acc) + '</span><span><span class="t">' + h(x.name) + '</span><span class="d">' + s.done + ' of ' + s.n + ' answered</span></span><span class="end">' + (s.acc != null ? s.acc + '%' : '') + '</span></a>';
    }).join("") + '</div></section>' +
    '<section class="band"><h2 class="sec-h reveal">This browser</h2><p class="muted reveal" style="margin-top:12px">Your progress is saved on this device only.</p><button class="btn quiet sm reveal" id="wipe" style="margin-top:14px">Erase my progress</button></section>' + foot();
};

/* ── easy meanings ── */
V["easy"] = function () {
  var T = ((D.easy || {}).terms || []).slice().sort(function (a, b) { return a.w.toLowerCase() < b.w.toLowerCase() ? -1 : 1; });
  return '<section class="head"><h1 class="page-h reveal">Easy meanings.</h1><p class="lede reveal">' + T.length + ' hard words in plain words. In the notes, tap any word with a dotted line to see the same meaning.</p>' +
    '<input id="glq" class="glq" type="search" placeholder="Find a word" aria-label="Find a word" autocomplete="off"></section>' +
    '<div class="gll">' + T.map(function (t) { return '<div class="gli" data-w="' + h((t.a.join(" ") + " " + t.m).toLowerCase()) + '"><b>' + h(t.a.join(" / ")) + '</b><p>' + h(t.m) + '</p>' + (t.e ? '<p class="glp-e"><i>Example</i> ' + h(t.e) + '</p>' : '') + '</div>'; }).join("") + '</div><p class="muted" id="glnone" hidden>No word like that here.</p>' + foot();
};

/* ── more ── */
V["more"] = function () {
  var L = [["#/exam", "Pattern, checklist and syllabus", "Both posts side by side, what to carry, how the screen works"], ["#/lastday", "Last-day sheet", "Every topic on one page"], ["#/plan", "The two-day plan", "Hour by hour to the exam"], ["#/target", "Cut-off and target", "What SC candidates needed and what to aim for"], ["#/practice", "Practice", "Questions by topic, with reasons"], ["#/book", "From your books", "Current affairs by month, calendar and clocks"], ["#/short", "Short notes", "One sheet a topic"], ["#/asked", "What CWC asked", "Earlier exams, from candidates' memory"], ["#/errors", "Error log", (errList().length || "No") + " questions to clear"]]
    .concat((D.efacts || []).length ? [["#/facts", "Facts to quote", "Checked numbers for essays"]] : [], (D.interview || []).length ? [["#/interview", "Interview questions", "Assistant Manager only, for January"]] : [], [["#/progress", "Progress", "Mock scores and accuracy by subject"], ["#/sources", "Sources", "Where the facts come from"]]);
  return '<section class="head"><h1 class="page-h reveal">More.</h1></section><div class="list reveal">' + L.map(function (x) {
    return '<a class="item" href="' + x[0] + '" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><span><span class="t">' + h(x[1]) + '</span><span class="d">' + h(x[2]) + '</span></span><span class="end">' + arr() + '</span></a>';
  }).join("") + '</div>' + foot();
};
V["sources"] = function () {
  var S = D.sources || [];
  return '<section class="head"><h1 class="page-h reveal">Sources.</h1><p class="lede reveal">The notes are written for this site in plain English from the official syllabus and the sources below. Figures carry their "as on" date.</p></section>' +
    '<div class="list reveal">' + S.map(function (x) { return '<a class="item" href="' + h(x.url) + '" target="_blank" rel="noopener" style="grid-template-columns:minmax(0,1fr) auto"><span><span class="t">' + h(x.t) + '</span><span class="d">' + h(x.d || x.url) + '</span></span><span class="end">' + arr() + '</span></a>'; }).join("") + '</div>' + foot();
};

/* ── gate: no key in this browser ── */
function gate(msg) {
  return '<div class="blank" style="max-width:520px;margin:12vh auto 0;text-align:left"><b>' + BRAND + '</b><p>' + (msg === "badkey" ? 'This link\'s key does not open the current data. Open the latest private link again.' :
    msg === "nokey" ? 'This study copy opens from its private link. Open the link you were sent once on this device and it will be remembered.' : h(msg)) + '</p></div>';
}

/* ── router ── */
var main = document.getElementById("main"), asideEl = document.getElementById("aside"), shell = document.getElementById("shell");
var asideHTML = "";
function setAside(x) { asideHTML = x || ""; }
function readScale() { return Math.max(0.9, Math.min(1.5, parseFloat(lsGet("cw-rs", 1)) || 1)); }
function setReadScale(v) { v = Math.round(Math.max(0.9, Math.min(1.5, v)) * 10) / 10; document.documentElement.style.setProperty("--rs", v); lsSet("cw-rs", v); }
document.documentElement.style.setProperty("--rs", readScale());
window.addEventListener("scroll", function () { var p = el("#tprog"); if (!p) return; var d = document.documentElement, max = d.scrollHeight - innerHeight; p.style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0) + ")"; }, { passive: true });

function route() {
  if (!D) return;
  setAside(""); document.body.classList.remove("examining");
  var p = (location.hash || "#/").replace(/^#\/?/, "").split(/[?#]/)[0].split("/").filter(Boolean);
  var key = "", args = [];
  if (!p.length) key = "";
  else if (p[0] === "mock" && p[1]) {
    var id = decodeURIComponent(p[1]);
    key = { run: "mockrun", result: "mockresult", review: "mockreview", practice: "mockreview", paper: "mockpaper" }[p[2]] || "mock";
    args = [id, p[2] === "practice"];
  }
  else if (p[0] === "practice") { key = "practice"; args = [p[1], p[2]]; }
  else if (p[0] === "learn") { key = "learn"; args = [p[1], p[2]]; }
  else if (p[0] === "book") { key = "book"; args = [p[1], p[2]]; }
  else if (p[0] === "real") { key = "real"; args = [p[1]]; }
  else if (p[0] === "errors") { key = "errors"; args = [p[1] === "run"]; }
  else if (/^(short|write)$/.test(p[0])) { key = p[0]; args = [p[1]]; }
  else if (V[p[0]]) key = p[0];
  else key = "404";
  var TITLES = { "": "Home", plan: "The plan", easy: "Easy meanings", learn: "Learn", practice: "Practice", book: "From your books", real: "Real papers", errors: "Error log", mocks: "Mocks", mock: "Mock", mockrun: "Mock in progress", mockresult: "Mock result", mockreview: "Mock review", mockpaper: "Question paper with answers", exam: "Pattern and syllabus", short: "Short notes", write: "Typed answers", wset: "Typed paper", day: "Full exam day", asked: "What CWC asked", facts: "Facts to quote", interview: "Interview questions", target: "Cut-off and target", lastday: "Last-day sheet", videos: "Videos", progress: "Progress", more: "More", sources: "Sources" };
  document.title = (TITLES[key] ? TITLES[key] + " · " : "") + BRAND;
  var out;
  try { out = V[key] ? V[key].apply(null, args) : blank(); } catch (err) { console.error(err); out = blank("Something went wrong drawing this page."); }
  var top = el(".top"), boot = document.getElementById("boot");
  if (boot) boot.remove();
  main.innerHTML = ""; if (top) main.appendChild(top);
  if (typeof out === "string") { var d = document.createElement("div"); d.innerHTML = out; while (d.firstChild) main.appendChild(d.firstChild); } else main.appendChild(out);
  asideEl.innerHTML = asideHTML; shell.classList.toggle("has-aside", !!asideHTML);
  if (typeof out !== "string" && out.__drawPads) out.__drawPads();
  var r = /^(mock|real)$/.test(p[0]) ? "mocks" : /^(facts|interview)$/.test(p[0]) ? "write" : (p[0] || "");
  els("[data-r]").forEach(function (a) { a.classList.toggle("on", a.dataset.r === r); });
  if (key !== "learn") learnSec = "";
  var studying = key === "learn" && args[1];
  document.body.classList.toggle("studying", !!studying);
  el("#railDays").textContent = daysTo(EXAM);
  var ne = el("#nErr"); if (ne) ne.textContent = errList().length || "";
  countUp(main); wire();
  if (!/run|practice\/|errors\/run|review/.test(location.hash)) window.scrollTo(0, 0);
}
function wire() {
  wireNotes();
  if (el(".nv")) { glMark(el(".nv-recap")); els(".nch").forEach(glMark); els("#traps,#formulas").forEach(glMark); }
  var gq = el("#glq"); if (gq) gq.addEventListener("input", function () { var v = gq.value.trim().toLowerCase(), any = false; els(".gli").forEach(function (x) { var on = x.dataset.w.indexOf(v) >= 0; x.hidden = !on; any = any || on; }); el("#glnone").hidden = any; });
  els("[data-plan]").forEach(function (b) { b.addEventListener("change", function () {
    ST.plan[b.dataset.plan] = b.checked; save();
    var ids = []; (D.plan || []).forEach(function (s) { s.tasks.forEach(function (t, k) { ids.push(s.date + "t" + k); }); });
    var done = ids.filter(function (k) { return ST.plan[k]; }).length, k = el(".head .kicker"), t = el(".head .track i");
    if (k) k.textContent = done + " of " + ids.length + " done"; if (t) t.style.setProperty("--p", pc(done, ids.length) / 100);
  }); });
  els("[data-clear-paper]").forEach(function (b) { b.addEventListener("click", function () { if (!confirm("Clear your answers for this paper?")) return; delete ST.att[b.dataset.clearPaper]; save(); route(); }); });
  els("[data-learn]").forEach(function (b) { b.addEventListener("change", function () { if (b.checked) ST.learn[b.dataset.learn] = Date.now(); else delete ST.learn[b.dataset.learn]; save(); }); });
  els("[data-jump]").forEach(function (a) { if (a.tagName !== "A") return; a.addEventListener("click", function (e) { e.preventDefault(); var t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }); }); });
  var tq = el("#tq");
  if (tq) {
    tq.addEventListener("input", applyFinder);
    els("[data-fsec]").forEach(function (b) { b.addEventListener("click", function () {
      learnSec = (b.classList.contains("stile") && learnSec === b.dataset.fsec) ? "" : b.dataset.fsec;
      els("[data-fsec]").forEach(function (c) { c.classList.toggle("on", c.dataset.fsec === learnSec && !(c.classList.contains("stile") && !learnSec)); });
      applyFinder();
      if (b.classList.contains("stile")) { var f = el("#finder"); if (f) f.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }); }
    }); });
    applyFinder();
  }
  els("[data-rs]").forEach(function (b) { b.addEventListener("click", function () {
    if (b.dataset.rs === "cycle") { var r = readScale(); setReadScale(r >= 1.3 ? 0.9 : r < 1 ? 1 : r < 1.15 ? 1.15 : 1.3); } else setReadScale(readScale() + (+b.dataset.rs) * 0.1);
  }); });
  var w = el("#wipe"); if (w) w.addEventListener("click", function () { if (!confirm("Erase every answer, mock and ticked task in this browser? This cannot be undone.")) return; ST = fresh(); lsSet("cw-state", JSON.stringify(ST)); route(); });
}

/* ── rail and theme ── */
(function () {
  var b = document.getElementById("railToggle");
  function set(mini) { document.body.classList.toggle("rail-mini", mini); if (b) { b.setAttribute("aria-expanded", String(!mini)); b.setAttribute("aria-label", mini ? "Expand sidebar" : "Collapse sidebar"); } lsSet("cw-rail", mini ? "mini" : ""); }
  set(lsGet("cw-rail", "") === "mini");
  if (b) b.addEventListener("click", function () { set(!document.body.classList.contains("rail-mini")); });
  var t = lsGet("cw-theme", ""); if (t) document.documentElement.setAttribute("data-theme", t);
  function toggle() {
    var cur = document.documentElement.getAttribute("data-theme"), dark = cur ? cur === "dark" : matchMedia("(prefers-color-scheme:dark)").matches, next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next); lsSet("cw-theme", next);
  }
  ["theme", "theme2"].forEach(function (id) { var x = document.getElementById(id); if (x) x.addEventListener("click", toggle); });
})();

window.addEventListener("hashchange", function () { if (/key=/.test(location.hash)) { start(); return; } route(); });
function start() {
  loadData().then(route).catch(function (e) {
    var boot = document.getElementById("boot"); if (boot) boot.remove();
    if (e.message === "badkey") { try { localStorage.removeItem("cw-key"); } catch (x) {} }
    main.innerHTML = gate(e.message);
  });
}
start();
})();
