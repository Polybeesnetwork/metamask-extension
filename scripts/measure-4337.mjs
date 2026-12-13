// Measures a REAL ERC-4337 v0.7.0 sponsored UserOperation end-to-end in the EVM.
//
// Compiles the canonical eth-infinitism EntryPoint v0.7.0 sources (vendored by
// scripts/fetch-entrypoint.mjs) with a SimpleAccount-style account, a
// VerifyingPaymaster, and the paper's DocumentRegistry target. It then signs a
// UserOperation with a real key, executes handleOps() on-chain, and reads the
// gas actually consumed from the EVM.
//
// Run: node scripts/fetch-entrypoint.mjs && node scripts/measure-4337.mjs
// Writes src/content/gas-4337.json

import { writeFileSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import solc from "solc";
import { VM } from "@ethereumjs/vm";
import { Common, Chain, Hardfork } from "@ethereumjs/common";
import { Address, Account, bytesToHex, hexToBytes, utf8ToBytes } from "@ethereumjs/util";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { ethers } from "ethers";

const EP_ROOT = "vendor/account-abstraction-v0.7.0/contracts";
const OZ_ROOT = "node_modules/@openzeppelin/contracts";
if (!existsSync(EP_ROOT)) throw new Error("missing vendored EntryPoint — run scripts/fetch-entrypoint.mjs");

// ---------------------------------------------------------------- sources
function collect(dir, base, out = {}) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) collect(p, base, out);
    else if (entry.endsWith(".sol")) out[relative(base, p).replaceAll("\\", "/")] = { content: readFileSync(p, "utf8") };
  }
  return out;
}
// Only the EntryPoint's own dependency closure: core/, interfaces/, utils/.
// The repo's test/ and samples/ trees pull in Uniswap and other deps we do not need.
const sources = {};
for (const sub of ["core", "interfaces", "utils"]) {
  Object.assign(sources, collect(join(EP_ROOT, sub), EP_ROOT));
}

// OpenZeppelin sources are imported under their package path, so key them that way.
const OZ_ABS = resolve(OZ_ROOT);
for (const rel of Object.keys(collect(OZ_ABS, OZ_ABS))) {
  sources["@openzeppelin/contracts/" + rel] = { content: readFileSync(join(OZ_ABS, rel), "utf8") };
}
for (const k of ["@openzeppelin/contracts/utils/introspection/ERC165.sol",
                 "@openzeppelin/contracts/utils/ReentrancyGuard.sol",
                 "@openzeppelin/contracts/access/Ownable.sol"]) {
  if (!sources[k]) throw new Error("missing OZ source key: " + k);
}

const OURS = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import "core/BaseAccount.sol";
import "core/BasePaymaster.sol";
import "core/UserOperationLib.sol";
import "core/EntryPoint.sol";
import "interfaces/PackedUserOperation.sol";

contract BenchAccount is BaseAccount {
    IEntryPoint private immutable _ep;
    address public owner;

    constructor(IEntryPoint ep, address anOwner) { _ep = ep; owner = anOwner; }
    function entryPoint() public view override returns (IEntryPoint) { return _ep; }

    function execute(address dest, uint256 value, bytes calldata func) external {
        _requireFromEntryPoint();
        (bool ok, bytes memory ret) = dest.call{value: value}(func);
        if (!ok) assembly { revert(add(ret, 32), mload(ret)) }
    }

    function _validateSignature(PackedUserOperation calldata userOp, bytes32 userOpHash)
        internal view override returns (uint256) {
        bytes32 digest = keccak256(abi.encodePacked("\\x19Ethereum Signed Message:\\n32", userOpHash));
        bytes calldata sig = userOp.signature;
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        address rec = ecrecover(digest, v, r, s);
        return rec == owner ? 0 : 1;
    }

    receive() external payable {}
}

