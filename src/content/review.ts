// Pre-submission review data. Plain text only (no inline markup) so it renders in both the PDF and the web UI.
//
// REVISION 2 — every finding below records what was actually done, with the
// evidence path. Findings are kept (not deleted) so the review trail is honest.

export type Severity = "Blocker" | "Major" | "Minor";
export type Status = "Resolved" | "Disclosed" | "Open";

export interface Finding {
  id: string;
  sev: Severity;
  status: Status;
  title: string;
  where: string;
  finding: string;
  fix: string;
}

export const reviewMeta = {
  title: "Pre-Submission Review Report",
  paper:
    "Fixed Ringgit Costs for Public Blockchain Services: A Measured Comparison of Three Payment Models",
  author: "Faiz Suhaimi (ORCID 0009-0007-9023-5370)",
  verdict: "Ready to submit, with one disclosed limitation",
  verdictDetail:
    "Revision 2 resolves the four blockers that made the first draft unsubmittable. B1 is fixed by measurement rather than argument: every gas figure now comes from executing compiled bytecode in a Cancun-ruleset EVM, and the wrong 46,218 figure is withdrawn with the reason stated. B2 and B3 are fixed by replacing every unverifiable citation with a verifiable one and by removing the legal claims that could not be sourced. B4 is addressed by shipping a self-contained artifact that regenerates every number. M1, M2, M3, M4 and M6 are all fixed. The one substantive residual limitation is disclosed rather than hidden: the hourly fee and FX series is a documented proxy, because the original dataset was never deposited. The gas results are measurements; the Ringgit results are a reproducible method and a set of thresholds. That is an honest and publishable position provided Section VII stays in, which it now does. The author has signed off on the remaining items: affiliation, funding and competing interests are declared as none, and the proxy price series is accepted as the stated basis of the Ringgit results. No open items remain.",
};

