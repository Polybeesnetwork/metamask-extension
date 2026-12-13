// Generates the revised manuscript PDF and the pre-submission review PDF into public/downloads.
// Run with:  node scripts/build-pdfs.mjs
import PDFDocument from "pdfkit";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { meta, blocks } from "../src/content/manuscript.ts";
import COST from "../src/content/cost-model.json" with { type: "json" };
import * as R from "../src/content/review.ts";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");

const OUT = path.resolve("public/downloads");
fs.mkdirSync(OUT, { recursive: true });

const PAGE = { w: 595.28, h: 841.89 };

// ---------------------------------------------------------------- fonts
const SF = "node_modules/@fontsource/stix-two-text/files/";
const DJ = "node_modules/dejavu-fonts-ttf/ttf/";
const stix = (sub, w, st) => `${SF}stix-two-text-${sub}-${w}-${st}.woff`;
const CHAIN = {
  r: [stix("latin", 400, "normal"), stix("greek", 400, "normal"), DJ + "DejaVuSerif.ttf"],
  b: [stix("latin", 700, "normal"), stix("greek", 700, "normal"), DJ + "DejaVuSerif-Bold.ttf"],
  i: [stix("latin", 400, "italic"), stix("greek", 400, "italic"), DJ + "DejaVuSerif-Italic.ttf"],
  bi: [stix("latin", 700, "italic"), stix("greek", 700, "italic"), DJ + "DejaVuSerif-BoldItalic.ttf"],
  m: [DJ + "DejaVuSansMono.ttf"],
};
const FK = {};
for (const [sty, files] of Object.entries(CHAIN)) FK[sty] = files.map((f) => fontkit.openSync(f));

function setupFonts(doc) {
  for (const [sty, files] of Object.entries(CHAIN)) files.forEach((f, k) => doc.registerFont(`${sty}${k}`, f));
}

function fontFor(sty, ch) {
  const cp = ch.codePointAt(0);
  const chain = FK[sty];
  for (let k = 0; k < chain.length; k++) if (chain[k].hasGlyphForCodePoint(cp)) return `${sty}${k}`;
  return `${sty}${chain.length - 1}`;
}
function splitRuns(text, sty) {
  const runs = [];
  for (const ch of text) {
    const f = fontFor(sty, ch);
    if (runs.length && runs[runs.length - 1].f === f) runs[runs.length - 1].t += ch;
    else runs.push({ f, t: ch });
  }
  return runs;
}
const styOf = (s) => (s.m ? "m" : s.b && s.i ? "bi" : s.b ? "b" : s.i ? "i" : "r");

// ---------------------------------------------------------------- rich text
function parseRich(str, base = {}) {
  const words = [];
  let segs = [];
  let buf = "";
  let st = { b: !!base.b, i: !!base.i, m: !!base.m };
  const flush = () => {
    if (buf) segs.push({ text: buf, ...st, sc: 0 }), (buf = "");
  };
  const endWord = (glue) => {
    flush();
    if (segs.length) {
      words.push({ segs, glue });
      segs = [];
    }
  };
  for (let k = 0; k < str.length; k++) {
    const c = str[k];
    if (c === "*") {
      flush();
      if (str[k + 1] === "*") {
        st = { ...st, b: !st.b };
        k++;
      } else st = { ...st, i: !st.i };
      continue;
    }
    if (c === "`") {
      flush();
      st = { ...st, m: !st.m };
      continue;
    }
    if ((c === "_" || c === "^") && str[k + 1] === "{") {
      const end = str.indexOf("}", k);
      flush();
      segs.push({ text: str.slice(k + 2, end), ...st, sc: c === "_" ? -1 : 1 });
      k = end;
      continue;
    }
    if (c === " ") {
      endWord(true);
      continue;
    }
    buf += c;
    if (c === "/" && str[k + 1] && /[A-Za-z0-9]/.test(str[k + 1])) endWord(false);
    if (c === "-" && !st.m && /[A-Za-z]/.test(str[k + 1] || "") && /[A-Za-z]/.test(str[k - 1] || "") && buf.length > 3) endWord(false);
  }
  endWord(false);
  return words;
}

