---
name: gates-v2
description: Run composable gate check packs and policies in a repository or in GitHub Actions with sibylline-labs/gates-action v2, with no account or token. Use when adding launch-readiness or policy checks to pull requests.
metadata:
  kind: guide
---

# Gates v2

Check packs and `gates.yaml` policies run on your own runner with no account and no token.

```yaml
name: launch-readiness
on:
  pull_request:
permissions:
  contents: read
jobs:
  gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
        with:
          fetch-depth: 0
      - uses: sibylline-labs/gates-action@v2
        with:
          pack: launch-readiness@1
```

To drive checks from a repository policy, replace `pack` with `policy: gates.yaml`:

```yaml
schema: gates-policy@2
packs:
  - launch-readiness@1
rules:
  - id: release-readiness
    when:
      paths: ["src/**", "README.md", "package.json"]
    require:
      - launch-readiness@1
```

A failed check is a finding to fix, not a check to remove.

Source: `https://github.com/sibylline-labs/gates-action`.