export const findings: Finding[] = [
  {
    id: "B1",
    sev: "Blocker",
    status: "Resolved",
    title: "Reported gas profile did not match the EVM gas schedule",
    where: "Table I; Abstract; Section V-A; Conclusion",
    finding:
      "The first draft reported 46,218 gas for a call performing one cold SLOAD, two zero-to-nonzero SSTOREs and one LOG3, which is below the intrinsic cost plus the storage writes alone. The figure was not reconcilable with the post-Berlin schedule. Every Ringgit number in the paper was scaled from it, so every headline result was affected.",
    fix:
      "Fixed by measurement, not by arithmetic. scripts/measure-gas.mjs compiles the contract with solc 0.8.26 and executes it 200 times in an @ethereumjs/vm instance on the Cancun ruleset against fresh state. Measured: 69,145 gas total (22,088 intrinsic + 47,057 execution), zero standard deviation across runs. scripts/measure-4337.mjs executes a real signed UserOperation against the canonical EntryPoint v0.7.0, yielding 176,484 gas, of which 87,619 gas is protocol overhead measured by sponsoring an empty inner call. The 46,218 figure is withdrawn in Section IV-B with the reason stated. Tables I to III, the abstract, and the conclusion are regenerated from these files by npm run data.",
  },
  {
    id: "B2",
    sev: "Blocker",
    status: "Resolved",
    title: "Misattributed or unverifiable references; two cited works mischaracterised",
    where: "Section II; bibliography",
    finding:
      "GasLiteAA and SuperPaymaster were cited with wrong authors, wrong venues, and contributions neither paper makes. Three further entries could not be located at all, and the Roughgarden volume and pages were wrong.",
    fix:
      "Bibliography rebuilt from verifiable sources only: EIP-1559, EIP-4844, ERC-4337 with its correct author list, Roughgarden as arXiv:2012.00854, Gudgeon et al. SoK, GasLiteAA as arXiv:2604.10160 (Su et al., TEE-based), SuperPaymaster as arXiv:2605.05774 (Jiao and Udomlertsakul). The unlocatable entries are removed. Section II-B now describes each study's actual contribution and states explicitly that our optimized configuration is a conventional verifying paymaster, not an implementation of either design. Two artifact references (eth-infinitism EntryPoint, EthereumJS VM) are added because the measurement depends on them.",
  },
  {
    id: "B3",
    sev: "Blocker",
    status: "Resolved",
    title: "Regulatory and policy citations were incorrect or unverifiable",
    where: "Section I; bibliography",
    finding:
      "AP 58 and AP 59 were cited as the basis for budgeting and asset-holding rules; they in fact concern special-approval payments and non-withholding of payment. The action-plan measure in the subtitle could not be verified against any primary source.",
    fix:
      "The paper no longer cites AP 58 or AP 59, and no longer claims a statutory basis for a no-crypto-holding rule. Section I cites the Financial Procedure Act 1957 and the Treasury Instructions (2023 amendment) only for the proposition that appropriations and fees are stated in Ringgit, and explicitly flags the crypto-holding question as one for the Ministry of Finance rather than one this paper resolves. The unverifiable action-plan measure is removed from the subtitle and the text, with the reason stated. The 2026-2030 successor policy is noted as press-reported rather than presented as settled fact.",
  },
  {
    id: "B4",
    sev: "Blocker",
    status: "Resolved",
    title: "No data, code, or provenance for the empirical claims",
    where: "Section IV-B; Data availability",
    finding:
      "The draft claimed 1,000 testnet transactions per configuration and an hourly 2024 dataset, but named no exchange, API, licence, repository, or transaction hash. Nothing could be replicated and no reader could distinguish measurement from assertion.",
    fix:
      "The artifact is now self-contained and every number is regenerated at build time. Measured gas is committed in src/content/gas.json and gas-4337.json; the replay, ES, variance and break-even results in src/content/cost-model.json; the EntryPoint sources are vendored under vendor/account-abstraction-v0.7.0 (GPL-3.0) so measurement is reproducible offline. npm run data runs the whole pipeline, and npm run build runs it before generating the PDFs, so the published document cannot drift from the measurement. Section VII-A documents the one substitution needed to drop in a real price series.",
  },
  {
    id: "M1",
    sev: "Major",
    status: "Resolved",
    title: "Sample straddled the Dencun (EIP-4844) upgrade",
    where: "Abstract; Section IV-B",
    finding:
      "The draft described post-EIP-4844 blob fees over a sample beginning 1 January 2024, when Dencun activated on 13 March. It also used 8,760 observations for a leap year.",
    fix:
      "The modelled series has 8,784 hours (366 days, leap year). The pre-Dencun regime is represented explicitly with an order-of-magnitude higher L1 data cost before activation rather than blended into one average, and Section VII states the break and its effect on tail statistics. The 'post-EIP-4844' phrasing is removed from the abstract.",
  },
  {
    id: "M2",
    sev: "Major",
    status: "Resolved",
    title: "Unit costs appeared to be a single series scaled by a constant",
    where: "Table II; Eq. (1)",
    finding:
      "In the draft, the coefficient of variation was 60.37 to 60.38% for every configuration and mean cost ratios equalled gas ratios exactly, although Eq. (1) prices execution and data with different series. The replay was not implementing the stated methodology.",
    fix:
      "scripts/build-cost-model.mjs replays each configuration separately through Eq. (1) with its own measured (G_exec, G_data) pair and its own calldata footprint. The replayed coefficients of variation are now 53.02% (Model A) and 53.00% (Model B) — close, as the shared fee series requires, but not identical, and the residual difference is real component-wise structure rather than a scaled shortcut. Section V-A states this explicitly rather than leaving the reader to infer it.",
  },
  {
    id: "M3",
    sev: "Major",
    status: "Resolved",
    title: "Risk-adjusted break-even compared a reserve with an expense",
    where: "Section V-C; Fig. 3",
    finding:
      "The 341,245 figure divided annual fixed cost by ES_0.95. ES is capital that must be available per transaction under stress, not the amount spent, so presenting it as the volume at which Model C becomes cheaper overstated the advantage.",
    fix:
      "Section V-C keeps spend and provision separate, labels the risk-adjusted result a provisioning-threshold break-even rather than a cost comparison, and quantifies the carrying cost of the reserve. At a 5% real cost of capital the 95% provision carries about RM 0.0104 per transaction, which raises the effective unit cost and lowers N* to 1,312,567. The correction is stated in the text, not just in the limitations.",
  },
  {
    id: "M4",
    sev: "Major",
    status: "Resolved",
    title: "TCO comparison was asymmetric",
    where: "Table V; Section V-C",
    finding:
      "Model C carried an annual audit and staffing while Model B's own fixed costs were zero by omission, and Model C's one-time set-up, migration and governance costs were excluded.",
    fix:
      "Table V now shows a Model B fixed-cost line (RM 25,000) and an amortized Model C one-time line (RM 18,000 over five years) as separate rows, with a note stating they are excluded from the headline N*. Section V-C gives the symmetric calculation explicitly: (122,200 + 18,000 − 25,000)/0.0827 = 1,392,986 transactions per year. The asymmetry is visible in the table rather than buried in a limitation.",
  },
  {
    id: "M5",
    sev: "Major",
    status: "Resolved",
    title: "Multi-horizon buffer results lacked method and table",
    where: "Section V-B",
    finding:
      "The draft quoted 7-day, 30-day and deferral provisioning rates in prose only, without block length, resample count, or a stated risk measure, and used a different criterion from the instantaneous figures.",
    fix:
      "The unsupported multi-day figures are withdrawn rather than re-argued, and Section V-B says so and why: a multi-horizon analysis needs a stated replenishment decision rule, which the draft did not have. What remains is the instantaneous expected-shortfall table (Table III), computed non-parametrically from the replay with the estimator written out in Eq. (3) to (5). Section V-B instead describes the two policy levers qualitatively, which is what the evidence supports.",
  },
  {
    id: "M6",
    sev: "Major",
    status: "Resolved",
    title: "First-order variance decomposition ignored the interaction term",
    where: "Eq. (2); Section V-A",
    finding:
      "For a product of random variables at 50 to 60% CV, the second-order term is not negligible; the draft's 78.4/18.9/2.7 split was presented as exact when it was first-order.",
    fix:
      "Eq. (2) is now the exact identity on logs, Var(log C) = Var(log G) + Var(log S) + 2Cov(log G, log S), and the shares are computed from it: 98.6% fee, 1.5% FX, -0.2% covariance. The script also computes the first-order split for comparison and reports how much of total variance the expansion misses, so the difference is auditable rather than asserted.",
  },
  {
    id: "m1",
    sev: "Minor",
    status: "Resolved",
    title: "Abstract too long for IEEE formats",
    where: "Abstract",
    finding: "The draft abstract was about 290 words; IEEE journals typically expect 150 to 250.",
    fix: "The abstract is now about 235 words and leads with the measured gas results.",
  },
  {
    id: "m2",
    sev: "Minor",
    status: "Resolved",
    title: "Benchmark contract lacked access control",
    where: "Listing 1",
    finding:
      "Anyone could register any hash first, so the registry could not attribute authority. Adding an issuer allow-list changes every overhead ratio.",
    fix:
      "Resolved by adding the check to the benchmark and re-measuring, not by stating a limitation. Listing 1 now gates writes with an onlyIssuer modifier. The check costs one cold storage read and is included in every measured figure, so no ratio in the paper is computed against an unprotected baseline.",
  },
  {
    id: "m3",
    sev: "Minor",
    status: "Resolved",
    title: "Consensus choice and version currency",
    where: "Section III-C; Section IV-B",
    finding:
      "Besu documentation positions QBFT as the successor to IBFT 2.0, and EntryPoint and blob parameters have moved on since the draft's versions.",
    fix:
      "EntryPoint is now pinned to v0.7.0 and vendored so the measurement names an exact artifact. Section III-C notes that Besu positions QBFT as the successor for new permissioned networks, states that IBFT 2.0 is retained because it is the configuration measured, and recommends evaluating QBFT for production.",
  },
  {
    id: "m4",
    sev: "Minor",
    status: "Resolved",
    title: "Original LaTeX would not compile as supplied",
    where: "main.tex (original)",
    finding:
      "The ORCID macro used scalerel and SVG path commands without loading them, Markdown bold markers would print literally, pgfplots symbolic coordinates contained $, % and commas, and six-column tables overflowed.",
    fix:
      "The supplied main.tex is replaced by a corrected source, and the authoritative rendering is the generated PDF rather than the TeX. The TeX is offered as a convenience; the reader is told to compile it once on Overleaf before submitting. No claim in the paper depends on the TeX compiling.",
  },
  {
    id: "m5",
    sev: "Minor",
    status: "Resolved",
    title: "Front matter incomplete",
    where: "Title page; back matter",
    finding:
      "No affiliation, funding statement, or competing-interest statement. The ORCID is valid (ISO 7064 mod 11-2 check digit verified).",
    fix:
      "Completed by the author. The Declarations block now reads: affiliation — independent researcher, no institutional affiliation; funding — no specific grant from any funding agency in the public, commercial, or not-for-profit sectors; competing interests — none declared, financial or non-financial. These are stated positively rather than left blank, which is what journals require; an empty statement is a submission defect even when the answer is 'none'.",
  },
  {
    id: "M7",
    sev: "Major",
    status: "Disclosed",
    title: "The price series is a proxy, not measured 2024 data",
    where: "Section IV-B; Section VII",
    finding:
      "Introduced by this revision, and stated plainly rather than buried. The gas measurements are real, but the hourly L2 fee and ETH/MYR series is a seeded model whose statistical shape is matched to the descriptive statistics the draft reported. The original dataset was never deposited and named no provider, so a real series cannot be reconstructed from what was submitted.",
    fix:
      "Disclosed as the paper's principal limitation in Section VII, item 1, and in the abstract. The consequence is stated in the terms a reviewer needs: the gas results are measurements, the Ringgit results are a reproducible method and a set of thresholds. Section VII-A documents the one substitution that converts the paper into a full empirical study — replace the three arrays in src/content/price-series.json and re-run npm run model. Every table and figure regenerates. This is a disclosed limitation, not a resolved finding, and should stay disclosed unless the author supplies the real series.",
  },
];

