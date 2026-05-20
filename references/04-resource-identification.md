# 資源識別 (Resource Identification)

## 規則 (Rules)

- **對外識別碼 (External ID) 使用 UUID v4 或 ULID**：絕對不能以資料庫自動遞增整數 (auto-increment integer) 作為 API 公開的識別碼。自動遞增整數會洩漏業務指標（例如訂單總量）並且容易遭受枚舉攻擊 (enumeration attack)。
- **URL 中的 ID 視為不透明字串 (opaque string)**：客戶端 (client) 不得假設 ID 的內部結構，亦不應嘗試解析或產生 ID。ID 的格式屬於伺服器的內部決策。
- **複合鍵 (composite key) 或自然鍵 (natural key) 合併為單一識別碼**：不要在 URL 路徑中暴露多個鍵欄位。將多個欄位組合成一個不透明識別碼後對外提供。
- **跨區域 (cross-region) 或跨服務 (cross-service) 的識別碼使用完整資源名稱 (full resource name) 或加上型別前綴 (type prefix)**：確保識別碼本身即可辨識其所屬資源型別，而不依賴上下文推斷。
- **ID 格式必須納入 API 文件並保持穩定**：客戶端依賴格式的一致性。一旦公開某種格式，就必須在下一個主要版本 (major version) 之前維持不變。
- **ID 中絕對不能包含個人識別資訊 (PII, Personally Identifiable Information)**：電子郵件 (email)、電話號碼或姓名等 PII 不得出現在識別碼或 URL 路徑中，避免在伺服器日誌和瀏覽器歷史中洩漏。

---

## 為什麼 (Why)

### 枚舉攻擊與業務指標洩漏

當 API 使用 `GET /orders/1001`、`GET /orders/1002` 這類自動遞增整數時，攻擊者只需按順序遞增數字，就可以嘗試存取其他使用者的資源。OWASP API Security Top 10 將此類漏洞列為 **API1:2023 — Broken Object Level Authorization (BOLA)**，也稱為不安全直接物件參考 (Insecure Direct Object Reference, IDOR)。即使伺服器端有適當的授權檢查，連續整數本身也會讓外部觀察者推算出業務規模（例如每日新增訂單量）。

### UUID v4 的特性

RFC 4122 定義的 UUID (Universally Unique Identifier) 版本 4 由 128 個隨機位元組成，以 `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx` 的格式呈現。其碰撞機率極低，且不含任何時間或序列資訊，因此無法被枚舉。UUID v4 已廣泛被各語言與資料庫支援，是安全對外識別碼的基礎選擇。

### ULID 的優勢

ULID (Universally Unique Lexicographically Sortable Identifier) 規格定義了一種 128 位元的識別碼，由 48 位元的毫秒時間戳記 (millisecond timestamp) 與 80 位元的隨機性 (randomness) 構成，以 Crockford's Base32 編碼後輸出 26 個字元。相較於 UUID v4，ULID 具備以下優點：

1. **字典排序 (lexicographic sort)**：同一毫秒內產生的 ULID，依字典序排列即為時間序，對於需要以 ID 作為游標分頁 (cursor-based pagination) 的場景特別有利。
2. **不含連字號**：較 UUID 更緊湊，適合放入 URL 路徑而不顯冗長。
3. **保有隨機性**：80 位元的隨機性使得 ULID 同樣難以枚舉。

### 不透明字串的必要性

RFC 3986 定義了 URI (Uniform Resource Identifier) 的通用語法，其中路徑區段 (path segment) 僅對路徑本身賦予結構意義；路徑中的個別值 (例如識別碼) 的格式則完全由 API 擁有者定義。若客戶端開始依賴 ID 的內部結構（如解析前幾碼來判斷資源型別），等同於引入了隱性耦合 (implicit coupling)。一旦伺服器調整 ID 的格式，客戶端即會損壞，而 API 文件通常不會明確禁止此行為，因此最佳做法是在文件中明確聲明「ID 為不透明字串，客戶端不得解析其結構」。

### 複合鍵的封裝

許多業務實體在資料庫層以複合主鍵 (composite primary key) 區分，例如以 `(tenant_id, user_id)` 同時標識一個租戶成員。若直接在 URL 呈現為 `/tenants/{tenant_id}/users/{user_id}`，會使路徑在語意上同時代表「巢狀關係」與「識別碼」，造成混淆，且難以跨資源型別穩定引用同一實體。建議在後端將複合鍵對應至單一不透明識別碼，例如 `/memberships/{membershipId}`，讓路徑結構更清晰，也易於在不同情境下引用。

### 完整資源名稱 (Full Resource Name)