// ---------------------------------------------------------------- measuring & layout
function makeText(doc) {
  const cache = new Map();
  const runW = (name, fs, t) => {
    const key = name + "|" + fs + "|" + t;
    let w = cache.get(key);
    if (w === undefined) {
      w = doc.font(name).fontSize(fs).widthOfString(t);
      cache.set(key, w);
    }
    return w;
  };
  const segW = (seg, size) => {
    const fs = seg.sc ? size * 0.7 : size;
    return splitRuns(seg.text, styOf(seg)).reduce((a, r) => a + runW(r.f, fs, r.t), 0);
  };
  const wordW = (w, size) => w.segs.reduce((a, s) => a + segW(s, size), 0);
  const spaceW = (size) => runW("r0", size, " ");

  function layout(words, width, size, o = {}) {
    const sp = spaceW(size);
    const lines = [];
    let cur = null;
    const fresh = () => ({ words: [], w: 0, gaps: 0, indent: lines.length === 0 ? o.indent || 0 : 0 });
    cur = fresh();
    for (const w of words) {
      const ww = wordW(w, size);
      const prev = cur.words[cur.words.length - 1];
      const add = prev ? (prev.glue ? sp : 0) : 0;
      const avail = width - cur.indent;
      if (cur.words.length && cur.w + add + ww > avail) {
        cur.avail = avail;
        lines.push(cur);
        cur = fresh();
        cur.words.push(w);
        cur.w = ww;
      } else {
        if (prev && prev.glue) cur.gaps++;
        cur.words.push(w);
        cur.w += add + ww;
      }
    }
    if (cur.words.length) {
      cur.avail = width - cur.indent;
      cur.last = true;
      lines.push(cur);
    } else if (lines.length) lines[lines.length - 1].last = true;
    return lines;
  }

  function drawLine(line, x, baseline, size, o = {}) {
    const { align = "left", width = 0, color = "#000" } = o;
    const sp = spaceW(size);
    let cx = x + line.indent;
    let extra = 0;
    if (align === "justify" && !line.last && line.gaps > 0) extra = (line.avail - line.w) / line.gaps;
    else if (align === "center") cx = x + (width - line.w) / 2;
    else if (align === "right") cx = x + width - line.w;
    line.words.forEach((w, wi) => {
      for (const seg of w.segs) {
        const fs = seg.sc ? size * 0.7 : size;
        const y = baseline + (seg.sc < 0 ? size * 0.2 : seg.sc > 0 ? -size * 0.36 : 0);
        for (const r of splitRuns(seg.text, styOf(seg))) {
          doc.font(r.f).fontSize(fs).fillColor(color).text(r.t, cx, y, { lineBreak: false, baseline: "alphabetic" });
          cx += runW(r.f, fs, r.t);
        }
      }
      if (w.glue && wi < line.words.length - 1) cx += sp + extra;
    });
  }
  const richLines = (str, width, size, o = {}) => layout(parseRich(str, o.base), width, size, o);
  return { layout, drawLine, richLines, wordW, spaceW, runW, segW };
}

// ---------------------------------------------------------------- flow engine
function makeFlow(doc, cfg) {
  const T = makeText(doc);
  const fullW = PAGE.w - cfg.marginL - cfg.marginR;
  const colW = cfg.cols === 2 ? (fullW - cfg.gap) / 2 : fullW;
  const E = { doc, T, cfg, fullW, colW, page: 0, col: 0, y: 0, colTop: 0, pending: [] };
  E.x = () => cfg.marginL + E.col * (colW + (cfg.gap || 0));
  E.bottom = PAGE.h - cfg.bottom;

  E.newPage = () => {
    doc.addPage();
    E.page++;
    E.col = 0;
    E.y = cfg.top;
    cfg.decorate(E);
    E.colTop = E.y;
    // place deferred full-width floats at the top of the new page
    while (E.pending.length) {
      const b = E.pending[0];
      const h = measureBlock(E, b, fullW);
      if (E.y + h > E.bottom && E.y > E.colTop) break;
      E.pending.shift();
      drawBlock(E, b, cfg.marginL, E.y, fullW);
      E.y += h + 6;
      E.colTop = E.y;
    }
  };
  E.advance = () => {
    if (cfg.cols === 2 && E.col === 0) {
      E.col = 1;
      E.y = E.colTop;
    } else E.newPage();
  };
  E.need = (h) => {
    if (E.y + h > E.bottom) E.advance();
  };
  return E;
}

function flowPara(E, text, o = {}) {
  const { size = 9.2, base = {}, align = "justify", indent = 0, gapAfter = 2.4, color = "#000", left = 0, lead = 1.2 } = o;
  const width = E.colW - left;
  const lines = E.T.richLines(text, width, size, { base, indent });
  const lh = size * lead;
  lines.forEach((ln, idx) => {
    if (idx === 0) E.need(Math.min(lines.length, 2) * lh);
    else E.need(lh);
    E.T.drawLine(ln, E.x() + left, E.y + size * 0.92, size, { align, width, color });
    E.y += lh;
  });
  E.y += gapAfter;
  return lines.length;
}

