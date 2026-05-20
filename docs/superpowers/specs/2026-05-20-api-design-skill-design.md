# API Design Skill — Design Spec

**Date:** 2026-05-20
**Status:** Draft (pending user approval)
**Owner:** Shane

## 1. Goal

Build a publishable Claude Code skill that unifies a company's RESTful HTTP/JSON API design. The skill activates whenever a user or AI agent is designing, reviewing, modifying, or debugging an HTTP/JSON API, and guides them toward consistent, well-formed designs. The skill is distributable to the public via GitHub clone, `npx` install, and Claude Code plugin formats.

## 2. Audience & Scope

**Primary users:** Company engineers (internal).
**Secondary users:** Public developers who install it from GitHub/npm.

**In scope:**
- RESTful HTTP/JSON API design (resources, methods, naming, errors, partial updates, long-running operations, rerunnable jobs).
- Multi-language examples (raw HTTP, Node.js, Python).
- Triggering during AI-agent-assisted coding (new endpoints, code reviews, debugging).
- OpenAPI/Swagger spec generation and validation.

**Out of scope:**
- gRPC, GraphQL, WebSocket, SSE-specific patterns.
- Authentication/authorization implementation details (covered only at the contract surface).
- Specific company-internal naming, service names, or domain logic (kept generic so the skill is publishable).
- Topics not in the source book's first 11 chapters (e.g., pagination, filtering, versioning) — may be added in a v2.

## 3. Content Sourcing Strategy (IP-safe)

The source book that inspired this work is copyrighted. The skill must NOT contain any direct copy, near-paraphrase, or extended translation of book passages. We use the book ONLY as a topic-and-ordering reference.

**Authoritative sources for the actual content (all publicly available):**

| Topic | Source |
|---|---|
| HTTP method semantics (GET/POST/PUT/PATCH/DELETE) | RFC 7231, RFC 5789, RFC 9110 |
| HTTP status codes | RFC 7231, RFC 6585 |
| URI design | RFC 3986 |
| Resource naming, hierarchy, standard methods | Google AIP-121 / 122 / 131–135 / 140 / 141 |
| Partial updates, field masks | Google AIP-134 / 161 |
| Custom methods | Google AIP-136 |
| Long-running operations | Google AIP-151 |
| Rerunnable/scheduled jobs | Google AIP-152 |
| Error format | RFC 7807 (Problem Details), Google AIP-193 |
| General REST principles | Microsoft REST API Guidelines, Zalando RESTful API Guidelines (both publicly licensed) |

**Authoring rules for all reference docs:**
1. Write every explanation in our own words.
2. Cite the public source at the bottom of each reference file.
3. Use a single fictional running example (a "blog API" with posts, comments, authors) — not any example pulled from the source book or company codebase.
4. Do not include the source book in any citation or footnote.

## 4. Folder & File Layout

```
API-design/
├── README.md
├── LICENSE                         # MIT (decide at publish time)
├── package.json                    # for `npx @<scope>/api-design-skill`
├── bin/
│   └── install.js                  # npx-driven installer (copies skill to ~/.claude/skills/)
├── .claude-plugin/
│   └── plugin.json                 # Claude Code plugin manifest
├── SKILL.md                        # main entry — frontmatter + core principles + lookup table
├── references/
│   ├── 01-naming.md
│   ├── 02-resource-hierarchy.md
│   ├── 03-data-types-and-defaults.md
│   ├── 04-resource-identification.md
│   ├── 05-standard-methods.md
│   ├── 06-partial-updates-and-retrievals.md
│   ├── 07-custom-methods.md
│   ├── 08-long-running-operations.md
│   └── 09-rerunnable-jobs.md
├── examples/
│   ├── http/blog-api.http
│   ├── nodejs/express-blog-api/
│   └── python/fastapi-blog-api/
├── checklists/
│   ├── new-endpoint.md
│   └── api-review.md
├── scripts/
│   ├── validate-openapi.py
│   └── lint-routes.js
└── docs/superpowers/specs/
    └── 2026-05-20-api-design-skill-design.md   # this file
```

## 5. SKILL.md — Main Entry

**Frontmatter:**
```yaml
---
name: api-design
description: |
  Use this skill whenever the user or AI agent is designing, reviewing, modifying,
  or debugging RESTful HTTP/JSON APIs. Triggers include: creating new endpoints,
  modifying existing route handlers (Express, FastAPI, Flask, NestJS, Spring, etc.),
  writing or editing OpenAPI/Swagger specs, reviewing PRs that touch API surfaces,
  debugging HTTP request/response issues, naming resources or fields, choosing HTTP
  methods or status codes, designing pagination/filtering/long-running operations.
  Also use when filenames suggest API code: routes/, controllers/, api/, handlers/,
  endpoints/, *.openapi.yaml, *.swagger.json.
---
```

**Body sections (~300–400 lines total):**

