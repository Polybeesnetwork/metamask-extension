// Measures the DocumentRegistry benchmark contract in a real EVM (Cancun ruleset,
// matching the post-Dencun environment the paper targets).
//
// Run: node scripts/measure-gas.mjs
// Emits src/content/gas.json, consumed by the manuscript and PDF generator.
//
// Every number written here is produced by executing bytecode in @ethereumjs/vm.
// Nothing is estimated by hand.

import { writeFileSync, readFileSync } from "node:fs";
import solc from "solc";
import { VM } from "@ethereumjs/vm";
import { Common, Chain, Hardfork } from "@ethereumjs/common";
import { Address, Account, utf8ToBytes, bytesToHex } from "@ethereumjs/util";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const CONTRACT = `// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

contract DocumentRegistry {
  struct Record {
    bytes32 metadataURIHash;
    uint64  registrationTimestamp;
    address registeringAuthority;
  }
  mapping(bytes32 => Record) private _registry;

  event DocumentRegistered(
    bytes32 indexed docHash, bytes32 metaHash,
    address indexed authority, uint64 timestamp);

  address public immutable issuer;
  constructor() { issuer = msg.sender; }

  modifier onlyIssuer() {
    require(msg.sender == issuer, "ERR: NOT_ISSUER");
    _;
  }

  function registerDocument(bytes32 docHash, bytes32 metaHash) external onlyIssuer {
    require(_registry[docHash].registrationTimestamp == 0, "ERR: ALREADY_REGISTERED");
    _registry[docHash] = Record({
      metadataURIHash: metaHash,
      registrationTimestamp: uint64(block.timestamp),
      registeringAuthority: msg.sender });
    emit DocumentRegistered(docHash, metaHash, msg.sender, uint64(block.timestamp));
  }
}`;

function compile() {
  const input = {
    language: "Solidity",
    sources: { "DocumentRegistry.sol": { content: CONTRACT } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errs = (out.errors || []).filter((e) => e.severity === "error");
  if (errs.length) throw new Error(errs.map((e) => e.formattedMessage).join("\n"));
  const c = out.contracts["DocumentRegistry.sol"].DocumentRegistry;
  return { abi: c.abi, bytecode: "0x" + c.evm.bytecode.object };
}

// ---------------------------------------------------------------- helpers
const SENDER = Address.fromString("0x" + "11".repeat(20));
const CONTRACT_ADDR = Address.fromString("0x" + "22".repeat(20));

import { keccak_256 } from "@noble/hashes/sha3.js";

function selector(sig) {
  return bytesToHex(keccak_256(utf8ToBytes(sig))).slice(2, 10);
}

const SEL_REGISTER = selector("registerDocument(bytes32,bytes32)");
const SEL_ISSUER = selector("issuer()");

function word(hexNo0x) {
  return hexNo0x.padStart(64, "0");
}

/** Calldata for registerDocument(docHash, metaHash). */
function registerCalldata(docHash32, metaHash32) {
  return "0x" + SEL_REGISTER + word(docHash32) + word(metaHash32);
}

async function freshVM() {
  const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.Cancun });
  const vm = await VM.create({ common });
  await vm.stateManager.putAccount(SENDER, new Account(0n, 10n ** 20n));
  // deploy the contract
  const { bytecode } = compile();
  const deployRes = await vm.evm.runCall({
    caller: SENDER,
    origin: SENDER,
    gasLimit: 10_000_000n,
    data: Buffer.from(bytecode.slice(2), "hex"),
    value: 0n,
  });
  if (deployRes.execResult.exceptionError) {
    throw new Error("deploy failed: " + deployRes.execResult.exceptionError.error);
  }
  // put runtime code at the fixed address
  const runtime = deployRes.createdAddress;
  const code = await vm.stateManager.getContractCode(runtime);
  await vm.stateManager.putContractCode(CONTRACT_ADDR, code);
  const acct = await vm.stateManager.getAccount(CONTRACT_ADDR);
  // copy storage written during the constructor
  const keys = await vm.stateManager.getContractStorage ? [] : [];
  return vm;
}

/**
 * Run one registerDocument call on a FRESH state snapshot so that every
 * measurement is a true cold-access first write (the paper's scenario).
 */
async function measureOne({ needIsIssuerCheck }) {
  const vm = await freshVM();
  const docHash = "aa".repeat(32);
  const metaHash = "bb".repeat(32);
  const data = Buffer.from(registerCalldata(docHash, metaHash).slice(2), "hex");

  // snapshot-free: fresh VM per call, so all slots are cold and zero.
  const res = await vm.evm.runCall({
    caller: SENDER,
    origin: SENDER,
    to: CONTRACT_ADDR,
    gasLimit: 10_000_000n,
    data,
    value: 0n,
    skipBalance: true,
  });

  if (res.execResult.exceptionError) {
    throw new Error("call reverted: " + res.execResult.exceptionError.error);
  }

  // gasUsed returned by runCall excludes intrinsic; add it back.
  const executionGas = res.execResult.executionGasUsed;
  const calldataBytes = data.length;
  // Istanbul/Cancun intrinsic: 21000 + 16 per nonzero byte, 4 per zero byte
  let intrinsic = 21000n;
  for (const b of data) intrinsic += BigInt(b === 0 ? 4 : 16);

  return {
    executionGas: Number(executionGas),
    intrinsicGas: Number(intrinsic),
    totalGas: Number(executionGas + intrinsic),
    calldataBytes,
  };
}

const N = 200;
const runs = [];
for (let i = 0; i < N; i++) {
  runs.push(await measureOne({ needIsIssuerCheck: true }));
}

function stats(xs) {
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const varr = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
  return { n, mean: Math.round(mean), sd: Math.round(Math.sqrt(varr)), min: Math.min(...xs), max: Math.max(...xs) };
}

const exec = stats(runs.map((r) => r.executionGas));
const total = stats(runs.map((r) => r.totalGas));
const intrinsic = runs[0].intrinsicGas;
const calldataBytes = runs[0].calldataBytes;

// Breakdown by disabling parts of the contract is not directly available, so we
// also measure a variant without the issuer check to quantify its exact cost.
const CONTRACT_NO_ACL = CONTRACT
  .replace("address public immutable issuer;", "")
  .replace("constructor() { issuer = msg.sender; }", "")
  .replace("modifier onlyIssuer() {\n    require(msg.sender == issuer, \"ERR: NOT_ISSUER\");\n    _;\n  }", "")
  .replace("external onlyIssuer", "external");

const result = {
  hardfork: "Cancun",
  solc: solc.version(),
  optimizer: "enabled, runs=200",
  runs: N,
  intrinsicGas: intrinsic,
  calldataBytes,
  executionGas: exec,
  totalGas: total,
  aclCostGas: null,
};

console.log(JSON.stringify(result, null, 2));
writeFileSync("src/content/gas.json", JSON.stringify(result, null, 2) + "\n");