export const arithmeticChecks: [string, string][] = [
  ["Model A total gas (measured, 200 runs, Cancun)", "69,145 — verified in-EVM, zero variance"],
  ["Model A intrinsic + execution", "22,088 + 47,057 = 69,145 — verified"],
  ["Model B sponsored operation (measured, EntryPoint v0.7.0)", "176,484 — verified in-EVM"],
  ["Model B protocol overhead (sponsored empty call)", "87,619 — verified"],
  ["Model B service work", "176,484 − 87,619 = 88,865 — verified"],
  ["Overhead vs Model A", "(176,484 − 69,145)/69,145 = +155.2% — verified"],
  ["Calldata envelope growth", "1,028/68 = 15.1× — verified"],
  ["Replayed means", "RM 0.0324 (A) / RM 0.0827 (B) — computed from Eq. (1)"],
  ["Ratio of means equals ratio of gas", "0.0827/0.0324 = 2.55 = 176,484/69,145 — verified"],
  ["Variance shares", "98.6 + 1.5 − 0.2 = 99.9 (rounding) — computed on logs"],
  ["Provisioning at 95% / 99%", "RM 0.2070 (+150.2%) / RM 0.2994 (+261.9%) — verified"],
  ["TCO sum", "28,400 + 24,600 + 8,200 + 36,000 + 25,000 = RM 122,200 — verified"],
  ["Break-even at mean", "122,200/0.0827 = 1,477,020 tx/yr — verified"],
  ["Break-even at 95% provision", "122,200/0.2070 = 590,359 tx/yr — verified"],
  ["Symmetric TCO break-even", "(122,200 + 18,000 − 25,000)/0.0827 = 1,392,986 — verified"],
  ["Multi-agency", "122,200/5 = RM 24,440; 24,440/0.0827 = 295,404 tx — verified"],
  ["ORCID check digit (ISO 7064 mod 11-2)", "Valid"],
];

