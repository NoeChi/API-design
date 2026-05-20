# API Design Skill — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a publishable Claude Code skill called `api-design` that unifies RESTful HTTP/JSON API design, distributable via GitHub clone, `npx`, and Claude Code plugin.

**Architecture:** A single skill folder (`API-design/`) containing one main `SKILL.md`, 9 topic-specific reference docs, multi-language examples, two checklists, two validation scripts, and three installation entry points. All written content is sourced from public references (RFCs, Google AIPs, Microsoft / Zalando guidelines) — never from copyrighted materials.

**Tech Stack:**
- Markdown for skill content
- Node.js (≥18) for `npx` installer + the Express example
- Python (≥3.10) for FastAPI example + OpenAPI validator
- No build step; files are copied as-is

**Project root:** `/Users/shane/Documents/project_practice/API-design/`

**IP discipline (applies to every task):** All prose in `SKILL.md`, `references/`, `checklists/`, `README.md`, and inline comments MUST be authored from the public sources listed in `docs/superpowers/specs/2026-05-20-api-design-skill-design.md` §3. Do NOT copy or near-paraphrase any copyrighted book content. When in doubt, cite the RFC / AIP / Microsoft / Zalando guideline number at the bottom of the file.

---

## Phase 1 — Project Skeleton

### Task 1: Initialize git + base structure

**Files:**
- Create: `.gitignore`
- Create: `README.md` (placeholder, finalized in Task 22)

- [ ] **Step 1: Initialize git repo at project root**

Run from `/Users/shane/Documents/project_practice/API-design/`:
```bash
git init -b main
```
Expected: `Initialized empty Git repository in .../.git/`

- [ ] **Step 2: Create `.gitignore`**

Create `.gitignore`:
```
node_modules/
__pycache__/
*.pyc
.venv/
.DS_Store
dist/
*.log
.idea/
.vscode/
```

- [ ] **Step 3: Create placeholder `README.md`**

Create `README.md`:
```markdown
# API Design Skill

A Claude Code skill for unified RESTful HTTP/JSON API design.

Full README will be authored in the final task of the implementation plan.
```

- [ ] **Step 4: Initial commit**

```bash
git add .gitignore README.md
git commit -m "chore: initialize repo with gitignore and README placeholder"
```

---

### Task 2: Create LICENSE

**Files:**
- Create: `LICENSE`

- [ ] **Step 1: Write MIT LICENSE file**

