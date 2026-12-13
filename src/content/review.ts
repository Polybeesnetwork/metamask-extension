// Pre-submission review data. Plain text only (no inline markup) so it renders in both the PDF and the web UI.

export type Severity = "Blocker" | "Major" | "Minor";

export interface Finding {
  id: string;
  sev: Severity;
  title: string;
  where: string;
  finding: string;
  fix: string;
}

export const reviewMeta = {
  title: "Pre-Submission Review Report",
  paper: "Fixed Ringgit Costs for Public Blockchain Services: A Comparison of Three Payment Models",
  author: "Faiz Suhaimi (ORCID 0009-0007-9023-5370)",
  verdict: "Not yet ready to submit",
  verdictDetail:
    "The study design is sound and the paper's internal arithmetic is consistent. However, four blocking issues affect the credibility of the headline numbers and of the literature and policy claims. None of them needs a new study design, but all of them need the author's action (re-measurement, reference replacement, data deposit). Once B1 to B4 are cleared, the paper is a reasonable candidate for an applied-blockchain or e-government venue.",
};

export const findings: Finding[] = [
  {
    id: "B1",
    sev: "Blocker",
    title: "Reported gas profile does not match the EVM gas schedule",
    where: "Table I; Abstract; Section V-A; Conclusion",
    finding:
      "Model A is reported as 21,000 (intrinsic) + 25,218 (execution) = 46,218 gas for a call that does one cold SLOAD, two zero-to-nonzero SSTOREs (two storage slots) and one LOG3. By the post-Berlin schedule, those operations alone cost about 2,100 + 20,000 + 22,100 + 2,012 = 46,212 gas, before the 21,000 intrinsic cost and about 1,088 gas of calldata. The reported total (46,218) therefore matches the execution-only estimate almost exactly, which suggests the intrinsic cost was subtracted, double-counted, or mislabelled. A re-derived Model A total is roughly 68,000 gas. The same issue affects the 'target execution' rows of Model B (27,318 and 26,800 gas). If the paymaster overhead of 71,642 gas is correct but the baseline is about 68,000, the headline overhead falls from +155% to roughly +105%, and every RM figure scaled from these ratios changes.",
    fix:
      "Re-extract gasUsed from the transaction receipts (and, on Arbitrum/OP, separate L2 execution gas from the L1 data component). Publish the receipts. Re-run the replay with the corrected profiles and update Tables I to IV, the abstract, and the break-even volumes. Note that the break-even and buffer results are linear in cost, so they scale with the correction.",
  },
  {
    id: "B2",
    sev: "Blocker",
    title: "Misattributed or unverifiable references; two cited works are mischaracterised",
    where: "Section II; bibliography",
    finding:
      "GasLiteAA is an arXiv preprint (2604.10160, Su et al., April 2026) that offloads stateful paymaster logic to trusted execution environments. It is not a Yul or bytecode optimization study, and the claimed '32 to 45% validation-gas reduction' does not appear in it. The cited authors (De Breese and Al-Hassani) and venue (J. Syst. Archit. 2023) could not be found. SuperPaymaster is arXiv:2605.05774 (Jiao and Udomlertsakul, May 2026), which concerns removing the off-chain signer through on-chain soulbound-token eligibility, with a reported 167,830 gas for an ERC-20 transfer on OP Mainnet. It is not an 'OP Labs and Superchain Eco' technical report and does not primarily benchmark bundle amortization. Three further entries (Venkatraman 2024; Zhang and Werner 2023; the 'Tchamgoue' co-author on ERC-4337) could not be located, and the Roughgarden volume and page numbers are incorrect. Model B's 'GasLiteAA-optimized' configuration is therefore mislabelled unless the author actually deployed the TEE design.",
    fix:
      "Replace the bibliography with verified sources (done in the revised manuscript: EIP-1559, EIP-4844, ERC-4337 with its correct author list, the real GasLiteAA and SuperPaymaster preprints, Roughgarden's arXiv paper, Gudgeon et al. SoK). Rename the Model B configurations to describe what was actually deployed (the revised manuscript uses 'optimized (Yul verifying paymaster)'). The author must confirm that description, and must remove any citation they cannot verify by DOI or arXiv ID.",
  },
  {
    id: "B3",
    sev: "Blocker",
    title: "Regulatory and policy citations are incorrect or unverifiable",
    where: "Section I; bibliography",
    finding:
      "The Treasury Instructions AP 58 and AP 59 do not govern annual budget formulation or asset-holding restrictions: AP 58 concerns payments requiring special approval and AP 59 concerns payment for goods and services supplied in good faith that may not be withheld. The paper cites them as the basis for fixed-budget and no-crypto-holding rules. 'Action Plan I-5, Measure 5.2' and the 'Ministry of Digital Malaysia, Public Sector Digital Transformation Action Plan' could not be verified. The National Blockchain Roadmap 2021 to 2025 (MOSTI) has been succeeded, according to press reports in December 2026, by the National Blockchain Policy and National Blockchain Action Plan 2026 to 2030 led by the Ministry of Digital; those reports also state that the policy treats crypto assets as not legal tender, which is directly relevant to the Model B treasury argument.",
    fix:
      "The revised manuscript cites the Financial Procedure Act 1957 and the Treasury Instructions (2023 amendment) generally and flags the crypto-holding question as one to confirm with the Ministry of Finance. The author should (a) cite the exact provision that supports any specific legal claim, (b) supply an official citation for Action Plan I-5 / Measure 5.2 or drop the subtitle, and (c) update the policy context to the 2026 to 2030 plan after reading the primary document.",
  },
  {
    id: "B4",
    sev: "Blocker",
    title: "No data, code, or provenance for the empirical claims",
    where: "Section IV-B; Data availability",
    finding:
      "The paper claims 1,000 testnet transactions per configuration and an hourly 2024 dataset built from Malaysian exchange order books, BNM reference rates, and Arbitrum/Base fee data, but names no exchange, API, or dataset, and provides no repository, transaction hashes, or licence information. Without them the results cannot be replicated, and readers cannot distinguish measured values from illustrative ones. Reviewers and most journals will require a data and code availability statement.",
    fix:
      "Deposit the contracts, receipts, hourly series and replay code in a DOI-bearing repository (Zenodo or OSF), name each data source and licence, and fill in the 'Data and Code Availability' placeholder in the revised manuscript. If any figure is a simulation or illustrative assumption rather than a measurement, say so explicitly in Section IV.",
  },
  {
    id: "M1",
    sev: "Major",
    title: "Sample straddles the Dencun (EIP-4844) upgrade",
    where: "Abstract; Section IV-B",
    finding:
      "The abstract describes 'post-EIP-4844' L1 blob fees, but the sample runs from 1 January 2024. Dencun activated on 13 March 2024, so roughly the first ten weeks use the pre-blob regime, in which L2 data costs were an order of magnitude higher. This structural break can dominate the 99% and 99.9% tail statistics. Separately, 2024 was a leap year: a full calendar-year hourly series has 8,784 observations, not 8,760.",
    fix:
      "Either start the sample after 13 March 2024 or model the break explicitly (report statistics for each regime). Prefer a multi-year post-Dencun window. State the actual N. The revised manuscript removes the 'post-EIP-4844' claim and lists the break in Section VII.",
  },
  {
    id: "M2",
    sev: "Major",
    title: "Unit costs appear to be a single series scaled by a constant",
    where: "Table II; Eq. (1)",
    finding:
      "The coefficient of variation is 60.37 to 60.38% for every configuration, and mean cost ratios equal gas ratios exactly (0.1229/0.0482 = 2.55 = 117,860/46,218). But Eq. (1) prices execution and L1 data with different series, and calldata ratios (6.06x, 4.35x, 3.50x) differ from gas ratios (2.55x, 1.87x, 1.54x). If the data component were replayed separately, the CVs would differ. This indicates the replay is not implementing the stated methodology.",
    fix:
      "Replay each configuration with its own (G_exec, calldata bytes) through Eq. (1) using separate execution and data fee series, then regenerate Tables II to IV. If the proportional shortcut is retained, disclose it.",
  },
  {
    id: "M3",
    sev: "Major",
    title: "Risk-adjusted break-even compares a reserve with an expense",
    where: "Section V-C; Fig. 3",
    finding:
      "The 341,245 tx/yr figure divides annual fixed cost by ES_0.95 (RM 0.3581). ES is the amount that must be available per transaction under stress, not what the agency expects to spend; the expected spend is the mean. Presenting the result as the volume at which Model C becomes 'cheaper' overstates Model C's advantage.",
    fix:
      "Present it as a risk-adjusted budget-ceiling break-even, or compute the carrying cost of the reserve (reserve size x cost of capital) and add it to the mean. The revised manuscript adds the caveat in Section IV-C and Section VII.",
  },
  {
    id: "M4",
    sev: "Major",
    title: "TCO comparison is asymmetric",
    where: "Table V; Section V-C",
    finding:
      "Model C includes an annual audit (RM 25,000) and staffing, but Model B's own fixed costs (paymaster signing service, bundler/RPC subscription, monitoring, contract audit, wallet infrastructure) are zero by omission. Model C's one-time set-up, migration, disaster-recovery and governance costs are also excluded. Each RM 25,000 of omitted Model B fixed cost lowers the standard break-even by about 203,000 tx/yr (994,304 to 790,887).",
    fix:
      "Add a Model B fixed-cost line and a Model C one-time cost line (amortized), or present the break-even as a function N* = (TCO_perm - F_B) / c, as the revised manuscript does in Section VII.",
  },
  {
    id: "M5",
    sev: "Major",
    title: "Buffer results for 7-day, 30-day and deferral cases lack method and table",
    where: "Section V-B",
    finding:
      "The +47.3%, +84.2%, +41.8% and +28.6% figures appear in prose only. The bootstrap block length, number of resamples and confidence definition are not stated, and the instantaneous figures use expected shortfall while the multi-day figures use a different (simulated) criterion. The original text also calls RM 0.1810 a 'buffer', although it equals the mean times 1.473, i.e., the total provisioning rate.",
    fix:
      "Report bootstrap parameters and add a table (the revised manuscript adds Table IV with the provisioning rates computed from the stated percentages). State clearly which risk measure applies to each row.",
  },
  {
    id: "M6",
    sev: "Major",
    title: "First-order variance decomposition ignores the interaction term",
    where: "Eq. (2); Section V-A",
    finding:
      "For a product of random variables with CV around 60%, the second-order term sigma_G^2 sigma_S^2 is not negligible. The 78.4 / 18.9 / 2.7 split is exact only to first order.",
    fix:
      "Use the exact identity on logs, Var(log C) = Var(log G) + Var(log S) + 2 Cov(log G, log S), or report the second-order term. This also gives cleaner confidence intervals.",
  },
  {
    id: "m1",
    sev: "Minor",
    title: "Abstract too long for IEEE formats",
    where: "Abstract",
    finding: "The original abstract is about 290 words; IEEE journals typically expect 150 to 250.",
    fix: "Shortened to about 235 words in the revised manuscript.",
  },
  {
    id: "m2",
    sev: "Minor",
    title: "Benchmark contract lacks access control",
    where: "Listing 1",
    finding:
      "Anyone can register any hash first, so a notarization registry as written cannot attribute authority. Adding an issuer allow-list costs at least one more cold SLOAD (about 2,100 gas) and changes all overhead ratios.",
    fix: "Add an authorized-issuer check to the benchmark and re-measure, or state the limitation (added to Section VII).",
  },
  {
    id: "m3",
    sev: "Minor",
    title: "Consensus choice and version currency",
    where: "Section III-C; Section IV-B",
    finding:
      "Besu documentation positions QBFT as the successor to IBFT 2.0 for new permissioned networks, EntryPoint has newer releases than v0.7.0, and Ethereum's blob parameters have been revised since Dencun. A government deployment decision should reflect current versions.",
    fix: "Verify current guidance and either justify IBFT 2.0 and EntryPoint v0.6/v0.7 or update. Add a sentence on version currency.",
  },
  {
    id: "m4",
    sev: "Minor",
    title: "Original LaTeX would not compile as supplied",
    where: "main.tex (original)",
    finding:
      "The ORCID macro uses \\scalerel and SVG path commands without loading scalerel or the svg.path TikZ library (and is never used); Markdown ** markers inside LaTeX text would print literal asterisks; pgfplots symbolic coordinates contained $, % and commas; legend entries contained unbraced commas; \\IEEEmembership was misused for the ORCID link; the six-column tables overflow at default font size.",
    fix:
      "A corrected main.tex is supplied. It was not compiled in this sandbox (no TeX distribution available), so run it once on Overleaf and check the log before submitting.",
  },
  {
    id: "m5",
    sev: "Minor",
    title: "Missing front matter",
    where: "Title page; back matter",
    finding: "No affiliation, funding statement, competing-interest statement, or data availability statement. ORCID format and checksum are valid.",
    fix: "Placeholders are included in the revised manuscript; the author must complete them.",
  },
];