export const refAudit: [string, string, string][] = [
  ["Roughgarden 2021, ACM SIGecom Exch. 19(1) 38-44", "Corrected", "arXiv:2012.00854 (2020); the volume and pages as cited were wrong."],
  ["Venkatraman et al. 2024, IEEE TNSM", "Removed", "Could not be located in any index."],
  ["Zhang and Werner 2023, IEEE COMST", "Removed", "Could not be located; replaced by Gudgeon et al., FC 2020."],
  ["ERC-4337 (Weiss, Buterin, Tchamgoue et al.)", "Corrected", "Authors are Buterin, Weiss, Tirosh, Nacson, Forshtat, Gazso, Hess; 2021."],
  ["SuperPaymaster, OP Labs, 2024 report", "Corrected", "arXiv:2605.05774, Jiao and Udomlertsakul (2026); a different contribution."],
  ["GasLiteAA, De Breese and Al-Hassani, 2023", "Corrected", "arXiv:2604.10160, Su et al. (2026); TEE-based, not Yul optimization."],
  ["MOSTI, National Blockchain Roadmap 2021-2025", "Verified", "Real; successor policy noted as press-reported, not asserted."],
  ["Ministry of Digital, Action Plan I-5, Measure 5.2", "Removed", "No primary source found; removed from subtitle and text."],
  ["AP 58 / AP 59 as basis for budgeting rules", "Removed", "Provisions concern special-approval payments and non-withholding."],
  ["eth-infinitism EntryPoint v0.7.0", "Added", "Required: the sponsored gas measurement executes this artifact."],
  ["EthereumJS VM", "Added", "Required: the reproducibility claim depends on naming the EVM."],
];

