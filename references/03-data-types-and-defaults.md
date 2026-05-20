# 資料型別與預設值 (Data Types and Defaults)

在 API 設計中，選擇正確的資料型別 (data type) 並明確宣告預設值 (default value)，
是確保跨語言、跨平台互通性的基礎。以下整理時間、貨幣、列舉、布林值、ID 與
可選欄位的核心規範，並附上部落格 (blog) 領域的實作範例。

## 規則 (Rules)

### 1. 時間欄位 (Time fields)
- 所有時間欄位一律使用 **RFC 3339** 格式的字串，例如 `"2026-05-20T10:00:00Z"`。
- 時區永遠以 UTC 表示，`Z` 後綴不可省略；禁止使用本地時區偏移 (local offset) 或
  Unix epoch 整數。
- 字串中的日期與時間分隔符 `T` 必須大寫（Zalando 規範明確要求），時區標記 `Z`
  同樣大寫。
- 欄位命名建議加上 `_at` 後綴（`published_at`、`created_at`），使語意清晰。

### 2. 貨幣與金額 (Money and currency)
- 金額 (amount) 使用 **字串** 而非浮點數 (float)，以避免 IEEE 754 浮點精度損失。
- 幣別 (currency) 以 **ISO 4217** 三碼大寫字母表示（`"USD"`、`"TWD"`），
  欄位名稱建議為 `currency`。
- 金額與幣別必須成對出現，合法結構為：
  ```json
  { "amount": "2.99", "currency": "USD" }
  ```
- 永遠不要用單一浮點欄位儲存金額，亦不要省略幣別欄位。

### 3. 列舉 (Enums)
- 列舉值使用 **UPPER_SNAKE_CASE** 字串（`"DRAFT"`、`"PUBLISHED"`）。
  這與一般屬性名稱的小寫命名形成視覺區隔，便於辨識（Zalando 規範建議）。
- 為確保向前相容 (forward compatibility)，每個可擴充的列舉必須包含一個
  `"UNSPECIFIED"` 預設值；當客戶端收到未知的列舉值時，應將其視為 `UNSPECIFIED`
  而非拋出錯誤。
- 列舉值的含義必須在 API 文件中逐一說明，不得以數字替代。

### 4. 可選欄位 (Optional fields)
- 可選欄位未提供時，應在回應中**省略**或顯式設為 `null`。
- 嚴禁使用「魔術值 (magic values)」表示未設定，例如：
  - 空字串 `""` 代表「無值」
  - `-1` 或 `0` 代表「未指定」
  - `"N/A"` 代表「不適用」
- 客戶端省略某欄位時，伺服器應套用文件中明確宣告的預設值，
  而非依賴隱含行為。

### 5. 布林值命名 (Boolean naming)
- 布林欄位使用**正向語意 (positive phrasing)**，讓 `true` 代表「功能啟用」或
  「狀態成立」（例如 `isPinned`、`isPublished`），而非 `notPublished`、
  `isNotVisible`。
- 正向語意降低雙重否定的閱讀負擔，也讓預設值 `false` 具有合理的「未啟用」語意。
- 依 Google AIP-140，布林欄位在 JSON 表現中建議以 camelCase 命名
  （`isPublished`）；在 Protobuf 等後端定義中則使用 snake_case（`is_published`）。

### 6. 預設值 (Default values)
- 所有欄位的預設值必須在 API 文件（或 OpenAPI schema 的 `default` 屬性）中
  **明確宣告**；不允許「伺服器端隱含預設」。
- 當客戶端在請求 (request) 中省略某欄位，伺服器套用預設值後，
  回應 (response) 中應回傳實際生效的值，而非繼續省略。

### 7. ID 欄位 (Identifier fields)
- 資源 ID (resource ID) 使用**字串 (string)** 型別；整數只用於計數或數量。
- 字串 ID 應為不透明 (opaque)：客戶端不應假設其格式或可排序性；
  UUID v4（RFC 4122）是常見選擇，格式為 `"550e8400-e29b-41d4-a716-446655440000"`。
- 禁止將資料庫自增整數 (auto-increment integer) 直接暴露為 API ID，
  以防止資源枚舉攻擊 (enumeration attack)。

---

## 為什麼 (Why)