Create `LICENSE` with the standard MIT license text. Use `2026 Shane Chi` as the copyright holder. (Fetch text from https://opensource.org/license/mit/ — public domain template.)

- [ ] **Step 2: Commit**

```bash
git add LICENSE
git commit -m "chore: add MIT license"
```

---

### Task 3: Create folder skeleton

**Files:**
- Create: `references/.gitkeep`
- Create: `examples/http/.gitkeep`
- Create: `examples/nodejs/.gitkeep`
- Create: `examples/python/.gitkeep`
- Create: `checklists/.gitkeep`
- Create: `scripts/.gitkeep`
- Create: `.claude-plugin/.gitkeep`
- Create: `bin/.gitkeep`

- [ ] **Step 1: Create all required directories**

```bash
mkdir -p references examples/http examples/nodejs examples/python checklists scripts .claude-plugin bin
touch references/.gitkeep examples/http/.gitkeep examples/nodejs/.gitkeep examples/python/.gitkeep checklists/.gitkeep scripts/.gitkeep .claude-plugin/.gitkeep bin/.gitkeep
```

- [ ] **Step 2: Commit**

```bash
git add references examples checklists scripts .claude-plugin bin
git commit -m "chore: create folder skeleton"
```

---

## Phase 2 — SKILL.md (Main Entry)

### Task 4: Write SKILL.md

**Files:**
- Create: `SKILL.md`

- [ ] **Step 1: Write SKILL.md with the structure below**

Create `SKILL.md`. The file MUST have these sections in this order:

**Frontmatter (verbatim):**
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

**Body sections (write each in Traditional Chinese with English term in parentheses where first introduced):**

1. **`## 核心原則 (Core Principles)`** — 5 numbered rules, one short paragraph each:
   1. 以資源 (resource) 為核心建模，URL 表名詞，HTTP method 表動作。
   2. 標準方法優先，自訂方法 (custom method) 是例外，需用 `:verb` 後綴。
   3. 冪等性 (idempotence) 是契約：PUT / DELETE 必須冪等；POST 預設不冪等，若必要請用 idempotency key。
   4. 錯誤是 API 的一部分：採用 RFC 7807 Problem Details 結構。
   5. 慢操作回 202 + Operation 物件，不要讓客戶端 hang。

2. **`## 何時讀哪份 reference (Lookup Table)`** — a markdown table with two columns: 「情境」 → 「reference 檔案」. Cover at least these situations:
   - 為新 endpoint 命名 → `references/01-naming.md`
   - 設計父子資源 → `references/02-resource-hierarchy.md`
   - 決定欄位型別 / 預設值 → `references/03-data-types-and-defaults.md`
   - 為資源選 ID 格式 → `references/04-resource-identification.md`
   - 選 GET/POST/PUT/PATCH/DELETE → `references/05-standard-methods.md`
   - 部分更新 / 部分讀取 (field mask) → `references/06-partial-updates-and-retrievals.md`
   - 需要動作型操作（例如 publish/archive） → `references/07-custom-methods.md`
   - 操作超過 200ms 或非同步 → `references/08-long-running-operations.md`
   - 排程 / 可重跑任務 → `references/09-rerunnable-jobs.md`

3. **`## 10 條快速檢核 (Quick-check Checklist)`** — numbered checklist for any new endpoint. Each item one line:
   1. URL 是名詞複數形 (`/posts` 而非 `/getPosts`)。
   2. HTTP method 對應正確語意（讀=GET、建立=POST、整體取代=PUT、部分更新=PATCH、刪除=DELETE）。
   3. 回應有對應的 HTTP status code（成功 2xx、客戶端錯誤 4xx、伺服器錯誤 5xx）。
   4. 錯誤回應符合 RFC 7807 Problem Details 格式。
   5. 欄位命名一致（建議 `camelCase` JSON keys；專案內保持一致即可）。
   6. ID 格式統一（建議 UUID 或 ULID，不要用自增整數對外曝露）。
   7. 列表端點支援分頁（`pageSize` + `pageToken` 或 `limit` + `cursor`）。
   8. 時間欄位用 RFC 3339 / ISO 8601 字串並以 UTC 表示。
   9. 慢操作（>200ms 預期）回 `202 Accepted` 並提供 Operation 端點。
   10. OpenAPI 規格與實作同步（用 `scripts/validate-openapi.py` 驗證）。

4. **`## 常見反模式 (Anti-patterns)`** — bullet list, each `❌ <bad>` followed by `→ ✅ <fix>`. Cover at least:
   - `❌ /getUserById?id=123` → `✅ GET /users/{userId}`
   - `❌ POST /users/delete/{id}` → `✅ DELETE /users/{userId}`
   - `❌ 用 200 + {"error": ...}` → `✅ 用 4xx/5xx + Problem Details`
   - `❌ 直接回 SQL 錯誤訊息` → `✅ 對外用通用錯誤碼，內部記錄細節`
   - `❌ 在 URL 放動詞 (createOrder)` → `✅ POST /orders 或 POST /orders:cancel`

5. **`## AI agent 使用本 skill 的方式 (How AI Agents Should Use This Skill)`** — 5 numbered instructions:
   1. **偵測 (Detect)**：使用者正在編輯 API 程式碼或討論端點設計時自動啟動。
   2. **諮詢 (Consult)**：在提出修改前先讀對應的 `references/<topic>.md`。
   3. **提案 (Propose)**：對每個設計決策引用本 skill 的規則作為依據。
   4. **標記 (Flag)**：發現現有程式碼違反規則時提示使用者，不要靜默改寫。
   5. **協助修正 (Offer fix)**：使用者確認後再依規則改動。

6. **`## 來源 (Sources)`** — bullet list of public sources used (RFCs, Google AIPs, Microsoft REST API Guidelines, Zalando RESTful API Guidelines). Include direct URLs.

- [ ] **Step 2: Verify SKILL.md frontmatter parses**

Run:
```bash
python3 -c "import re,sys; t=open('SKILL.md').read(); m=re.match(r'^---\n(.*?)\n---\n', t, re.DOTALL); assert m, 'no frontmatter'; print('OK, frontmatter length:', len(m.group(1)))"
```
Expected: `OK, frontmatter length: <number>` (non-zero).

- [ ] **Step 3: Commit**

```bash
git add SKILL.md
git commit -m "feat: add SKILL.md main entry"
```

---

## Phase 3 — Reference Documents (9 files)

Each reference file follows this template:

```markdown
# <title>

## 規則 (Rules)
- <one or more imperative rules>

## 為什麼 (Why)
<reasoning, trade-offs, in own words>

## 範例 (Examples)
### HTTP
<request/response>
### Node.js (Express)
<code>
### Python (FastAPI)
<code>

## 反模式 (Anti-patterns)
- ❌ ... → ✅ ...

## 邊界情況 (Edge cases)
- ...

## 來源 (Sources)
- <public source URLs>
```

Running example: a blog API with `posts`, `comments`, `authors`. Use this domain across every file.

---

### Task 5: references/01-naming.md

**Files:**
- Create: `references/01-naming.md`

- [ ] **Step 1: Author the file**

Cover these rules (all sourced from RFC 3986 + Google AIP-122 / 140):
1. Resource collection 用複數名詞：`/posts`, `/comments`。
2. Resource ID 在 path 用 lowercase + hyphens 或 UUID；不要 camelCase 在 URL。
3. JSON 欄位用 `camelCase`（或 snake_case，但整個 API 一致）。
4. 不要在 URL 放動詞；動作型操作另見 `07-custom-methods.md`。
5. 縮寫：超過兩字母用首字大寫 (`UserId`)，HTTP/URL/API 等慣用全大寫除外。

Each rule needs a one-paragraph "why" and HTTP / Node / Python examples using the blog domain. Sources: cite RFC 3986 §3.3, Google AIP-122, AIP-140 at the bottom.

- [ ] **Step 2: Verify renders without broken links**

```bash
grep -E 'http[s]?://' references/01-naming.md | wc -l
```
Expected: ≥ 2 (at least RFC and AIP links).

- [ ] **Step 3: Commit**

```bash
git add references/01-naming.md
git commit -m "feat(references): add naming guide"
```

---

### Task 6: references/02-resource-hierarchy.md

**Files:**
- Create: `references/02-resource-hierarchy.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-141, AIP-122):
1. 嵌套不超過 2 層：`/posts/{postId}/comments/{commentId}` OK；`/orgs/{a}/teams/{b}/users/{c}/keys/{d}` 不建議。
2. 子資源 (sub-resource) 何時用嵌套 vs 用 query parameter 帶 parent ID。
3. 集合資源 vs 單例資源 (singleton resource) 的差異：單例不在 URL 帶 ID（如 `/users/{id}/profile`）。
4. 跨 parent 查詢用頂層 + filter（`GET /comments?postId=xyz`）。

Examples: blog 例子 — post 下的 comment 是嵌套；user 的 profile 是 singleton。

- [ ] **Step 2: Commit**

```bash
git add references/02-resource-hierarchy.md
git commit -m "feat(references): add resource hierarchy guide"
```

---

### Task 7: references/03-data-types-and-defaults.md

**Files:**
- Create: `references/03-data-types-and-defaults.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-140 / 143 / 144 / 145, RFC 3339):
1. 時間 → RFC 3339 字串 (`"2026-05-20T10:00:00Z"`)，UTC 為準。
2. 金額 → 字串 + 幣別 (`{"amount": "12.50", "currency": "USD"}`)，不要用 float。
3. 列舉 (enum) → 全大寫 + 底線 (`"DRAFT"`, `"PUBLISHED"`)，並提供未明指定的 `UNSPECIFIED` 預設值。
4. Optional 欄位 → 缺值用 `null` 或省略，不要用 `""` / `-1` 等魔術值。
5. Booleans → 用正向命名 (`isPublished` 不 `notPublished`)。
6. 預設值的決定：必須在文件明示；客戶端不傳 = 伺服器套用預設。