export const arithmeticChecks: [string, string][] = [
  ["Gas phase sums, all five columns of Table I", "Verified: 46,218 / 117,860 / 86,420 / 71,150"],
  ["Overheads +155.0%, +87.0%, +53.9%; 71,642 gas difference", "Verified"],
  ["Calldata ratio 412/68 = 6.06x", "Verified"],
  ["Coefficients of variation in Table II", "Verified (but see M2)"],
  ["Buffer table: unit buffers and percentages for 90/95/99/99.9%", "Verified"],
  ["Bundled-paymaster ES values in Fig. 2 (= standard ES x 0.0742/0.1229)", "Verified"],
  ["TCO sum RM 28,400 + 24,600 + 8,200 + 36,000 + 25,000 = RM 122,200", "Verified"],
  ["Break-even volumes 994,304 / 341,245 / 1,646,900 tx per year", "Verified"],
  ["Daily equivalents 2,724 / 935 / 4,512 tx per day", "Verified"],
  ["Variance shares 78.4 + 18.9 + 2.7 = 100.0; FX plus covariance = 21.6%", "Verified"],
  ["Multi-agency: RM 122,200 / 5 = RM 24,440; 24,440 / 0.1229 = 198,861 tx", "Verified"],
  ["RM 0.1810 = 0.1229 x 1.473", "Verified (a rate, not a buffer)"],
  ["ORCID 0009-0007-9023-5370 check digit (ISO 7064 mod 11-2)", "Valid"],
  ["Absolute gas values against the EVM gas schedule", "FAILED (see B1)"],
];

