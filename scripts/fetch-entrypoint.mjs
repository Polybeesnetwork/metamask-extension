// Vendors the canonical eth-infinitism ERC-4337 v0.7.0 EntryPoint sources into
// vendor/account-abstraction-v0.7.0/ so gas measurement is reproducible without
// network access at build time.
//
// The sources are GPL-3.0; see vendor/account-abstraction-v0.7.0/LICENSE.
//
// Run: node scripts/fetch-entrypoint.mjs
// (Only needed once; the vendored tree is committed.)

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, cpSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DEST = "vendor/account-abstraction-v0.7.0";
const TMP = "/tmp/aa-vendor";

if (existsSync(join(DEST, "contracts/core/EntryPoint.sol"))) {
  console.log("already vendored at " + DEST);
  process.exit(0);
}

rmSync(TMP, { recursive: true, force: true });
execSync(`git clone --depth 1 --branch v0.7.0 https://github.com/eth-infinitism/account-abstraction.git ${TMP}`, {
  stdio: "inherit",
});

mkdirSync(join(DEST, "contracts"), { recursive: true });
for (const sub of ["core", "interfaces", "utils"]) {
  cpSync(join(TMP, "contracts", sub), join(DEST, "contracts", sub), { recursive: true });
}
cpSync(join(TMP, "LICENSE"), join(DEST, "LICENSE"));

writeFileSync(
  join(DEST, "README.md"),
  `# ERC-4337 EntryPoint v0.7.0 (vendored)

Source: https://github.com/eth-infinitism/account-abstraction (tag v0.7.0)
Licence: GPL-3.0 (see LICENSE)

Vendored so that \`scripts/measure-4337.mjs\` can compile and execute the
canonical EntryPoint deterministically, with no network access during a build.
`,
);
console.log("vendored to " + DEST);