RFC 3339 字串在 HTTP 日誌與錯誤訊息中可直接閱讀，且與 ISO 8601 完全相容；
epoch 整數在跨語言反序列化時容易發生精度差異，本地時區偏移則因夏令時切換而
引發歧義，因此時間欄位一律使用 UTC 字串。金額方面，IEEE 754 浮點數的精度問題
（`0.1 + 0.2 ≠ 0.3`）在財務場景中不可接受；字串表示的十進位數字由接收端以
Decimal 型別解析，可完整保留精度。

UPPER_SNAKE_CASE 字串列舉比整數列舉可讀性高，且新增值時舊客戶端不必崩潰，
只需把未知值視為 `UNSPECIFIED`。魔術值（`-1`、`""`）是隱性契約，在多語言實作
或團隊交接時極易產生誤解，應以 `null` 或省略欄位取代。整數 ID 洩漏資料庫細節，
並在 JavaScript 的 `Number.MAX_SAFE_INTEGER`（2^53 − 1）邊界發生截斷，
字串 UUID 既不透明又無此限制。

---

## 範例 (Examples)

### HTTP

**POST /posts — 建立付費文章（請求 / 回應）**

```http
POST /posts HTTP/1.1
Content-Type: application/json

{
  "title": "Understanding RFC 3339",
  "status": "DRAFT",
  "isPinned": false,
  "price": { "amount": "2.99", "currency": "USD" }
}

HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Understanding RFC 3339",
  "status": "DRAFT",
  "isPinned": false,
  "wordCount": 0,
  "publishedAt": null,
  "createdAt": "2026-05-20T08:00:00Z",
  "price": { "amount": "2.99", "currency": "USD" }
}
```

**PATCH /posts/{id} — 發佈文章（請求 / 回應）**

```http
PATCH /posts/550e8400-e29b-41d4-a716-446655440000 HTTP/1.1
Content-Type: application/json

{ "status": "PUBLISHED", "publishedAt": "2026-05-20T08:30:00Z",
  "wordCount": 1240, "isPinned": true }

HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "PUBLISHED",
  "isPinned": true,
  "wordCount": 1240,
  "publishedAt": "2026-05-20T08:30:00Z",
  "createdAt": "2026-05-20T08:00:00Z",
  "price": { "amount": "2.99", "currency": "USD" }
}
```

---

### Node.js (Express)

```javascript
const express = require('express');
const { randomUUID } = require('crypto');
const app = express();
app.use(express.json());
const posts = new Map();
const VALID_STATUSES = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'UNSPECIFIED']);

function applyDefaults(body) {
  return {
    id: randomUUID(),                         // 字串 UUID，不使用自增整數
    title: body.title,
    status: body.status ?? 'DRAFT',           // 明確預設值：DRAFT
    isPinned: body.isPinned ?? false,         // 正向語意布林，預設 false
    wordCount: body.wordCount ?? 0,           // 整數用於計數
    publishedAt: body.publishedAt ?? null,    // 可選欄位：null，非 "" 或 -1
    createdAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), // RFC 3339 UTC
    price: body.price
      ? {
          amount: String(body.price.amount),  // 金額轉字串，保留精度
          currency: body.price.currency,      // ISO 4217 幣別碼
        }
      : null,
  };
}

app.post('/posts', (req, res) => {
  const { status } = req.body;

  // 列舉驗證
  if (status && !VALID_STATUSES.has(status)) {
    return res.status(400).json({
      error: `Invalid status. Must be one of: ${[...VALID_STATUSES].join(', ')}`
    });
  }

  const post = applyDefaults(req.body);
  posts.set(post.id, post);
  res.status(201).json(post);
});

app.listen(3000);
```

---

### Python (FastAPI)

```python
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, field_validator

app = FastAPI()

# 列舉定義：UPPER_SNAKE_CASE 字串值，含 UNSPECIFIED 預設
class PostStatus(str, Enum):
    UNSPECIFIED = "UNSPECIFIED"
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class Money(BaseModel):
    amount: str    # 字串保留精度，例如 "2.99"
    currency: str  # ISO 4217 三碼大寫，例如 "USD"

    @field_validator("amount")
    @classmethod
    def valid_decimal(cls, v: str) -> str:
        Decimal(v)   # 格式錯誤時拋出 InvalidOperation
        return v

    @field_validator("currency")
    @classmethod
    def valid_iso4217(cls, v: str) -> str:
        if len(v) != 3 or not v.isupper():
            raise ValueError("currency 必須為 ISO 4217 三碼大寫")
        return v


class PostCreate(BaseModel):
    title: str
    status: PostStatus = PostStatus.DRAFT  # 明確預設：DRAFT
    is_pinned: bool = False                # 正向語意，預設 False
    word_count: int = 0                    # 整數用於計數
    published_at: Optional[str] = None    # 可選：RFC 3339 或 null
    price: Optional[Money] = None


class PostResponse(PostCreate):
    id: str          # 字串 UUID（不透明）
    created_at: str  # RFC 3339 UTC


db: dict[str, PostResponse] = {}


def now_utc() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@app.post("/posts", response_model=PostResponse, status_code=201)
def create_post(body: PostCreate) -> PostResponse:
    post = PostResponse(id=str(uuid.uuid4()), created_at=now_utc(), **body.model_dump())
    db[post.id] = post
    return post
```

