/**
 * Static rules the lab models. Each takes a source snippet and returns a message when the vulnerable
 * shape is present. They are small text checks on purpose: the lab shows where a static pass lands, and
 * `checker.ts` is the one seam to repoint at the Pragma browser verifier.
 */
export type RuleId =
  | "sec-dynamic-host-credential"
  | "sec-deprecated-door-expired"
  | "sec-raw-sql-interpolation"
  | "sec-empty-secret-compare"
  | "sec-default-admin-inherited"
  | "sec-private-field-queryable"
  | "ci-unreviewed-tag-deploy"
  | "ci-unprotected-secret-workflow";

/** The day the lab treats as "today" when it judges a sunset date, so the verdict never drifts. */
export const RULES_AS_OF = "2026-12-01";

type Rule = (source: string) => string | undefined;

const names = (list: string): string[] => [...list.matchAll(/["']([^"']+)["']/g)].map((m) => m[1]!);

export const RULES: Record<RuleId, Rule> = {
  "sec-dynamic-host-credential": (s) =>
    /dynamicHost:\s*true/.test(s) && /serviceIdentity:\s*true/.test(s)
      ? "A door that dials a caller-supplied host also carries the service identity."
      : undefined,

  "sec-deprecated-door-expired": (s) => {
    const sunset = /deprecated:\s*\{[^}]*sunsetBefore:\s*["'](\d{4}-\d{2}-\d{2})["']/.exec(s)?.[1];
    return sunset !== undefined && sunset < RULES_AS_OF
      ? `A deprecated door is still served ${sunset}, past its sunset date.`
      : undefined;
  },

  "sec-raw-sql-interpolation": (s) =>
    /`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{[^}]+\}[^`]*`/i.test(s)
      ? "A value is interpolated into a SQL string instead of bound as a parameter."
      : undefined,

  "sec-empty-secret-compare": (s) => {
    const compares = /\b\w*(?:secret|token|signature|key)\w*\s*===\s*\w+|\w+\s*===\s*\w*(?:secret|token|signature|key)\w*/i.test(s);
    const guarded = /if\s*\(\s*!\s*\w*(?:secret|token|signature|key)\w*\s*\)|(?:secret|token|signature|key)\w*\.length\s*===\s*0/i.test(s);
    return compares && !guarded ? "A secret is compared for equality with no check that the expected value is non-empty." : undefined;
  },

  "sec-default-admin-inherited": (s) =>
    /admin:\s*true/.test(s) && !/guard:\s*\{/.test(s)
      ? "An admin door has no explicit domain-scoped guard, so it inherits the default."
      : undefined,

  "sec-private-field-queryable": (s) => {
    const priv = names(/privateFields:\s*\[([^\]]*)\]/.exec(s)?.[1] ?? "");
    const queryable = ["sortable", "filterable"].flatMap((key) =>
      names(new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`).exec(s)?.[1] ?? ""),
    );
    const leaked = priv.filter((f) => queryable.includes(f));
    return leaked.length > 0 ? `Private field ${leaked.join(", ")} can be sorted or filtered on.` : undefined;
  },

  "ci-unreviewed-tag-deploy": (s) =>
    /tags:/.test(s) && /deploy/i.test(s) && !/environment:/.test(s)
      ? "A pushed tag deploys with no protected environment and no required reviewer."
      : undefined,

  "ci-unprotected-secret-workflow": (s) =>
    /secrets\./.test(s) && /branches:\s*\[\s*["']\*\*["']\s*\]/.test(s)
      ? "A workflow on any branch can read repository secrets."
      : undefined,
};