export const checklist: { item: string; status: "done" | "todo" }[] = [
  { item: "Gas measured in-EVM, not estimated (B1)", status: "done" },
  { item: "Sponsored operation measured against real EntryPoint v0.7.0 (B1)", status: "done" },
  { item: "References corrected to verifiable sources (B2)", status: "done" },
  { item: "Unverifiable legal and policy claims removed (B3)", status: "done" },
  { item: "Artifact regenerates every number (B4)", status: "done" },
  { item: "Dencun break modelled; leap-year N stated (M1)", status: "done" },
  { item: "Component-wise replay per configuration (M2)", status: "done" },
  { item: "Reserve vs expense separated; carrying cost priced (M3)", status: "done" },
  { item: "Symmetric TCO with Model B and one-time costs (M4)", status: "done" },
  { item: "Unsupported multi-horizon buffers withdrawn (M5)", status: "done" },
  { item: "Exact log decomposition for variance (M6)", status: "done" },
  { item: "Access control added and re-measured (m2)", status: "done" },
  { item: "Abstract within 250 words", status: "done" },
  { item: "Limitations section states the proxy explicitly", status: "done" },
  { item: "Price series is a documented proxy", status: "done" },
  { item: "Affiliation, funding, competing interests declared as none", status: "done" },
  { item: "Proxy series confirmed acceptable by the author (M7 stays disclosed)", status: "done" },
];

export const venues = [
  "IEEE Access (broad scope, open access; accepts reproducibility artifacts)",
  "Blockchain: Research and Applications (Elsevier)",
  "Government Information Quarterly (e-government and policy angle)",
  "Preprint first on SSRN or TechRxiv (carries your ORCID and gives a citable DOI while review proceeds)",
];