1. **Core Principles (5 rules)** — short, memorable, always-applicable. (Example: "Model URLs around resources, not actions"; "Idempotence is a contract — declare and enforce it"; "Errors are an API surface — design them.")
2. **When to read which reference** — lookup table mapping situation → reference file.
3. **Quick-check Checklist (10 items)** — a one-pass review checklist for any endpoint.
4. **Common Anti-patterns** — short list of "do not do this" with a one-line fix.
5. **How AI agents should use this skill** — explicit instructions for when an AI is modifying code: read the relevant reference, propose changes, flag deviations to the user.

## 6. references/ — Topic Deep Dives

Each reference file follows the same template, 150–300 lines:

```
# Title

## Rule(s)
- One or more crisp imperative rules.

## Why
- Reasoning, trade-offs.

## Examples
### HTTP
### Node.js (Express)
### Python (FastAPI)

## Anti-patterns
- ❌ ... → ✅ ...

## Edge cases
- ... 

## Sources
- (public RFCs / Google AIPs / Microsoft / Zalando guidelines)
```

The 9 reference files map 1:1 to the patterns the source book introduces in chapters 3–11, but the content is independently authored from the public sources listed in §3.

## 7. examples/ — Unified Blog API

A single fictional domain (posts, comments, authors) used across every reference file. Reduces cognitive load: a reader who learns the example once recognizes it everywhere.

- `examples/http/blog-api.http` — runnable with the REST Client VS Code extension; covers create/read/update/delete, partial update, custom method, long-running export.
- `examples/nodejs/express-blog-api/` — minimal Express app, no DB (in-memory), shows the same endpoints.
- `examples/python/fastapi-blog-api/` — minimal FastAPI app, parallel structure.

## 8. checklists/

- `new-endpoint.md` — a paste-into-PR-description checklist for engineers proposing a new endpoint.
- `api-review.md` — a checklist for reviewers: things to verify before approving an API PR.

## 9. scripts/

- `scripts/validate-openapi.py` — reads an OpenAPI YAML/JSON and reports violations (resource naming, HTTP method semantics, error schema conformance, custom-method format). Uses PyYAML + jsonschema. No external network calls.
- `scripts/lint-routes.js` — best-effort linter for Express-style route definitions, flags non-compliant paths.

Both scripts have a `--help` and exit non-zero on violations so they can be wired into CI.

## 10. Distribution — Three Install Paths

### 10.1 GitHub clone (simplest)
README explains:
```bash
git clone https://github.com/<owner>/api-design-skill ~/.claude/skills/api-design
```

### 10.2 npx installer
`package.json` declares `bin: { "api-design-skill": "./bin/install.js" }`.
```bash
npx @<scope>/api-design-skill
```
`bin/install.js` copies skill files into `~/.claude/skills/api-design/` (with overwrite confirmation) and prints next steps.

### 10.3 Claude Code plugin
`.claude-plugin/plugin.json` declares the skill so users can install via Claude Code's plugin mechanism. Published either to a marketplace (if available at publish time) or installable from the same git URL.

## 11. Triggering Behaviour for AI Agents

The skill is explicit (in SKILL.md §5) about what an AI agent should do when activated mid-coding:

1. **Detect** — if the user is editing files matching API-code heuristics OR is discussing endpoint design.
2. **Consult** — read the relevant `references/<topic>.md` BEFORE proposing changes.
3. **Propose** — when proposing new code or edits, justify each design choice against a rule from the skill.
4. **Flag** — when existing code violates a rule, surface it as a note to the user with a one-line recommendation. Do NOT silently rewrite.
5. **Offer fix** — if the user confirms, apply the fix according to the relevant reference.

## 12. Success Criteria

- **For internal users:** When an engineer opens Claude Code in a service repo and starts editing a route file, the skill activates without explicit invocation and provides actionable, consistent guidance.
- **For public users:** A fresh install via any of the three paths works end-to-end with no further setup.
- **For copyright safety:** A diff against the source book turns up no copied passages; all reference docs cite only public sources.
- **For maintainability:** Adding a new pattern is a single new file under `references/` plus one row in the SKILL.md lookup table.

## 13. Non-goals (explicit)

- Not a code generator. The skill provides guidance and templates; it does not scaffold whole services.
- Not a runtime gateway or proxy. The validation script is a static linter, not middleware.
- Not a translation of the source book.

## 14. Resolved decisions and deferred questions

**Resolved:**
- README.md is bilingual (Traditional Chinese primary, English secondary) — primary users are Chinese-speaking engineers per brainstorm.
- All written content in `references/`, `checklists/`, `SKILL.md` is in Traditional Chinese with bilingual section headings where useful.
- Example code (`examples/`) uses English identifiers (industry norm); inline comments are bilingual.
- OpenAPI validator supports OpenAPI 3.0 and 3.1 (both are common; same tooling handles both).

**Deferred to publish-time (not blocking implementation):**
- Final npm scope name.
- License choice (MIT assumed; confirm at publish).
- GitHub repo URL / owner.
