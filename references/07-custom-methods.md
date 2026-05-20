# 自訂方法 (Custom Methods)

自訂方法是在資源導向設計 (resource-oriented design) 框架下，用來處理**標準 CRUD 方法無法清楚表達**的操作。
它不是 RPC 風格的捷徑，而是對標準方法的補充——只有在窮盡標準方法後才應考慮使用。

## 規則 (Rules)

- **最後手段原則**：只有當功能無法合理對應到 Create、Read、Update、Delete、List 任一標準方法時，才使用自訂方法。若操作本質上是「修改某個欄位」，仍應使用 `PATCH`。
- **URL 格式**：在資源路徑後加冒號 (`:`) 再接動詞，動詞使用 lowerCamelCase（小駝峰式）。
  - 資源層級 (resource-scoped)：`POST /posts/{postId}:publish`
  - 集合層級 (collection-scoped)：`POST /posts:archiveAll`
- **HTTP 方法選擇**：
  - 有副作用 (side effects) 或會改變資源狀態 → 必須使用 `POST`。
  - 僅讀取資料或資源狀態、不產生副作用 → 應使用 `GET`。
  - 涉及計費 (billing) 的無狀態操作 → 一律使用 `POST`。
- **冪等性 (idempotency)**：即使語義上天然冪等（例如 `:publish` 已發布再呼叫），仍應在 API 文件中聲明行為，並支援重試安全性 (retry safety)。Microsoft Azure 指引建議支援 `Repeatability-Request-ID` / `Repeatability-First-Sent` 標頭，讓用戶端可安全重試。
- **命名規範**：
  - 動詞後可接名詞，格式為「動詞 + 名詞」（例如 `cancelOrder`）。
  - 不得含介係詞（`for`、`with` 等）。
  - 不得重複使用標準方法動詞（`get`、`list`、`create`、`update`、`delete`）。
  - 長時間執行 (long-running) 的變體加 `LongRunning` 後綴，不用 `async`（例如 `:exportZipLongRunning`）。
- **錯誤格式與 Status Code**：遵循與標準方法相同的錯誤結構。同步成功回應 `200 OK`；非同步長時間操作回應 `202 Accepted` 並附帶狀態監控端點。

## 為什麼 (Why)

### 為何不直接新增子資源？

新增子資源（例如 `/posts/{id}/publication`）會讓 API 充斥大量「狀態物件」，
使資料模型複雜化，而這些物件本身並不代表獨立的業務實體。
`:publish` 這種自訂方法清楚傳達「這是一個動作 (action)，而非一個資源 (resource)」。

### 為何不用 RPC 風格的端點？

純 RPC 風格（例如 `POST /publishPost`）缺乏資源導向設計的可預測結構，
無法享受通用 API 基礎設施（快取、授權、分頁）帶來的好處，
也讓 API 消費者難以推斷整體 API 的完整性。
自訂方法在保持資源導向框架的同時，提供動作語義的表達能力。

### 冒號 (`:`) 分隔符的意義

Google AIP-136 與 Microsoft Azure 指引都選擇 `:` 而非 `/`，原因在於：

- `/` 通常代表一個獨立的子資源或階層路徑節點，語義上是「名詞」。
- `:` 明確標示「這是對前面資源施加的一個動作」，語義上是「動詞」。
- 資源 ID 禁止包含 `:`，因此不會產生路徑解析歧義。

## 命名規格

| 類型 | URL 範例 | 說明 |
|------|----------|------|
| 資源層級 | `POST /posts/{postId}:publish` | 對單一資源執行動作 |
| 資源層級 | `POST /posts/{postId}:exportZip` | 動詞 + 名詞格式 |
| 集合層級 | `POST /posts:archiveAll` | 對整個集合執行批次動作 |
| 無狀態 (stateless) | `POST /projects/{projectId}:translateText` | 不綁定特定資源狀態 |

動詞必須使用 lowerCamelCase，與後端 RPC 方法名稱的動詞部分一致（例如 RPC 叫 `PublishPost`，URI 動詞即為 `publish`）。

## 何時用 / 何時不用

### 適合使用自訂方法 (✓)

