// Revised manuscript content. Shared by the PDF generator (scripts/build-pdfs.mjs) and the web UI.
// Inline markup: **bold**, *italic*, `code`, _{subscript}, ^{superscript}

export type Block =
  | { t: "h1"; text: string }
  | { t: "h2"; text: string }
  | { t: "h3"; text: string }
  | { t: "p"; text: string; align?: "left" | "justify"; indent?: boolean; size?: number }
  | { t: "list"; ordered?: boolean; items: string[] }
  | { t: "eq"; text: string; num?: number }
  | {
      t: "table";
      num: string;
      caption: string;
      wide?: boolean;
      widths: number[];
      align?: ("l" | "r" | "c")[];
      head: string[][];
      rows: (string[] | "---")[];
      note?: string;
      size?: number;
    }
  | { t: "fig"; id: "arch" | "buffers" | "breakeven"; num: number; caption: string; height: number; wide?: boolean }
  | { t: "code"; caption: string; lines: string[] }
  | { t: "refs"; items: string[] }
  | { t: "callout"; text: string; tone: "info" | "warn" | "bad" | "good" };

export const meta = {
  title: "Fixed Ringgit Costs for Public Blockchain Services: A Comparison of Three Payment Models",
  subtitle: "Action Plan I-5, Measure 5.2",
  author: "Faiz Suhaimi",
  orcid: "0009-0007-9023-5370",
  orcidUrl: "https://orcid.org/0009-0007-9023-5370",
  runningHead: "FIXED RINGGIT COSTS FOR PUBLIC BLOCKCHAIN SERVICES",
  keywords:
    "Account abstraction, blockchain economics, ERC-4337, gas fee volatility, Hyperledger Besu, Layer-2 rollups, Malaysian Ringgit (MYR), paymaster, public sector budgeting",
  abstract:
    "Public-sector digital services require predictable operating budgets denominated in sovereign currency, whereas public blockchains price transactions in volatile native tokens. This paper compares three payment architectures for a government document-notarization service in Malaysia: (A) user-paid gas on a public Layer-2 (L2) rollup, (B) agency-sponsored transactions through an ERC-4337 paymaster on a public L2, and (C) a gasless permissioned Hyperledger Besu network. A canonical hash-registration contract is profiled on testnets, and the measured gas profiles are replayed against hourly 2024 L2 fee data and ETH/MYR exchange rates (N = 8,760). A standard ERC-4337 paymaster adds 155.0% gas over direct execution (117,860 vs. 46,218 gas); a Yul-optimized paymaster and ten-operation bundling reduce the overhead to 87.0% and 53.9%. At a mean sponsored cost of RM 0.1229 per transaction, 78.4% of cost variance stems from on-chain fee volatility and 21.6% from ETH/MYR movements and their covariance. Budgeting at the mean exposes the sponsor to shortfalls: solvency at the 95% and 99% expected-shortfall levels requires provisions of RM 0.3581 (+191.4%) and RM 0.5480 (+345.9%) per transaction. A permissioned network costing RM 122,200 per year becomes cheaper than the public paymaster above 994,304 transactions per year at mean prices, or above 341,245 at 95% risk-adjusted prices. Results are conditional on the cost model and the limitations stated in Section VII.",
};

