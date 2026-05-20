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

## 核心原則 (Core Principles)

1. **資源 (resource) 為核心**

   RESTful API 的設計以資源（resource）為中心。URL（統一資源定位符，Uniform Resource
   Locator）應表達名詞，代表系統中的實體或概念，而非動詞或操作指令。HTTP method（HTTP
   方法）才是表達動作的載體——例如 `GET /orders` 表示讀取訂單列表，而非使用
   `/getOrders`。依據 RFC 9110 第 3.1 節，資源（resource）是 URI（統一資源識別符，
   Uniform Resource Identifier）所識別的任何概念，URI 的格式應遵循 RFC 3986 的
   規範。Google AIP-121 亦強調以資源為導向的設計是建構一致、可預期 API 的基礎。

2. **標準方法 (standard methods) 優先；自訂方法 (custom methods) 例外**

   優先使用 GET、POST、PUT、PATCH、DELETE 等標準 HTTP 方法，因為這些方法具備廣泛
   的語意共識，可讓通用工具（如快取代理、API 閘道）正確處理，也降低開發者的學習成
   本。Google AIP-131 至 AIP-136 分別規範了 Get、List、Create、Update、Delete 等
   標準方法的行為與回應格式，應優先參照。當業務邏輯（例如「取消訂單」或「批次啟用」）
   無法對應至標準方法時，才依 Google AIP-136 的規範在 URL 尾端加上 `:verb` 後綴
   作為自訂方法（custom method），例如 `POST /orders/{orderId}:cancel`。過度使用
   自訂方法會使 API 難以被通用工具處理，應視為例外情況而非常規設計。

3. **冪等性 (idempotence) 是契約**

   冪等性（idempotence）是 HTTP 語意的重要特性，正確實作可讓用戶端安全地重試失敗
   的請求。依 RFC 9110 第 9.2.2 節，PUT 與 DELETE 方法必須是冪等的——對同一資源
   重複呼叫，伺服器狀態應維持一致，不應產生副作用累積。GET 與 HEAD 除冪等外還需是
   安全的（safe），即不得修改伺服器狀態。POST 在語意上非冪等，但若業務場景需要冪等
   的建立操作（例如防止重複付款），應由用戶端在請求中附上 `Idempotency-Key` header，
   服務端記錄操作結果並對重複請求去重（deduplication）。PATCH 本身非冪等，但若採用
   RFC 6902（JSON Patch）或 RFC 7396（JSON Merge Patch）描述差異，則可設計為冪
   等行為。

4. **錯誤是 API 介面的一部分**

   錯誤回應不應只是開發後補丁，而是 API 合約（contract）的一環，需要像正常回應一樣
   仔細設計和文件化。所有錯誤回應應採用 RFC 7807 Problem Details 結構，至少包含
   `type`（錯誤類型 URI）、`title`（簡短人類可讀標題）、`status`（HTTP 狀態碼整數）、
   `detail`（針對此次請求的具體說明）等欄位；可依需要擴充自訂欄位。HTTP 狀態碼應精
   確對應錯誤類別：例如 `400 Bad Request` 用於輸入驗證失敗、`401 Unauthorized` 用
   於未認證、`403 Forbidden` 用於無授權、`404 Not Found` 用於資源不存在、`429 Too
   Many Requests`（RFC 6585）用於流量限制（rate limiting）。對外絕不暴露資料庫錯
   誤訊息、堆疊追蹤（stack trace）或內部實作細節；詳細錯誤應記錄於伺服器日誌，回應
   僅提供通用且安全的錯誤描述，並以 `Retry-After` header 提示可重試的時間。

5. **慢操作 (long-running operations) 回 202 + Operation 物件**

   預期執行時間超過 200ms，或需要非同步（asynchronous）處理的操作（例如大批量匯入、
   影片轉碼、機器學習推論），不應讓用戶端同步等待完成，以免連線逾時或佔用資源。依
   Google AIP-151 的規範，這類操作應立即回傳 `202 Accepted`，並在回應本體中包含一
   個 Operation 物件，內有操作的唯一識別符（name 欄位）、目前狀態（done、error、
   metadata 等欄位）以及結果或錯誤資訊。用戶端可透過 `GET /operations/{id}` 輪詢
   （polling）進度，或由服務端透過 Webhook、Server-Sent Events 等機制主動推播完
   成通知。Operation 物件應在完成後保留一段可配置的時間供查詢，避免用戶端遺失結果。

