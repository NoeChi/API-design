# 標準方法 (Standard HTTP Methods)

HTTP 的設計以「統一介面 (uniform interface)」為核心：任何資源都可以透過固定的方法集合操作。正確選擇方法是 RESTful API 設計的第一步，也是讓客戶端（client）安全快取、重試請求的關鍵。

---

## 規則 (Rules)

- **只用 HTTP 方法來表達動作**，不要把動詞塞進 URL（例如 `/createUser` 是反模式）。
- **GET、HEAD、OPTIONS 必須是安全的 (safe)**：伺服器狀態不得因為這些請求而改變。
- **GET、PUT、DELETE 必須是冪等的 (idempotent)**：相同請求重複執行 N 次的結果與執行一次相同。
- **POST 不具備冪等性**，需由呼叫方自行處理重試邏輯或使用冪等鍵（idempotency key）。
- **PATCH 語意是「部分更新 (partial update)」**，body 只描述要改變的欄位，不是完整資源快照。
- **回應的 status code 必須精確**，讓客戶端不必解析 body 就知道結果類型。
- 遵循 Google AIP-131（Get）、AIP-132（List）、AIP-133（Create）、AIP-134（Update）、AIP-135（Delete）對標準方法的規範，保持跨 API 一致性。

---

## 為什麼 (Why)

HTTP 方法語意經由 RFC 9110 §9 正式定義，並受到數十年的瀏覽器、代理伺服器（proxy）、CDN、測試工具廣泛支援。遵守語意的好處：

1. **快取自動化**：代理伺服器與 CDN 預設只快取安全方法（GET/HEAD）；讀取操作放在 POST 將導致快取層完全失效。
2. **安全重試**：冪等方法失敗時，SDK 或閘道（gateway）可自動重試，不會造成重複寫入。
3. **工具整合**：OpenAPI、Postman、API Gateway 依賴方法語意自動產生文件與監控指標。
4. **跨團隊一致性**：遵循 Google AIP 或 Microsoft REST API Guidelines，讓新成員無需額外學習即可上手。

---

## 各 method 詳解

### GET

| 屬性 | 值 |
|------|-----|
| 安全 (safe) | 是 |
| 冪等 (idempotent) | 是 |
| 允許請求 body | 否（RFC 9110 §9.3.1 明確不建議） |
| 典型 status code | 200（成功）、304（未修改）、404（找不到）、401/403（未授權） |

**何時使用：** 讀取單一資源或集合。對應 Google AIP-131（GetBook）和 AIP-132（ListBooks）。

**何時不該用：**
- 傳遞敏感資料（密碼、token）時，因為 URL 會被記錄在伺服器日誌與瀏覽器歷史中。
- 執行有副作用（side effect）的動作（例如傳送 email、扣款）。

**注意事項：**
- 支援 `ETag` / `Last-Modified` 讓客戶端可以做條件請求（conditional request），節省頻寬。
- 集合端點（collection endpoint）應支援分頁（pagination）參數，如 `?page_token=xxx&page_size=50`。
- 大型二進位資料（檔案下載）可搭配 `Range` 標頭做斷點續傳。

---

### POST

| 屬性 | 值 |
|------|-----|
| 安全 (safe) | 否 |
| 冪等 (idempotent) | 否 |
| 允許請求 body | 是 |
| 典型 status code | 201（已建立）、202（已接受，非同步）、200（自訂動作）、400、422 |

**何時使用：**
- 在集合下建立新資源（對應 Google AIP-133）。新建後應在回應 header 包含 `Location: /posts/42`。
- 執行無法以 CRUD 語意對應的自訂動作（custom method），例如 `POST /posts/42:publish`。
- 提交搜尋條件過於複雜（body 中有巢狀過濾器）而無法放進 GET 查詢字串的情況。

**何時不該用：**
- 讀取資源——即使 body 有過濾條件，也應優先考慮 GET + 查詢字串，或設計一個 `/search` 子資源。
- 冪等更新——應使用 PUT 或 PATCH。

**注意事項：** 非同步建立時回傳 `202 Accepted` 並附上輪詢（polling）URL；若需重試安全，可讓客戶端傳遞 `Idempotency-Key: <uuid>` 標頭，由伺服器去重（deduplication）。

---

### PUT

| 屬性 | 值 |
|------|-----|
| 安全 (safe) | 否 |
| 冪等 (idempotent) | 是 |
| 允許請求 body | 是（完整資源表示） |
| 典型 status code | 200（更新並回傳資源）、204（更新，無回應 body）、201（upsert 時建立）、404 |

**何時使用：**
- 以完整資源表示（full resource representation）取代現有資源，符合 RFC 9110 §9.3.4 的定義。
- 客戶端已持有完整的資源狀態，並想做整體替換（replace）。