export const refAudit: [string, string, string][] = [
  ["Roughgarden 2021, ACM SIGecom Exch. 19(1) 38-44", "Corrected", "EIP-1559 analysis is arXiv:2012.00854 (2020); volume/pages as given are wrong."],
  ["Venkatraman et al. 2024, IEEE TNSM", "Not found", "Could not be located. Removed."],
  ["Zhang and Werner 2023, IEEE COMST", "Not found", "Could not be located. Replaced by Gudgeon et al., FC 2020, for L2 background."],
  ["ERC-4337 (Weiss, Buterin, Tchamgoue et al.)", "Corrected", "Authors are Buterin, Weiss, Tirosh, Nacson, Forshtat, Gazso, Hess; created 2021."],
  ["SuperPaymaster, OP Labs, 2024 report", "Wrong", "arXiv:2605.05774, Jiao and Udomlertsakul (2026); different contribution."],
  ["GasLiteAA, De Breese and Al-Hassani, 2023", "Wrong", "arXiv:2604.10160, Su et al. (2026); TEE-based, not Yul optimization."],
  ["MOSTI, National Blockchain Roadmap 2021-2025", "Verified", "Real; reported as superseded by the 2026-2030 policy and plan."],
  ["Ministry of Digital, Action Plan I-5, Measure 5.2", "Unverified", "Supply official citation or remove."],
  ["AP 58 / AP 59 as basis for budgeting rules", "Wrong", "Provisions concern special-approval payments and non-withholding of payment."],
];

