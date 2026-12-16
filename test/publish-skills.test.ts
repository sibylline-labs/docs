import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { buildRelease, MAX_BODY_BYTES, publish, PUBLIC_SKILLS } from "../scripts/publish-skills";

const roots: string[] = [];
afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));

const skillMd = (name: string, extra = "") => `---\nname: ${name}\ndescription: The ${name} skill.\n${extra}---\n\n# ${name}\n`;

function fixture(change: (root: string) => void = () => {}): string {
  const root = mkdtempSync(join(tmpdir(), "skills-"));
  roots.push(root);
  for (const name of PUBLIC_SKILLS) {
    mkdirSync(join(root, "skills", name), { recursive: true });
    writeFileSync(join(root, "skills", name, "SKILL.md"), skillMd(name));
  }
  change(root);
  return root;
}

const write = (root: string, path: string, text: string) => {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), text);
};

describe("publish-skills payload", () => {
  // admits: boundary-io: the server refuses a release whose declared frontmatter differs from the file it ships.
  test("every shipped skill declares exactly its SKILL.md frontmatter, bytes intact", () => {
    const { request, body } = buildRelease(process.cwd(), "v0.1.0");
    expect(request.skills.map((s) => s.frontmatter.name)).toEqual([...PUBLIC_SKILLS]);
    for (const skill of request.skills) {
      const doc = skill.files.find((f) => f.path === "SKILL.md")!;
      const source = readFileSync(`skills/${skill.frontmatter.name}/SKILL.md`);
      expect(Buffer.from(doc.bytes, "base64").equals(source)).toBe(true);
      expect(skill.frontmatter).toEqual(parse(source.toString().split("\n---")[0]!.slice(4)));
    }
    expect(Buffer.byteLength(body)).toBeLessThan(MAX_BODY_BYTES);
  });

  // admits: boundary-io: every skill folder under skills/ must be exported in PUBLIC_SKILLS so no newly authored skill is silently dropped from R2 public releases.
  test("PUBLIC_SKILLS includes every skill folder on disk", () => {
    const onDisk = readdirSync("skills", { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(onDisk).toEqual([...PUBLIC_SKILLS].sort());
  });

  // admits: algorithmic: unknown frontmatter keys and nested files must be sent, not dropped.
  test("sends every frontmatter key and nested file", () => {
    const root = fixture((r) => {
      write(r, "skills/docs/SKILL.md", skillMd("docs", "license: MIT\n"));
      write(r, "skills/docs/references/a.md", "a");
    });
    const docs = buildRelease(root, "v0.1.0").request.skills.find((s) => s.frontmatter.name === "docs")!;
    expect(docs.frontmatter["license"]).toBe("MIT");
    expect(docs.files.map((f) => f.path)).toEqual(["SKILL.md", "references/a.md"]);
  });

  // admits: boundary-io: a release is write-once, so an invalid one must fail here rather than be half-published.
  test.each([
    ["a name unlike its folder", "docs/SKILL.md", skillMd("other"), "name"],
    ["non-string metadata", "docs/SKILL.md", skillMd("docs", "metadata:\n  n: 1\n"), "metadata"],
    ["no frontmatter", "docs/SKILL.md", "# docs\n", "frontmatter"],
    ["a file over 1 MiB", "docs/big.md", "x".repeat(1024 * 1024 + 1), "1 MiB"],
    ["a body over 2 MiB", "docs/a.md", "x".repeat(1024 * 1024), "2 MiB"],
  ])("refuses %s", (_label, path, text, message) => {
    const root = fixture((r) => {
      write(r, `skills/${path}`, text);
      if (message === "2 MiB") write(r, "skills/docs/b.md", text);
    });
    expect(() => buildRelease(root, "v0.1.0")).toThrow(message);
  });

  // admits: boundary-io: a symlink would publish a file from outside the skill folder.
  test("refuses a symlink", () => {
    const root = fixture((r) => symlinkSync("/etc/hosts", join(r, "skills/docs/hosts")));
    expect(() => buildRelease(root, "v0.1.0")).toThrow("not a regular file");
  });

  // admits: algorithmic: the server accepts only vX.Y.Z releases.
  test("refuses a tag that is not a release", () => {
    expect(() => buildRelease(fixture(), "v1")).toThrow("release");
  });
});

describe("publish-skills send", () => {
  const env = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://runner.test/token?v=1", ACTIONS_ID_TOKEN_REQUEST_TOKEN: "req" };
  const stub = (status: number, calls: Array<{ url: string; init: RequestInit }>) => async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return url.startsWith("https://runner.test") ? Response.json({ value: "jwt" }) : Response.json({ code: "forbidden" }, { status });
  };

  // admits: integration: the OIDC token must carry the audience and go only to the publish host, without redirects.
  test("mints for olympus-skills and posts to the publish route", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    await publish("{}", env, stub(200, calls));
    expect(calls.map((c) => c.url)).toEqual([
      "https://runner.test/token?v=1&audience=olympus-skills",
      "https://api.sibylline.group/v1/skills/public/publish",
    ]);
    expect(calls[1]!.init.redirect).toBe("error");
    expect(new Headers(calls[1]!.init.headers).get("authorization")).toBe("Bearer jwt");
  });

  // admits: integration: a refused publish, or a run with no OIDC grant, must fail the job.
  test("fails on a refusal and without an OIDC grant", async () => {
    await expect(publish("{}", env, stub(403, []))).rejects.toThrow("403");
    await expect(publish("{}", {}, stub(200, []))).rejects.toThrow("id-token");
  });
});