// ---- block measuring / drawing for atomic blocks (tables, figures, equations, code, callouts)
function tableInfo(E, b, W) {
  const size = b.size || 7;
  const lh = size * 1.22;
  const pad = 2.6;
  const cw = b.widths.map((f) => f * W);
  const rowsAll = [...b.head.map((r) => ({ r, head: true })), ...b.rows.map((r) => ({ r }))];
  const rows = rowsAll.map(({ r, head }) => {
    if (r === "---") return { rule: true, h: 3 };
    const cells = r.map((txt, c) => E.T.richLines(txt, cw[c] - 2 * pad, size));
    const n = Math.max(...cells.map((l) => l.length), 1);
    return { cells, h: n * lh + 2 * pad - 1, head };
  });
  const hasCap = !!b.num;
  const capLines = hasCap ? E.T.richLines(`**TABLE ${b.num}**`, W, 7.2) : [];
  const capLines2 = hasCap ? E.T.richLines(b.caption, W, 7.2) : [];
  const capH = hasCap ? (capLines.length + capLines2.length) * 7.2 * 1.2 + 3 : 0;
  const noteLines = b.note ? E.T.richLines(b.note, W, 6.6) : [];
  const noteH = noteLines.length ? noteLines.length * 6.6 * 1.2 + 3 : 0;
  const tableH = rows.reduce((a, r) => a + r.h, 0) + 2;
  return { size, lh, pad, cw, rows, capLines, capLines2, capH, noteLines, noteH, tableH, total: capH + tableH + noteH + 5 };
}

function figCaption(E, b, W) {
  const lines = E.T.richLines(`**Fig. ${b.num}.** ${b.caption}`, W, 7.4);
  return { lines, h: lines.length * 7.4 * 1.2 + 3 };
}

function measureBlock(E, b, W) {
  if (b.t === "table") return tableInfo(E, b, W).total;
  if (b.t === "fig") return b.height + figCaption(E, b, W).h + 6;
  throw new Error("cannot measure " + b.t);
}

function drawBlock(E, b, X, Y, W) {
  const doc = E.doc;
  if (b.t === "table") {
    const ti = tableInfo(E, b, W);
    let y = Y;
    for (const ln of [...ti.capLines, ...ti.capLines2]) {
      E.T.drawLine(ln, X, y + 7.2 * 0.92, 7.2, { align: "center", width: W });
      y += 7.2 * 1.2;
    }
    if (ti.capH) y += 3;
    doc.lineWidth(0.8).strokeColor("#000").moveTo(X, y).lineTo(X + W, y).stroke();
    y += 1;
    let seenBody = false;
    for (const row of ti.rows) {
      if (row.rule) {
        doc.lineWidth(0.4).strokeColor("#555").moveTo(X, y + 1.5).lineTo(X + W, y + 1.5).stroke();
        y += row.h;
        continue;
      }
      if (!row.head && !seenBody) {
        seenBody = true;
        doc.lineWidth(0.5).strokeColor("#000").moveTo(X, y).lineTo(X + W, y).stroke();
      }
      let cx = X;
      row.cells.forEach((lines, c) => {
        const al = (b.align && b.align[c]) || "l";
        lines.forEach((ln, k) => {
          E.T.drawLine(ln, cx + ti.pad, y + ti.pad - 0.5 + k * ti.lh + ti.size * 0.92, ti.size, {
            align: al === "r" ? "right" : al === "c" ? "center" : "left",
            width: ti.cw[c] - 2 * ti.pad,
          });
        });
        cx += ti.cw[c];
      });
      y += row.h;
    }
    doc.lineWidth(0.8).strokeColor("#000").moveTo(X, y + 1).lineTo(X + W, y + 1).stroke();
    y += 3;
    for (const ln of ti.noteLines) {
      E.T.drawLine(ln, X, y + 6.6 * 0.92, 6.6, { align: "left", width: W });
      y += 6.6 * 1.2;
    }
    return;
  }
  if (b.t === "fig") {
    drawFigure(doc, E, b.id, X, Y, W, b.height);
    const fc = figCaption(E, b, W);
    let y = Y + b.height + 3;
    fc.lines.forEach((ln) => {
      E.T.drawLine(ln, X, y + 7.4 * 0.92, 7.4, { align: "justify", width: W });
      y += 7.4 * 1.2;
    });
  }
}

function flowAtomic(E, b) {
  if (b.wide && E.cfg.cols === 2) {
    E.pending.push(b);
    return;
  }
  const h = measureBlock(E, b, E.colW);
  E.need(h);
  drawBlock(E, b, E.x(), E.y, E.colW);
  E.y += h + 2;
}

function flowList(E, b, size = 9.2) {
  const hang = b.ordered ? 14 : 10;
  b.items.forEach((it, n) => {
    const label = b.ordered ? `${n + 1})` : "•";
    const lines = E.T.richLines(it, E.colW - hang, size);
    const lh = size * 1.2;
    E.need(Math.min(lines.length, 2) * lh);
    // label on first line
    E.T.drawLine(E.T.richLines(label, hang, size)[0], E.x() + 1, E.y + size * 0.92, size, {});
    lines.forEach((ln, k) => {
      if (k > 0) E.need(lh);
      E.T.drawLine(ln, E.x() + hang, E.y + size * 0.92, size, { align: "justify", width: E.colW - hang });
      E.y += lh;
    });
    E.y += 1.6;
  });
  E.y += 1.2;
}