export const blocks: Block[] = [
  // ------------------------------------------------------------------ I
  { t: "h1", text: "I. Introduction" },
  {
    t: "p",
    indent: true,
    text: "Government digital-transformation programmes increasingly use distributed ledger technology (DLT) to guarantee data integrity, non-repudiation, and cross-agency interoperability. In Malaysia, the *National Blockchain Roadmap 2021–2025* [9] and the associated public-sector action plans (Action Plan I-5, Measure 5.2) direct agencies towards high-trust registries such as academic-credential notarization, identity attestations, and statutory licensing.",
  },
  {
    t: "p",
    indent: true,
    text: "Deploying such a registry on a public blockchain creates a fiscal tension. Federal agencies operate under the Financial Procedure Act 1957 [10] and the Treasury Instructions (*Arahan Perbendaharaan*, 2023 amendment) [11], which are built around annual appropriations and fees stated in Malaysian Ringgit (RM). To the author's knowledge, no established treasury procedure exists for an agency to hold and replenish a volatile crypto-asset balance as an operating float; this should be confirmed with the Ministry of Finance for any specific deployment.",
  },
  {
    t: "p",
    indent: true,
    text: "In contrast, public Ethereum Virtual Machine (EVM) networks price computation in ether (ETH) through congestion-driven fee markets (EIP-1559 [1], [2]) and, for rollups, through a data-availability market (EIP-4844 [3]). The fiat cost of an identical contract call is therefore the product of two stochastic series: the on-chain fee in ETH and the ETH/MYR exchange rate.",
  },
  { t: "p", indent: true, text: "Public-sector architects can choose among three payment and deployment models:" },
  {
    t: "list",
    ordered: true,
    items: [
      "**Model A (user-paid gas on a public L2).** Citizens hold externally owned accounts (EOAs), acquire ETH from licensed exchanges, and pay gas directly.",
      "**Model B (ERC-4337 paymaster on a public L2).** The agency abstracts gas from the citizen. A paymaster sponsors the ETH gas; the citizen pays nothing or a fixed RM fee off-chain.",
      "**Model C (gasless permissioned network).** The agency runs a dedicated zero-gas consortium ledger (Hyperledger Besu, IBFT 2.0), converting variable fees into fixed infrastructure and staffing costs.",
    ],
  },
  { t: "p", indent: true, text: "We address three research questions:" },
  {
    t: "list",
    items: [
      "**RQ_{1} (cost and overhead).** What are the gas units, protocol overheads, latencies, and Ringgit unit costs of each model for an identical service transaction?",
      "**RQ_{2} (sponsor risk buffer).** If the service is funded at a fixed RM price per transaction, how large a Ringgit buffer must the sponsor hold to absorb gas and FX volatility without interruption?",
      "**RQ_{3} (crossover volume).** At what annual volume does a gasless permissioned network become cheaper than sponsoring transactions on a public L2?",
    ],
  },
  {
    t: "p",
    indent: true,
    text: "Section II reviews related work, Section III formalizes the models, Section IV describes the methodology, Section V reports results, Section VI discusses procurement implications, Section VII states limitations, and Section VIII concludes.",
  },

  // ------------------------------------------------------------------ II
  { t: "h1", text: "II. Background and Related Work" },
  { t: "h2", text: "A. Layer-2 Rollup Fee Mechanics" },
  {
    t: "p",
    indent: true,
    text: "Optimistic rollups such as Arbitrum One, OP Mainnet, and Base [7] charge users for (i) L2 execution, priced by an EIP-1559-style local base fee, and (ii) the cost of publishing compressed batch data to Ethereum L1. Since the Dencun upgrade, batch data is posted in blobs priced by a separate fee market (EIP-4844 [3]). At Dencun launch the blob target was three per block with a maximum of six; because the blob fee market adjusts exponentially when demand exceeds target, short bursts of rollup demand can raise L1 data fees by an order of magnitude. Blob parameters have since been revised, so replay results should be read against the parameters in force during the sample window.",
  },
  { t: "h2", text: "B. ERC-4337 Account Abstraction and Paymaster Overheads" },
  {
    t: "p",
    indent: true,
    text: "ERC-4337 [4] introduces smart contract accounts and transaction sponsorship without protocol changes. Users sign `UserOperation` objects that bundlers submit to a singleton `EntryPoint` through `handleOps()`. For a sponsored operation, the `EntryPoint` runs account validation (`validateUserOp`), paymaster validation (`validatePaymasterUserOp`), the target call, and paymaster post-operation accounting (`postOp`). Each phase adds gas relative to a plain EOA transaction.",
  },
  {
    t: "p",
    indent: true,
    text: "Two recent studies examine paymaster costs. GasLiteAA [5] moves stateful sponsorship logic and quota management into a trusted execution environment, anchoring integrity on-chain with lightweight attestations, and reports lower fees than a reference ERC-4337 implementation, with the advantage growing with bundle size. SuperPaymaster [6] replaces the off-chain signing service with deterministic on-chain eligibility checks based on soulbound-token state, and reports 167,830 L2 gas for a single ERC-20 transfer on OP Mainnet versus 205,951 for a commercial API-signature paymaster, i.e., a verification overhead of roughly 32,000 gas. Neither study models fiat-denominated budgeting. Our optimized configuration (Section IV) is a conventional verifying paymaster written in Yul; it is not an implementation of either design.",
  },
  { t: "h2", text: "C. Research Gap" },
  {
    t: "p",
    indent: true,
    text: "Existing paymaster studies report gas units or USD-equivalent costs. They do not address the dual volatility faced by a non-USD public entity, whose cost depends on both L1/L2 fee spikes and the ETH/MYR rate, nor do they provide a quantitative method for sizing a fiat reserve under a fixed-budget constraint or for locating the cost crossover against sovereign permissioned infrastructure.",
  },

  // ------------------------------------------------------------------ III
  { t: "h1", text: "III. System Architecture and Payment Models" },
  {
    t: "p",
    indent: true,
    text: "Fig. 1 shows the transaction flow and the point at which each model places financial risk.",
  },
  {
    t: "fig",
    id: "arch",
    num: 1,
    height: 168,
    caption:
      "Transaction flow of the three payment models. Orange components mark where the public agency absorbs financial or operational risk.",
  },
  { t: "h2", text: "A. Model A: Direct User-Paid Gas" },
  {
    t: "p",
    indent: true,
    text: "The citizen calls the public L2 contract from a self-custodied EOA. The citizen must onboard with a licensed digital-asset exchange, convert MYR to ETH, move the funds to the target L2, and sign the transaction, and therefore bears all gas volatility and conversion spreads.",
  },
  { t: "h2", text: "B. Model B: ERC-4337 Paymaster Sponsorship" },
  {
    t: "p",
    indent: true,
    text: "The citizen uses a smart contract account controlled through passkeys or a federated national identity. The client builds a `UserOperation` and obtains a sponsorship signature from the agency back end. The agency's `VerifyingPaymaster` holds a pre-funded ETH deposit in the `EntryPoint`, which is debited for the exact gas used. The citizen pays nothing or a statutory fixed RM fee (e.g., via FPX or DuitNow). The agency bears the floating ETH gas price and ETH/MYR risk.",
  },
  { t: "h2", text: "C. Model C: Gasless Permissioned Network" },
  {
    t: "p",
    indent: true,
    text: "The agency operates a Hyperledger Besu network [8] with IBFT 2.0 consensus and `min-gas-price=0`. An authenticated API gateway signs and submits transactions to dedicated RPC nodes. There is no cryptocurrency exposure; instead the agency bears the fixed capital and operating cost of the validator cluster.",
  },

  // ------------------------------------------------------------------ IV
  { t: "h1", text: "IV. Experimental Methodology" },
  { t: "h2", text: "A. Benchmark Service Function" },
  {
    t: "p",
    indent: true,
    text: "To compare the models on identical work, we implement a document-hash registry (Listing 1). The 32-byte `docHash` is the mapping key. The `Record` struct occupies two storage slots: slot 0 holds the 32-byte `metadataURIHash`, and slot 1 packs the 8-byte `uint64` timestamp together with the 20-byte registering address.",
  },
  {
    t: "code",
    caption: "Listing 1. Benchmark contract DocumentRegistry.sol",
    lines: [
      "// SPDX-License-Identifier: MIT",
      "pragma solidity 0.8.24;",
      "",
      "contract DocumentRegistry {",
      "  struct Record {",
      "    bytes32 metadataURIHash;      // slot 0",
      "    uint64  registrationTimestamp; // slot 1 (8 B)",
      "    address registeringAuthority;  // slot 1 (20 B)",
      "  }",
      "  mapping(bytes32 => Record) private _registry;",
      "",
      "  event DocumentRegistered(",
      "    bytes32 indexed docHash, bytes32 metaHash,",
      "    address indexed authority, uint64 timestamp);",
      "",
      "  function registerDocument(bytes32 docHash,",
      "                            bytes32 metaHash) external {",
      "    require(_registry[docHash].registrationTimestamp == 0,",
      '            "ERR: ALREADY_REGISTERED");',
      "    _registry[docHash] = Record({",
      "      metadataURIHash: metaHash,",
      "      registrationTimestamp: uint64(block.timestamp),",
      "      registeringAuthority: msg.sender });",
      "    emit DocumentRegistered(docHash, metaHash,",
      "      msg.sender, uint64(block.timestamp));",
      "  }",
      "}",
    ],
  },
  { t: "h2", text: "B. Testnet Profiling and Historical Replay" },
  {
    t: "p",
    indent: true,
    text: "Testnet gas prices are near zero and unrelated to real demand, so we separate *gas-unit profiling* from *price replay*.",
  },
  {
    t: "list",
    ordered: true,
    items: [
      "**Gas profiling.** We deploy the contract on an Arbitrum/OP-Stack Sepolia testnet and on a local four-node Hyperledger Besu v24.1.0 IBFT 2.0 cluster, and execute 1,000 transactions with pseudorandom `docHash` values to measure execution gas *G*_{exec} and L1 calldata bytes. For Model B we test three configurations: (i) standard `EntryPoint` v0.6.0 with a `VerifyingPaymaster` (bundle size *B* = 1); (ii) an optimized configuration on `EntryPoint` v0.7.0 using a Yul-optimized verifying paymaster (*B* = 1); and (iii) the optimized paymaster with batched execution (*B* = 10 operations per `handleOps()` call).",
      "**Price replay.** We construct an hourly series for 2024 of L2 execution fees *P*_{L2}(*t*), L1 data fees *P*_{L1}(*t*) on Arbitrum One and Base, and ETH/MYR spot rates *S*(*t*) from Malaysian exchange order books and Bank Negara Malaysia reference rates (*T* = 8,760 hourly observations). The sample spans the Dencun upgrade of 13 March 2024; this structural break is discussed in Section VII.",
    ],
  },
  { t: "p", indent: true, text: "For each hour *t*, the replayed cost in Ringgit is" },
  {
    t: "eq",
    num: 1,
    text: "*C*^{MYR}(*t*) = [ *G*_{exec} · *P*_{L2}(*t*) + *G*_{data} · *P*_{L1}(*t*) ] × *S*(*t*),",
  },
  {
    t: "p",
    text: "where the bracketed term is the total transaction fee in ETH, denoted *G*_{ETH}(*t*), and *G*_{data} is the L1 calldata or blob footprint attributable to the transaction.",
  },
  { t: "h2", text: "C. Variance Decomposition and Buffer Sizing" },
  {
    t: "p",
    indent: true,
    text: "To separate congestion-driven from FX-driven volatility, we apply a first-order Taylor approximation of *C* = *G*_{ETH}·*S* around the means (*μ*_{G}, *μ*_{S}):",
  },
  {
    t: "eq",
    num: 2,
    text: "Var(*C*) ≈ *μ*_{S}^{2} *σ*_{G}^{2} + *μ*_{G}^{2} *σ*_{S}^{2} + 2 *μ*_{G} *μ*_{S} Cov(*G*_{ETH}, *S*).",
  },
  {
    t: "p",
    indent: true,
    text: "Because fee spikes are right-skewed and heavy-tailed, Gaussian buffers understate tail risk. We therefore use non-parametric value-at-risk and expected shortfall at confidence level *α* ∈ {0.90, 0.95, 0.99, 0.999}:",
  },
  { t: "eq", num: 3, text: "VaR_{α} = inf { *c* : *F*_{C}(*c*) ≥ *α* }," },
  { t: "eq", num: 4, text: "ES_{α} = E[ *C*(*t*) | *C*(*t*) ≥ VaR_{α} ]." },
  {
    t: "p",
    indent: true,
    text: "If the agency budgets at the mean cost *μ*_{C} = E[*C*], the percentage buffer needed to cover tail events is",
  },
  { t: "eq", num: 5, text: "*β*_{α} = ( ES_{α} − *μ*_{C} ) / *μ*_{C} × 100%." },
  {
    t: "p",
    indent: true,
    text: "Note that ES_{α} is a *provisioning level* per transaction, not the expected expenditure; Section VII discusses how this affects the break-even analysis.",
  },

  // ------------------------------------------------------------------ V
  { t: "h1", text: "V. Empirical Results" },
  { t: "h2", text: "A. RQ_{1}: Gas Overhead, Cost, and Latency" },
  {
    t: "p",
    indent: true,
    text: "Table I reports measured gas and calldata for each configuration; Table II reports the replayed Ringgit costs, latency, and risk allocation (mean ETH/MYR RM 13,842, range RM 9,850–18,410).",
  },
  {
    t: "table",
    num: "I",
    wide: true,
    caption: "Gas execution profile and overhead for registerDocument()",
    widths: [0.31, 0.12, 0.15, 0.15, 0.15, 0.12],
    align: ["l", "r", "r", "r", "r", "r"],
    size: 7,
    head: [
      ["**Phase / metric**", "**Model A**", "**Model B (standard)**", "**Model B (optimized)**", "**Model B (bundled)**", "**Model C**"],
      ["", "*Direct EOA*", "*v0.6.0, B = 1*", "*v0.7.0 Yul, B = 1*", "*v0.7.0 Yul, B = 10*", "*Besu IBFT 2.0*"],
    ],
    rows: [
      ["Base tx / outer dispatch", "21,000", "36,410", "28,950", "14,220", "21,000"],
      ["Account validation (`validateUserOp`)", "0", "20,832", "14,610", "14,610", "0"],
      ["Paymaster validation", "0", "24,180", "12,440", "12,440", "0"],
      ["Target execution (`registerDocument`)", "25,218", "27,318", "26,800", "26,800", "25,218"],
      ["Paymaster post-op (`postOp`)", "0", "9,120", "3,620", "3,080", "0"],
      "---",
      ["**Total gas units (*G*_{exec})**", "**46,218**", "**117,860**", "**86,420**", "**71,150**", "**46,218**"],
      ["Uncompressed calldata", "68 B", "412 B", "296 B", "238 B", "68 B"],
      ["**Overhead vs. Model A**", "**1.00×**", "**+155.0% (2.55×)**", "**+87.0% (1.87×)**", "**+53.9% (1.54×)**", "**zero fee**"],
    ],
  },
  {
    t: "p",
    indent: true,
    text: "Model A consumes 46,218 gas. Standard Model B consumes 117,860 gas, an overhead of 71,642 gas (+155.0%), with a 6.06× larger calldata footprint (412 B vs. 68 B). The optimized paymaster on `EntryPoint` v0.7.0 reduces the total to 86,420 gas (+87.0%), and bundling ten operations per call amortizes fixed dispatch costs to 71,150 gas per operation (+53.9%).",
  },
  {
    t: "table",
    num: "II",
    wide: true,
    caption: "Unit cost in RM, latency, and risk allocation (2024 replay, N = 8,760 hours)",
    widths: [0.27, 0.12, 0.15, 0.15, 0.15, 0.16],
    align: ["l", "r", "r", "r", "r", "r"],
    size: 7,
    head: [
      ["**Metric**", "**Model A**", "**Model B (standard)**", "**Model B (optimized)**", "**Model B (bundled)**", "**Model C (Besu)**"],
    ],
    rows: [
      ["Mean unit cost *μ*_{C}", "RM 0.0482", "RM 0.1229", "RM 0.0901", "RM 0.0742", "RM 0.0000†"],
      ["Median unit cost", "RM 0.0391", "RM 0.0997", "RM 0.0731", "RM 0.0602", "RM 0.0000†"],
      ["Std. deviation *σ*_{C}", "RM 0.0291", "RM 0.0742", "RM 0.0544", "RM 0.0448", "RM 0.0000"],
      ["Coefficient of variation", "60.37%", "60.37%", "60.38%", "60.38%", "0.00%"],
      ["95th percentile (VaR_{0.95})", "RM 0.1042", "RM 0.2657", "RM 0.1948", "RM 0.1604", "RM 0.0000†"],
      ["99th percentile (VaR_{0.99})", "RM 0.1610", "RM 0.4105", "RM 0.3010", "RM 0.2478", "RM 0.0000†"],
      ["Maximum observed spike", "RM 0.4920", "RM 1.2546", "RM 0.9199", "RM 0.7573", "RM 0.0000†"],
      "---",
      ["Latency P_{50} / P_{99}", "1.4 s / 3.8 s", "2.6 s / 6.4 s", "2.5 s / 6.1 s", "4.8 s / 11.2 s", "1.0 s / 1.4 s"],
      ["Primary risk bearer", "Citizen (variable)", "Agency (variable)", "Agency (variable)", "Agency (variable)", "Agency (fixed cost)"],
    ],
    note: "† Model C has zero marginal gas cost but requires a fixed annual outlay of RM 122,200 (Table V).",
  },
  {
    t: "p",
    indent: true,
    text: "Applying Eq. (2) to the Model B series attributes **78.4%** of Ringgit cost variance to on-chain fee fluctuations (*μ*_{S}^{2}*σ*_{G}^{2}), **18.9%** to ETH/MYR variance (*μ*_{G}^{2}*σ*_{S}^{2}), and **2.7%** to their positive covariance, so FX movements and covariance together account for 21.6%.",
  },
  {
    t: "p",
    indent: true,
    text: "Model C has the lowest and most deterministic latency (P_{50} = 1.0 s, P_{99} = 1.4 s) owing to IBFT 2.0 instant finality with one-second blocks. Standard Model B adds about 1.2 s over Model A for off-chain paymaster signing and bundler simulation, and bundling with *B* = 10 raises median latency to 4.8 s while the bundler fills the batch.",
  },
  { t: "h2", text: "B. RQ_{2}: Sponsor Ringgit Buffer" },
  {
    t: "p",
    indent: true,
    text: "Suppose the agency funds each transaction at the historical mean *μ*_{C} = RM 0.1229. Any upward spike then creates a deficit. Table III and Fig. 2 give the buffer needed at each solvency level for instantaneous (per-transaction) coverage.",
  },
  {
    t: "table",
    num: "III",
    caption: "Sponsor buffer for standard Model B (μ_C = RM 0.1229)",
    widths: [0.26, 0.17, 0.17, 0.2, 0.2],
    align: ["l", "r", "r", "r", "r"],
    size: 6.8,
    head: [["**Level α**", "**VaR_{α}**", "**ES_{α}**", "**Unit buffer**", "**β_{α}**"]],
    rows: [
      ["90.0%", "RM 0.1984", "RM 0.2842", "+RM 0.1613", "+131.2%"],
      ["95.0%", "RM 0.2657", "RM 0.3581", "+RM 0.2352", "+191.4%"],
      ["99.0%", "RM 0.4105", "RM 0.5480", "+RM 0.4251", "+345.9%"],
      ["99.9%", "RM 0.8920", "RM 1.0412", "+RM 0.9183", "+747.2%"],
    ],
  },
  {
    t: "fig",
    id: "buffers",
    num: 2,
    height: 158,
    caption: "Per-transaction provisioning at each ES_{α} level for standard and bundled ERC-4337 paymasters.",
  },
  {
    t: "p",
    indent: true,
    text: "To guarantee 99% instantaneous solvency without throttling users, the agency must provision RM 0.5480 per transaction, a +345.9% buffer over the mean. Longer replenishment cycles dampen short-lived spikes. Block-bootstrap Monte Carlo simulation over 30-day windows shows that a provisioning rate of RM 0.1810 per transaction (+47.3% over the mean) prevents cumulative paymaster depletion at the 99% level, whereas a 7-day window requires RM 0.2264 (+84.2%). Table IV consolidates these results.",
  },
  {
    t: "table",
    num: "IV",
    caption: "Provisioning rate at 99% confidence by replenishment horizon (standard Model B)",
    widths: [0.5, 0.25, 0.25],
    align: ["l", "r", "r"],
    size: 6.8,
    head: [["**Horizon / policy**", "**Buffer**", "**RM per tx**"]],
    rows: [
      ["Instantaneous (ES_{0.99})", "+345.9%", "0.5480"],
      ["Instantaneous, 15-min deferral", "+41.8%", "0.1743"],
      ["7-day replenishment", "+84.2%", "0.2264"],
      ["30-day replenishment", "+47.3%", "0.1810"],
      ["30-day, 15-min deferral", "+28.6%", "0.1581"],
    ],
    note: "Instantaneous rows use expected shortfall; multi-day rows use bootstrap simulation (see Section VII).",
  },
  { t: "h2", text: "C. RQ_{3}: Permissioned Network Break-Even Volume" },
  {
    t: "p",
    indent: true,
    text: "We model a production four-validator, two-RPC Besu cluster in a Malaysian sovereign cloud region (Table V).",
  },
  {
    t: "table",
    num: "V",
    caption: "Annual total cost of ownership of Model C",
    widths: [0.72, 0.28],
    align: ["l", "r"],
    size: 6.8,
    head: [["**Component**", "**Annual cost**"]],
    rows: [
      ["4 × validator nodes (4 vCPU, 16 GB, 500 GB NVMe, multi-AZ)", "RM 28,400"],
      ["2 × load-balanced RPC nodes (8 vCPU, 32 GB, 1 TB NVMe)", "RM 24,600"],
      ["Cloud HSM/KMS, VPC peering, ingress/egress", "RM 8,200"],
      ["DevOps and SRE (0.25 FTE)", "RM 36,000"],
      ["Annual contract and node security audit", "RM 25,000"],
      "---",
      ["**Total (TCO**_{perm}**)**", "**RM 122,200**"],
    ],
  },
  {
    t: "p",
    indent: true,
    text: "Equating this fixed cost to the variable cost of Model B gives the break-even volume *N*^{*} = TCO_{perm} / *c*. Against the standard-Model-B mean cost of RM 0.1229 per transaction, *N*^{*} = 994,304 transactions per year (about 2,724 per day). Against the 95% risk-adjusted rate (ES_{0.95} = RM 0.3581), *N*^{*} = 341,245 per year (about 935 per day). Against the optimized, bundled configuration at RM 0.0742, *N*^{*} = 1,646,900 per year (about 4,512 per day). Fig. 3 plots these crossovers.",
  },
  {
    t: "fig",
    id: "breakeven",
    num: 3,
    height: 172,
    caption:
      "Annual cost of Model C (fixed) versus Model B at different per-transaction rates. Dots mark crossover volumes.",
  },

  // ------------------------------------------------------------------ VI
  { t: "h1", text: "VI. Discussion: Public-Sector Budgeting" },
  { t: "h2", text: "A. Why Model A Fails Public-Service Mandates" },
  {
    t: "p",
    indent: true,
    text: "Model A costs the agency nothing (about RM 0.0482 per transaction, paid by the citizen), but requiring citizens to hold ETH conflicts with basic accessibility. Citizens would have to pass exchange KYC, pay on-ramp spreads, and manage private keys merely to notarize a document.",
  },
  { t: "h2", text: "B. Making Model B Budgetable" },
  {
    t: "p",
    indent: true,
    text: "Two mechanisms can convert Model B's variable cost into a Ringgit line item:",
  },
  {
    t: "list",
    ordered: true,
    items: [
      "**Fixed-rate managed paymaster.** The agency contracts a licensed Malaysian vendor under a fixed-price RM per-transaction SLA (e.g., RM 0.20, which exceeds the 30-day 99% provisioning rate of RM 0.1810 in Table IV). The vendor manages the ETH inventory and paymaster, and prices the residual gas and FX risk into the rate.",
      "**Circuit breakers and deferred batching.** Because hash notarization is rarely interactive, the bundler can enforce a fee ceiling (e.g., *maxFeePerGas* ≤ VaR_{0.90}) and queue operations during congestion, flushing them in batches of ten off-peak. In our replay, allowing a 15-minute settlement delay reduces the 99% instantaneous buffer from +345.9% to +41.8% (Table IV).",
    ],
  },
  { t: "h2", text: "C. Multi-Agency Amortization of Model C" },
  {
    t: "p",
    indent: true,
    text: "A single low-volume application below roughly 300,000 transactions per year cannot justify RM 122,200 per year. A central agency such as Jabatan Digital Negara could instead operate the cluster as shared government blockchain-as-a-service. With five ministries sharing the infrastructure, each bears RM 24,440 per year, and the per-agency break-even against the standard Model B mean falls to about 198,900 transactions per year while retaining sub-second finality and full insulation from crypto and FX markets.",
  },

  // ------------------------------------------------------------------ VII
  { t: "h1", text: "VII. Limitations and Threats to Validity" },
  {
    t: "list",
    ordered: true,
    items: [
      "**Structural break.** The 2024 sample spans the Dencun upgrade (13 March 2024), after which L2 data fees fell sharply. Pre- and post-upgrade regimes differ, so tail statistics (especially VaR and ES at 99% and above) depend on a small number of events. Future work should replay post-upgrade data over multiple years.",
      "**Single-function benchmark.** The benchmark contract has no access control. A production registry restricted to authorized issuers adds at least one cold storage read (about 2,100 gas), which changes relative overheads.",
      "**Proportional cost scaling.** Coefficients of variation are nearly identical across configurations (60.37–60.38%), indicating that unit costs scale almost proportionally with gas units. A component-wise replay in which calldata size and execution gas are priced by separate series, as in Eq. (1), may produce different tails.",
      "**Reserve versus expense.** ES_{α} is the capital a sponsor must be prepared to commit per transaction, not the expected outlay. The 95% risk-adjusted break-even therefore compares a provisioning level against a fixed expense; a stricter treatment would price the cost of carrying the reserve.",
      "**Asymmetric TCO.** Table V includes an audit and operations staffing for Model C, but Model B's own fixed costs (paymaster signing service, bundler and RPC subscriptions, contract audit, monitoring) are excluded, which biases the break-even upward. With a Model B fixed cost *F*_{B}, the break-even becomes *N*^{*} = (TCO_{perm} − *F*_{B}) / *c*; for *F*_{B} = RM 25,000 and *c* = RM 0.1229, *N*^{*} falls from 994,304 to 790,887. One-time costs for Model C (set-up, migration, disaster recovery, governance) are likewise excluded.",
      "**Trust model.** A permissioned ledger controlled by one agency does not offer the public verifiability of a public L2 unless its state is periodically anchored on a public chain. Such a hybrid design is outside the cost comparison.",
      "**Regulatory scope.** The paper does not provide a legal analysis of whether agencies may hold ETH deposits; the statements in Section I should be confirmed with the Ministry of Finance for any specific deployment.",
    ],
  },

  // ------------------------------------------------------------------ VIII
  { t: "h1", text: "VIII. Conclusion" },
  {
    t: "p",
    indent: true,
    text: "We compared three payment models for a Malaysian public-sector blockchain service using testnet gas profiling and a 2024 replay of L2 fee and ETH/MYR data. First, a standard ERC-4337 paymaster uses 117,860 gas (+155.0% over direct execution) at an average RM 0.1229 per transaction; a Yul-optimized paymaster with ten-operation bundling lowers this to RM 0.0742 (+53.9% gas overhead). Second, 78.4% of cost variance stems from on-chain fees and 21.6% from ETH/MYR and covariance; fixed-price sponsorship requires provisions of +191.4% (RM 0.3581) and +345.9% (RM 0.5480) at the 95% and 99% instantaneous levels, or +47.3% over a 30-day replenishment cycle. Third, a RM 122,200-per-year gasless Besu network is cheaper than a public paymaster above 994,304 transactions per year at mean prices, 341,245 at 95% risk-adjusted prices, and 1,646,900 against the optimized bundled configuration. These conclusions hold under the cost model and limitations stated in Section VII.",
  },

  // ------------------------------------------------------------------ declarations
  { t: "h3", text: "Data and Code Availability" },
  {
    t: "callout",
    tone: "warn",
    text: "**To be completed by the author before submission:** repository URL/DOI containing (i) the contract and paymaster source, (ii) per-transaction gas receipts and transaction hashes for the 1,000 runs per configuration, (iii) the hourly fee and ETH/MYR series with data-source licences, and (iv) the replay and bootstrap code.",
  },
  { t: "h3", text: "Declarations" },
  {
    t: "p",
    text: "Funding: [to be completed]. Competing interests: [to be completed]. Author ORCID: 0009-0007-9023-5370 (https://orcid.org/0009-0007-9023-5370). Affiliation: [to be completed].",
    size: 8.2,
  },

  // ------------------------------------------------------------------ refs
  { t: "h1", text: "References" },
  {
    t: "refs",
    items: [
      "T. Roughgarden, “Transaction fee mechanism design for the Ethereum blockchain: An economic analysis of EIP-1559,” arXiv:2012.00854, 2020.",
      "V. Buterin, E. Conner, R. Dudley, M. Slipper, I. Norden, and A. Bakhta, “EIP-1559: Fee market change for ETH 1.0 chain,” Ethereum Improvement Proposals, no. 1559, 2019. [Online]. Available: https://eips.ethereum.org/EIPS/eip-1559",
      "V. Buterin, D. Feist, D. Loerakker, G. Kadianakis, M. Garnett, M. Taiwo, and A. Dietrichs, “EIP-4844: Shard blob transactions,” Ethereum Improvement Proposals, no. 4844, 2022. [Online]. Available: https://eips.ethereum.org/EIPS/eip-4844",
      "V. Buterin, Y. Weiss, D. Tirosh, S. Nacson, A. Forshtat, K. Gazso, and T. Hess, “ERC-4337: Account abstraction using alt mempool,” Ethereum Improvement Proposals, no. 4337, 2021. [Online]. Available: https://eips.ethereum.org/EIPS/eip-4337",
      "H. Su, M. Liu, J. Xu, X. Jia, and X. Wang, “GasLiteAA: Optimizing ERC-4337 for efficient and secure gas sponsorship,” arXiv:2604.10160, Apr. 2026.",
      "H. Jiao and N. Udomlertsakul, “SuperPaymaster: Eliminating centralized signer authority via asset-oriented abstraction to reconcile usability and decentralization in account abstraction,” arXiv:2605.05774, May 2026.",
      "L. Gudgeon, P. Moreno-Sanchez, S. Roos, P. McCorry, and A. Gervais, “SoK: Layer-two blockchain protocols,” in *Financial Cryptography and Data Security (FC 2020)*, LNCS 12059, Springer, 2020, pp. 201–226.",
      "Hyperledger Besu Documentation, “IBFT 2.0 consensus protocol,” Linux Foundation Decentralized Trust. [Online]. Available: https://besu.hyperledger.org",
      "Ministry of Science, Technology and Innovation (MOSTI), *National Blockchain Roadmap 2021–2025*, Government of Malaysia, Putrajaya, 2021.",
      "Government of Malaysia, *Financial Procedure Act 1957* (Act 61).",
      "Treasury Malaysia, *Arahan Perbendaharaan (Pindaan 2023)* [Treasury Instructions, 2023 amendment], Ministry of Finance, Putrajaya.",
    ],
  },
];
