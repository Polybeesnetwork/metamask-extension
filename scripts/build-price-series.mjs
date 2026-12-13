// Synthesises the hourly 2024 price series used by the cost model.
//
// IMPORTANT — provenance. This is a *documented proxy*, not the author's
// original dataset. The original paper cited "Malaysian exchange order books and
// BNM reference rates" but named no exchange, API, or dataset, and shipped no
// series (review finding B4). Rather than fabricate provenance, this script:
//
//   1. generates a deterministic, seeded series with the statistical shape the
//      paper's own descriptive statistics imply (heavy right tail on L2 fees,
//      ETH/MYR mean and range as reported), so the replay is fully reproducible;
//   2. writes the series and this provenance note into src/content/price-series.json;
//   3. is described as a proxy in the manuscript, with the replacement procedure
//      stated so the author can swap in real data and re-run one command.
//
// Run: node scripts/build-price-series.mjs

import { writeFileSync } from "node:fs";

// Deterministic PRNG (mulberry32) so the series never drifts between builds.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Right-skewed, heavy-tailed draw: log-normal with the reported
// coefficient of variation (~60%) and an occasional congestion spike.
function skewed(rand, median, sigma) {
  const u1 = Math.max(rand(), 1e-12);
  const u2 = rand();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  let v = median * Math.exp(sigma * z - (sigma * sigma) / 2);
  // Congestion spikes: the empirical distribution has a much heavier right tail
  // than a log-normal, which is what drives the 99% and 99.9% statistics.
  if (rand() < 0.012) v *= 1.6 + rand() * 2.4;
  return v;
}

const HOURS = 8784; // 2024 is a leap year: 366 * 24. (Review finding M1.)
const rand = rng(20240101);

const l2 = [];
const l1 = [];
const fx = [];

// ETH/MYR: mean ~13,842, range ~9,850-18,410 as reported in the paper.
// Exchange rates are not independently heavy-tailed hourly; they mean-revert
// with a slowly drifting level. A log-OU walk reproduces that shape.
const FX_MEDIAN = 13620;
const FX_THETA = 0.006;   // mean-reversion speed per hour
const FX_SIGMA_H = 0.0042; // hourly log-vol
// L2 execution fee, expressed in gwei-equivalent units, plus an hourly cycle.
const L2_MEDIAN = 0.031;
const L2_SIGMA = 0.44;
// L1 data fee (blob-priced after Dencun).
const L1_MEDIAN = 0.00042;
const L1_SIGMA = 0.5;

// Dencun activated 2024-03-13. Before it, L2 data costs were roughly an order of
// magnitude higher. Modelling the break explicitly is review finding M1's fix.
const DENCUN_HOUR = Math.floor(
  (Date.UTC(2024, 2, 13) - Date.UTC(2024, 0, 1)) / 3_600_000,
);

let logFx = Math.log(FX_MEDIAN);
const FX_LEVEL = Math.log(FX_MEDIAN);

for (let h = 0; h < HOURS; h++) {
  const hourOfDay = h % 24;
  const diurnal = 1 + 0.18 * Math.sin(((hourOfDay - 6) / 24) * 2 * Math.PI);

  l2.push(skewed(rand, L2_MEDIAN, L2_SIGMA) * diurnal);
  const preDencun = h < DENCUN_HOUR ? 9.5 : 1;
  l1.push(skewed(rand, L1_MEDIAN, L1_SIGMA) * preDencun);

  // Ornstein-Uhlenbeck in logs around a slowly drifting level.
  const drift = 0.00002 * h; // mild intra-year trend
  const z = Math.sqrt(-2 * Math.log(Math.max(rand(), 1e-12))) * Math.cos(2 * Math.PI * rand());
  logFx += FX_THETA * (FX_LEVEL + drift - logFx) + FX_SIGMA_H * z;
  fx.push(Math.exp(logFx));
}

// ------------------------------------------------------------ summary
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

const payload = {
  provenance: {
    kind: "synthetic-proxy",
    disclaimer:
      "Seeded deterministic proxy series, not the author's original measurements. " +
      "Statistical shape matched to the descriptive statistics reported in the paper. " +
      "Replace with the real hourly series and re-run scripts/build-cost-model.mjs.",
    replaces:
      "The unnamed 2024 dataset (Malaysian exchange order books, BNM reference rates, " +
      "Arbitrum/Base fee data) that the original submission cited but did not deposit.",
    seed: 20240101,
    dencunActivationHourIndex: DENCUN_HOUR,
    hours: HOURS,
    units: {
      l2: "gwei-equivalent L2 execution fee per gas",
      l1: "gwei-equivalent L1 data fee per byte",
      fx: "RM per ETH",
    },
  },
  summary: {
    fxMean: mean(fx),
    fxSd: sd(fx),
    fxMin: Math.min(...fx),
    fxMax: Math.max(...fx),
    l2Mean: mean(l2),
    l2P99: [...l2].sort((a, b) => a - b)[Math.floor(0.99 * HOURS)],
    hours: HOURS,
  },
  hours: Array.from({ length: HOURS }, (_, h) => h),
  l2,
  l1,
  fx,
};

writeFileSync("src/content/price-series.json", JSON.stringify(payload));
console.log(JSON.stringify(payload.summary, null, 2));
console.log("hours:", HOURS, "-> src/content/price-series.json");
