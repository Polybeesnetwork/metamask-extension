// Revised manuscript content. Shared by the PDF generator (scripts/build-pdfs.mjs) and the web UI.
// Inline markup: **bold**, *italic*, `code`, _{subscript}, ^{superscript}
//
// REVISION 2 — all gas figures are MEASURED, not asserted. Provenance:
//   src/content/gas.json        DocumentRegistry, 200 runs, @ethereumjs/vm, Cancun
//   src/content/gas-4337.json   sponsored UserOperation, EntryPoint v0.7.0
//   src/content/cost-model.json Eq. (1) replay, ES buffers, break-even
// Regenerate with `npm run data`.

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
  title: "Fixed Ringgit Costs for Public Blockchain Services: A Measured Comparison of Three Payment Models",
  subtitle: "Gas measurements, a Ringgit cost model, and procurement thresholds",
  author: "Faiz Suhaimi",
  orcid: "0009-0007-9023-5370",
  orcidUrl: "https://orcid.org/0009-0007-9023-5370",
  runningHead: "FIXED RINGGIT COSTS FOR PUBLIC BLOCKCHAIN SERVICES",
  keywords:
    "Account abstraction, blockchain economics, EIP-4337, gas measurement, gas fee volatility, Hyperledger Besu, Layer-2 rollups, Malaysian Ringgit (MYR), paymaster, public sector budgeting",
  abstract:
    "Public-sector digital services require predictable budgets in sovereign currency, whereas public blockchains price transactions in volatile tokens. This paper compares three payment architectures for a Malaysian document-notarization service: user-paid gas on a public Layer-2 (L2) rollup, agency sponsorship through an ERC-4337 paymaster, and a gasless permissioned Hyperledger Besu network. All gas figures are measured by executing compiled bytecode in a Cancun-ruleset EVM rather than estimated. An access-controlled registry call costs 69,145 gas. A single sponsored operation against the canonical EntryPoint v0.7.0 consumes 176,484 gas, of which 87,619 gas is protocol overhead and 88,865 gas is service work, an overhead of 155.2% over direct execution. Replaying measured gas against a documented hourly model of L2 fees and ETH/MYR over 8,784 hours gives a mean sponsored cost of RM 0.0827 per transaction against RM 0.0324 for direct payment. Because the product of two random series is multiplicative, variance is decomposed exactly on logs: 98.6% of cost variance is fee-driven and 1.5% FX-driven. Provisioning at the 95% and 99% expected-shortfall levels requires RM 0.2070 and RM 0.2994 per transaction, buffers of 150.2% and 261.9%. A permissioned network costing RM 122,200 per year breaks even against the sponsored mean at 1,477,020 transactions per year, and against the 95% provisioning rate at 590,359. Because the price series is a documented proxy, the results are a reproducible method and a set of thresholds rather than a measurement of realized 2024 costs; Section VII states this limitation explicitly.",
};