- **狀態轉換 (state transition)**：業務流程驅動的不可逆或有條件的狀態變更，例如 `:publish`、`:archive`、`:cancel`、`:suspend`。
- **跨資源動作 (cross-resource action)**：操作涉及多個資源，無法以單一 `PATCH` 表達，例如 `:transfer`（資金轉帳）、`:mergeAccounts`（帳號合併）。
- **計算或產出型操作**：讀取資料後產出衍生物，例如 `:exportZip`、`:generateReport`、`:checkAvailability`。
- **無法宣告式建模的指令式操作**：例如 `:move`、`:rename`，在宣告式 (declarative) 友善的資源模型中難以用 PATCH 安全表達。

### 不適合使用自訂方法 (✗)

- **可以拆成標準 CRUD 的操作**：例如「更新文章狀態為草稿」直接用 `PATCH /posts/{id}` 帶 `{ "status": "draft" }` 即可，不需要 `:setDraft`。
- **純欄位修改**：單純更新一或多個欄位，使用 `PATCH`（配合 JSON Merge Patch 或 JSON Patch）。
- **查詢或篩選**：複雜查詢應設計為帶查詢參數的 `GET`，或若參數量極大才考慮 `POST` 搭配 request body，但仍非自訂方法。

## 常見場景

| 動詞 | URL 範例 | 語義 |
|------|----------|------|
| `:publish` | `POST /posts/{postId}:publish` | 將草稿發布為公開內容 |
| `:unpublish` | `POST /posts/{postId}:unpublish` | 將已發布內容退回為草稿 |
| `:archive` | `POST /posts/{postId}:archive` | 將內容歸檔（唯讀封存） |
| `:cancel` | `POST /orders/{orderId}:cancel` | 取消尚未完成的訂單 |
| `:checkAvailability` | `POST /rooms/{roomId}:checkAvailability` | 查詢特定時間段的可用性（有計費副作用時用 POST） |
| `:transfer` | `POST /accounts/{accountId}:transfer` | 帳戶間資金轉移 |
| `:exportZip` | `POST /posts/{postId}:exportZip` | 將文章及附件打包匯出 |

## 範例 (Examples)

### HTTP — `:publish`

```http
POST /posts/post-abc-123:publish
Content-Type: application/json

{ "scheduledAt": null }
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "post-abc-123",
  "status": "published",
  "publishedAt": "2026-05-20T08:00:00Z"
}
```

若文章未通過審核即發布，回傳 `409 Conflict`，body 中帶 `code: "PRECONDITION_FAILED"` 與 `currentStatus`。

### HTTP — `:transfer`（帶 body 與重試標頭）

```http
POST /accounts/acc-001:transfer
Content-Type: application/json
Repeatability-Request-ID: f47ac10b-58cc-4372-a567-0e02b2c3d479
Repeatability-First-Sent: Tue, 20 May 2026 08:00:00 GMT

{
  "destinationAccountId": "acc-002",
  "amount": 1500.00,
  "currency": "TWD"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "transferId": "txn-789",
  "sourceAccountId": "acc-001",
  "destinationAccountId": "acc-002",
  "amount": 1500.00,
  "currency": "TWD",
  "completedAt": "2026-05-20T08:00:01Z"
}
```

### Node.js (Express) — 冒號路徑的處理

Express 路由參數以 `:param` 語法表示，因此 URL 中的**字面冒號必須跳脫 (escape)**。
Express 5.x 支援 `\\:` 跳脫；Express 4.x 需改用 RegExp 路由。

```javascript
const router = require('express').Router();

// Express 5.x：以 \: 跳脫字面冒號
router.post('/posts/:postId\\:publish', async (req, res) => {
  const post = await postService.publish(req.params.postId);
  res.status(200).json(post);
});

// Express 4.x 相容：改用 RegExp，捕獲群組取得 postId
router.post(/^\/posts\/([^/:]+):publish$/, async (req, res) => {
  const post = await postService.publish(req.params[0]);
  res.status(200).json(post);
});

// 集合層級：POST /posts:archiveAll（需放在 /posts/:id 之前）
router.post('/posts\\:archiveAll', async (req, res) => {
  const { count } = await postService.archiveAll();
  res.status(200).json({ archivedCount: count });
});
```

### Python (FastAPI) — 冒號原生支援

FastAPI 底層使用 Starlette，路徑參數語法為 `{param}`，**冒號不是保留字元**，
可直接寫在路徑字串中，無需任何跳脫。