export const checklist: { item: string; status: "done" | "todo" }[] = [
  { item: "Abstract within 250 words", status: "done" },
  { item: "References corrected to verifiable sources", status: "done" },
  { item: "Model B configurations relabelled to what was deployed (author to confirm)", status: "done" },
  { item: "Limitations section added", status: "done" },
  { item: "Table IV added for replenishment horizons", status: "done" },
  { item: "LaTeX source debugged (compile once on Overleaf)", status: "done" },
  { item: "Re-measure gas from receipts and regenerate Tables I to IV (B1)", status: "todo" },
  { item: "Confirm what the 'optimized' paymaster actually is (B2)", status: "todo" },
  { item: "Replace/confirm legal and policy citations (B3)", status: "todo" },
  { item: "Deposit data and code; fill availability statement (B4)", status: "todo" },
  { item: "Handle Dencun break and state actual N (M1)", status: "todo" },
  { item: "Component-wise replay (M2); symmetric TCO (M4)", status: "todo" },
  { item: "Add affiliation, funding, competing interests", status: "todo" },
];

export const venues = [
  "IEEE Access (broad scope, open access)",
  "Blockchain: Research and Applications (Elsevier)",
  "Government Information Quarterly (e-government and policy angle)",
  "Preprint first on SSRN or TechRxiv (carries your ORCID and gives a citable DOI while review proceeds)",
];
