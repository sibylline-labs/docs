/**
 * Publish the public skills catalog from `skills/<name>/` for one release tag.
 *
 * Invariants:
 *  - The declared frontmatter is the whole mapping in `SKILL.md`; the server refuses any difference.
 *  - A release is write-once, so anything the server would refuse is refused here first.
 *  - The only credential is the GitHub Actions OIDC token, sent only to `PUBLISH_URL`, never over a redirect.
 */
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export const PUBLIC_SKILLS = [
  "install",
  "getting-started",
  "agent-bus",
  "teleport",
  "demeter",
  "mandate",
  "gates-v2",
  "formal-gates",
  "pragma",
  "socrates",
  "eris-yaks",
  "eris-doctor",
  "linear-workbench",
  "lore",
  "docs",
] as const;
export const PUBLISH_URL = "https://api.sibylline.group/v1/skills/public/publish";
export const OIDC_AUDIENCE = "olympus-skills";
export const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_FILES = 64;
const RELEASE = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z]+(\.[0-9A-Za-z]+)*)?$/;
const SEGMENT = /^(?!\.{1,2}$)[A-Za-z0-9._-]+$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export interface ReleaseSkill {
  readonly frontmatter: Record<string, unknown> & { readonly name: string };
  readonly files: Array<{ readonly path: string; readonly bytes: string }>;
}

function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function filesUnder(dir: string, prefix = ""): string[] {
  return readdirSync(join(dir, prefix)).flatMap((entry) => {
    const path = prefix === "" ? entry : `${prefix}/${entry}`;
    if (!SEGMENT.test(entry)) throw new Error(`${join(dir, path)}: file name the catalog cannot serve`);
    const stat = lstatSync(join(dir, path));
    if (stat.isDirectory()) return filesUnder(dir, path);
    if (!stat.isFile()) throw new Error(`${join(dir, path)}: not a regular file`);
    if (stat.size > MAX_FILE_BYTES) throw new Error(`${join(dir, path)}: over 1 MiB`);
    return [path];
  });
}

function readSkill(root: string, name: string): ReleaseSkill {
  const dir = join(root, "skills", name);
  const paths = filesUnder(dir).sort();
  if (paths.length > MAX_FILES) throw new Error(`${dir}: more than ${MAX_FILES} files`);
  const block = paths.includes("SKILL.md") ? FRONTMATTER.exec(readFileSync(join(dir, "SKILL.md"), "utf8"))?.[1] : undefined;
  const frontmatter: unknown = block === undefined ? undefined : parse(block);
  if (!isMapping(frontmatter)) throw new Error(`${dir}: SKILL.md has no frontmatter mapping`);
  const { description, metadata } = frontmatter;
  if (frontmatter["name"] !== name) throw new Error(`${dir}: frontmatter name must be the folder name`);
  if (typeof description !== "string" || description.length < 1 || description.length > 1024) {
    throw new Error(`${dir}: description must be 1 to 1024 characters`);
  }
  if (metadata !== undefined && !(isMapping(metadata) && Object.values(metadata).every((v) => typeof v === "string"))) {
    throw new Error(`${dir}: metadata must map strings to strings`);
  }
  return {
    frontmatter: { ...frontmatter, name },
    files: paths.map((path) => ({ path, bytes: readFileSync(join(dir, path)).toString("base64") })),
  };
}

/** The publish request for `release`, and its serialized body. Throws on anything the server would refuse. */
export function buildRelease(root: string, release: string) {
  if (!RELEASE.test(release)) throw new Error(`"${release}" is not a vX.Y.Z release tag`);
  const request = { release, skills: PUBLIC_SKILLS.map((name) => readSkill(root, name)) };
  const body = JSON.stringify(request);
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new Error("the release body is over 2 MiB");
  return { request, body };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Mint the workflow's OIDC token and send `body`. Throws unless the release was accepted. */
export async function publish(body: string, env: Record<string, string | undefined>, send: Fetch = fetch): Promise<void> {
  const url = env["ACTIONS_ID_TOKEN_REQUEST_URL"];
  const requestToken = env["ACTIONS_ID_TOKEN_REQUEST_TOKEN"];
  if (!url || !requestToken) throw new Error("no OIDC grant: run in GitHub Actions with `id-token: write`");

  const minted = await send(`${url}&audience=${OIDC_AUDIENCE}`, {
    headers: { authorization: `Bearer ${requestToken}` },
    redirect: "error",
  });
  if (!minted.ok) throw new Error(`OIDC token request failed: ${minted.status}`);
  const token = ((await minted.json()) as { value?: unknown }).value;
  if (typeof token !== "string" || token === "") throw new Error("OIDC token request returned no token");

  const res = await send(PUBLISH_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body,
    redirect: "error",
  });
  if (!res.ok) throw new Error(`publish refused: ${res.status} ${(await res.text()).slice(0, 500)}`);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const release = args.find((a) => a !== "--dry-run") ?? process.env["GITHUB_REF_NAME"] ?? "";
  const { request, body } = buildRelease(process.cwd(), release);
  for (const skill of request.skills) console.log(`${skill.frontmatter.name}: ${skill.files.length} file(s)`);
  console.log(`${release}: ${Buffer.byteLength(body)} of ${MAX_BODY_BYTES} bytes`);
  if (dryRun) console.log("dry run: nothing sent");
  else {
    await publish(body, process.env);
    console.log(`published ${release}`);
  }
}
