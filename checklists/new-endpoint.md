# 新 Endpoint 自我檢核 (New Endpoint Self-Check)

> 在 PR 描述中複製這份清單並逐項打勾。對應規則見 `SKILL.md` 與 `references/`。

## 命名 (Naming) — `references/01-naming.md`
- [ ] URL 用複數名詞（`/posts` 而非 `/getPosts` 或 `/post`）
- [ ] JSON keys 用 `camelCase`（或專案統一風格）
- [ ] 沒有動詞在 URL 中；自訂方法用 `:verb` 後綴例外
- [ ] 縮寫使用一致（例：`userId` 而非 `userID`）

## 資源層級 (Hierarchy) — `references/02-resource-hierarchy.md`
- [ ] 巢狀層級 ≤ 2
- [ ] Singleton 資源不帶 ID（如 `/users/{id}/profile`）
- [ ] 跨 parent 的查詢用頂層 + filter

## 識別 (Identification) — `references/04-resource-identification.md`
- [ ] 對外 ID 用 UUID 或 ULID，未暴露自增整數
- [ ] ID 在 URL 是不透明字串
- [ ] 沒有 PII 出現在 ID 中

## HTTP 語意 (HTTP Semantics) — `references/05-standard-methods.md`
- [ ] 選對 method（讀=GET、建立=POST、整體取代=PUT、部分更新=PATCH、刪除=DELETE）
- [ ] PUT/DELETE 為冪等
- [ ] GET/HEAD 無副作用
- [ ] POST 若需冪等已支援 `Idempotency-Key` header

## 回應 (Responses)
- [ ] 成功用 2xx 狀態碼
- [ ] 建立成功回 201 + `Location` header
- [ ] 慢操作回 202 + Operation 物件
- [ ] 錯誤用 4xx/5xx + RFC 7807 Problem Details
- [ ] 錯誤回應 `Content-Type: application/problem+json`

## 資料 (Data) — `references/03-data-types-and-defaults.md`
- [ ] 時間欄位用 RFC 3339 字串（UTC）
- [ ] 金額用 string + currency code
- [ ] Enum 用 UPPER_SNAKE_CASE
- [ ] Boolean 用正向命名（`isPublished` 而非 `notPublished`）
- [ ] Optional 欄位用 `null` 或省略，不使用魔術值

## 部分更新 — `references/06-partial-updates-and-retrievals.md`
- [ ] PATCH 採用 JSON Merge Patch (RFC 7396) 或 JSON Patch (RFC 6902)
- [ ] 文件明示 `null` 的語意

## 自訂方法 — `references/07-custom-methods.md`
- [ ] 若有自訂方法，採 `POST /<collection>/{id}:verb` 格式
- [ ] verb 用 lowerCamelCase

## 慢操作 / 任務 — `references/08-long-running-operations.md`、`references/09-rerunnable-jobs.md`
- [ ] 預期 >200ms 的操作回 202 + Operation
- [ ] 排程任務區分 Job 與 Execution

## 分頁 (Pagination)
- [ ] 列表端點支援分頁參數（`pageSize` + `pageToken` 或 `limit` + `cursor`）
- [ ] 回應含 `nextPageToken` 或等價游標欄位

## 文件 (Documentation)
- [ ] OpenAPI 規格已更新
- [ ] 已執行 `python3 scripts/validate-openapi.py <spec.yaml>`
- [ ] 範例 request/response 已加入

## 安全 (Security)
- [ ] 認證 / 授權需求已宣告
- [ ] 錯誤訊息不洩露內部實作細節（例如 SQL 錯誤、堆疊追蹤）
- [ ] 速率限制（rate limit）已考慮
