# AI Usage

## The short version

ClyTrade is written almost entirely by AI. The maintainer directs the work, makes product decisions, reviews changes and runs tests — the code, styles, tests and documentation are AI-generated.

If AI-written software is a dealbreaker, this project is probably not for you, and that is fine.

## What that means in practice

- **Protected math.** Calculations live in pure, documented modules with table-driven tests, and `src/calculations/**` is not modified without explicit owner approval.
- **Verified changes.** Every change runs typecheck, lint, formatting, full web tests (including timezone and fixture-drift checks), build, dependency audits and the automated accessibility matrix; CI also runs Rust tests, Android JVM tests, Windows cargo check and native builds. Coverage floors are enforced in CI.
- **Human decisions.** Product direction, defaults, exceptions (glass look/contrast limits, zoom lock, opaque-only control borders, sample-data behavior) and documentation reasoning are decided by the maintainer.
- **AI makes mistakes.** Generated code can be confidently wrong, which is why the calculation layer stays small/pure/tested, reviews are required and the native/security gates run before release.

## Why be upfront

Trust requires transparency about software handling trading records and numbers. If you find an incorrect calculation, missing test or documentation claim that does not match the code, please open an issue.

## Notices

Bundled fonts (JetBrains Mono, Vazirmatn — SIL OFL 1.1) and dependency notices are listed in `THIRD_PARTY_NOTICES.md`, shipped with the app as `third-party-notices.txt` and linked from Settings → Data Controls and the repository README.