function flowEq(E, b) {
  let size = 9.4;
  const avail = E.colW - 26;
  let lines = E.T.richLines(b.text, 10000, size);
  const w = lines[0].w;
  if (w > avail) {
    size = Math.max(6.6, size * (avail / w));
    lines = E.T.richLines(b.text, 10000, size);
  }
  const h = 17;
  E.need(h);
  E.T.drawLine(lines[0], E.x() + 13, E.y + 11, size, { align: "center", width: E.colW - 26 });
  if (b.num) E.T.drawLine(E.T.richLines(`(${b.num})`, 30, 9)[0], E.x(), E.y + 11, 9, { align: "right", width: E.colW });
  E.y += h;
}

function flowCode(E, b) {
  const doc = E.doc;
  const size = 5.7;
  const lh = 6.7;
  const h = b.lines.length * lh + 8;
  const cap = E.T.richLines(b.caption, E.colW, 7.4);
  const capH = cap.length * 7.4 * 1.2 + 3;
  E.need(h + capH + 4);
  const x = E.x();
  doc.rect(x, E.y, E.colW, h).fillAndStroke("#f5f5f8", "#cfd2da");
  b.lines.forEach((l, k) => {
    doc.font("m0").fontSize(size).fillColor(l.trim().startsWith("//") ? "#2a7a2a" : "#111");
    doc.text(l, x + 4, E.y + 4 + k * lh + size * 0.9, { lineBreak: false, baseline: "alphabetic" });
  });
  E.y += h + 3;
  cap.forEach((ln) => {
    E.T.drawLine(ln, x, E.y + 7.4 * 0.92, 7.4, { align: "center", width: E.colW });
    E.y += 7.4 * 1.2;
  });
  E.y += 4;
}

const TONES = {
  info: ["#e8f0fe", "#1a56b0"],
  warn: ["#fff4d6", "#c28a00"],
  bad: ["#fde8e8", "#b3261e"],
  good: ["#e6f4ea", "#1e7a3c"],
};
function flowCallout(E, b, size = 8.6) {
  const doc = E.doc;
  const [bg, bar] = TONES[b.tone];
  const pad = 6;
  const lines = E.T.richLines(b.text, E.colW - 2 * pad - 3, size);
  const lh = size * 1.22;
  const h = lines.length * lh + 2 * pad;
  E.need(h);
  doc.rect(E.x(), E.y, E.colW, h).fill(bg);
  doc.rect(E.x(), E.y, 2.6, h).fill(bar);
  lines.forEach((ln, k) =>
    E.T.drawLine(ln, E.x() + pad + 3, E.y + pad + k * lh + size * 0.92, size, { align: "left", width: E.colW - 2 * pad - 3 }),
  );
  E.y += h + 5;
}

function flowRefs(E, items) {
  const size = 7.5;
  items.forEach((it, n) => {
    const lines = E.T.richLines(it, E.colW - 17, size);
    const lh = size * 1.2;
    E.need(Math.min(lines.length, 2) * lh);
    E.T.drawLine(E.T.richLines(`[${n + 1}]`, 17, size)[0], E.x(), E.y + size * 0.92, size, {});
    lines.forEach((ln, k) => {
      if (k > 0) E.need(lh);
      E.T.drawLine(ln, E.x() + 17, E.y + size * 0.92, size, { align: "left", width: E.colW - 17 });
      E.y += lh;
    });
    E.y += 1.6;
  });
}

function flowBlocks(E, list) {
  for (const b of list) {
    switch (b.t) {
      case "h1": {
        E.y += 4;
        const txt = b.text.toUpperCase();
        E.need(11 + 26);
        const ln = E.T.richLines(txt, E.colW, 8.4, { base: { b: true } })[0];
        E.T.drawLine(ln, E.x(), E.y + 8.4 * 0.92, 8.4, { align: "center", width: E.colW });
        E.y += 14;
        break;
      }
      case "h2": {
        E.need(10 + 24);
        const ln = E.T.richLines(b.text, E.colW, 9, { base: { i: true } })[0];
        E.T.drawLine(ln, E.x(), E.y + 9 * 0.92, 9, { width: E.colW });
        E.y += 12.5;
        break;
      }
      case "h3": {
        E.y += 2;
        E.need(10 + 24);
        const ln = E.T.richLines(b.text, E.colW, 8.6, { base: { b: true } })[0];
        E.T.drawLine(ln, E.x(), E.y + 8.6 * 0.92, 8.6, { width: E.colW });
        E.y += 12;
        break;
      }
      case "p":
        flowPara(E, b.text, { size: b.size || 9.2, indent: b.indent ? 9 : 0, align: b.align || "justify" });
        break;
      case "list":
        flowList(E, b);
        break;
      case "eq":
        flowEq(E, b);
        break;
      case "table":
      case "fig":
        flowAtomic(E, b);
        break;
      case "code":
        flowCode(E, b);
        break;
      case "callout":
        flowCallout(E, b);
        break;
      case "refs":
        flowRefs(E, b.items);
        break;
      case "badge": {
        const col = { Blocker: "#b3261e", Major: "#b26a00", Minor: "#476a8c" }[b.sev];
        E.y += 5;
        E.need(34);
        const label = `${b.sev.toUpperCase()}  ${b.id}`;
        E.doc.font("b0").fontSize(7.2);
        const lw = E.doc.widthOfString(label) + 10;
        E.doc.roundedRect(E.x(), E.y, lw, 13, 2.5).fill(col);
        E.doc.font("b0").fontSize(7.2).fillColor("#fff").text(label, E.x() + 5, E.y + 9.4, { lineBreak: false, baseline: "alphabetic" });
        const tl = E.T.richLines(b.title, E.colW - lw - 6, 10.4, { base: { b: true } });
        tl.forEach((ln, k) => {
          E.T.drawLine(ln, E.x() + lw + 6, E.y + 10 + k * 12.5, 10.4, {});
        });
        E.y += Math.max(13, tl.length * 12.5) + 3;
        break;
      }
      case "gap":
        E.y += b.h;
        break;
      default:
        throw new Error("unknown block " + b.t);
    }
  }
}

