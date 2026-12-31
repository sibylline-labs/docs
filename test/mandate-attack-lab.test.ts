import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { verifyOfflineProof } from "@sibylline-labs/mandate";
import { createSoftAuthenticator } from "@sibylline-labs/mandate/testing";
import * as forgeriesModule from "../src/lib/mandate-attack-lab/forgeries";
import * as labModule from "../src/lib/mandate-attack-lab/lab";
import { runScenario } from "../src/lib/mandate-attack-lab/run";
import { SCENARIOS } from "../src/lib/mandate-attack-lab/scenarios";
import * as signerModule from "../src/lib/mandate-attack-lab/signer";

const { createLab, signed, spend } = labModule;
const { FORGERIES } = forgeriesModule;
const pins = { rpId: "docs.example", origin: "https://docs.example" };
const REPO = join(import.meta.dir, "..");

describe("mandate attack lab", () => {
  // admits: integration: an attack the baseline survives, or a verifier that also refuses honest use, makes the page's claim empty.
  test.each(SCENARIOS.map((s) => [s.id, s.refusals] as const))("%s: the attack is refused and the honest path passes", async (id, refusals) => {
    const lab = await createLab(await signerModule.softwareSigner(pins));
    const attack = await runScenario(lab, id, true);
    expect(attack.baseline.exposedPence).toBeGreaterThan(0);
    expect(attack.mandate).toMatchObject({ verdict: "BLOCKED", exposedPence: 0 });
    expect([...new Set(attack.codes.filter((code) => code !== "ok"))]).toEqual([...refusals]);
    const honest = await runScenario(lab, id, false);
    expect(honest.baseline).toMatchObject({ verdict: "ACCEPTED", exposedPence: 0 });
    expect(honest.mandate.verdict).toBe("ACCEPTED");
    expect(honest.codes.every((code) => code === "ok")).toBe(true);
  });

  // admits: integration: a key the SDK refuses is not a blocked attack; without this the page turns green for the wrong reason.
  test.each(SCENARIOS.map((s) => s.id))("%s: a passkey without user verification stops the run", async (id) => {
    const authenticator = await createSoftAuthenticator(pins);
    const lab = await createLab({ kind: "passkey", pins, signRoot: (request) => authenticator.signRootProof(request, { flags: 0x01 }) });
    await expect(runScenario(lab, id, true)).rejects.toThrow("user_verification_required");
  });

  // admits: integration: constraint, depth, splice, amount, origin and DER breaks must stay closed on really signed proofs.
  test.each(FORGERIES.map((f) => [f.id, f] as const))("%s is refused with its exact code", async (_, forgery) => {
    const lab = await createLab(await signerModule.softwareSigner(pins));
    expect(await lab.verify(await lab.root())).toBe("ok");
    expect((await forgery.attempt(lab)).code).toBe(forgery.expected);
  });

  // admits: integration: the page forges from one root; these need a second user signature and an assertion really made elsewhere.
  test("refuses a link signed for another root, and a root signed on another origin or RP ID", async () => {
    const lab = await createLab(await signerModule.softwareSigner(pins));
    const [root, other] = [await lab.root(), await lab.root(spend(9_000))];
    const link = signed(await lab.narrow(other, lab.agent, { scopes: [spend(1_000)] })).links[0]!;
    expect(await lab.verify({ ...root, links: [link] })).toBe("chain_link_broken");

    const elsewhere = await createLab(await signerModule.softwareSigner({ ...pins, origin: "https://docs.example.evil.test" }));
    expect(await lab.verify(await elsewhere.root())).toBe("origin_mismatch");
    const otherSite = await createLab(await signerModule.softwareSigner({ ...pins, rpId: "evil.test" }));
    expect(await lab.verify(await otherSite.root())).toBe("rp_id_mismatch");
  });
});

describe("the browser bundle runs the published verifier", () => {
  const loaded = new Set<string>();
  let dir: string;
  let bundle: typeof forgeriesModule & typeof labModule & typeof signerModule;

  beforeAll(async () => {
    dir = mkdtempSync(join(REPO, "node_modules", ".attack-lab-"));
    const entry = join(dir, "entry.ts");
    const modules = ["mandate-attack-lab/client", "mandate-attack-lab/forgeries", "mandate-attack-lab/lab", "mandate-attack-lab/signer", "dst-seed-lab/suites"];
    await Bun.write(entry, modules.map((m) => `export * from ${JSON.stringify(join(REPO, "src/lib", m))};`).join("\n"));
    const result = await Bun.build({
      entrypoints: [entry],
      target: "browser",
      outdir: join(dir, "out"),
      plugins: [{ name: "record", setup: (build) => void build.onLoad({ filter: /.*/ }, ({ path }) => void loaded.add(relative(REPO, path).split(sep).join("/"))) }],
    });
    bundle = await import(result.outputs[0]!.path);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  // admits: boundary-io: a bundler can resolve a stub or a stale copy; the bundled lab's forged proofs must get the installed package's own verdicts.
  test("bundled verdicts equal the installed SDK's on every forged proof", async () => {
    const lab = await bundle.createLab(await bundle.softwareSigner(pins));
    const proofs = [];
    for (const forgery of bundle.FORGERIES) {
      const { code, proof } = await forgery.attempt(lab);
      expect(code).toBe(forgery.expected);
      if (proof === undefined) continue;
      const direct = await verifyOfflineProof(proof, lab.options);
      expect(direct.ok ? "ok" : direct.code).toBe(code);
      proofs.push(proof);
    }
    expect(proofs.length).toBeGreaterThanOrEqual(7);
  });

  // admits: boundary-io: reads the real module graph, because no type or import rule sees which file a bundler put behind a name.
  test("the graph holds the SDK's verifier, and local code only imports the passkey's public key", () => {
    expect([...loaded]).toContain("node_modules/@sibylline-labs/mandate/dist/core/offline/verify.js");
    expect([...loaded]).toContain("node_modules/@sibylline-labs/mandate-payments/dist/gate.js");
    const local = [...loaded].filter((path) => path.startsWith("src/"));
    for (const file of ["mandate-attack-lab/client.ts", "mandate-attack-lab/run.ts", "dst-seed-lab/ledger-store.ts"]) expect(local).toContain(`src/lib/${file}`);
    const calls = local.flatMap((path) => [...readFileSync(join(REPO, path), "utf8").matchAll(/subtle\s*\.\s*(\w+)/g)].map((m) => `${path}:${m[1]}`));
    expect(calls).toEqual(["src/lib/mandate-attack-lab/signer.ts:importKey"]);
  });
});