**何時不該用：**
- 只想更新資源中的部分欄位——應使用 PATCH，避免意外清除未傳入的欄位。
- 資源 ID 由伺服器產生——此時應用 POST，讓伺服器指派 ID。

**注意事項：** 若支援 upsert，以 201 vs 200 區分「新建」與「更新」；建議搭配 `If-Match: "<etag>"` 做樂觀鎖（optimistic locking）避免競態條件（race condition）。

---

### PATCH

| 屬性 | 值 |
|------|-----|
| 安全 (safe) | 否 |
| 冪等 (idempotent) | 視 patch 格式而定（非必然） |
| 允許請求 body | 是（patch 文件，非完整資源） |
| 典型 status code | 200（回傳更新後資源）、204（無 body）、400、404、409、422 |

**何時使用（對應 Google AIP-134）：**
- 客戶端只需要更新資源的部分欄位，例如只修改文章標題。
- 搭配 `field_mask`（欄位遮罩）明確指定要更新的欄位，防止意外覆蓋。

**常見 body 格式：**
- **JSON Merge Patch**（RFC 7396）：最簡單，直接傳送含欲更新欄位的 JSON 物件；`null` 值代表刪除該欄位。
- **JSON Patch**（RFC 6902）：支援 add、remove、replace、move、copy、test 等操作，表達力強但較複雜。
- **Google AIP-134 field_mask**：在 body 中同時傳送 `update_mask` 欄位，列出要套用的欄位名稱。

**何時不該用：**
- 需要整體替換資源時，應用 PUT。
- 如果 patch 操作本身並不冪等（例如基於相對數值的增減），應在 body 說明或改用自訂 POST 動作。

**注意事項：** RFC 5789 要求 PATCH body 必須使用具名 patch 格式，在 `Content-Type` 明確指定（例如 `application/merge-patch+json`）；同時建議支援 `If-Match` 標頭實現樂觀鎖。

---

### DELETE

| 屬性 | 值 |
|------|-----|
| 安全 (safe) | 否 |
| 冪等 (idempotent) | 是 |
| 允許請求 body | 通常不建議 |
| 典型 status code | 204（已刪除，無 body）、200（已刪除，附說明 body）、202（非同步刪除）、404 |

**何時使用（對應 Google AIP-135）：**
- 永久移除資源，或將資源標記為已刪除（soft delete）。
- 非同步刪除時回傳 202 並提供 `Operation` 物件以供輪詢。

**何時不該用：**
- 需要級聯刪除（cascade delete）且副作用複雜——應先文件化級聯行為，或改用軟刪除搭配明確的清理（purge）API。

**注意事項：** 重複呼叫時，第一次成功回傳 204，之後若資源已不存在應回傳 404（詳見「邊界情況」章節）；若實作軟刪除（soft delete），應提供獨立的 `purge` 端點，避免語意混淆。

---

## Status code 對照表

| Code | 名稱 | 用途 | 範例情境 |
|------|------|------|----------|
| 200 | OK | 請求成功，回傳資源或操作結果 | GET /posts/1 成功 |
| 201 | Created | POST/PUT 新建資源成功 | POST /posts 建立新文章 |
| 202 | Accepted | 請求已收到，非同步處理中 | POST /posts/1:publish（觸發排程） |
| 204 | No Content | 成功但無回應 body | DELETE /posts/1、PATCH 無需回傳 |
| 400 | Bad Request | 請求語法錯誤或參數格式無效 | JSON 格式錯誤、缺少必要欄位 |
| 401 | Unauthorized | 未提供或提供無效的身分憑證 | 缺少 Authorization header |
| 403 | Forbidden | 已驗證身分，但無權限執行此操作 | 一般用戶嘗試刪除他人文章 |
| 404 | Not Found | 資源不存在 | GET /posts/99999 |
| 409 | Conflict | 請求與伺服器目前狀態衝突 | 樂觀鎖版本不符（ETag mismatch） |
| 422 | Unprocessable Entity | 語法正確但語意無效（業務邏輯校驗失敗） | title 超過 500 字、publish_at 早於現在 |
| 429 | Too Many Requests | 客戶端超過速率限制（rate limit） | 每分鐘超過 100 次請求（RFC 6585 §4） |
| 500 | Internal Server Error | 伺服器端非預期錯誤 | 資料庫連線失敗 |
| 503 | Service Unavailable | 伺服器暫時無法提供服務（過載或維護） | 部署期間暫停服務，回傳 Retry-After |

---

## 範例 (Examples)

以下範例針對 `blog posts` 資源，示範完整的 CRUD 操作。

### HTTP 原始請求與回應

**建立文章（Create — POST 201）**