// ---------------------------------------------------------------- figures (vector)
function drawFigure(doc, E, id, X, Y, W, H) {
  const T = (str, x, y, size, o = {}) => {
    const ln = E.T.richLines(str, o.width || 400, size, { base: o.base })[0];
    E.T.drawLine(ln, x, y, size, { align: o.align || "left", width: o.width || 0, color: o.color || "#111" });
  };
  const box = (x, y, w, h, text, fill, stroke = "#444") => {
    doc.roundedRect(x, y, w, h, 2).lineWidth(0.6).fillAndStroke(fill, stroke);
    const parts = text.split("\n");
    const size = 5.9;
    const top = y + h / 2 - (parts.length * size * 1.15) / 2;
    parts.forEach((p, k) => T(p, x, top + k * size * 1.15 + size * 0.9, size, { align: "center", width: w }));
  };
  const arrow = (x1, y1, x2, y2, label) => {
    doc.lineWidth(0.7).strokeColor("#333").moveTo(x1, y1).lineTo(x2 - 2, y2).stroke();
    doc.moveTo(x2, y2).lineTo(x2 - 3.6, y2 - 2).lineTo(x2 - 3.6, y2 + 2).closePath().fillColor("#333").fill();
    if (label) T(label, x1, y1 - 2.4, 4.8, { align: "center", width: x2 - x1, color: "#333" });
  };

  if (id === "arch") {
    const BL = "#eaf1fb", OR = "#fde3c4", RD = "#fbdede", GR = "#dff2e1";
    const rowH = H / 3;
    const label = (s, y) => T(s, X, y + 7, 6.6, { base: { b: true } });
    // A
    let y = Y;
    label("Model A: user-paid gas (public L2)", y);
    let by = y + 17;
    box(X, by, 58, 24, "Citizen EOA\n(holds ETH)", RD);
    box(X + 92, by, 58, 24, "Public L2\nsequencer", BL);
    box(X + 184, by, 58, 24, "Registry\ncontract", BL);
    arrow(X + 58, by + 12, X + 92, by + 12, "pays ETH gas");
    arrow(X + 150, by + 12, X + 184, by + 12);
    // B
    y = Y + rowH;
    label("Model B: ERC-4337 sponsored paymaster (public L2)", y);
    by = y + 17;
    box(X, by, 46, 24, "Citizen SCA\n(fixed RM)", GR);
    box(X + 65.3, by, 46, 24, "Bundler +\nEntryPoint", BL);
    box(X + 130.6, by, 46, 24, "Agency\npaymaster", OR);
    box(X + 196, by, 46, 24, "Registry\ncontract", BL);
    arrow(X + 46, by + 12, X + 65.3, by + 12, "UserOp");
    arrow(X + 111.3, by + 12, X + 130.6, by + 12, "ETH");
    arrow(X + 176.6, by + 12, X + 196, by + 12);
    // C
    y = Y + 2 * rowH;
    label("Model C: gasless permissioned network (Besu IBFT 2.0)", y);
    by = y + 17;
    box(X, by, 58, 24, "Citizen API\n(zero gas)", GR);
    box(X + 84, by, 74, 24, "Sovereign RPC +\n4 IBFT validators", OR);
    box(X + 184, by, 58, 24, "Registry\ncontract", BL);
    arrow(X + 58, by + 12, X + 84, by + 12, "HTTPS");
    arrow(X + 158, by + 12, X + 184, by + 12, "0 gas");
    return;
  }

  // chart helpers
  const px0 = X + 26, px1 = X + W - 6, py0 = Y + H - 22, py1 = Y + 16;
  const axes = (xmax, ymax, yticks, ylabelFmt) => {
    doc.lineWidth(0.3).strokeColor("#ddd");
    for (const t of yticks) {
      const yy = py0 - (t / ymax) * (py0 - py1);
      doc.moveTo(px0, yy).lineTo(px1, yy).stroke();
      T(ylabelFmt(t), X, yy + 1.8, 5.4, { align: "right", width: 23, color: "#333" });
    }
    doc.lineWidth(0.6).strokeColor("#222").moveTo(px0, py1).lineTo(px0, py0).lineTo(px1, py0).stroke();
  };

  if (id === "buffers") {
    const cats = ["Mean", "ES 90%", "ES 95%", "ES 99%", "ES 99.9%"];
    const A = COST.replay.A, B = COST.replay.B;
    const s1 = [A.mean, A.es9, A.es95, A.es99, A.es999];
    const s2 = [B.mean, B.es9, B.es95, B.es99, B.es999];
    const ymax = Math.ceil(Math.max(...s1, ...s2) * 1.15 * 10) / 10;
    const step = ymax / 4;
    axes(5, ymax, [0, step, step * 2, step * 3, step * 4], (t) => t.toFixed(2));
    T("RM per transaction", X, Y + 5, 5.8, { color: "#333" });
    const gw = (px1 - px0) / cats.length;
    const bw = gw * 0.32;
    cats.forEach((c, k) => {
      const gx = px0 + k * gw + gw / 2;
      [[s1[k], gx - bw, "#2f5fa8"], [s2[k], gx, "#2a9d8f"]].forEach(([v, bx, col]) => {
        const hh = (v / ymax) * (py0 - py1);
        doc.rect(bx, py0 - hh, bw, hh).fill(col);
        T(v.toFixed(2), bx - 3, py0 - hh - 1.8, 4.8, { align: "center", width: bw + 6, color: "#222" });
      });
      T(c, px0 + k * gw, py0 + 8, 5.6, { align: "center", width: gw, color: "#222" });
    });
    doc.rect(px0 + 52, Y + 3, 5, 5).fill("#2f5fa8");
    T("Model A (direct)", px0 + 60, Y + 8, 5.6);
    doc.rect(px0 + 118, Y + 3, 5, 5).fill("#2a9d8f");
    T("Model B (sponsored)", px0 + 126, Y + 8, 5.6);
    return;
  }

  if (id === "breakeven") {
    const xmax = 1800, ymax = 180;
    const TCO = COST.tco.total / 1000;
    const bMean = COST.replay.B.mean, bEs95 = COST.replay.B.es95;
    const sx = (v) => px0 + (v / xmax) * (px1 - px0);
    const sy = (v) => py0 - (v / ymax) * (py0 - py1);
    axes(xmax, ymax, [0, 45, 90, 135, 180], (t) => String(t));
    [0, 400, 800, 1200, 1600].forEach((t) => {
      T(String(t), sx(t) - 15, py0 + 8, 5.4, { align: "center", width: 30, color: "#222" });
    });
    T("Annual transactions (thousands)", px0, py0 + 16, 5.8, { align: "center", width: px1 - px0, color: "#333" });
    T("Annual cost (RM thousand)", X, Y + 5, 5.8, { color: "#333" });
    const line = (x0, y0, x1, y1, col, dash) => {
      doc.lineWidth(1).strokeColor(col);
      if (dash) doc.dash(dash[0], { space: dash[1] });
      doc.moveTo(sx(x0), sy(y0)).lineTo(sx(x1), sy(y1)).stroke();
      doc.undash();
    };
    line(0, TCO, 1800, TCO, "#b3261e");
    line(0, 0, Math.min(xmax, TCO / bEs95), TCO, "#e08a00", [3, 2]);
    line(0, 0, Math.min(xmax, TCO / bMean), TCO, "#2f5fa8");
    const fmtVol = (tx) => (tx >= 1e6 ? (tx / 1e6).toFixed(2) + "M" : (tx / 1e3).toFixed(0) + "k");
    [[COST.breakEven.es95, fmtVol(COST.breakEven.es95)],
     [COST.breakEven.mean, fmtVol(COST.breakEven.mean)]].forEach(([tx, lab]) => {
      const v = tx / 1000;
      doc.circle(sx(v), sy(TCO), 1.7).fill("#000");
        T(lab, sx(v) - 32, sy(TCO) - 3.5, 5.4, { align: "right", width: 28 });
    });
    // legend (lower right)
    const lx = px0 + (px1 - px0) * 0.41;
    let ly = py1 + 3;
    [["#b3261e", null, `C: Besu fixed (RM ${(COST.tco.total/1000).toFixed(1)}k)`],
     ["#e08a00", [3, 2], `B at 95% ES (RM ${bEs95.toFixed(4)})`],
     ["#2f5fa8", null, `B at mean (RM ${bMean.toFixed(4)})`]].forEach(([col, d, lab]) => {
      doc.lineWidth(1).strokeColor(col);
      if (d) doc.dash(d[0], { space: d[1] });
      doc.moveTo(lx, ly).lineTo(lx + 14, ly).stroke();
      doc.undash();
      T(lab, lx + 18, ly + 1.8, 5.4);
      ly += 8;
    });
  }
}