Google AIP-122 規範了資源名稱的格式：`{collection}/{resource_id}/{sub_collection}/{sub_resource_id}`，例如 `posts/abc123/comments/def456`。當識別碼需要跨服務或跨區域傳遞時，僅傳遞一個裸識別碼（如 `def456`）會失去上下文——接收方不知道這個 ID 屬於哪種資源。完整資源名稱讓型別資訊隨識別碼一起傳遞，使分散式系統中的服務能自我描述地引用資源，而無需依賴其他旁帶資訊 (out-of-band information)。

---

## 範例 (Examples)

### HTTP

以下範例展示正確與錯誤的識別碼在 HTTP 請求中的呈現方式。

```http
### 正確：使用 ULID 作為文章識別碼
GET /posts/01HK8XYZABCDE12345FGHIJK01 HTTP/1.1
Host: api.example.com
Authorization: Bearer <token>

### 正確：使用 UUID v4 作為評論識別碼（完整資源名稱形式）
GET /posts/01HK8XYZABCDE12345FGHIJK01/comments/f47ac10b-58cc-4372-a567-0e02b2c3d479 HTTP/1.1
Host: api.example.com
Authorization: Bearer <token>

### 錯誤：暴露自動遞增整數
# GET /posts/1023 HTTP/1.1  ← 不應這樣使用
```

### Node.js (Express)

```javascript
const express = require('express');
const { ulid } = require('ulid');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

// 資料層以內部自動遞增 ID 儲存，對外僅暴露 publicId
const posts = new Map(); // publicId (ULID) -> post object

// 建立文章：產生 ULID 作為對外識別碼
router.post('/posts', async (req, res) => {
  const publicId = ulid(); // 例如 "01HK8XYZABCDE12345FGHIJK01"
  const post = {
    publicId,
    title: req.body.title,
    content: req.body.content,
    authorId: req.user.id,
  };
  posts.set(publicId, post);

  // 回應中僅回傳 publicId，不回傳資料庫內部 row ID
  res.status(201).json({ id: publicId, title: post.title });
});

// 取得文章：以 ULID 查詢，不允許任何整數路徑
router.get('/posts/:postId', async (req, res) => {
  const { postId } = req.params;

  // 驗證格式為合法的 ULID（26 個 Crockford Base32 字元）
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(postId)) {
    return res.status(400).json({ error: 'Invalid post ID format.' });
  }

  const post = posts.get(postId);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  // 授權檢查：確保請求者有權限存取此資源（防止 BOLA）
  if (post.authorId !== req.user.id && !req.user.isAdmin) {
    return res.status(403).json({ error: 'Forbidden.' });
  }

  res.json({ id: post.publicId, title: post.title, content: post.content });
});

module.exports = router;
```

### Python (FastAPI)

```python
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel
import uuid
import re

app = FastAPI()

# 模擬資料庫：以 UUID v4 作為對外識別碼
fake_db: dict[str, dict] = {}

UUID_V4_PATTERN = re.compile(
    r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
)


class PostCreate(BaseModel):
    title: str
    content: str


class PostResponse(BaseModel):
    id: str          # 對外識別碼：UUID v4（不透明字串）
    title: str
    content: str


@app.post("/posts", response_model=PostResponse, status_code=201)
def create_post(body: PostCreate):
    """建立文章，回傳 UUID v4 作為識別碼，不暴露資料庫內部序號。"""
    public_id = str(uuid.uuid4())
    fake_db[public_id] = {
        "id": public_id,
        "title": body.title,
        "content": body.content,
    }
    return fake_db[public_id]


@app.get("/posts/{post_id}", response_model=PostResponse)
def get_post(post_id: str):
    """
    以 UUID v4 格式的識別碼取得文章。
    路徑參數視為不透明字串；格式驗證只確保安全性，
    不代表客戶端可依賴此正規表達式。
    """
    if not UUID_V4_PATTERN.match(post_id):
        raise HTTPException(status_code=400, detail="Invalid post ID format.")

    post = fake_db.get(post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found.")

    return post


@app.get("/posts/{post_id}/comments/{comment_id}")
def get_comment(post_id: str, comment_id: str):
    """
    完整資源名稱 (full resource name) 模式：
    路徑即為 posts/{post_id}/comments/{comment_id}，
    型別資訊由路徑層次表達，識別碼仍為不透明字串。
    """
    if not UUID_V4_PATTERN.match(post_id) or not UUID_V4_PATTERN.match(comment_id):
        raise HTTPException(status_code=400, detail="Invalid ID format.")
    # ... 查詢邏輯省略
    return {"post_id": post_id, "comment_id": comment_id}
```