---

## 何時讀哪份 reference (Lookup Table)

下表依常見設計情境列出應優先查閱的參考文件。每份 reference 文件都包含詳細的規範說
明、範例與決策樹，本節僅提供快速導覽入口。

| 情境 | Reference 檔案 |
|------|---------------|
| 為新 endpoint 命名 | `references/01-naming.md` |
| 設計父子資源 | `references/02-resource-hierarchy.md` |
| 決定欄位型別 / 預設值 | `references/03-data-types-and-defaults.md` |
| 為資源選 ID 格式 | `references/04-resource-identification.md` |
| 選 GET/POST/PUT/PATCH/DELETE | `references/05-standard-methods.md` |
| 部分更新 / 部分讀取 | `references/06-partial-updates-and-retrievals.md` |
| 需要動作型操作 | `references/07-custom-methods.md` |
| 操作超過 200ms 或非同步 | `references/08-long-running-operations.md` |
| 排程 / 可重跑任務 | `references/09-rerunnable-jobs.md` |

> 提示：若情境跨越多個面向（例如「部分更新一個父資源下的子資源」），建議依序閱讀多份
> reference 文件，從最核心的面向開始。

---

## 10 條快速檢核 (Quick-check Checklist)

在提交 PR（pull request）或部署 API 前，請逐項確認以下清單。每一條都直接對應本
skill 的核心原則或業界公開規範。

1. URL 是名詞複數形（`/posts` 而非 `/getPosts`）。
2. HTTP method 對應正確語意（讀=GET、建立=POST、整體取代=PUT、部分更新=PATCH、
   刪除=DELETE）。
3. 回應有對應的 HTTP status code（成功 2xx、客戶端錯誤 4xx、伺服器錯誤 5xx）。
4. 錯誤回應符合 RFC 7807 Problem Details 格式。
5. 欄位命名一致（建議 JSON keys 用 `camelCase`，全 API 一致即可）。
6. ID 格式統一（建議 UUID 或 ULID，不對外曝露自增整數）。
7. 列表端點支援分頁（`pageSize` + `pageToken` 或 `limit` + `cursor`）。
8. 時間欄位用 RFC 3339 / ISO 8601 字串並以 UTC 表示。
9. 慢操作（預期 >200ms）回 `202 Accepted` 並提供 Operation 端點。
10. OpenAPI 規格與實作同步（使用 `scripts/validate-openapi.py` 驗證）。

---

## 常見反模式 (Anti-patterns)

以下列出在 RESTful API 設計中常見的錯誤模式及其對應的正確做法。

- ❌ `/getUserById?id=123`
  → ✅ `GET /users/{userId}`

  說明：將操作動詞放入路徑，且用查詢參數傳遞主鍵 ID，違反「資源為核心」原則。應以
  路徑參數（path parameter）識別特定資源，URL 只表達名詞。

- ❌ `POST /users/delete/{id}`
  → ✅ `DELETE /users/{userId}`

  說明：將動詞 `delete` 嵌入路徑是常見的 RPC 風格錯誤。HTTP method 已提供語意，
  路徑應保持純資源識別的形式。

- ❌ `200 + {"error": ...}`
  → ✅ `4xx/5xx + Problem Details`

  說明：將錯誤包裝在 200 回應中迫使用戶端解析本體才能判斷成敗，破壞通用工具（監控
  系統、閘道、SDK）的錯誤偵測能力。應使用正確的 HTTP 狀態碼搭配 RFC 7807 格式。

- ❌ 直接回 SQL 錯誤訊息
  → ✅ 對外用通用錯誤碼，內部記錄細節

  說明：暴露資料庫錯誤訊息（如 `duplicate entry for key 'users.email'`）會洩漏內
  部實作細節，構成安全風險。對外應回傳通用的 Problem Details，詳細資訊僅記錄至伺服
  器日誌（server logs），並附上可追蹤的 `traceId`。