// ================================================================= manuscript
async function buildManuscript() {
  const file = path.join(OUT, "manuscript-revised.pdf");
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    autoFirstPage: false,
    info: { Title: meta.title, Author: meta.author, Subject: "Public-sector blockchain payment models in Malaysian Ringgit", Keywords: meta.keywords },
  });
  const stream = fs.createWriteStream(file);
  doc.pipe(stream);
  setupFonts(doc);

  const cfg = {
    cols: 2,
    marginL: 44,
    marginR: 44,
    gap: 18,
    top: 52,
    bottom: 56,
    decorate(E) {
      const d = E.doc;
      if (E.page > 1) {
        const ln = E.T.richLines(meta.runningHead, 500, 6.6)[0];
        E.T.drawLine(ln, cfg.marginL, 30, 6.6, { align: "center", width: E.fullW, color: "#555" });
        d.lineWidth(0.4).strokeColor("#999").moveTo(cfg.marginL, 36).lineTo(PAGE.w - cfg.marginR, 36).stroke();
      }
      const pn = E.T.richLines(String(E.page), 50, 8)[0];
      E.T.drawLine(pn, cfg.marginL, PAGE.h - 34, 8, { align: "center", width: E.fullW });
      const note = E.T.richLines("Revision 2. Gas measured in-EVM; see the accompanying review report. Complete affiliation, funding and competing-interest statements before submission.", 500, 6.2, { base: { i: true } })[0];
      E.T.drawLine(note, cfg.marginL, PAGE.h - 24, 6.2, { align: "center", width: E.fullW, color: "#888" });
    },
  };
  const E = makeFlow(doc, cfg);
  doc.addPage();
  E.page = 1;
  cfg.decorate(E);

  // ---- title block
  let y = 52;
  const tl = E.T.richLines(meta.title, E.fullW, 17, { base: { b: true } });
  tl.forEach((ln) => {
    E.T.drawLine(ln, cfg.marginL, y + 15, 17, { align: "center", width: E.fullW });
    y += 20;
  });
  E.T.drawLine(E.T.richLines(`(${meta.subtitle})`, 400, 9.5, { base: { i: true } })[0], cfg.marginL, y + 8, 9.5, { align: "center", width: E.fullW, color: "#333" });
  y += 22;
  E.T.drawLine(E.T.richLines(meta.author, 400, 11)[0], cfg.marginL, y + 8, 11, { align: "center", width: E.fullW });
  y += 15;
  // ORCID badge + link
  const orcidText = `orcid.org/${meta.orcid}`;
  doc.font("r0").fontSize(8.4);
  const ow = doc.widthOfString(orcidText);
  const ox = cfg.marginL + (E.fullW - (ow + 12)) / 2;
  doc.circle(ox + 4, y + 5.3, 4).fill("#A6CE39");
  doc.font("b0").fontSize(3.6).fillColor("#fff").text("iD", ox + 2.3, y + 6.5, { lineBreak: false, baseline: "alphabetic" });
  doc.font("r0").fontSize(8.4).fillColor("#0a5a8f").text(orcidText, ox + 11, y + 8, { lineBreak: false, baseline: "alphabetic" });
  doc.link(ox, y, ow + 12, 10, meta.orcidUrl);
  y += 20;
  doc.lineWidth(0.5).strokeColor("#888").moveTo(cfg.marginL, y).lineTo(PAGE.w - cfg.marginR, y).stroke();
  E.y = y + 8;
  E.colTop = E.y;

  // ---- abstract & keywords
  flowPara(E, `***Abstract—***${meta.abstract}`, { size: 8.4, lead: 1.2, gapAfter: 3 });
  flowPara(E, `***Index Terms—***${meta.keywords}.`, { size: 8.4, lead: 1.2, gapAfter: 4 });
  flowBlocks(E, blocks);

  if (E.pending.length) E.newPage();
  doc.end();
  await new Promise((r) => stream.on("finish", r));
  return { file, pages: E.page };
}