---

## 反模式 (Anti-patterns)

- ❌ `"publishedAt": 1748329800` (epoch 整數) → ✅ `"publishedAt": "2026-05-20T08:30:00Z"` (RFC 3339 字串)
- ❌ `"publishedAt": "2026-05-20T16:30:00+08:00"` (本地時區) → ✅ `"publishedAt": "2026-05-20T08:30:00Z"` (UTC)
- ❌ `"price": 2.99` (浮點金額) → ✅ `{ "amount": "2.99", "currency": "USD" }` (字串 + 幣別)
- ❌ `"status": 1` (整數列舉) → ✅ `"status": "PUBLISHED"` (UPPER_SNAKE_CASE 字串)
- ❌ `"publishedAt": ""` (空字串表示未設定) → ✅ `"publishedAt": null` 或省略此欄位
- ❌ `"wordCount": -1` (魔術值表示未知) → ✅ `"wordCount": null` 或省略
- ❌ `"notPublished": true` (雙重否定布林) → ✅ `"isPublished": false` (正向語意)
- ❌ `"id": 42` (整數 ID 暴露自增主鍵) → ✅ `"id": "550e8400-e29b-41d4-a716-446655440000"` (字串 UUID)
- ❌ `"status": "draft"` (小寫列舉) → ✅ `"status": "DRAFT"` (UPPER_SNAKE_CASE)
- ❌ 文件中未宣告預設值，依賴伺服器隱含行為 → ✅ 在 OpenAPI schema 的 `default` 屬性或 API 文件中明確宣告

---

## 邊界情況 (Edge cases)

- **時間精度 (timestamp precision)：** RFC 3339 允許毫秒（`"2026-05-20T08:30:00.123Z"`）；若 API 只用到秒，需在文件中明確說明，避免客戶端解析差異。
- **未來時間 (future timestamps)：** `publishedAt` 可為未來時間（排程發佈）。伺服器應驗證格式，但除非業務規則禁止，否則不應拒絕未來時間戳。
- **零金額 (zero amount)：** `"amount": "0.00"` 是合法值（免費文章），與「未設定價格」（`price: null`）語意不同，不可混用。
- **布林與三態 (boolean vs. tri-state)：** 需要「是/否/未知」三態時，改用列舉（`"YES"`、`"NO"`、`"UNKNOWN"`）；Zalando 規範要求布林不可為 `null`。
- **貨幣精度 (currency precision)：** 各幣別法定小數位不同（JPY 無小數位、USD 兩位）；API 應在文件中說明支援的最大小數位，顯示格式由客戶端依 ISO 4217 決定。
- **可排序 ID (sortable IDs)：** UUID v4 不保證字典序與建立時間一致；若業務需要可排序 ID，應在文件中宣告並選用 ULID 等方案，而非假設 UUID 有序。

---

## 來源 (Sources)

- Google AIP-140 (Field names): <https://google.aip.dev/140>
- Google AIP-143 (Standardized fields – currency): <https://google.aip.dev/143>
- Google AIP-144 (Repeated fields): <https://google.aip.dev/144>
- Google AIP-145 (Ranges): <https://google.aip.dev/145>
- Zalando RESTful API Guidelines: <https://opensource.zalando.com/restful-api-guidelines/>
- RFC 3339 – Date and Time on the Internet: <https://www.rfc-editor.org/rfc/rfc3339>
- RFC 4122 – A Universally Unique IDentifier (UUID) URN Namespace: <https://www.rfc-editor.org/rfc/rfc4122>
- ISO 4217 – Currency codes: <https://www.iso.org/iso-4217-currency-codes.html>
- ISO 8601 – Date and time format: <https://www.iso.org/iso-8601-date-and-time-format.html>