```http
POST /v1/posts HTTP/1.1
Host: api.example.com
Content-Type: application/json
Authorization: Bearer <token>

{ "title": "HTTP 方法完整指南", "body": "...", "status": "draft" }
```

```http
HTTP/1.1 201 Created
Location: /v1/posts/42
Content-Type: application/json

{ "id": "42", "title": "HTTP 方法完整指南", "status": "draft", "created_at": "2026-05-20T10:00:00Z" }
```

**部分更新文章（PATCH + 樂觀鎖）**

```http
PATCH /v1/posts/42 HTTP/1.1
Content-Type: application/merge-patch+json
Authorization: Bearer <token>
If-Match: "d4a8f3c1"

{ "status": "published" }
```

```http
HTTP/1.1 200 OK
ETag: "e9b2c7d5"

{ "id": "42", "title": "HTTP 方法完整指南", "status": "published", "updated_at": "2026-05-20T11:00:00Z" }
```

**讀取與刪除（GET 200 / DELETE 204）**

```http
GET /v1/posts/42 HTTP/1.1          → HTTP/1.1 200 OK  (body: post JSON, ETag: "d4a8f3c1")
DELETE /v1/posts/42 HTTP/1.1       → HTTP/1.1 204 No Content
DELETE /v1/posts/42 HTTP/1.1       → HTTP/1.1 404 Not Found  (第二次，資源已不存在)
```

---

### Node.js (Express)

```javascript
const express = require('express');
const router = express.Router();

// 模擬資料庫
const posts = new Map();
let nextId = 1;

// CREATE — POST /posts
router.post('/posts', (req, res) => {
  const { title, body, status = 'draft' } = req.body;
  if (!title || !body) {
    return res.status(400).json({
      error: 'INVALID_ARGUMENT',
      message: 'title 與 body 為必填欄位',
    });
  }
  const id = String(nextId++);
  const post = { id, title, body, status, created_at: new Date().toISOString() };
  posts.set(id, post);
  res.status(201)
    .set('Location', `/v1/posts/${id}`)
    .json(post);
});

// READ — GET /posts/:id
router.get('/posts/:id', (req, res) => {
  const post = posts.get(req.params.id);
  if (!post) {
    return res.status(404).json({ error: 'NOT_FOUND', message: '文章不存在' });
  }
  res.status(200).json(post);
});

// LIST — GET /posts
router.get('/posts', (req, res) => {
  const page_size = Math.min(parseInt(req.query.page_size) || 20, 100);
  const items = Array.from(posts.values()).slice(0, page_size);
  res.status(200).json({ items, next_page_token: null });
});

// PATCH — PATCH /posts/:id  (JSON Merge Patch)
router.patch('/posts/:id', (req, res) => {
  const post = posts.get(req.params.id);
  if (!post) {
    return res.status(404).json({ error: 'NOT_FOUND', message: '文章不存在' });
  }
  // 拒絕客戶端嘗試修改不可變欄位
  const { id: _id, created_at: _ca, ...patch } = req.body;
  const updated = { ...post, ...patch, updated_at: new Date().toISOString() };
  posts.set(req.params.id, updated);
  res.status(200).json(updated);
});

// DELETE — DELETE /posts/:id
router.delete('/posts/:id', (req, res) => {
  if (!posts.has(req.params.id)) {
    // 資源不存在時回傳 404，讓呼叫者感知狀態
    return res.status(404).json({ error: 'NOT_FOUND', message: '文章不存在或已刪除' });
  }
  posts.delete(req.params.id);
  res.status(204).send();
});

module.exports = router;
```

---

### Python (FastAPI)

```python
from datetime import datetime, timezone
from typing import Optional
from fastapi import FastAPI, HTTPException, Response, status
from pydantic import BaseModel

app = FastAPI(title="Blog Posts API")

class PostCreate(BaseModel):
    title: str; body: str; post_status: str = "draft"

class PostPatch(BaseModel):
    title: Optional[str] = None; body: Optional[str] = None; post_status: Optional[str] = None

class Post(BaseModel):
    id: str; title: str; body: str; post_status: str
    created_at: str; updated_at: Optional[str] = None

_posts: dict[str, Post] = {}
_next_id = 1

# CREATE — 201 + Location header
@app.post("/v1/posts", response_model=Post, status_code=status.HTTP_201_CREATED)
def create_post(payload: PostCreate, response: Response):
    global _next_id
    post_id = str(_next_id); _next_id += 1
    post = Post(id=post_id, created_at=datetime.now(timezone.utc).isoformat(), **payload.model_dump())
    _posts[post_id] = post
    response.headers["Location"] = f"/v1/posts/{post_id}"
    return post

# READ — 200 / 404
@app.get("/v1/posts/{post_id}", response_model=Post)
def get_post(post_id: str):
    post = _posts.get(post_id)
    if not post: raise HTTPException(status_code=404, detail="文章不存在")
    return post

# LIST — 200 with pagination envelope
@app.get("/v1/posts")
def list_posts(page_size: int = 20):
    return {"items": list(_posts.values())[:min(page_size, 100)], "next_page_token": None}

# PATCH — JSON Merge Patch 語意，200
@app.patch("/v1/posts/{post_id}", response_model=Post)
def patch_post(post_id: str, patch: PostPatch):
    post = _posts.get(post_id)
    if not post: raise HTTPException(status_code=404, detail="文章不存在")
    data = {**post.model_dump(), **patch.model_dump(exclude_none=True),
            "updated_at": datetime.now(timezone.utc).isoformat()}
    _posts[post_id] = Post(**data)
    return _posts[post_id]

# DELETE — 204（存在時）/ 404（已刪除，AIP-135 建議）
@app.delete("/v1/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(post_id: str):
    if post_id not in _posts:
        raise HTTPException(status_code=404, detail="文章不存在或已刪除")
    del _posts[post_id]
```

