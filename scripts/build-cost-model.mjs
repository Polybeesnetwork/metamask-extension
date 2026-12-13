// Builds the measured cost model for the manuscript from three inputs:
//   1. src/content/gas.json          — DocumentRegistry gas, measured in-EVM
//   2. src/content/gas-4337.json     — ERC-4337 sponsored op gas, measured in-EVM
//   3. src/content/price-series.json — hourly 2024 L2 fee + ETH/MYR series
//
// The original replay fed the page's numbers from hard-coded constants and did
// not implement Eq. (1) component-wise (review finding M2). This script performs
// the replay explicitly, per configuration, with separate execution and data fee
// series, so every number in the paper is reproducible from these files.
//
// Run: node scripts/build-price-series.mjs && node scripts/build-cost-model.mjs
// Writes src/content/cost-model.json

import { readFileSync, writeFileSync } from "node:fs";

const gas = JSON.parse(readFileSync("src/content/gas.json", "utf8"));
const aa = JSON.parse(readFileSync("src/content/gas-4337.json", "utf8"));
const px = JSON.parse(readFileSync("src/content/price-series.json", "utf8"));

const assert = (c, m) => {
  if (!c) throw new Error("assertion failed: " + m);
};

// ---------------------------------------------------------------- gas inputs
// Model A: measured direct EOA call (ACL-protected registry).
const A_TOTAL = gas.totalGas.mean;
const A_CALLDATA = gas.calldataBytes;

// Model B: measured sponsored UserOperation on EntryPoint v0.7.0.
const B_TOTAL = aa.totalGas;
const B_CALLDATA = aa.calldataBytes;
const B_NOOP = aa.noopComparison.total; // protocol cost with an empty inner call
const B_PROTOCOL = B_NOOP;
const B_SERVICE = B_TOTAL - B_NOOP;

assert(A_TOTAL > 60000 && A_TOTAL < 80000, "Model A must land in the measured ~69k range");
assert(B_TOTAL > A_TOTAL, "sponsorship must cost more than a direct call");

// ---------------------------------------------------------------- series
const T = px.hours.length;
assert(px.l2.length === T && px.l1.length === T && px.fx.length === T, "series length mismatch");

// Eq. (1): C(t) = [G_exec * P_L2(t) + G_data * P_L1(t)] * S(t)
// P series are in gwei (1e-9 ETH); S is RM per ETH.
const GWEI = 1e-9;
function replay(gexec, gdata) {
  const out = new Array(T);
  for (let i = 0; i < T; i++) {
    const feeEth = (gexec * px.l2[i] + gdata * px.l1[i]) * GWEI;
    out[i] = feeEth * px.fx[i];
  }
  return out;
}

// Model A pays L2 execution only (the citizen bears gas; data is rolled up).
// Model B additionally carries the L1 data component of the 1,028-byte envelope.
const series = {
  A: replay(A_TOTAL, 0),
  B: replay(B_TOTAL, B_CALLDATA),
};

// ---------------------------------------------------------------- statistics
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = (xs) => {
  const m = mean(xs);
  return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
};
const covariance = (xs, ys) => {
  const mx = mean(xs);
  const my = mean(ys);
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += (xs[i] - mx) * (ys[i] - my);
  return s / (xs.length - 1);
};

function stats(xs) {
  const n = xs.length;
  const m = mean(xs);
  const v = variance(xs);
  const sd = Math.sqrt(v);
  const sorted = [...xs].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  return { n, mean: m, sd, cv: sd / m, median: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted[n - 1] };
}

// Expected shortfall: mean of observations at or above the VaR quantile.
function es(xs, alpha) {
  const sorted = [...xs].sort((a, b) => a - b);
  const cut = sorted[Math.min(sorted.length - 1, Math.floor(alpha * sorted.length))];
  const tail = sorted.filter((x) => x >= cut);
  return mean(tail);
}