Examples: blog post 範例 — `publishedAt`, `wordCount`, `status` 等欄位。

- [ ] **Step 2: Commit**

```bash
git add references/03-data-types-and-defaults.md
git commit -m "feat(references): add data types and defaults guide"
```

---

### Task 8: references/04-resource-identification.md

**Files:**
- Create: `references/04-resource-identification.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-122 §"Resource names", RFC 4122 for UUID):
1. ID 對外用 UUID v4 或 ULID，不要用自增整數（避免 enumeration attack、洩露業務指標）。
2. ID 在 URL 是不透明字串 (opaque)，客戶端不應解析其結構。
3. Composite key 的處理：若資源需要多欄位識別，將其組合為單一不透明字串。
4. 跨 region/服務的 ID：考慮加 prefix (`post_01H...`) 或用完整 resource name (`posts/abc/comments/def`)。

Examples: `GET /posts/01H8XK...` vs `GET /posts/123`。

- [ ] **Step 2: Commit**

```bash
git add references/04-resource-identification.md
git commit -m "feat(references): add resource identification guide"
```

---

### Task 9: references/05-standard-methods.md

**Files:**
- Create: `references/05-standard-methods.md`

- [ ] **Step 1: Author the file**

Cover (sources: RFC 7231 §4 / §6, RFC 5789, RFC 9110, Google AIP-131–135):
1. 每個 method 一節：semantics、safe 嗎、idempotent 嗎、典型 status code、何時用。
   - GET：safe + idempotent，200 OK / 404 Not Found。
   - POST：non-safe, non-idempotent (預設)，201 Created + `Location` header。
   - PUT：non-safe, idempotent；整體取代；200 OK 或 204 No Content。
   - PATCH：non-safe, non-idempotent；部分更新；RFC 5789；body 用 JSON Merge Patch (RFC 7396) 或 JSON Patch (RFC 6902)。
   - DELETE：non-safe, idempotent；204 No Content；重複呼叫應同樣回 204 或 404，看設計。
2. Status code 對照表（200/201/202/204/400/401/403/404/409/422/429/500/503）。
3. 何時用 409 Conflict 而非 422 Unprocessable Entity。

Examples: blog post 對 5 個 method 的完整 HTTP + Express + FastAPI 範例。

- [ ] **Step 2: Commit**

```bash
git add references/05-standard-methods.md
git commit -m "feat(references): add standard HTTP methods guide"
```

---

### Task 10: references/06-partial-updates-and-retrievals.md

**Files:**
- Create: `references/06-partial-updates-and-retrievals.md`

- [ ] **Step 1: Author the file**

Cover (sources: RFC 5789, RFC 7396, RFC 6902, Google AIP-134 / 161):
1. 部分更新用 PATCH，body 採 JSON Merge Patch (簡單) 或 JSON Patch (複雜)。
2. 何時需要 field mask：當 `null` 需要明確表達「清空此欄位」時。
3. 部分讀取：列表用 `fields` query parameter（如 `?fields=id,title`）或 GraphQL 風格欄位選擇。
4. 注意：PATCH body 中的 `null` 在不同 spec 下語意不同——本 skill 預設採 JSON Merge Patch：`null` = 刪除欄位。

Examples: 對 post 部分更新 `{"title": "new"}` vs `{"title": "new", "tags": null}` 行為比較。

- [ ] **Step 2: Commit**

```bash
git add references/06-partial-updates-and-retrievals.md
git commit -m "feat(references): add partial updates guide"
```

---

### Task 11: references/07-custom-methods.md

**Files:**
- Create: `references/07-custom-methods.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-136):
1. 標準方法 (CRUD) 不夠時才用自訂方法。
2. 命名規格：`POST /<collection>/{id}:verb`，verb 用 lowerCamelCase。
3. 常見場景：`:publish`, `:archive`, `:cancel`, `:checkAvailability`, `:transfer`。
4. 自訂方法應同樣冪等性、錯誤格式、狀態碼規範。
5. 跨資源的自訂方法：放在最相關的資源下，不要新增頂層 collection 只為了動作。