// ================================================================= review report
async function buildReview() {
  const file = path.join(OUT, "review-report.pdf");
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    autoFirstPage: false,
    info: { Title: R.reviewMeta.title, Author: "Pre-submission review", Subject: R.reviewMeta.paper },
  });
  const stream = fs.createWriteStream(file);
  doc.pipe(stream);
  setupFonts(doc);
  const cfg = {
    cols: 1,
    marginL: 56,
    marginR: 56,
    gap: 0,
    top: 60,
    bottom: 60,
    decorate(E) {
      if (E.page > 1) {
        E.T.drawLine(E.T.richLines("PRE-SUBMISSION REVIEW REPORT", 400, 6.6)[0], cfg.marginL, 32, 6.6, { align: "left", width: E.fullW, color: "#777" });
        doc.lineWidth(0.4).strokeColor("#aaa").moveTo(cfg.marginL, 38).lineTo(PAGE.w - cfg.marginR, 38).stroke();
      }
      E.T.drawLine(E.T.richLines(String(E.page), 50, 8)[0], cfg.marginL, PAGE.h - 34, 8, { align: "center", width: E.fullW });
    },
  };
  const E = makeFlow(doc, cfg);
  doc.addPage();
  E.page = 1;
  cfg.decorate(E);

  let y = 62;
  E.T.drawLine(E.T.richLines(R.reviewMeta.title.toUpperCase(), 450, 8.5, { base: { b: true } })[0], cfg.marginL, y, 8.5, { color: "#777" });
  y += 8;
  const tl = E.T.richLines(R.reviewMeta.paper, E.fullW, 17, { base: { b: true } });
  tl.forEach((ln) => {
    E.T.drawLine(ln, cfg.marginL, y + 15, 17, {});
    y += 20;
  });
  y += 4;
  E.T.drawLine(E.T.richLines(`Author: ${R.reviewMeta.author}`, 450, 9)[0], cfg.marginL, y + 9, 9, { color: "#333" });
  y += 18;
  E.y = y;
  E.colTop = y;

  const sevCount = (s) => R.findings.filter((f) => f.sev === s).length;
  flowBlocks(E, [
    {
      t: "callout",
      tone: "bad",
      text: `**Verdict: ${R.reviewMeta.verdict}.** ${R.reviewMeta.verdictDetail}`,
    },
    { t: "p", size: 9.6, text: `The review raised **${sevCount("Blocker")} blocking**, **${sevCount("Major")} major** and **${sevCount("Minor")} minor** issues. Every number in the manuscript was recomputed; the internal arithmetic is consistent, but the absolute gas figures, several references, and the policy citations are not reliable as supplied. A revised manuscript PDF and a corrected LaTeX source accompany this report.` },
    { t: "h1", text: "1. Summary of findings" },
    {
      t: "table",
      num: "",
      caption: "",
      widths: [0.07, 0.13, 0.5, 0.3],
      align: ["l", "l", "l", "l"],
      size: 8,
      head: [["**ID**", "**Severity**", "**Issue**", "**Location**"]],
      rows: R.findings.map((f) => [f.id, f.sev, f.title, f.where]),
    },
    { t: "gap", h: 4 },
    { t: "h1", text: "2. Detailed findings" },
  ]);

  const detail = [];
  for (const f of R.findings) {
    detail.push({ t: "badge", sev: f.sev, id: f.id, title: f.title });
    detail.push({ t: "p", size: 9, align: "left", text: `**Where:** ${f.where}` });
    detail.push({ t: "p", size: 9, text: `**Finding.** ${f.finding}` });
    detail.push({ t: "p", size: 9, text: `**Recommended fix.** ${f.fix}`, });
  }
  flowBlocks(E, detail);

  flowBlocks(E, [
    { t: "h1", text: "3. Arithmetic and consistency verification" },
    {
      t: "table",
      num: "",
      caption: "",
      widths: [0.66, 0.34],
      align: ["l", "l"],
      size: 8,
      head: [["**Check**", "**Result**"]],
      rows: R.arithmeticChecks.map(([a, b]) => [a, b.startsWith("FAILED") ? `**${b}**` : b]),
    },
    { t: "gap", h: 4 },
    { t: "h1", text: "4. Reference and citation audit" },
    {
      t: "table",
      num: "",
      caption: "",
      widths: [0.36, 0.12, 0.52],
      align: ["l", "l", "l"],
      size: 8,
      head: [["**As cited**", "**Status**", "**Note**"]],
      rows: R.refAudit.map(([a, b, c]) => [a, `**${b}**`, c]),
    },
    { t: "gap", h: 4 },
    { t: "h1", text: "5. Publication checklist" },
    {
      t: "list",
      items: R.checklist.map((c) => (c.status === "done" ? `**Done:** ${c.item}` : `**To do:** ${c.item}`)),
    },
    { t: "h1", text: "6. Suggested venues" },
    { t: "list", items: R.venues },
    { t: "p", size: 9, text: "Venue scope and formatting requirements change; check each journal's current author guidelines before submission." },
    { t: "h1", text: "7. Scope and limits of this review" },
    {
      t: "p",
      size: 9,
      text: "**Performed:** recomputation of every table and in-text figure; ORCID checksum validation; comparison of reported gas against the Ethereum gas schedule; web verification of cited works (arXiv records for GasLiteAA and SuperPaymaster, the Ministry of Finance Treasury Instructions listing, and press reports on Malaysia's national blockchain policy). **Not performed:** LaTeX compilation (no TeX distribution in the review environment), re-running the experiments, access to the raw data, and legal analysis. The B1 estimate is a back-of-envelope reconstruction and should be replaced by transaction receipts. Policy details drawn from press coverage should be confirmed against the primary government documents.",
    },
  ]);

  doc.end();
  await new Promise((r) => stream.on("finish", r));
  return { file, pages: E.page };
}

const a = await buildManuscript();
const b = await buildReview();
console.log("manuscript:", a.file, a.pages, "pages");
console.log("review:", b.file, b.pages, "pages");