---

## 反模式 (Anti-patterns)

- ❌ `GET /createPost` → ✅ `POST /posts`（動詞不應出現在 URL 中）
- ❌ `POST /getPost` → ✅ `GET /posts/{id}`（讀取操作應使用 GET，才能被快取）
- ❌ `POST /deletePost` → ✅ `DELETE /posts/{id}`（使用對應方法，讓閘道與日誌可區分操作類型）
- ❌ `PUT /posts/42` with body `{ "status": "published" }` → ✅ `PATCH /posts/42`（PUT 必須傳完整資源；只傳部分欄位會導致未傳欄位被清空）
- ❌ `DELETE /posts/42` 回傳 `204` 不管資源是否存在 → ✅ 第一次刪除 `204`，之後 `404`（讓呼叫者得知資源狀態）
- ❌ 所有錯誤都回傳 `400 Bad Request` → ✅ 區分 400（格式錯誤）/ 422（語意錯誤）/ 409（衝突）/ 404（不存在）
- ❌ 在 GET 請求的 body 中傳送過濾條件 → ✅ 使用查詢字串（query string），或設計 `POST /posts:search` 自訂方法

---

## 邊界情況 (Edge cases)

### 409 Conflict vs 422 Unprocessable Entity 的差異

| | 409 Conflict | 422 Unprocessable Entity |
|---|---|---|
| **觸發原因** | 請求與伺服器**目前狀態**衝突 | 請求語法正確，但**違反業務規則** |
| **典型情境** | ETag 不符（樂觀鎖）、email 重複 | `rating > 5`、`end_date < start_date` |
| **客戶端應對** | 先 GET 取得最新狀態，合併後重試 | 修改 payload，不應直接重試 |

**簡記**：409 是**狀態衝突**（外部衝突，先讀再寫），422 是**輸入語意錯誤**（自身邏輯問題）。

### DELETE 重複呼叫的處理

RFC 9110 §9.1 定義冪等性：相同請求 N 次後伺服器的最終狀態與執行一次相同。DELETE 符合此定義——資源最終都是「不存在」狀態——但**回應碼仍應反映實際發生了什麼**：

- 第一次（資源存在）：`204 No Content`
- 第二次以後（已不存在）：`404 Not Found`

Google AIP-135 明確建議用 404 而非靜默 204，因為 404 讓呼叫者確認資源確實不存在，而非懷疑請求是否到達伺服器。兩種做法均可接受，但應在 API 文件中明確說明。

---

## 來源 (Sources)

- RFC 9110 — HTTP Semantics: https://www.rfc-editor.org/rfc/rfc9110
- RFC 7231 — HTTP/1.1 Semantics and Content (superseded by RFC 9110): https://www.rfc-editor.org/rfc/rfc7231
- RFC 5789 — PATCH Method for HTTP: https://www.rfc-editor.org/rfc/rfc5789
- RFC 6585 — Additional HTTP Status Codes (429, 428, 431, 511): https://www.rfc-editor.org/rfc/rfc6585
- RFC 7396 — JSON Merge Patch: https://www.rfc-editor.org/rfc/rfc7396
- RFC 6902 — JavaScript Object Notation (JSON) Patch: https://www.rfc-editor.org/rfc/rfc6902
- Google AIP-131 — Standard methods: Get: https://google.aip.dev/131
- Google AIP-132 — Standard methods: List: https://google.aip.dev/132
- Google AIP-133 — Standard methods: Create: https://google.aip.dev/133
- Google AIP-134 — Standard methods: Update: https://google.aip.dev/134
- Google AIP-135 — Standard methods: Delete: https://google.aip.dev/135
- Microsoft REST API Guidelines: https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md