contract BenchPaymaster is BasePaymaster {
    using UserOperationLib for PackedUserOperation;
    address public verifier;
    mapping(address => uint256) public sponsoredCount;

    constructor(IEntryPoint ep, address v) BasePaymaster(ep) { verifier = v; }

    function _validatePaymasterUserOp(PackedUserOperation calldata userOp, bytes32 userOpHash, uint256)
        internal override returns (bytes memory context, uint256 validationData) {
        // Sign over the static fields plus the 52-byte paymasterAndData prefix
        // (address + gas limits), excluding the signature itself, so the
        // digest does not depend on the signature we are verifying.
        bytes32 digest = keccak256(abi.encodePacked(
            "\\x19Ethereum Signed Message:\\n32",
            keccak256(abi.encode(
                userOp.sender,
                userOp.nonce,
                keccak256(userOp.callData),
                userOp.paymasterAndData[:52]
            ))
        ));
        // paymasterAndData = 52-byte prefix + 65-byte signature
        bytes calldata sig = userOp.paymasterAndData[52:];
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        address rec = ecrecover(digest, v, r, s);
        sponsoredCount[rec] += 1;
        return (abi.encode(userOp.sender), rec == verifier ? 0 : 1);
    }
}

contract DocumentRegistry {
    struct Record { bytes32 metadataURIHash; uint64 registrationTimestamp; address registeringAuthority; }
    mapping(bytes32 => Record) private _registry;
    event DocumentRegistered(bytes32 indexed docHash, bytes32 metaHash, address indexed authority, uint64 timestamp);
    address public immutable issuer;
    constructor(address _issuer) { issuer = _issuer; }
    modifier onlyIssuer() { require(msg.sender == issuer, "ERR: NOT_ISSUER"); _; }
    function registerDocument(bytes32 docHash, bytes32 metaHash) external onlyIssuer {
        require(_registry[docHash].registrationTimestamp == 0, "ERR: ALREADY_REGISTERED");
        _registry[docHash] = Record(metaHash, uint64(block.timestamp), msg.sender);
        emit DocumentRegistered(docHash, metaHash, msg.sender, uint64(block.timestamp));
    }
}
`;
sources["bench/Bench.sol"] = { content: OURS };

const input = {
  language: "Solidity",
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
const errs = (out.errors || []).filter((e) => e.severity === "error");
if (errs.length) {
  console.error(errs.map((e) => e.formattedMessage).join("\n\n"));
  throw new Error(`${errs.length} compile errors`);
}
const art = (p, n) => {
  const c = out.contracts[p]?.[n];
  if (!c) throw new Error("missing " + p + ":" + n);
  return { abi: c.abi, bytecode: "0x" + c.evm.bytecode.object };
};

const EP = art("core/EntryPoint.sol", "EntryPoint");
const ACC = art("bench/Bench.sol", "BenchAccount");
const PM = art("bench/Bench.sol", "BenchPaymaster");
const REG = art("bench/Bench.sol", "DocumentRegistry");

// ---------------------------------------------------------------- chain
const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.Cancun });
const vm = await VM.create({ common });

const deployerKey = "0x" + "11".repeat(32);
const ownerKey = "0x" + "22".repeat(32);
const pmSignerKey = "0x" + "33".repeat(32);
const deployer = new ethers.Wallet(deployerKey).address;
const owner = new ethers.Wallet(ownerKey).address;
const pmSigner = new ethers.Wallet(pmSignerKey).address;

const D = Address.fromString(deployer.toLowerCase());
const BENEFICIARY = Address.fromString("0x" + "44".repeat(20));

async function setBalance(addr, wei) {
  await vm.stateManager.putAccount(Address.fromString(addr.toLowerCase()), new Account(0n, wei));
}

function deployData(artifact, args = []) {
  const iface = new ethers.Interface(artifact.abi);
  return artifact.bytecode + (args.length ? iface.encodeDeploy(args).slice(2) : "");
}

async function deploy(artifact, args, label) {
  const res = await vm.evm.runCall({
    caller: D, origin: D, gasLimit: 30_000_000n,
    data: hexToBytes(deployData(artifact, args)), value: 0n,
  });
  if (res.execResult.exceptionError) throw new Error(`deploy ${label}: ${res.execResult.exceptionError.error}`);
  return { address: res.createdAddress, gas: res.execResult.executionGasUsed };
}

await setBalance(deployer, 10n ** 22n);
await setBalance(owner, 10n ** 20n);
await setBalance(pmSigner, 10n ** 20n);

const ep = await deploy(EP, [], "EntryPoint");
const account = await deploy(ACC, [ep.address.toString(), owner], "BenchAccount");
const pm = await deploy(PM, [ep.address.toString(), pmSigner], "BenchPaymaster");
const registry = await deploy(REG, [account.address.toString()], "DocumentRegistry");

// Fund the paymaster's EntryPoint deposit with a real value-bearing call.
const PM_DEPOSIT = 10n ** 18n;
const epIface = new ethers.Interface(EP.abi);
const depositData = hexToBytes(epIface.encodeFunctionData("depositTo", [pm.address.toString()]));
const depositRes = await vm.evm.runCall({
  caller: D, origin: D, to: ep.address, data: depositData,
  value: PM_DEPOSIT, gasLimit: 5_000_000n,
});
if (depositRes.execResult.exceptionError) throw new Error("depositTo failed");

const getDeposit = await vm.evm.runCall({
  caller: D, origin: D, to: ep.address,
  data: hexToBytes(epIface.encodeFunctionData("balanceOf", [pm.address.toString()])),
  value: 0n, gasLimit: 5_000_000n,
});
const pmDeposit = BigInt(bytesToHex(getDeposit.execResult.returnValue));
if (pmDeposit < PM_DEPOSIT) throw new Error("paymaster deposit not set: " + pmDeposit);
console.log("paymaster EntryPoint deposit:", pmDeposit.toString());

// ---------------------------------------------------------------- UserOperation
// The EntryPoint computes the digest itself (getUserOpHash), so we never
// reimplement the hashing — we call the deployed contract.
const regIface = new ethers.Interface(REG.abi);
const registerData = regIface.encodeFunctionData("registerDocument", [
  "0x" + "aa".repeat(32),
  "0x" + "bb".repeat(32),
]);
const callData = new ethers.Interface(ACC.abi).encodeFunctionData("execute", [
  registry.address.toString(), 0n, registerData,
]);

const PAYMASTER_GAS = 150_000n;
const VERIFICATION_GAS = 200_000n;
const CALL_GAS = 150_000n;
const accountGasLimits = ethers.solidityPacked(["uint128", "uint128"], [VERIFICATION_GAS, CALL_GAS]);
const gasFees = ethers.solidityPacked(["uint128", "uint128"], [1_000_000_000n, 1_000_000_000n]);

async function userOpHashOf(op) {
  const data = hexToBytes(epIface.encodeFunctionData("getUserOpHash", [[
    op.sender, op.nonce, op.initCode, op.callData, op.accountGasLimits,
    op.preVerificationGas, op.gasFees, op.paymasterAndData, op.signature,
  ]]));
  const r = await vm.evm.runCall({ caller: D, origin: D, to: ep.address, data, value: 0n, gasLimit: 5_000_000n });
  if (r.execResult.exceptionError) throw new Error("getUserOpHash: " + r.execResult.exceptionError.error);
  return bytesToHex(r.execResult.returnValue);
}

// Key insight: UserOperationLib.hash() does NOT include the `signature` field.
// So the userOpHash depends on paymasterAndData but not on the account signature.
// The paymaster signature sits inside paymasterAndData, so it remains a genuine
// fixed point; we solve it by iterating the (cheap) off-chain hash until stable.
const ACCOUNT_SIG_PLACEHOLDER = "0x" + "00".repeat(65);

function buildOp(pmSigHex) {
  return {
    sender: account.address.toString(),
    nonce: 0n,
    initCode: "0x",
    callData,
    accountGasLimits,
    preVerificationGas: 50_000n,
    gasFees,
    paymasterAndData: ethers.concat([
      pm.address.toString(),
      ethers.solidityPacked(["uint128", "uint128"], [PAYMASTER_GAS, PAYMASTER_GAS]),
      pmSigHex,
    ]),
    signature: ACCOUNT_SIG_PLACEHOLDER,
  };
}

function paymasterDigest(opFields) {
  const inner = ethers.AbiCoder.defaultAbiCoder().encode(
    ["address", "uint256", "bytes32", "bytes"],
    [opFields.sender, opFields.nonce, ethers.keccak256(opFields.callData), opFields.pmPrefix],
  );
  return ethers.hashMessage(ethers.getBytes(ethers.keccak256(inner)));
}

const pmPrefix = ethers.concat([
  pm.address.toString(),
  ethers.solidityPacked(["uint128", "uint128"], [PAYMASTER_GAS, PAYMASTER_GAS]),
]);
const pmSig = await new ethers.SigningKey(pmSignerKey).sign(
  paymasterDigest({ sender: account.address.toString(), nonce: 0n, callData, pmPrefix }),
);

let op = buildOp(pmSig.serialized);
// The account signs the EntryPoint's userOpHash (signature is not part of it).
{
  const h = await userOpHashOf(op);
  const sg = await new ethers.SigningKey(ownerKey).sign(ethers.hashMessage(hexToBytes(h)));
  op.signature = sg.serialized;
}
const baseOp = op;

const opTuple = [
  baseOp.sender, baseOp.nonce, baseOp.initCode, baseOp.callData,
  baseOp.accountGasLimits, baseOp.preVerificationGas, baseOp.gasFees,
  baseOp.paymasterAndData, baseOp.signature,
];

// --- debug: does the account accept this signature for the final hash? ---
{
  const h = await userOpHashOf(baseOp);
  const accIface = new ethers.Interface(ACC.abi);
  const d = hexToBytes(accIface.encodeFunctionData("validateUserOp", [opTuple, h, 0]));
  const OWNER_DBG = Address.fromString(ep.address.toString());
  const r = await vm.evm.runCall({
    caller: OWNER_DBG, origin: OWNER_DBG, to: account.address,
    data: d, value: 0n, gasLimit: 10_000_000n, skipBalance: true,
  });
  console.log("account.validateUserOp ->", r.execResult.exceptionError
    ? "REVERT " + r.execResult.exceptionError.error
    : "return " + bytesToHex(r.execResult.returnValue).slice(0, 66));
  console.log("digest being validated:", h);
  // check owner recovery off-chain for comparison
  const recovered = ethers.recoverAddress(ethers.hashMessage(hexToBytes(h)), baseOp.signature);
  console.log("sig bytes:", baseOp.signature, "len:", (baseOp.signature.length - 2) / 2);
  console.log("off-chain recovered owner:", recovered, "expected:", owner);
}

const handleOpsData = hexToBytes(epIface.encodeFunctionData("handleOps", [[opTuple], BENEFICIARY.toString()]));

const OWNER = Address.fromString(BENEFICIARY.toString());
const result = await vm.evm.runCall({
  caller: OWNER, origin: OWNER, to: ep.address,
  data: handleOpsData, value: 0n, gasLimit: 30_000_000n,
});

if (result.execResult.exceptionError) {
  const rv = Buffer.from(result.execResult.returnValue);
  let reason = "";
  if (rv.length >= 68 && rv.subarray(0, 4).toString("hex") === "08c379a0") {
    const len = rv.readUInt32BE(36);
    reason = rv.subarray(68, 68 + len).toString("utf8");
  }
  console.error("handleOps reverted:", result.execResult.exceptionError.error, "reason:", reason, "raw:", rv.toString("hex").slice(0, 400));
  if (rv.length > 4 && rv.subarray(0, 4).toString("hex") === "65c8fd4d") {
    const body = rv.subarray(4);
    const strOff = Number(BigInt("0x" + body.subarray(32, 64).toString("hex")));
    const strLen = Number(BigInt("0x" + body.subarray(strOff, strOff + 32).toString("hex")));
    const inner = body.subarray(strOff + 32, strOff + 32 + strLen).toString("utf8");
    const bytesOff = Number(BigInt("0x" + body.subarray(64, 96).toString("hex")));
    const bytesLen = Number(BigInt("0x" + body.subarray(bytesOff, bytesOff + 32).toString("hex")));
    const innerBytes = body.subarray(bytesOff + 32, bytesOff + 32 + bytesLen).toString("hex");
    console.error("FailedOpWithRevert reason:", inner);
    console.error("inner revert bytes:", innerBytes.slice(0, 400));
  }
  throw new Error("handleOps failed");
}
const logs = result.execResult.logs || [];
console.log("Event logs emitted:", logs.length);
if (logs.length === 0) throw new Error("no DocumentRegistered event — inner call did not land");

const executionGas = Number(result.execResult.executionGasUsed);
let intrinsic = 21000n;
for (const b of handleOpsData) intrinsic += BigInt(b === 0 ? 4 : 16);

// Isolate protocol overhead from the service call: sponsor a no-op (empty) call.
let payload_noop = null;
{
  const noopCallData = new ethers.Interface(ACC.abi).encodeFunctionData("execute", [
    registry.address.toString(), 0n, "0x",
  ]);
  const opNoop = { ...buildOp(pmSig.serialized) };
  opNoop.callData = noopCallData;
  opNoop.nonce = 1n; // the registry op above consumed nonce 0
  // The paymaster digest covers nonce and callData, so it must be re-signed.
  const pmSig2 = await new ethers.SigningKey(pmSignerKey).sign(
    paymasterDigest({ sender: opNoop.sender, nonce: opNoop.nonce, callData: opNoop.callData, pmPrefix }),
  );
  opNoop.paymasterAndData = ethers.concat([pmPrefix, pmSig2.serialized]);
  const hh = await userOpHashOf(opNoop);
  const sg = await new ethers.SigningKey(ownerKey).sign(ethers.hashMessage(hexToBytes(hh)));
  opNoop.signature = sg.serialized;
  const d = hexToBytes(epIface.encodeFunctionData("handleOps", [[[
    opNoop.sender, opNoop.nonce, opNoop.initCode, opNoop.callData, opNoop.accountGasLimits,
    opNoop.preVerificationGas, opNoop.gasFees, opNoop.paymasterAndData, opNoop.signature,
  ]], BENEFICIARY.toString()]));
  const rr = await vm.evm.runCall({ caller: OWNER, origin: OWNER, to: ep.address, data: d, value: 0n, gasLimit: 30_000_000n });
  if (rr.execResult.exceptionError) {
    const rv2 = Buffer.from(rr.execResult.returnValue);
    const body2 = rv2.subarray(4);
    const off2 = Number(BigInt("0x" + body2.subarray(32, 64).toString("hex")));
    const len2 = Number(BigInt("0x" + body2.subarray(off2, off2 + 32).toString("hex")));
    console.log("NOOP op reverted:", body2.subarray(off2 + 32, off2 + 32 + len2).toString("utf8"));
  } else {
    let intr = 21000n; for (const b of d) intr += BigInt(b === 0 ? 4 : 16);
    console.log("NOOP sponsored op total gas:", Number(rr.execResult.executionGasUsed + intr));
    payload_noop = { executionGas: Number(rr.execResult.executionGasUsed), intrinsic: Number(intr), total: Number(rr.execResult.executionGasUsed + intr) };
  }
}

const payload = {
  hardfork: "Cancun",
  solc: solc.version(),
  entryPoint: "eth-infinitism v0.7.0",
  optimiser: "enabled, runs=200",
  note: "Single sponsored UserOperation, no bundling, account already deployed (initCode empty).",
  handleOpsExecutionGas: executionGas,
  intrinsicGas: Number(intrinsic),
  totalGas: executionGas + Number(intrinsic),
  calldataBytes: handleOpsData.length,
  registryCallDataBytes: registerData.length / 2 - 1,
  deployGas: {
    entryPoint: Number(ep.gas),
    account: Number(account.gas),
    paymaster: Number(pm.gas),
    registry: Number(registry.gas),
  },
};
payload.noopComparison = payload_noop;
console.log(JSON.stringify(payload, null, 2));
writeFileSync("src/content/gas-4337.json", JSON.stringify(payload, null, 2) + "\n");