Examples: `POST /posts/{postId}:publish`, `POST /accounts/{id}:transfer`。

- [ ] **Step 2: Commit**

```bash
git add references/07-custom-methods.md
git commit -m "feat(references): add custom methods guide"
```

---

### Task 12: references/08-long-running-operations.md

**Files:**
- Create: `references/08-long-running-operations.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-151, RFC 7231 §6.3.3):
1. >200ms 的同步操作 + 任何明確非同步操作要回 202 Accepted + Operation 物件。
2. Operation 物件結構：`{name, done, metadata, result | error}`。
3. 客戶端用 `GET /operations/{operationId}` 輪詢，或用 webhook。
4. 取消用 `POST /operations/{id}:cancel`。
5. Operation 的生命週期、TTL、結果保留時間應在文件明示。

Examples: 一個「匯出所有 posts 為 ZIP」的 long-running operation 完整流程。

- [ ] **Step 2: Commit**

```bash
git add references/08-long-running-operations.md
git commit -m "feat(references): add long-running operations guide"
```

---

### Task 13: references/09-rerunnable-jobs.md

**Files:**
- Create: `references/09-rerunnable-jobs.md`

- [ ] **Step 1: Author the file**

Cover (sources: Google AIP-152, cron principles):
1. Job (定義) vs Execution (一次執行) 兩個資源分離。
2. Job 包含 schedule, parameters；Execution 包含 startTime, endTime, status, result。
3. 觸發：`POST /jobs/{jobId}:run` 啟動一次 execution（自訂方法）。
4. Idempotency：用 `idempotencyKey` 防止重複觸發。
5. 歷史保留：列出 executions 用分頁。

Examples: 「每日匯出報表」job 的設計 + 手動觸發 + 查詢歷史。

- [ ] **Step 2: Commit**

```bash
git add references/09-rerunnable-jobs.md
git commit -m "feat(references): add rerunnable jobs guide"
```

---

## Phase 4 — Examples (Multi-language)

### Task 14: examples/http/blog-api.http

**Files:**
- Create: `examples/http/blog-api.http`

- [ ] **Step 1: Write a `.http` file covering the full blog API**

The file should be valid for the VS Code REST Client extension format (`### <separator>`). Cover:
- `GET /posts` (list with pagination)
- `POST /posts` (create)
- `GET /posts/{postId}`
- `PATCH /posts/{postId}` (JSON Merge Patch)
- `DELETE /posts/{postId}`
- `POST /posts/{postId}:publish` (custom method)
- `POST /posts/{postId}:exportZip` (long-running, returns 202 + operation)
- `GET /operations/{operationId}` (poll)
- `GET /posts/{postId}/comments` (sub-resource)
- An error case (404 Not Found returning Problem Details JSON)

Use `@host = http://localhost:3000` at top.

- [ ] **Step 2: Commit**

```bash
git add examples/http/blog-api.http
git commit -m "feat(examples): add raw HTTP blog API examples"
```

---

### Task 15: examples/nodejs/express-blog-api/

**Files:**
- Create: `examples/nodejs/express-blog-api/package.json`
- Create: `examples/nodejs/express-blog-api/server.js`
- Create: `examples/nodejs/express-blog-api/README.md`

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "express-blog-api-example",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.19.2"
  }
}
```

- [ ] **Step 2: Write `server.js`** — a minimal Express server with in-memory store implementing ALL endpoints from Task 14. Conform to every rule from `references/`. Comments at the top of each route reference which rule(s) it follows.

Required endpoints in `server.js`:
- `GET /posts`, `POST /posts`, `GET /posts/:postId`, `PATCH /posts/:postId`, `DELETE /posts/:postId`
- `POST /posts/:postId\\:publish` (note Express colon escaping)
- `POST /posts/:postId\\:exportZip` returning 202 + operation
- `GET /operations/:operationId`
- `GET /posts/:postId/comments`
- A global error handler returning RFC 7807 Problem Details JSON
- `Location` header on 201 Created
- `Content-Type: application/problem+json` on errors

- [ ] **Step 3: Write the README**

`README.md` explains: how to run (`npm install && npm start`), what endpoints exist, and which references each endpoint demonstrates.

- [ ] **Step 4: Verify it boots**

```bash
cd examples/nodejs/express-blog-api && npm install && node -e "import('./server.js').then(()=>setTimeout(()=>process.exit(0),500))"
```
Expected: process exits 0 with no errors.

- [ ] **Step 5: Commit**

```bash
git add examples/nodejs/express-blog-api/
git commit -m "feat(examples): add Express blog API reference implementation"
```

---

### Task 16: examples/python/fastapi-blog-api/

**Files:**
- Create: `examples/python/fastapi-blog-api/pyproject.toml`
- Create: `examples/python/fastapi-blog-api/main.py`
- Create: `examples/python/fastapi-blog-api/README.md`

- [ ] **Step 1: Write `pyproject.toml`**

```toml
[project]
name = "fastapi-blog-api-example"
version = "0.1.0"
requires-python = ">=3.10"
dependencies = ["fastapi>=0.110", "uvicorn>=0.27"]
```

- [ ] **Step 2: Write `main.py`** — a FastAPI app mirroring `server.js` from Task 15 endpoint-for-endpoint. Use Pydantic models for request/response. Implement a custom exception handler that returns Problem Details JSON with `Content-Type: application/problem+json`.

For custom methods (`:publish`, `:exportZip`), define them as separate route paths since FastAPI doesn't escape colons in paths (use raw paths like `/posts/{post_id}:publish`).

- [ ] **Step 3: Write the README**

Same structure as Node example: how to run (`uvicorn main:app`), endpoint list, reference mapping.

- [ ] **Step 4: Verify it imports**

```bash
cd examples/python/fastapi-blog-api && python3 -c "import main; print('imports OK')"
```
Expected: `imports OK` (after installing deps if needed; document that in the README).

- [ ] **Step 5: Commit**

```bash
git add examples/python/fastapi-blog-api/
git commit -m "feat(examples): add FastAPI blog API reference implementation"
```

---

## Phase 5 — Checklists

### Task 17: checklists/new-endpoint.md

**Files:**
- Create: `checklists/new-endpoint.md`

- [ ] **Step 1: Author the checklist**

A copy-pasteable PR description template. Structure:

```markdown
# 新 Endpoint 自我檢核 (New Endpoint Self-Check)