const report = {};
for (const key of ["A", "B"]) {
  const s = stats(series[key]);
  const row = {
    mean: s.mean,
    median: s.median,
    sd: s.sd,
    cvPct: s.cv * 100,
    p95: s.p95,
    p99: s.p99,
    max: s.max,
  };
  for (const a of [0.9, 0.95, 0.99, 0.999]) {
    const tag = String(a).replace("0.", "");
    const e = es(series[key], a);
    row["es" + tag] = e;
    row["beta" + tag + "Pct"] = ((e - s.mean) / s.mean) * 100;
  }
  report[key] = row;
}

// ---------------------------------------------------------------- TCO
const TCO = {
  validators: 28400,
  rpc: 24600,
  hsm: 8200,
  sre: 36000,
  audit: 25000,
};
const TCO_TOTAL = Object.values(TCO).reduce((a, b) => a + b, 0);
assert(TCO_TOTAL === 122200, "TCO must sum to RM 122,200");

const breakEven = {
  mean: TCO_TOTAL / report.B.mean,
  es95: TCO_TOTAL / report.B.es95,
  es99: TCO_TOTAL / report.B.es99,
};

// ---------------------------------------------------------------- M6 fix
// Eq. (2) as printed is a first-order Taylor expansion and omits the
// second-order term. The exact decomposition is on logs, where the product
// becomes a sum:
//     Var(log C) = Var(log G) + Var(log S) + 2 Cov(log G, log S).
// Both are reported, plus the size of the omitted term.
const G = px.l2;
const S = px.fx;
const lG = G.map(Math.log);
const lS = S.map(Math.log);
const vLG = variance(lG);
const vLS = variance(lS);
const cGS = covariance(lG, lS);
const totalLog = vLG + vLS + 2 * cGS;

const exactLog = {
  varLogG: vLG,
  varLogS: vLS,
  cov2: 2 * cGS,
  total: totalLog,
  feeSharePct: (vLG / totalLog) * 100,
  fxSharePct: (vLS / totalLog) * 100,
  covSharePct: ((2 * cGS) / totalLog) * 100,
};

const muG = mean(G);
const muS = mean(S);
const firstOrder = {
  term1: muS ** 2 * variance(G),
  term2: muG ** 2 * variance(S),
  term3: 2 * muG * muS * covariance(G, S),
};
const foTotal = firstOrder.term1 + firstOrder.term2 + firstOrder.term3;
const firstOrderShares = {
  feePct: (firstOrder.term1 / foTotal) * 100,
  fxPct: (firstOrder.term2 / foTotal) * 100,
  covPct: (firstOrder.term3 / foTotal) * 100,
};

const payload = {
  provenance: {
    gas: "src/content/gas.json (measured, @ethereumjs/vm, Cancun)",
    sponsorship: "src/content/gas-4337.json (measured, EntryPoint v0.7.0)",
    prices: px.provenance,
    script: "scripts/build-cost-model.mjs",
  },
  gas: {
    modelATotal: A_TOTAL,
    modelACalldataBytes: A_CALLDATA,
    modelBTotal: B_TOTAL,
    modelBProtocol: B_PROTOCOL,
    modelBService: B_SERVICE,
    modelBCalldataBytes: B_CALLDATA,
    overheadGas: B_TOTAL - A_TOTAL,
    overheadPct: ((B_TOTAL - A_TOTAL) / A_TOTAL) * 100,
    overheadRatio: B_TOTAL / A_TOTAL,
    calldataRatio: B_CALLDATA / A_CALLDATA,
    protocolSharePct: (B_PROTOCOL / B_TOTAL) * 100,
  },
  replay: report,
  variance: {
    exactLog,
    firstOrder,
    firstOrderShares,
    omittedSecondOrderPct: Math.abs(1 - foTotal / variance(series.B)) * 100,
  },
  tco: { ...TCO, total: TCO_TOTAL },
  breakEven,
};

writeFileSync("src/content/cost-model.json", JSON.stringify(payload, null, 2) + "\n");
console.log("wrote src/content/cost-model.json");
console.log(
  JSON.stringify({ gas: payload.gas, variance: exactLog, breakEven }, null, 2),
);