---

## 反模式 (Anti-patterns)

- ❌ `GET /posts/1023` — 暴露自動遞增整數，易受枚舉攻擊 → ✅ `GET /posts/01HK8XYZABCDE12345FGHIJK01`（ULID）

- ❌ `GET /users/jane.doe@example.com` — 將 PII（電子郵件）放入 URL，洩漏於伺服器日誌與瀏覽器歷史 → ✅ `GET /users/f47ac10b-58cc-4372-a567-0e02b2c3d479`（UUID v4）

- ❌ `GET /tenants/acme/users/42` — 複合鍵直接拆開於路徑，客戶端需同時持有兩個鍵才能引用此資源 → ✅ `GET /memberships/01HK8XYZABCDE12345FGHIJK02`（封裝為單一不透明識別碼）

- ❌ `GET /posts/tenant_acme__seq_1023` — 在 ID 中嵌入可解析的結構，客戶端可能開始依賴此格式 → ✅ ID 以不透明字串呈現，型別或租戶資訊應由路徑層次或完整資源名稱表達

- ❌ `GET /posts/2024-01-15-my-post-title`（slug 作為識別碼）— 自然鍵 (natural key) 可能因業務需求改變（標題可修改），造成 URL 失效 → ✅ 使用不可變的不透明識別碼；slug 可作為查詢參數或別名，但資源的規範 URL 應基於不透明 ID

- ❌ 於回應中同時回傳內部 DB 主鍵（如 `"dbId": 1023`）與對外 ID — 洩漏內部實作細節 → ✅ 僅回傳對外識別碼，內部 ID 不出現在任何 API 回應中

---

## 邊界情況 (Edge cases)

- **ULID 毫秒內的單調性 (monotonicity)**：ULID 規格要求同一毫秒內產生多個 ULID 時，後產生的識別碼必須嚴格大於前一個（隨機部分遞增）。若使用不支援此行為的函式庫，同毫秒批次建立資源後以識別碼排序可能產生非時間序結果。選用函式庫時應確認是否實作了單調遞增 (monotonic) 的 ULID 產生器。

- **UUID 大小寫正規化**：UUID 標準（RFC 4122）未強制規定大小寫，但習慣上以小寫十六進位表示。若 API 接受使用者傳入的 UUID，應在比對前統一正規化為小寫，避免 `F47AC10B-...` 與 `f47ac10b-...` 被視為不同資源。

- **識別碼長度與資料庫索引效能**：ULID 的 26 字元字串或 UUID 的 36 字元字串（含連字號）作為資料庫主鍵時，索引大小與插入效能皆不如整數。可於資料庫內部使用二進位格式（UUID 儲存為 `BINARY(16)`、ULID 儲存為 `BINARY(16)`），對外 API 仍以字串形式呈現。這樣可兼顧效能與安全性。

- **跨服務傳遞時的型別歧義**：若事件匯流排 (event bus) 或訊息佇列 (message queue) 中傳遞裸識別碼（如 `"resourceId": "01HK8XYZ..."`），下游服務可能不知道這個 ID 屬於哪種資源。此時應以完整資源名稱形式傳遞（如 `"resourceName": "posts/01HK8XYZ..."`），或在訊息 schema 中明確包含 `"resourceType"` 欄位。

- **識別碼遷移 (migration)**：若舊系統使用整數 ID 且已對外公開，遷移至 UUID/ULID 時應提供雙重識別碼過渡期，但必須在 API 文件中明確標示舊格式為棄用 (deprecated)，並設定明確的下線日期，避免客戶端永久依賴舊格式。

- **URL 安全字元**：ULID 使用 Crockford's Base32，字元集為 `[0-9A-Z]`（排除 `I`、`L`、`O`、`U` 以避免視覺混淆），不需 URL 百分比編碼 (percent-encoding)，可安全置於 URL 路徑中。UUID 的連字號 `-` 亦為 RFC 3986 定義的「unreserved characters」，同樣無需編碼。

---

## 來源 (Sources)

- RFC 4122 — *A Universally Unique IDentifier (UUID) URN Namespace*: <https://www.rfc-editor.org/rfc/rfc4122>
- RFC 3986 — *Uniform Resource Identifier (URI): Generic Syntax*: <https://www.rfc-editor.org/rfc/rfc3986>
- Google AIP-122 — *Resource names*: <https://google.aip.dev/122>
- Google AIP-148 — *Standard fields*: <https://google.aip.dev/148>
- ULID Specification: <https://github.com/ulid/spec>
- OWASP API Security Top 10 — *API1:2023 Broken Object Level Authorization (BOLA)*: <https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/>