> 在 PR 描述中複製這份清單並逐項打勾。對應規則見 SKILL.md。

## 命名 (Naming)
- [ ] URL 用複數名詞
- [ ] JSON keys 用 camelCase (或專案一致風格)
- [ ] 沒有動詞在 URL 中（自訂方法用 `:verb` 例外）

## HTTP 語意 (HTTP Semantics)
- [ ] 選對 method (GET/POST/PUT/PATCH/DELETE)
- [ ] PUT/DELETE 為冪等
- [ ] POST 若需冪等已加 `Idempotency-Key` 支援

## 回應 (Responses)
- [ ] 成功用 2xx 狀態碼
- [ ] 建立成功回 201 + `Location` header
- [ ] 慢操作回 202 + Operation 物件
- [ ] 錯誤用 4xx/5xx + RFC 7807 Problem Details

## 資料 (Data)
- [ ] 時間欄位用 RFC 3339 字串 (UTC)
- [ ] 金額用 string + currency
- [ ] Enum 全大寫
- [ ] ID 用 UUID/ULID

## 文件 (Documentation)
- [ ] OpenAPI 規格已更新
- [ ] 已執行 `python3 scripts/validate-openapi.py <spec.yaml>`
- [ ] 範例 request/response 已加入

## 安全 (Security)
- [ ] 認證 / 授權需求已宣告
- [ ] 錯誤訊息不洩露內部實作 (例如 SQL 錯誤)
```

- [ ] **Step 2: Commit**

```bash
git add checklists/new-endpoint.md
git commit -m "feat(checklists): add new endpoint self-check"
```

---

### Task 18: checklists/api-review.md

**Files:**
- Create: `checklists/api-review.md`

- [ ] **Step 1: Author the checklist**

A reviewer-side checklist. Includes everything in `new-endpoint.md` plus:

```markdown
## Reviewer 額外檢核
- [ ] 與既有 API 的命名一致性 (resource、field、enum)
- [ ] 沒有破壞性變更 (breaking change)；若有，已標註版本策略
- [ ] 錯誤碼分類合理 (4xx vs 5xx vs 409 vs 422)
- [ ] 分頁參數風格與專案其他端點一致
- [ ] 跨團隊使用的欄位有清楚 schema 定義
- [ ] 至少一個負面測試 (404, 400, 401/403)
```

- [ ] **Step 2: Commit**

```bash
git add checklists/api-review.md
git commit -m "feat(checklists): add API review checklist"
```

---

## Phase 6 — Validation Scripts (TDD)

### Task 19: scripts/validate-openapi.py — write tests first

**Files:**
- Create: `scripts/tests/test_validate_openapi.py`
- Create: `scripts/tests/fixtures/good.yaml`
- Create: `scripts/tests/fixtures/bad-naming.yaml`
- Create: `scripts/tests/fixtures/bad-method.yaml`

- [ ] **Step 1: Write fixtures**

`scripts/tests/fixtures/good.yaml` — a minimal OpenAPI 3.1 spec compliant with all rules (use the blog API).

`scripts/tests/fixtures/bad-naming.yaml` — uses `/getPosts` instead of `/posts`.

`scripts/tests/fixtures/bad-method.yaml` — uses POST for retrieval.

- [ ] **Step 2: Write failing tests**

Create `scripts/tests/test_validate_openapi.py`:
```python
import subprocess, sys, pathlib

HERE = pathlib.Path(__file__).parent
SCRIPT = HERE.parent / "validate-openapi.py"

def run(fixture):
    result = subprocess.run(
        [sys.executable, str(SCRIPT), str(HERE / "fixtures" / fixture)],
        capture_output=True, text=True,
    )
    return result.returncode, result.stdout, result.stderr

def test_good_spec_passes():
    code, out, err = run("good.yaml")
    assert code == 0, f"expected 0, got {code}\n{out}\n{err}"