```python
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import datetime

router = APIRouter()

class PublishRequest(BaseModel):
    scheduled_at: Optional[datetime.datetime] = None

# 資源層級：POST /posts/{post_id}:publish
@router.post("/posts/{post_id}:publish")
async def publish_post(post_id: str, body: PublishRequest):
    post = await post_service.get(post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found.")
    if post["status"] != "review_approved":
        raise HTTPException(status_code=409, detail={
            "code": "PRECONDITION_FAILED",
            "details": {"currentStatus": post["status"]},
        })
    return await post_service.publish(post_id, body.scheduled_at)

# 資源層級：POST /posts/{post_id}:exportZip
@router.post("/posts/{post_id}:exportZip")
async def export_post_zip(post_id: str):
    url = await post_service.export_zip(post_id)
    return {"downloadUrl": url, "expiresAt": "2026-05-21T08:00:00Z"}

# 集合層級：POST /posts:archiveAll
@router.post("/posts:archiveAll")
async def archive_all_posts():
    result = await post_service.archive_all()
    return {"archivedCount": result["count"]}
```

## 自訂方法的 OpenAPI 3.x 表達

OpenAPI 3.x 規格對路徑格式無額外限制，可**直接在路徑字串中寫入字面冒號**，
無需轉義。重點是 `operationId` 清楚命名，並與資源的 tag 一致。

```yaml
paths:
  /posts/{postId}:publish:
    post:
      operationId: posts_publish
      summary: Publish a post
      tags: [Posts]
      parameters:
        - name: postId
          in: path
          required: true
          schema: { type: string }
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                scheduledAt: { type: string, format: date-time, nullable: true }
      responses:
        "200":
          description: Post published successfully.
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Post" }
        "409":
          description: Precondition failed.
          content:
            application/json:
              schema: { $ref: "#/components/schemas/ErrorResponse" }
  # 同樣模式套用到 /posts/{postId}:exportZip、/posts:archiveAll 等。
```

> **工具相容性注意**：OpenAPI 3.x 規格允許路徑含 `:`，但部分程式碼生成工具（如舊版 `openapi-generator`）
> 和 Swagger UI 對此格式支援不一，建議在工具鏈中明確驗證。

## 反模式 (Anti-patterns)

| 反模式 | 問題 | 正確做法 |
|--------|------|----------|
| `POST /posts/{id}/publish` | `/publish` 看起來像子資源（名詞），而非動作 | `POST /posts/{id}:publish` |
| `POST /publishPost` | RPC 風格，完全脫離資源導向設計 | `POST /posts/{id}:publish` |
| `GET /posts/{id}:archive` | 歸檔是有副作用的操作，不應用 GET | `POST /posts/{id}:archive` |
| `POST /posts/{id}:setStatus` | 「更新狀態」是欄位修改，本質是 PATCH | `PATCH /posts/{id}` 帶 `{"status": "..."}` |
| `POST /posts/{id}:asyncExport` | 不用 `async` 前/後綴 | `POST /posts/{id}:exportZipLongRunning` |
| `POST /posts/{id}:getContent` | 使用了標準方法動詞 `get` | `GET /posts/{id}` 或重新設計端點 |

## 邊界情況 (Edge cases)

### 冪等性設計

POST 天然不冪等，對可重試操作（例如 `:transfer`）建議採用以下策略之一：

1. **客戶端冪等鍵**（Microsoft Azure 做法）：接受 `Repeatability-Request-ID` 標頭；
   伺服器在時間窗口內對相同 ID 的重複請求回傳相同結果。
2. **業務邏輯自然冪等**：例如 `:publish` 對已發布資源再次呼叫，應回傳 `200 OK` 或明確的 `409 Conflict`，
   並在 API 文件中聲明此行為。
3. **確認令牌 (confirmation token)**：先呼叫 `:prepareMerge` 取得單次有效令牌，再帶入 `:mergeAccounts`。

### 長時間運行的自訂方法

回傳 `202 Accepted` 並附 `Location` 標頭指向操作狀態端點（例如 `/operations/{opId}`）；
方法名稱加 `LongRunning` 後綴（例如 `:exportZipLongRunning`）讓呼叫者知道需要輪詢。

## 來源 (Sources)

- Google AIP-136 (Custom Methods): <https://google.aip.dev/136>
- Google AIP-121 (Resource-oriented design): <https://google.aip.dev/121>
- Microsoft Azure REST API Guidelines (Custom Actions): <https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md>