- ❌ 在 URL 放動詞 (`createOrder`)
  → ✅ `POST /orders` 或 `POST /orders:cancel`

  說明：一般性建立操作直接使用 `POST /orders`；需要明確動作語意（如取消）才使用
  AIP-136 規範的 `:verb` 後綴自訂方法，不應把動詞混入一般路徑段落（path segment）。

- ❌ 所有操作皆用 POST，忽略 GET/PUT/DELETE 的語意
  → ✅ 依操作語意選擇適當的 HTTP method，讓快取（caching）與冪等保證發揮作用

  說明：過度使用 POST 使 API 無法被 HTTP 層的快取基礎設施正確快取，也放棄了冪等
  性保證，導致重試邏輯複雜。依 RFC 9110 選用正確方法是建立可靠 API 的基礎。

- ❌ 列表端點沒有分頁，一次回傳所有資料
  → ✅ 實作 `pageSize`/`pageToken` 分頁，並在文件中定義最大頁面大小上限

  說明：無分頁的列表端點在資料量成長後將導致回應時間不可預期、記憶體壓力暴增。依
  Google AIP-158，列表方法應支援分頁，並設定合理的預設值與最大值限制。

---

## AI agent 使用本 skill 的方式 (How AI Agents Should Use This Skill)

本節說明 AI agent（人工智慧代理）在協助使用者進行 API 設計時，應依循的工作流程。
目標是讓 agent 的建議具備一致的依據，避免依賴模糊的經驗或訓練資料中的錯誤慣例。

1. **偵測 (Detect)**：使用者編輯 API 程式碼或討論端點設計時自動啟動本 skill。偵測
   訊號包括：檔案路徑含 `routes/`、`controllers/`、`api/`、`handlers/`、
   `endpoints/`；檔案副檔名為 `.openapi.yaml` 或 `.swagger.json`；對話中出現
   endpoint、HTTP method、status code、request body、response schema 等關鍵字；
   或使用者明確要求「設計 API」、「審查這個 route」等。

2. **諮詢 (Consult)**：提出修改前先讀對應的 `references/<topic>.md`，確認目前設
   計是否已遵循該主題的規範。查閱「何時讀哪份 reference」表格，找到最相關的參考文
   件後再行動。若情境涉及多個面向，依序查閱所有相關文件，確保建議的整體一致性，不
   僅依賴本 `SKILL.md` 的摘要。

3. **提案 (Propose)**：對每個設計決策引用本 skill 的規則作為依據，讓使用者能自行
   評估合理性。提案格式建議為：「依核心原則第 N 條（或 `references/XX-topic.md`），
   建議……，原因是……」。避免僅給出結論而不附說明，也避免引用無法查閱的私有來源。

4. **標記 (Flag)**：發現現有程式碼違反規則時，主動提示使用者，不要靜默改寫。標記
   格式應清楚指出：違反了哪條原則、該違反的具體位置（檔案與行號）、可能帶來的風險
   （如安全漏洞、用戶端相容性問題），以及建議的修正方向。讓使用者在了解風險後自主
   決定是否修正。

5. **協助修正 (Offer fix)**：使用者確認後再依規則改動。在使用者明確同意之前，不應
   自動變更現有程式碼，以避免破壞已部署的 API 合約（contract）。修正時應一併更新
   OpenAPI 規格文件，確保規格與實作保持同步，並提醒使用者執行
   `scripts/validate-openapi.py` 驗證。

---

## 來源 (Sources)

以下為本 skill 所有原則與規範的公開原始依據，可直接查閱以取得更詳細的規格說明。

- RFC 7231 (HTTP/1.1 semantics): https://www.rfc-editor.org/rfc/rfc7231
- RFC 5789 (PATCH): https://www.rfc-editor.org/rfc/rfc5789
- RFC 9110 (HTTP semantics): https://www.rfc-editor.org/rfc/rfc9110
- RFC 7807 (Problem Details): https://www.rfc-editor.org/rfc/rfc7807
- RFC 3339 (Date/time): https://www.rfc-editor.org/rfc/rfc3339
- Google AIPs: https://google.aip.dev/
- Microsoft REST API Guidelines: https://github.com/microsoft/api-guidelines
- Zalando RESTful API Guidelines: https://opensource.zalando.com/restful-api-guidelines/
