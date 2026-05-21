# API Design Skill

A Claude Code skill for unified RESTful HTTP/JSON API design.
Activates when designing, reviewing, or modifying HTTP APIs. Ships with 9 reference docs (naming, hierarchy, types, identification, standard methods, partial updates, custom methods, long-running operations, rerunnable jobs), multi-language examples (HTTP / Express / FastAPI), PR checklists, and an OpenAPI validator + route linter. Primary docs are in Traditional Chinese; code identifiers in English. See "Install" below.

---

## 介紹

這是一個 Claude Code skill，目標是統一團隊在設計、審查、修改 RESTful HTTP/JSON API 時的規範。內容受啟發於業界常見的 API 設計實作模式，所有規則皆以公開規範為依據（RFC、Google AIP、Microsoft REST API Guidelines、Zalando RESTful API Guidelines）。

**適合誰用：**
- 後端工程師設計新的 API endpoint。
- Reviewer 在 code review 時對齊規範。
- AI agent 在生成、修改、debug API 程式碼時主動提醒。
- 工程團隊內部用作學習教材。

**這個 skill 幫你做什麼：**
- 提供 5 條核心原則 + 10 條快速檢核清單。
- 9 份主題深度文件（命名、層級、型別、識別、HTTP 方法、部分更新、自訂方法、耗時操作、可重跑任務）。
- HTTP / Node.js (Express) / Python (FastAPI) 三種語言的完整範例。
- 給工程師與 reviewer 各一份檢核清單。
- 兩個驗證工具：OpenAPI YAML 驗證器（Python）與 Express/Fastify 路由 linter（Node）。

---

## 安裝方式（三選一）

### 方式 1：GitHub clone（最簡單）

```bash
git clone https://github.com/REPLACE_AT_PUBLISH/api-design-skill ~/.claude/skills/api-design
```

### 方式 2：npx 一鍵安裝

```bash
npx api-design-skill
```

會把 skill 內容複製到 `~/.claude/skills/api-design/`，若已存在會詢問是否覆寫。

### 方式 3：Claude Code plugin

`.claude-plugin/plugin.json` 已配置，可透過 plugin 機制安裝。在 marketplace 上架前，可手動以 git URL 安裝。

安裝後請重啟 Claude Code 以載入 skill。

---

## 使用方式

**自動觸發：** 當你或 AI agent 在編輯 `routes/`、`controllers/`、`api/`、`*.openapi.yaml` 等檔案，或討論 endpoint 設計時，skill 會自動啟動。

**手動呼叫：** 直接問 Claude「請依 api-design skill 檢查這個 endpoint」或「給我新增 endpoint 的清單」。

**查 reference：** 對特定主題深入查詢，請 Claude 讀對應的 `references/<topic>.md`。

---

## 內容大綱

```
.
├── SKILL.md                # 主要入口 — 5 條原則 + 對照表 + 反模式
├── references/             # 9 份主題深度文件
│   ├── 01-naming.md
│   ├── 02-resource-hierarchy.md
│   ├── 03-data-types-and-defaults.md
│   ├── 04-resource-identification.md
│   ├── 05-standard-methods.md
│   ├── 06-partial-updates-and-retrievals.md
│   ├── 07-custom-methods.md
│   ├── 08-long-running-operations.md
│   └── 09-rerunnable-jobs.md
├── examples/               # 多語言範例
│   ├── http/blog-api.http
│   ├── nodejs/express-blog-api/
│   └── python/fastapi-blog-api/
├── checklists/             # PR 檢核
│   ├── new-endpoint.md
│   └── api-review.md
├── scripts/                # 驗證工具
│   ├── validate-openapi.py
│   ├── lint-routes.js
│   └── tests/
└── .claude-plugin/plugin.json
```

---

## 驗證工具

### OpenAPI 規格驗證

```bash
python3 scripts/validate-openapi.py path/to/openapi.yaml
```

檢查：路徑命名（不含動詞）、HTTP method 語意（GET 不帶 body）、每個 operation 至少一個 2xx 回應、錯誤回應使用 `application/problem+json`。退出碼 0 表示通過，1 表示有違規。

需要 `PyYAML`：

```bash
pip install -r scripts/requirements.txt
```

### 路由 linter（Express / Fastify）

```bash
node scripts/lint-routes.js src/routes/*.js
```

掃描路由定義字面字串，找出像動詞的路徑段（例如 `/getPosts`、`/createUser`）。

### 整合到 CI

```yaml
- name: Validate OpenAPI
  run: python3 scripts/validate-openapi.py api/openapi.yaml

- name: Lint routes
  run: node scripts/lint-routes.js src/routes/*.js
```

---

## 貢獻

歡迎 issue / PR。請維持：

- 所有 prose 內容皆基於公開規範（RFC、Google AIP、Microsoft / Zalando guidelines）並在來源區段列出 URL。
- 範例使用 blog 領域（posts / comments / authors）保持一致。
- Reference 檔案遵循既有模板（規則 → 為什麼 → 範例 → 反模式 → 邊界情況 → 來源）。

---

## 內容來源 (Content Sources)

本 skill 的所有規範與範例皆基於以下公開來源：

- **IETF RFCs**: 3339（時間格式）、3986（URI）、4122（UUID）、5789（PATCH）、6585、6902（JSON Patch）、7231（HTTP/1.1）、7396（JSON Merge Patch）、7807（Problem Details）、9110（HTTP semantics）
- **Google AIPs**: https://google.aip.dev/（121, 122, 131–136, 140, 141, 143–145, 148, 151, 152, 161, 193 等）
- **Microsoft REST API Guidelines**: https://github.com/microsoft/api-guidelines
- **Zalando RESTful API Guidelines**: https://opensource.zalando.com/restful-api-guidelines/
- **ULID spec**: https://github.com/ulid/spec
- **OWASP API Security**: https://owasp.org/API-Security/

---

## 授權

MIT — 詳見 [LICENSE](LICENSE)。