def test_bad_naming_fails():
    code, out, err = run("bad-naming.yaml")
    assert code != 0
    assert "naming" in (out + err).lower()

def test_bad_method_fails():
    code, out, err = run("bad-method.yaml")
    assert code != 0
    assert "method" in (out + err).lower() or "get" in (out + err).lower()
```

- [ ] **Step 3: Run tests, confirm they fail (script doesn't exist yet)**

```bash
cd /Users/shane/Documents/project_practice/API-design && python3 -m pytest scripts/tests/test_validate_openapi.py -v
```
Expected: FAIL (FileNotFoundError or non-zero from missing script).

- [ ] **Step 4: Commit failing tests**

```bash
git add scripts/tests/
git commit -m "test(scripts): add failing tests for validate-openapi"
```

---

### Task 20: scripts/validate-openapi.py — implement

**Files:**
- Create: `scripts/validate-openapi.py`
- Create: `scripts/requirements.txt`

- [ ] **Step 1: Write `requirements.txt`**

```
PyYAML>=6.0
```

- [ ] **Step 2: Install dependency**

```bash
python3 -m pip install -r scripts/requirements.txt
```

- [ ] **Step 3: Implement `validate-openapi.py`**

The script must:
- Accept one positional arg: path to OpenAPI YAML/JSON.
- Print `--help` on `-h`.
- Exit 0 if no violations, 1 if violations.
- Check at minimum:
  - **naming**: no path segment contains a verb (heuristic: `/get*`, `/create*`, `/update*`, `/delete*` at any segment).
  - **method**: GET/HEAD/OPTIONS are safe (no `requestBody`); use of non-standard methods flagged.
  - **status codes**: every operation declares at least one 2xx response.
  - **error schema**: each 4xx/5xx response has `application/problem+json` or schema mentions `type`/`title` (RFC 7807).
- Report each violation as one line: `<file>:<jsonpath>: <category>: <message>`.

Code:
```python
#!/usr/bin/env python3
"""Validate an OpenAPI 3.x spec against api-design skill rules.

Exit 0 if no violations, 1 if violations. See --help for details.
"""
import argparse, json, re, sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.stderr.write("PyYAML required. pip install -r scripts/requirements.txt\n")
    sys.exit(2)

VERB_PREFIXES = ("get", "create", "update", "delete", "list", "fetch", "remove", "find")
STANDARD_METHODS = {"get", "post", "put", "patch", "delete", "head", "options"}

def load(path: Path):
    text = path.read_text()
    if path.suffix in (".yaml", ".yml"):
        return yaml.safe_load(text)
    return json.loads(text)

def check(spec, path):
    violations = []
    paths = spec.get("paths", {}) or {}
    for url, item in paths.items():
        # naming: no verb segments (custom methods use :verb suffix — allow if after colon)
        for seg in url.strip("/").split("/"):
            base = seg.split(":")[0].lower()
            if any(base.startswith(v) and base != v and not base[len(v)].isalpha() == False for v in VERB_PREFIXES):
                # heuristic: starts with verb and is followed by capitalised word
                lowered = seg.split(":")[0]
                if re.match(r"^(get|create|update|delete|list|fetch|remove|find)[A-Z]", lowered):
                    violations.append(f"{path}:{url}: naming: path segment '{seg}' looks like a verb; use noun + HTTP method or custom method ':verb'")
        # methods
        for method, op in (item or {}).items():
            if method.startswith("x-") or method == "parameters":
                continue
            if method.lower() not in STANDARD_METHODS:
                violations.append(f"{path}:{url}: method: non-standard method '{method}'")
                continue
            if method.lower() in ("get", "head", "options") and "requestBody" in (op or {}):
                violations.append(f"{path}:{url}: method: {method.upper()} must not have a request body")
            responses = (op or {}).get("responses", {}) or {}
            if not any(str(code).startswith("2") for code in responses):
                violations.append(f"{path}:{url}.{method}: status: missing 2xx response")
            for code, resp in responses.items():
                if str(code).startswith(("4", "5")):
                    content = (resp or {}).get("content", {}) or {}
                    if not any(ct.startswith("application/problem") for ct in content):
                        violations.append(f"{path}:{url}.{method}.{code}: error_schema: error response should use application/problem+json (RFC 7807)")
    return violations

def main():
    ap = argparse.ArgumentParser(description="Validate OpenAPI spec against api-design skill rules.")
    ap.add_argument("spec", help="Path to OpenAPI YAML or JSON file")
    args = ap.parse_args()
    p = Path(args.spec)
    if not p.exists():
        sys.stderr.write(f"file not found: {p}\n")
        sys.exit(2)
    spec = load(p)
    vs = check(spec, str(p))
    for v in vs:
        print(v)
    sys.exit(1 if vs else 0)

if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Make executable**

```bash
chmod +x scripts/validate-openapi.py
```

- [ ] **Step 5: Run tests, confirm they pass**