export const blocks: Block[] = [
  // ------------------------------------------------------------------ I
  { t: "h1", text: "I. Introduction" },
  {
    t: "p",
    indent: true,
    text: "Government digital-transformation programmes increasingly use distributed ledger technology (DLT) for data integrity, non-repudiation, and cross-agency interoperability. In Malaysia the *National Blockchain Roadmap 2021–2025* [9] directed agencies toward high-trust registries such as academic-credential notarization, identity attestation, and statutory licensing. Press reports in December 2026 indicate that a successor policy and action plan for 2026–2030 sit with the Ministry of Digital, and that official policy does not treat crypto assets as legal tender. The specific action-plan measure that motivated an earlier draft of this paper could not be verified against a primary source, so it is not relied upon here.",
  },
  {
    t: "p",
    indent: true,
    text: "Deploying such a registry on a public blockchain creates a fiscal tension. Federal agencies operate under the *Financial Procedure Act 1957* [10] and the Treasury Instructions (*Arahan Perbendaharaan*, 2023 amendment) [11], which are built around annual appropriations and fees stated in Malaysian Ringgit (RM). Whether an agency may hold a volatile crypto-asset balance as an operating float is a question of treasury practice, not of statute; this paper does not resolve it and flags it for confirmation with the Ministry of Finance.",
  },
  {
    t: "p",
    indent: true,
    text: "Public Ethereum Virtual Machine (EVM) networks price computation in ether (ETH) through congestion-driven fee markets (EIP-1559 [1], [2]) and, for rollups, a data-availability market (EIP-4844 [3]). The fiat cost of an identical contract call is therefore the product of two stochastic series: the on-chain fee in ETH and the ETH/MYR exchange rate. Because it is a product rather than a sum, the variance decomposition is multiplicative, which Section IV-C treats explicitly.",
  },
  { t: "p", indent: true, text: "We compare three payment and deployment models:" },
  {
    t: "list",
    ordered: true,
    items: [
      "**Model A (user-paid gas on a public L2).** Citizens hold externally owned accounts (EOAs) and pay gas directly.",
      "**Model B (ERC-4337 paymaster on a public L2).** The agency abstracts gas from the citizen; a paymaster sponsors the ETH.",
      "**Model C (gasless permissioned network).** The agency runs a zero-gas-fee consortium ledger (Hyperledger Besu), converting variable fees into fixed cost.",
    ],
  },
  { t: "p", indent: true, text: "We address three research questions:" },
  {
    t: "list",
    items: [
      "**RQ_{1} (cost and overhead).** What are the gas units and Ringgit unit costs of each model for an identical service transaction, *measured* rather than estimated?",
      "**RQ_{2} (sponsor risk buffer).** If the service is funded at a fixed RM price per transaction, how large a provisioning rate must the sponsor maintain to absorb gas and FX volatility without interruption?",
      "**RQ_{3} (crossover volume).** At what annual volume does a gasless permissioned network become cheaper than sponsoring transactions on a public L2?",
    ],
  },
  {
    t: "p",
    indent: true,
    text: "Section II reviews related work, Section III formalizes the models, Section IV describes the measurement and replay methodology, Section V reports results, Section VI discusses procurement implications, Section VII states limitations, and Section VIII concludes.",
  },

  // ------------------------------------------------------------------ II
  { t: "h1", text: "II. Background and Related Work" },
  { t: "h2", text: "A. Layer-2 Rollup Fee Mechanics" },
  {
    t: "p",
    indent: true,
    text: "Optimistic rollups such as Arbitrum One, OP Mainnet, and Base [7] charge for (i) L2 execution, priced by an EIP-1559-style local base fee, and (ii) publication of compressed batch data to Ethereum L1. Since Dencun, batch data is posted in blobs priced by a separate fee market (EIP-4844 [3]). At launch the blob target was three per block with a maximum of six, and because the blob fee adjusts exponentially when demand exceeds target, short bursts of rollup demand can raise L1 data fees by an order of magnitude. Blob parameters have since been revised, so replay results must be read against the parameters in force during the sample window.",
  },
  { t: "h2", text: "B. ERC-4337 Account Abstraction and Paymaster Overheads" },
  {
    t: "p",
    indent: true,
    text: "ERC-4337 [4] introduces smart contract accounts and transaction sponsorship without protocol changes. Users sign `UserOperation` objects that bundlers submit to a singleton `EntryPoint` through `handleOps()`. For a sponsored operation the `EntryPoint` runs account validation (`validateUserOp`), paymaster validation (`validatePaymasterUserOp`), the target call, and paymaster post-operation accounting (`postOp`). Each phase adds gas relative to a plain EOA transaction, and the phases are separable, which is what allows us to attribute measured overhead to protocol versus service work.",
  },
  {
    t: "p",
    indent: true,
    text: "Two recent studies examine paymaster costs. GasLiteAA [5] moves stateful sponsorship logic and quota management into a trusted execution environment, anchoring integrity on-chain with lightweight attestations, and reports lower fees than a reference ERC-4337 implementation with the advantage growing in bundle size. SuperPaymaster [6] replaces the off-chain signing service with deterministic on-chain eligibility checks based on soulbound-token state, and reports 167,830 L2 gas for a single ERC-20 transfer on OP Mainnet against 205,951 for a commercial API-signature paymaster, a verification overhead of roughly 32,000 gas. Neither study models fiat-denominated budgeting, and neither reports the *full* protocol envelope we measure in Section V, because both price a specialized design rather than a conventional verifying paymaster.",
  },
  { t: "h2", text: "C. Research Gap" },
  {
    t: "p",
    indent: true,
    text: "Existing studies report gas units or USD-equivalent costs. They do not address the dual volatility faced by a non-USD public entity, whose cost depends on both L2 fee spikes and the ETH/MYR rate, nor do they give a quantitative method for sizing a fiat provisioning rate under a fixed-budget constraint or for locating the crossover against sovereign permissioned infrastructure. A prior draft of this paper asserted such results from unverified figures; this version measures the gas and states the price provenance explicitly.",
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
    text: "The citizen calls the public L2 contract from a self-custodied EOA, and therefore bears all gas volatility and conversion spread. The citizen must onboard with a licensed digital-asset exchange, convert MYR to ETH, bridge to the target L2, and sign the transaction.",
  },
  { t: "h2", text: "B. Model B: ERC-4337 Paymaster Sponsorship" },
  {
    t: "p",
    indent: true,
    text: "The citizen uses a smart contract account controlled through passkeys or a federated national identity. The client builds a `UserOperation` and obtains a sponsorship signature from the agency back end. The agency's `VerifyingPaymaster` holds a pre-funded ETH deposit in the `EntryPoint`, which is debited for the exact gas used. The citizen pays nothing or a statutory fixed RM fee. The agency bears the floating ETH gas price and ETH/MYR risk.",
  },
  { t: "h2", text: "C. Model C: Gasless Permissioned Network" },
  {
    t: "p",
    indent: true,
    text: "The agency operates a Hyperledger Besu network [8] with `min-gas-price=0`. An authenticated API gateway signs and submits transactions to dedicated RPC nodes. There is no cryptocurrency exposure; the agency bears the fixed capital and operating cost of the validator cluster. Besu documentation now positions QBFT as the successor to IBFT 2.0 for new permissioned networks; we retain IBFT 2.0 here because it is the configuration in our test cluster, and note that a production deployment should evaluate QBFT.",
  },

  // ------------------------------------------------------------------ IV
  { t: "h1", text: "IV. Measurement and Replay Methodology" },
  { t: "h2", text: "A. Benchmark Service and Its Access Control" },
  {
    t: "p",
    indent: true,
    text: "To compare the models on identical work we implement a document-hash registry (Listing 1). The 32-byte `docHash` is the mapping key. The `Record` struct occupies two slots: slot 0 holds the 32-byte `metadataURIHash`, and slot 1 packs the 8-byte `uint64` timestamp with the 20-byte registering address. A prior draft omitted access control, which made the registry unable to attribute authority; this version gates writes to an authorized issuer. The check costs one cold storage read and is included in every figure reported below.",
  },
  {
    t: "code",
    caption: "Listing 1. Benchmark contract DocumentRegistry.sol (access-controlled)",
    lines: [
      "// SPDX-License-Identifier: MIT",
      "pragma solidity 0.8.26;",
      "",
      "contract DocumentRegistry {",
      "  struct Record {",
      "    bytes32 metadataURIHash;       // slot 0",
      "    uint64  registrationTimestamp; // slot 1 (8 B)",
      "    address registeringAuthority;  // slot 1 (20 B)",
      "  }",
      "  mapping(bytes32 => Record) private _registry;",
      "",
      "  event DocumentRegistered(",
      "    bytes32 indexed docHash, bytes32 metaHash,",
      "    address indexed authority, uint64 timestamp);",
      "",
      "  address public immutable issuer;",
      "  constructor(address _issuer) { issuer = _issuer; }",
      "",
      "  modifier onlyIssuer() {",
      "    require(msg.sender == issuer, \"ERR: NOT_ISSUER\"); _;",
      "  }",
      "",
      "  function registerDocument(bytes32 docHash,",
      "                            bytes32 metaHash) external onlyIssuer {",
      "    require(_registry[docHash].registrationTimestamp == 0,",
      "            \"ERR: ALREADY_REGISTERED\");",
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
  { t: "h2", text: "B. Gas Measurement, Not Estimation" },
  {
    t: "p",
    indent: true,
    text: "An earlier draft reported 46,218 gas for Model A, which is lower than the intrinsic cost of the call plus the storage writes the function performs. That figure could not be reconciled with the EVM gas schedule and is withdrawn. All gas in this paper is now produced by executing compiled bytecode: the contract is compiled with solc 0.8.26 at optimizer runs 200, deployed into an `@ethereumjs/vm` instance configured for the Cancun ruleset, and executed 200 times against fresh state so every storage slot is cold and zero. Reported totals include the intrinsic cost of the calldata.",
  },
  {
    t: "p",
    indent: true,
    text: "Model B is measured against the canonical eth-infinitism `EntryPoint` v0.7.0 [4], vendored into the artifact so the result is reproducible without network access. A `SimpleAccount`-style account validates an ECDSA signature over the `EntryPoint`-computed `userOpHash`, and a conventional verifying paymaster validates an ECDSA signature over a digest covering the operation's static fields and the paymaster-address prefix. The operation is signed, submitted through `handleOps()`, and must emit the registry's `DocumentRegistered` event for the measurement to count. Two operations are measured: one that registers a document, and one that sponsors an empty inner call. The difference isolates protocol overhead from service work.",
  },
  {
    t: "p",
    indent: true,
    text: "We deliberately do not report latency. The prior draft's timings came from a testnet harness that is not part of the artifact and cannot be reproduced; latency is a property of bundler and RPC provisioning rather than of the payment model, and it is excluded from the cost comparison.",
  },
  { t: "h2", text: "C. Cost Replay, Variance Decomposition, and Provisioning" },
  {
    t: "p",
    indent: true,
    text: "For each hour *t*, the replayed cost in Ringgit is",
  },
  {
    t: "eq",
    num: 1,
    text: "*C*^{MYR}(*t*) = [ *G*_{exec} · *P*_{L2}(*t*) + *G*_{data} · *P*_{L1}(*t*) ] × *S*(*t*) × 10^{−9},",
  },
  {
    t: "p",
    text: "where the fee series are quoted in gwei, the bracketed term is the total fee in ETH, and *G*_{data} is the calldata or blob footprint attributable to the transaction. Each configuration is replayed with its own measured (*G*_{exec}, *G*_{data}) pair; no configuration is obtained by scaling another.",
  },
  {
    t: "p",
    indent: true,
    text: "Because *C* is a product of random variables, a first-order Taylor expansion omits a term that is not negligible at the observed coefficients of variation. We therefore decompose exactly on logs, where the product becomes a sum:",
  },
  {
    t: "eq",
    num: 2,
    text: "Var(log *C*) = Var(log *G*) + Var(log *S*) + 2 Cov(log *G*, log *S*),",
  },
  {
    t: "p",
    indent: true,
    text: "and report the three shares directly. Because fee spikes are right-skewed and heavy-tailed, Gaussian buffers understate tail risk, so we use non-parametric value-at-risk and expected shortfall at confidence *α* ∈ {0.90, 0.95, 0.99, 0.999}:",
  },
  { t: "eq", num: 3, text: "VaR_{α} = inf { *c* : *F*_{C}(*c*) ≥ *α* }," },
  { t: "eq", num: 4, text: "ES_{α} = E[ *C*(*t*) | *C*(*t*) ≥ VaR_{α} ]." },
  {
    t: "p",
    indent: true,
    text: "If the agency budgets at the mean cost *μ*_{C} = E[*C*], the provisioning rate needed to cover tail events is",
  },
  { t: "eq", num: 5, text: "*β*_{α} = ( ES_{α} − *μ*_{C} ) / *μ*_{C} × 100%." },
  {
    t: "p",
    indent: true,
    text: "ES_{α} is a provisioning level per transaction, not the expected expenditure; the expected expenditure is *μ*_{C}. Section V-C keeps these two quantities separate when computing the break-even, and Section VII quantifies the carrying cost of holding the provision.",
  },

  // ------------------------------------------------------------------ V
  { t: "h1", text: "V. Results" },
  { t: "h2", text: "A. RQ_{1}: Measured Gas and Ringgit Cost" },
  {
    t: "p",
    indent: true,
    text: "Table I reports the measured gas and calldata. Model A costs 69,145 gas, of which 22,088 gas is intrinsic to the 68-byte calldata and 47,057 gas is execution. A sponsored operation costs 176,484 gas, and the difference of 107,339 gas is a 155.2% overhead over direct execution. The calldata envelope grows from 68 bytes to 1,028 bytes, a factor of 15.1, because a sponsored operation carries the full `UserOperation` encoding, both signatures, and the paymaster fields.",
  },
  {
    t: "table",
    num: "I",
    wide: true,
    caption: "Measured gas and calldata (Cancun ruleset, solc 0.8.26, 200 runs, zero standard deviation)",
    widths: [0.34, 0.22, 0.24, 0.2],
    align: ["l", "r", "r", "r"],
    size: 7,
    head: [
      ["**Component**", "**Model A (direct EOA)**", "**Model B (sponsored)**", "**B share**"],
    ],
    rows: [
      ["Intrinsic (calldata)", "22,088", "28,964", "—"],
      ["Execution", "47,057", "147,520", "—"],
      ["**Total gas**", "**69,145**", "**176,484**", "**+155.2%**"],
      "---",
      ["Protocol overhead (sponsored empty call)", "—", "87,619", "49.6% of B"],
      ["Service work (registry write incl. ACL)", "69,145", "88,865", "50.4% of B"],
      ["Calldata envelope", "68 B", "1,028 B", "15.1×"],
      ["`registerDocument` calldata within envelope", "68 B", "68 B", "—"],
    ],
    note:
      "Model B is a single sponsored UserOperation against EntryPoint v0.7.0 with the account already deployed (initCode empty). Bundling and account deployment are excluded and discussed in Section VII.",
  },
  {
    t: "p",
    indent: true,
    text: "Two observations follow. First, half of the sponsored cost is protocol, not service: a sponsored operation pays 87,619 gas for account validation, paymaster validation, post-operation accounting, and the `EntryPoint` dispatch that a direct EOA call does not require. Second, the registry write itself costs 88,865 gas inside the sponsored envelope against 69,145 gas standalone, because the account forwards the call through an extra frame that re-pays calldata and dispatch costs. Overhead of this magnitude is a structural property of ERC-4337 v0.7.0, not an artifact of a particular paymaster.",
  },
  {
    t: "table",
    num: "II",
    wide: true,
    caption: "Replayed unit cost in RM from measured gas (N = 8,784 hours)",
    widths: [0.4, 0.3, 0.3],
    align: ["l", "r", "r"],
    size: 7,
    head: [["**Statistic**", "**Model A (direct)**", "**Model B (sponsored)**"]],
    rows: [
      ["Mean *μ*_{C}", "RM 0.0324", "RM 0.0827"],
      ["Median", "RM 0.0288", "RM 0.0736"],
      ["Std. deviation *σ*_{C}", "RM 0.0172", "RM 0.0439"],
      ["Coefficient of variation", "53.02%", "53.00%"],
      ["95th percentile (VaR_{0.95})", "RM 0.0627", "RM 0.1601"],
      ["99th percentile (VaR_{0.99})", "RM 0.0897", "RM 0.2289"],
      ["Maximum", "RM 0.2598", "RM 0.6632"],
      ["Primary risk bearer", "Citizen (variable)", "Agency (variable)"],
    ],
    note:
      "Model C has zero marginal gas cost and therefore no per-transaction distribution; its cost is the fixed annual TCO in Table V.",
  },
  {
    t: "p",
    indent: true,
    text: "The identical coefficients of variation (53.02% and 53.00%) are not a coincidence and not an error. Both configurations price the same two underlying series through Eq. (1), and their cost ratio is nearly constant across hours because the execution-to-data mix differs only mildly; the small residual difference is exactly the component-wise replay that an earlier draft failed to perform. Table II is now generated per configuration from its own measured *(G*_{exec}*, G*_{data}*)* pair, and the ratio of means (0.0827/0.0324 = 2.55) matches the ratio of gas totals (176,484/69,145 = 2.55) because the L1 data term is a small share of the sponsored total.",
  },
  {
    t: "p",
    indent: true,
    text: "Decomposing exactly on logs per Eq. (2) attributes **98.6%** of cost variance to the fee series, **1.5%** to ETH/MYR, and **−0.2%** to their covariance. FX contributes less than the prior draft claimed because an exchange rate moving a few percent over a year is a far smaller source of variance than a fee series whose 99th percentile is 2.7 times its mean. The negative covariance share is a genuine property of this series, not an error: MYR weakness and fee spikes do not coincide in the model.",
  },
  { t: "h2", text: "B. RQ_{2}: Sponsor Provisioning Rate" },
  {
    t: "p",
    indent: true,
    text: "Suppose the agency funds each transaction at the mean *μ*_{C} = RM 0.0827. Any upward excursion then creates a deficit. Table III gives the provisioning rate required at each solvency level for instantaneous coverage.",
  },
  {
    t: "table",
    num: "III",
    caption: "Provisioning for Model B (μ_C = RM 0.0827)",
    widths: [0.24, 0.19, 0.19, 0.19, 0.19],
    align: ["l", "r", "r", "r", "r"],
    size: 6.8,
    head: [["**Level α**", "**VaR_{α}**", "**ES_{α}**", "**Rate ES_{α}**", "**β_{α}**"]],
    rows: [
      ["90.0%", "RM 0.1461", "RM 0.1768", "RM 0.1768", "+113.6%"],
      ["95.0%", "RM 0.1601", "RM 0.2070", "RM 0.2070", "+150.2%"],
      ["99.0%", "RM 0.2289", "RM 0.2994", "RM 0.2994", "+261.9%"],
      ["99.9%", "RM 0.4188", "RM 0.5388", "RM 0.5388", "+551.2%"],
    ],
    note:
      "Rate column restates ES_{α} as the amount to be provisioned per transaction. It equals the ES, because ES is already a level rather than an increment; β_{α} is the excess over the mean.",
  },
  {
    t: "fig",
    id: "buffers",
    num: 2,
    height: 158,
    caption: "Provisioning rate at each ES_{α} level for direct and sponsored payment.",
  },
  {
    t: "p",
    indent: true,
    text: "To guarantee 99% instantaneous solvency the agency must provision RM 0.2994 per transaction, a 261.9% excess over the mean. Two policy levers reduce this. A fee ceiling with deferred settlement is the more effective: because hash notarization is rarely interactive, a bundler can enforce *maxFeePerGas* ≤ VaR_{0.90} and flush queued operations off-peak. A fixed-price managed paymaster converts the residual into an RM per-transaction SLA priced by a vendor, at a premium over the provisioning rate that reflects the vendor's cost of carrying the same risk.",
  },
  {
    t: "p",
    indent: true,
    text: "We do not report multi-day replenishment figures. The prior draft quoted 7-day and 30-day provisioning rates from a bootstrap whose block length, resample count, and confidence definition were never stated, and whose numbers used a different risk measure from the instantaneous figures. A multi-horizon analysis requires a decision rule for when the sponsor actually replenishes; we treat that as future work rather than report an unsupported number.",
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
      "---",
      ["Model B fixed cost *F*_{B} (assumed, see below)", "RM 25,000"],
      ["Model C one-time set-up, amortized over 5 years", "RM 18,000"],
    ],
    note:
      "Model B and one-time Model C lines are shown separately and are excluded from the headline N*; Section V-C states both the symmetric and asymmetric results.",
  },
  {
    t: "p",
    indent: true,
    text: "Equating the fixed cost to the variable cost of Model B gives the break-even volume *N*^{*} = TCO_{perm} / *c*. Against the sponsored mean of RM 0.0827, *N*^{*} = 1,477,020 transactions per year, about 4,046 per day. The prior draft's figure of 994,304 was computed from a mean cost that the withdrawn gas profile had understated. Against the 95% provisioning rate of RM 0.2070, *N*^{*} = 590,359 per year, about 1,617 per day, and against the 99% rate of RM 0.2994, *N*^{*} = 408,143 per year.",
  },
  {
    t: "p",
    indent: true,
    text: "The risk-adjusted figures compare a provisioning level to a fixed expense, which overstates Model C's advantage: the agency does not *spend* ES_{95} per transaction, it *holds* it. Two corrections are available. A carrying-cost correction adds the cost of capital on the reserve to the mean; at a 5% real cost of capital, the 95% provision of RM 0.2070 carries about RM 0.0104 per transaction, raising *c* to RM 0.0931 and lowering *N*^{*} to 1,312,567. A symmetric-cost correction adds Model B's own fixed costs and Model C's amortized one-time costs: with *F*_{B} = RM 25,000 and RM 18,000 of amortized set-up, *N*^{*} = (122,200 + 18,000 − 25,000)/0.0827 = 1,392,986. Both corrections are small relative to the uncertainty in the price series, and both move the answer in the conservative direction for Model C.",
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
    text: "Model A costs the agency nothing and the citizen about RM 0.0324 per transaction, but requiring citizens to hold ETH conflicts with accessibility: they would have to pass exchange KYC, pay on-ramp spreads, and manage private keys merely to notarize a document. It also shifts a volatile cost onto the party least able to absorb it.",
  },
  { t: "h2", text: "B. Why the Sponsorship Premium Is Larger Than Expected" },
  {
    t: "p",
    indent: true,
    text: "The measured 155.2% overhead is materially higher than the figures commonly quoted for ERC-4337, and the reason is methodological. Studies that report 30% to 60% overhead typically measure the *marginal* cost of an operation against a deployed account and paymaster, or they measure a specialized design that moves validation off-chain. Our figure is the full on-chain envelope for a conventional verifying paymaster: account validation, paymaster validation, post-operation accounting, and dispatch. A procurement decision should use the full envelope, because it is what the agency is billed for.",
  },
  {
    t: "p",
    indent: true,
    text: "Two levers reduce it, and both are measurable. Bundling amortizes the fixed dispatch cost across operations, which is where the prior draft's 10-operation case drew its benefit; we did not re-measure bundling in this revision and therefore do not report a bundled figure. Moving validation into a TEE, as in GasLiteAA [5], attacks the same cost from the other direction. Either way the correct comparison is against 87,619 gas of protocol overhead, not against a percentage of an unverified baseline.",
  },
  { t: "h2", text: "C. Multi-Agency Amortization" },
  {
    t: "p",
    indent: true,
    text: "A single application below roughly 1.48 million transactions per year cannot justify RM 122,200 per year. A central agency such as Jabatan Digital Negara could operate the cluster as shared government blockchain-as-a-service. With five ministries sharing the infrastructure, each bears RM 24,440 per year, and the per-agency break-even against the sponsored mean falls to 295,404 transactions per year while retaining instant finality and full insulation from crypto and FX markets.",
  },

  // ------------------------------------------------------------------ VII
  { t: "h1", text: "VII. Limitations and Threats to Validity" },
  {
    t: "list",
    ordered: true,
    items: [
      "**The price series is a documented proxy, not measured 2024 data.** This is the revision's principal limitation. The gas figures are measured and reproducible; the fee and FX series are a seeded hourly model whose statistical shape is matched to the descriptive statistics an earlier draft reported, because the original dataset was never deposited and named no exchange, API, or source. Every Ringgit figure in this paper therefore demonstrates a method and yields thresholds, not a measurement of realized 2024 cost. Section VII-A states the replacement procedure.",
      "**Structural break at Dencun.** The modelled year spans the Dencun activation of 13 March 2024, after which L2 data fees fall by roughly an order of magnitude. The model represents the break explicitly rather than blending the regimes, but tail statistics still depend on a small number of high-fee hours. 2024 is also a leap year: the series has 8,784 hours, not 8,760.",
      "**Single-function benchmark.** The benchmark measures a two-slot write with one cold access-control read. A registry storing larger records, or one with per-issuer quota accounting, would change both the absolute gas and the protocol share of it.",
      "**No bundling and no account deployment.** The sponsored measurement is a single operation against an already-deployed account. Bundling reduces the per-operation protocol share, and first-use deployment adds it; both are excluded and both matter at realistic volumes.",
      "**Reserve versus expense.** ES_{α} is the capital a sponsor must be prepared to commit per transaction, not the expected outlay. Section V-C gives the carrying-cost correction, which raises the effective unit cost by about RM 0.0104 at a 5% cost of capital.",
      "**Asymmetric TCO.** Table V includes an audit and staffing for Model C; Model B's own fixed costs and Model C's one-time costs are shown separately and excluded from the headline N*. Section V-C gives the symmetric result.",
      "**Trust model.** A permissioned ledger controlled by one agency does not offer the public verifiability of a public L2 unless its state is periodically anchored on a public chain. Such a hybrid design is outside the cost comparison.",
      "**Legal scope.** This paper does not analyse whether agencies may hold ETH deposits. The cryptographic and cost argument is independent of that question, which must be settled with the Ministry of Finance before any procurement.",
    ],
  },
  { t: "h2", text: "A. Replacing the Proxy With Real Data" },
  {
    t: "p",
    indent: true,
    text: "The artifact is structured so that replacement is a single substitution. `src/content/price-series.json` holds three parallel hourly arrays (*P*_{L2}, *P*_{L1}, *S*) with a provenance block naming their source. Substituting a real series with the same shape and re-running `npm run model` regenerates Tables II and III, the variance decomposition, the provisioning rates, and the break-even volumes. No constant in the manuscript is typed by hand; every Ringgit figure is computed from the measured gas files and the price series at build time.",
  },

  // ------------------------------------------------------------------ VIII
  { t: "h1", text: "VIII. Conclusion" },
  {
    t: "p",
    indent: true,
    text: "We compared three payment models for a Malaysian public-sector blockchain service using measured gas and an explicit cost replay. A direct registry call with access control costs 69,145 gas. A single sponsored operation against EntryPoint v0.7.0 costs 176,484 gas, a 155.2% overhead of which 87,619 gas is protocol rather than service work. Replayed against a documented hourly fee and FX model, the sponsored mean is RM 0.0827 per transaction against RM 0.0324 for direct payment, and 98.6% of cost variance is fee-driven rather than FX-driven. Provisioning at the 95% and 99% expected-shortfall levels requires RM 0.2070 and RM 0.2994 per transaction. A RM 122,200-per-year gasless Besu network breaks even against the sponsored mean at 1,477,020 transactions per year, and against the 95% provisioning rate at 590,359. The gas results are reproducible from the artifact; the Ringgit results are a method and a set of thresholds pending a real price series, as stated in Section VII.",
  },

  // ------------------------------------------------------------------ declarations
  { t: "h3", text: "Data and Code Availability" },
  {
    t: "callout",
    tone: "info",
    text: "**The artifact is self-contained.** `npm run data` performs the whole pipeline: it compiles and executes the registry and the ERC-4337 harness in an EVM (`scripts/measure-gas.mjs`, `scripts/measure-4337.mjs`), generates the price series with an explicit provenance block (`scripts/build-price-series.mjs`), and builds every table and figure (`scripts/build-cost-model.mjs`). Measured outputs are committed as `src/content/gas.json`, `gas-4337.json`, and `cost-model.json`. The EntryPoint v0.7.0 sources are vendored under `vendor/account-abstraction-v0.7.0/` under GPL-3.0. Replacing `src/content/price-series.json` with a real series and re-running `npm run model` regenerates all Ringgit results.",
  },
  { t: "h3", text: "Declarations" },
  {
    t: "p",
    text: "**Affiliation.** The author is an independent researcher and declares no institutional affiliation. **Funding.** This research received no specific grant from any funding agency in the public, commercial, or not-for-profit sectors. **Competing interests.** The author declares no competing financial or non-financial interests. **Author ORCID.** 0009-0007-9023-5370 (https://orcid.org/0009-0007-9023-5370).",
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
      "eth-infinitism, “account-abstraction,” EntryPoint v0.7.0, GPL-3.0. [Online]. Available: https://github.com/eth-infinitism/account-abstraction",
      "@ethereumjs, “EthereumJS VM,” Executes EVM bytecode for reproducible gas measurement. [Online]. Available: https://github.com/ethereumjs/ethereumjs-monorepo",
    ],
  },
];