```bash
cd /Users/shane/Documents/project_practice/API-design && python3 -m pytest scripts/tests/test_validate_openapi.py -v
```
Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add scripts/validate-openapi.py scripts/requirements.txt
git commit -m "feat(scripts): implement OpenAPI validator"
```

---

### Task 21: scripts/lint-routes.js — Node route linter

**Files:**
- Create: `scripts/lint-routes.js`
- Create: `scripts/tests/test_lint_routes.js`

- [ ] **Step 1: Write failing test**

Create `scripts/tests/test_lint_routes.js`:
```javascript
import { execSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert';

const dir = mkdtempSync(join(tmpdir(), 'lint-routes-'));
const goodFile = join(dir, 'good.js');
const badFile = join(dir, 'bad.js');
writeFileSync(goodFile, "app.get('/posts', h);\napp.post('/posts', h);");
writeFileSync(badFile, "app.get('/getPosts', h);\napp.post('/createUser', h);");

function run(file) {
    try {
        const out = execSync(`node scripts/lint-routes.js ${file}`, { encoding: 'utf8' });
        return { code: 0, out };
    } catch (e) {
        return { code: e.status, out: e.stdout + e.stderr };
    }
}

const good = run(goodFile);
assert.strictEqual(good.code, 0, `expected 0, got ${good.code}`);

const bad = run(badFile);
assert.notStrictEqual(bad.code, 0, 'expected non-zero on bad file');
assert.match(bad.out.toLowerCase(), /verb|naming/);

console.log('all tests passed');
```

- [ ] **Step 2: Run test to verify it fails (script missing)**

```bash
cd /Users/shane/Documents/project_practice/API-design && node scripts/tests/test_lint_routes.js
```
Expected: FAIL (script not found).

- [ ] **Step 3: Implement `lint-routes.js`**

```javascript
#!/usr/bin/env node
// Lint route definitions (Express/Fastify style) for api-design skill compliance.
// Usage: node lint-routes.js <file>...
// Exit 0 if no violations, 1 if violations.

import { readFileSync } from 'node:fs';

const VERB_PATTERN = /^(get|create|update|delete|list|fetch|remove|find)[A-Z]/;
const ROUTE_RE = /\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g;

if (process.argv.length < 3) {
    console.error('Usage: lint-routes.js <file>...');
    process.exit(2);
}

let violations = 0;
for (const file of process.argv.slice(2)) {
    const src = readFileSync(file, 'utf8');
    let m;
    while ((m = ROUTE_RE.exec(src)) !== null) {
        const [, method, url] = m;
        for (const seg of url.split('/').filter(Boolean)) {
            const base = seg.split(':')[0];
            if (VERB_PATTERN.test(base)) {
                console.log(`${file}: ${method.toUpperCase()} ${url}: naming: segment '${seg}' looks like a verb (use noun + method or custom method ':verb')`);
                violations++;
            }
        }
    }
}
process.exit(violations > 0 ? 1 : 0);
```

- [ ] **Step 4: Make executable + verify**

```bash
chmod +x scripts/lint-routes.js
cd /Users/shane/Documents/project_practice/API-design && node scripts/tests/test_lint_routes.js
```
Expected: `all tests passed`.

- [ ] **Step 5: Commit**

```bash
git add scripts/lint-routes.js scripts/tests/test_lint_routes.js
git commit -m "feat(scripts): add Node route linter"
```

---

## Phase 7 — Distribution

### Task 22: npm package + npx installer

**Files:**
- Create: `package.json`
- Create: `bin/install.js`

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "api-design-skill",
  "version": "0.1.0",
  "description": "A Claude Code skill for unified RESTful HTTP/JSON API design.",
  "type": "module",
  "bin": {
    "api-design-skill": "bin/install.js"
  },
  "files": [
    "SKILL.md",
    "references/",
    "examples/",
    "checklists/",
    "scripts/",
    ".claude-plugin/",
    "README.md",
    "LICENSE"
  ],
  "engines": {
    "node": ">=18"
  },
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/REPLACE_AT_PUBLISH/api-design-skill.git"
  },
  "keywords": ["claude-code", "skill", "api-design", "rest", "openapi"]
}
```

Note: replace the GitHub URL at publish time.

- [ ] **Step 2: Write `bin/install.js`** (copies skill files to `~/.claude/skills/api-design/`)

```javascript
#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..');
const dest = join(homedir(), '.claude', 'skills', 'api-design');

async function confirm(msg) {
    const rl = createInterface({ input: stdin, output: stdout });
    const ans = (await rl.question(`${msg} [y/N] `)).trim().toLowerCase();
    rl.close();
    return ans === 'y' || ans === 'yes';
}

async function main() {
    console.log(`Installing api-design skill to: ${dest}`);
    if (existsSync(dest)) {
        if (!(await confirm('Destination already exists. Overwrite?'))) {
            console.log('Aborted.');
            process.exit(1);
        }
    }
    mkdirSync(dest, { recursive: true });
    for (const item of ['SKILL.md', 'references', 'examples', 'checklists', 'scripts', '.claude-plugin', 'README.md', 'LICENSE']) {
        const s = join(src, item);
        const d = join(dest, item);
        if (existsSync(s)) cpSync(s, d, { recursive: true });
    }
    console.log('Done. Restart Claude Code to load the skill.');
}

main().catch(e => { console.error(e); process.exit(1); });
```

- [ ] **Step 3: Make `bin/install.js` executable**

```bash
chmod +x bin/install.js
```

- [ ] **Step 4: Smoke-test installer (dry-ish run to a temp dir)**

```bash
HOME=/tmp/api-design-test node bin/install.js < /dev/null
ls /tmp/api-design-test/.claude/skills/api-design/SKILL.md && rm -rf /tmp/api-design-test
```
Expected: SKILL.md listed; no errors.

- [ ] **Step 5: Commit**

```bash
git add package.json bin/install.js
git commit -m "feat(dist): add npm package and npx installer"
```

---

### Task 23: Claude Code plugin manifest

**Files:**
- Create: `.claude-plugin/plugin.json`

- [ ] **Step 1: Write `plugin.json`**

```json
{
  "name": "api-design",
  "version": "0.1.0",
  "description": "Unified RESTful HTTP/JSON API design skill.",
  "author": "Shane Chi",
  "license": "MIT",
  "skills": [
    {
      "name": "api-design",
      "path": "../SKILL.md"
    }
  ]
}
```

- [ ] **Step 2: Commit**

```bash
git add .claude-plugin/plugin.json
git commit -m "feat(dist): add Claude Code plugin manifest"
```

---

### Task 24: Finalize README.md

**Files:**
- Modify: `README.md` (replace placeholder)

- [ ] **Step 1: Write the full README in Traditional Chinese with English summary at top**

Sections (in order):
1. **English one-paragraph summary** (≤ 5 lines): what this is, who it's for, link to detailed Chinese docs below.
2. **介紹**：這是什麼、為誰設計、解決什麼問題。
3. **安裝方式（三選一）**：
   - **方式 1：GitHub clone**
     ```bash
     git clone https://github.com/<owner>/api-design-skill ~/.claude/skills/api-design
     ```
   - **方式 2：npx 一鍵安裝**
     ```bash
     npx api-design-skill
     ```
   - **方式 3：Claude Code plugin**（待 marketplace 就緒，目前可手動以 git URL 安裝）
4. **使用方式**：何時會自動觸發、何時手動呼叫、如何查 reference。
5. **內容大綱**：SKILL.md / references/ / examples/ / checklists/ / scripts/ 各自做什麼，附目錄樹。
6. **驗證工具**：如何在 CI 跑 `scripts/validate-openapi.py` 和 `scripts/lint-routes.js`。
7. **貢獻**：問題回報 / PR 流程。
8. **內容來源 (Content Sources)**：明列 RFC / Google AIP / Microsoft / Zalando 等公開規範作為唯一依據（向讀者說明本專案內容皆原創或基於公開規範）。
9. **授權**：MIT，link to LICENSE.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: finalize README with bilingual usage and install instructions"
```

---

## Phase 8 — Final verification

### Task 25: Run full local verification

- [ ] **Step 1: Run all script tests**

```bash
cd /Users/shane/Documents/project_practice/API-design && python3 -m pytest scripts/tests/ -v && node scripts/tests/test_lint_routes.js
```
Expected: all pass.

- [ ] **Step 2: Validate the FastAPI example's OpenAPI export against our validator**

```bash
cd examples/python/fastapi-blog-api && python3 -c "from main import app; import json,sys,yaml; sys.stdout.write(yaml.dump(app.openapi()))" > /tmp/blog-openapi.yaml
cd /Users/shane/Documents/project_practice/API-design && python3 scripts/validate-openapi.py /tmp/blog-openapi.yaml
```
Expected: exit 0 (the example must pass its own rules).

- [ ] **Step 3: Verify file structure matches spec §4**

```bash
cd /Users/shane/Documents/project_practice/API-design && ls -la SKILL.md references/ examples/ checklists/ scripts/ .claude-plugin/ bin/ README.md LICENSE package.json
```
Expected: all listed.

- [ ] **Step 4: Verify no book content was copied**

This is a manual review step:
1. Read each file in `references/` and `SKILL.md`.
2. Confirm every authoritative claim cites an RFC / AIP / Microsoft / Zalando guideline at the bottom.
3. Confirm there is no Chinese text that closely matches translation patterns of the source book.

If any concern, rewrite the section using the cited public source as the only guide.

- [ ] **Step 5: Final commit**

```bash
git status
# if any small fixups from step 4
git add -A
git commit -m "chore: final verification pass"
```

---

## Self-Review (run before handing off)

1. **Spec coverage:** Every section of `docs/superpowers/specs/2026-05-20-api-design-skill-design.md` is covered:
   - §3 content sourcing → enforced in every Phase 2/3 task and Task 25 step 4.
   - §4 file layout → Tasks 1–3 + each subsequent task creates exactly one location.
   - §5 SKILL.md → Task 4.
   - §6 references → Tasks 5–13.
   - §7 examples → Tasks 14–16.
   - §8 checklists → Tasks 17–18.
   - §9 scripts → Tasks 19–21.
   - §10 distribution → Tasks 22–23 + README in Task 24.
   - §11 AI-agent triggering → captured in SKILL.md §5 of Task 4.
   - §12 success criteria → Task 25 verifies.

2. **Placeholder scan:** None — every task lists files, has concrete code or a precise content brief with cited public sources, and an explicit verification step.

3. **Type consistency:** Example resources (`posts`, `comments`, `authors`, `operations`) and field names (`postId`, `commentId`, `publishedAt`, `status`) are reused across HTTP / Node / Python and validator fixtures.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-20-api-design-skill.md`. Two execution options:

**1. Subagent-Driven (recommended)** — Dispatch a fresh subagent per task, with review between tasks. Best for fidelity on the long reference-writing tasks where context discipline matters.

**2. Inline Execution** — Execute tasks in this session in batches with checkpoints. Faster turnaround but the main thread context fills quickly given the 25 tasks.

Which approach?
