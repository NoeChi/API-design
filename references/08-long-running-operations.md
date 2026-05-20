# 耗時操作 (Long-Running Operations / LRO)

## 規則 (Rules)

- 任何預期執行時間超過 200ms、或明確屬於非同步 (asynchronous) 性質的操作，都應回傳 `202 Accepted` 加上 Operation 物件，而非讓客戶端 (client) 無限等待。
- Operation 物件必須包含四個欄位：`name`、`done`、`metadata`、`result | error`（後兩者為聯集 union type）。
- 客戶端透過 `GET /operations/{operationId}` 輪詢 (poll) 目前狀態。
- 取消 (cancellation) 使用自訂方法 (custom method)：`POST /operations/{operationId}:cancel`。
- 觸發同一操作的請求應支援冪等性 (idempotency)；建議客戶端在 `POST` 請求中帶入唯一的 `Idempotency-Key` 標頭，讓伺服器在重複請求時回傳同一個 Operation，而不會重複執行。
- Operation 的生命週期 (lifecycle)、過期時間 (TTL)、以及結果保留時長應在 API 文件中明確說明；建議操作完成後至少保留 24 小時，長期服務建議保留 30 天。
- 單一 API 服務不應自行定義一套與其他服務不相容的 LRO 介面；應遵循統一的 Operation 結構以降低客戶端整合成本。

---

## 為什麼 (Why)

當伺服器收到一個需要長時間執行的請求時，若選擇同步 (synchronous) 等待直到完成，會帶來幾個嚴重問題：

1. **連線逾時 (timeout)**：HTTP 連線、負載平衡器 (load balancer)、以及客戶端本身都設有逾時限制。一個需要 60 秒的操作，在大多數環境下根本撐不到完成。
2. **重試風暴 (retry storm)**：客戶端在連線逾時後通常會自動重試，導致伺服器收到大量重複請求，進一步加重負擔。
3. **連線資源浪費**：一條 HTTP/1.1 連線在等待期間佔用了伺服器與客戶端雙方的 socket (套接字) 資源，對高並發 (high concurrency) 系統尤為不利。
4. **可觀測性不足**：同步等待的模式下，中間進度 (progress) 無從傳遞；一旦失敗，客戶端也難以得知是哪個步驟出了問題。

RFC 7231 §6.3.3 定義了 `202 Accepted` 語意：伺服器已接受請求、但尚未完成處理。這個狀態碼正是為非同步操作設計，讓伺服器得以立即釋放連線，由客戶端自行決定何時回來查詢結果。

---

## Operation 物件結構

以下為 Operation 的 JSON Schema (JSON 綱要) 示意：

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Operation",
  "type": "object",
  "required": ["name", "done"],
  "properties": {
    "name": {
      "type": "string",
      "description": "操作的唯一識別名稱，格式建議為 operations/{uuid}。"
    },
    "done": {
      "type": "boolean",
      "description": "true 表示操作已結束（成功或失敗）；false 表示仍在進行中。"
    },
    "metadata": {
      "type": "object",
      "description": "操作期間的進度資訊，例如已處理筆數、預估剩餘時間等。結構由各 API 自行定義。",
      "properties": {
        "progressPercent": { "type": "integer", "minimum": 0, "maximum": 100 },
        "stage": { "type": "string" },
        "createTime": { "type": "string", "format": "date-time" },
        "updateTime": { "type": "string", "format": "date-time" }
      }
    },
    "result": {
      "type": "object",
      "description": "僅在 done=true 且操作成功時出現。內容為操作的最終產出，結構由各 API 定義。"
    },
    "error": {
      "type": "object",
      "description": "僅在 done=true 且操作失敗時出現；與 result 互斥。",
      "required": ["code", "message"],
      "properties": {
        "code": { "type": "integer", "description": "HTTP 狀態碼或應用層錯誤碼。" },
        "message": { "type": "string", "description": "人類可讀的錯誤訊息。" },
        "details": { "type": "array", "items": { "type": "object" } }
      }
    }
  },
  "if": { "properties": { "done": { "const": true } } },
  "then": {
    "oneOf": [
      { "required": ["result"] },
      { "required": ["error"] }
    ]
  }
}
```

**欄位語意說明：**

| 欄位 | 必要性 | 說明 |
|------|--------|------|
| `name` | 必填 | 全域唯一識別符；客戶端用此值建構輪詢 URL。 |
| `done` | 必填 | 操作是否結束，初始值為 `false`。 |
| `metadata` | 選填 | 進行中的進度資訊；即使 `done=false` 也應盡量填寫。 |
| `result` | 條件必填 | `done=true` 且成功時必填，與 `error` 互斥。 |
| `error` | 條件必填 | `done=true` 且失敗時必填，與 `result` 互斥。 |

---

## 完整流程 (Full Lifecycle)

### 步驟一：客戶端發起操作

```http
POST /posts/post_123:exportZip HTTP/1.1
Host: api.example.com
Content-Type: application/json
Idempotency-Key: client-req-20240520-001

{
  "format": "zip",
  "includeMedia": true
}
```

伺服器立即回傳 `202 Accepted`，並附上 `Location` 標頭 (header) 指向 Operation 端點：

```http
HTTP/1.1 202 Accepted
Content-Type: application/json
Location: /operations/op_abc789

{
  "name": "operations/op_abc789",
  "done": false,
  "metadata": {
    "stage": "queued",
    "progressPercent": 0,
    "createTime": "2024-05-20T10:00:00Z",
    "updateTime": "2024-05-20T10:00:00Z"
  }
}
```

若客戶端因網路中斷重送同一請求（帶相同 `Idempotency-Key`），伺服器應回傳原本的 Operation，而不應重複觸發匯出作業。

### 步驟二：客戶端輪詢

客戶端依 `Location` 標頭週期性輪詢（建議採指數退避 exponential backoff，初始 1 秒，上限 30 秒）：

```http
GET /operations/op_abc789 HTTP/1.1
Host: api.example.com
```

操作進行中時回傳（HTTP `200 OK`，`done: false`）：

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "name": "operations/op_abc789",
  "done": false,
  "metadata": {
    "stage": "compressing",
    "progressPercent": 45,
    "createTime": "2024-05-20T10:00:00Z",
    "updateTime": "2024-05-20T10:00:15Z"
  }
}
```

### 步驟三：操作完成

操作成功時（`done: true` + `result`）：

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "name": "operations/op_abc789",
  "done": true,
  "metadata": {
    "stage": "completed",
    "progressPercent": 100,
    "createTime": "2024-05-20T10:00:00Z",
    "updateTime": "2024-05-20T10:00:42Z"
  },
  "result": {
    "downloadUrl": "https://cdn.example.com/exports/post_123_20240520.zip",
    "expiresAt": "2024-05-21T10:00:42Z",
    "sizeBytes": 5242880
  }
}
```

### 步驟四：取消操作

如果客戶端希望在操作完成前中止：

```http
POST /operations/op_abc789:cancel HTTP/1.1
Host: api.example.com
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "name": "operations/op_abc789",
  "done": true,
  "metadata": {
    "stage": "cancelled",
    "progressPercent": 45,
    "createTime": "2024-05-20T10:00:00Z",
    "updateTime": "2024-05-20T10:00:30Z"
  },
  "error": {
    "code": 499,
    "message": "Operation cancelled by client request."
  }
}
```

---

## 替代方案 (Alternatives)

### Webhook Callback（推播通知）

客戶端在觸發操作時提供一個回呼 URL (callback URL)；伺服器在操作完成後主動發送 HTTP `POST` 通知。此模式適合操作時間不確定、不適合長時間輪詢的場景。

設計重點：
- Webhook 通知的 payload 應與 Operation 物件結構一致，方便客戶端統一處理。
- 伺服器應提供重試機制（如回呼失敗則以指數退避重試，最多 N 次）。
- 客戶端應驗證通知的合法性（如 HMAC 簽名），防止偽造請求。

### SSE (Server-Sent Events) / WebSocket

若客戶端需要即時進度更新，可考慮：

- **SSE**：伺服器單向推送進度事件；HTTP/1.1 即可支援，適合瀏覽器環境。
- **WebSocket**：雙向通訊；適合需要客戶端中途傳送控制指令的場景。

兩種方案都需考慮連線斷開後的重連 (reconnect) 邏輯，且在 serverless (無伺服器) 環境或有反向代理 (reverse proxy) 的架構下，長連線管理較複雜。

---

## 範例 (Examples)

### Node.js (Express)

```javascript
import express from 'express';
import { randomUUID } from 'crypto';

const app = express();
app.use(express.json());

// 模擬 in-memory 操作儲存（生產環境應改用 Redis / DB）
const operations = new Map();

// POST /posts/:postId:exportZip — 觸發匯出
app.post('/posts/:postId\\:exportZip', (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'];

  // 冪等性檢查
  if (idempotencyKey) {
    for (const op of operations.values()) {
      if (op.idempotencyKey === idempotencyKey) {
        return res.status(202).json(toPublicOperation(op));
      }
    }
  }

  const operationId = `op_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const now = new Date().toISOString();

  const operation = {
    name: `operations/${operationId}`,
    done: false,
    idempotencyKey,
    metadata: {
      stage: 'queued',
      progressPercent: 0,
      createTime: now,
      updateTime: now,
    },
  };

  operations.set(operationId, operation);

  // 模擬非同步工作
  simulateExport(operationId, req.params.postId);

  res
    .status(202)
    .header('Location', `/operations/${operationId}`)
    .json(toPublicOperation(operation));
});

// GET /operations/:id — 輪詢狀態
app.get('/operations/:id', (req, res) => {
  const op = operations.get(req.params.id);
  if (!op) {
    return res.status(404).json({ code: 404, message: 'Operation not found.' });
  }
  res.status(200).json(toPublicOperation(op));
});

// POST /operations/:id:cancel — 取消
app.post('/operations/:id\\:cancel', (req, res) => {
  const op = operations.get(req.params.id);
  if (!op) {
    return res.status(404).json({ code: 404, message: 'Operation not found.' });
  }
  if (op.done) {
    return res.status(400).json({ code: 400, message: 'Operation already completed.' });
  }
  op.done = true;
  op.metadata.stage = 'cancelled';
  op.metadata.updateTime = new Date().toISOString();
  op.error = { code: 499, message: 'Operation cancelled by client request.' };
  res.status(200).json(toPublicOperation(op));
});

function toPublicOperation(op) {
  const { idempotencyKey, ...pub } = op;
  return pub;
}

async function simulateExport(operationId, postId) {
  await delay(500);
  updateOp(operationId, { stage: 'compressing', progressPercent: 40 });
  await delay(800);
  updateOp(operationId, { stage: 'uploading', progressPercent: 80 });
  await delay(500);
  const op = operations.get(operationId);
  if (op && !op.done) {
    op.done = true;
    op.metadata.stage = 'completed';
    op.metadata.progressPercent = 100;
    op.metadata.updateTime = new Date().toISOString();
    op.result = {
      downloadUrl: `https://cdn.example.com/exports/${postId}.zip`,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      sizeBytes: 5242880,
    };
  }
}

function updateOp(operationId, patch) {
  const op = operations.get(operationId);
  if (op && !op.done) {
    Object.assign(op.metadata, patch, { updateTime: new Date().toISOString() });
  }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.listen(3000);
```

### Python (FastAPI)

```python
import asyncio
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import FastAPI, Header, HTTPException, Response

app = FastAPI()

# 模擬 in-memory 操作儲存
_operations: dict[str, dict] = {}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _public(op: dict) -> dict:
    return {k: v for k, v in op.items() if k != "_idempotency_key"}


@app.post("/posts/{post_id}:exportZip", status_code=202)
async def export_zip(
    post_id: str,
    response: Response,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
):
    # 冪等性檢查
    if idempotency_key:
        for op in _operations.values():
            if op.get("_idempotency_key") == idempotency_key:
                response.headers["Location"] = f"/{op['name']}"
                return _public(op)

    op_id = f"op_{uuid.uuid4().hex[:12]}"
    now = _now()
    op = {
        "name": f"operations/{op_id}",
        "done": False,
        "_idempotency_key": idempotency_key,
        "metadata": {
            "stage": "queued",
            "progressPercent": 0,
            "createTime": now,
            "updateTime": now,
        },
    }
    _operations[op_id] = op

    # 啟動背景任務
    asyncio.create_task(_simulate_export(op_id, post_id))

    response.headers["Location"] = f"/operations/{op_id}"
    return _public(op)


@app.get("/operations/{op_id}")
async def get_operation(op_id: str):
    op = _operations.get(op_id)
    if not op:
        raise HTTPException(status_code=404, detail="Operation not found.")
    return _public(op)


@app.post("/operations/{op_id}:cancel")
async def cancel_operation(op_id: str):
    op = _operations.get(op_id)
    if not op:
        raise HTTPException(status_code=404, detail="Operation not found.")
    if op["done"]:
        raise HTTPException(status_code=400, detail="Operation already completed.")

    op["done"] = True
    op["metadata"]["stage"] = "cancelled"
    op["metadata"]["updateTime"] = _now()
    op["error"] = {"code": 499, "message": "Operation cancelled by client request."}
    return _public(op)


async def _simulate_export(op_id: str, post_id: str) -> None:
    await asyncio.sleep(0.5)
    _update(op_id, stage="compressing", pct=40)
    await asyncio.sleep(0.8)
    _update(op_id, stage="uploading", pct=80)
    await asyncio.sleep(0.5)

    op = _operations.get(op_id)
    if op and not op["done"]:
        op["done"] = True
        op["metadata"].update(
            stage="completed", progressPercent=100, updateTime=_now()
        )
        op["result"] = {
            "downloadUrl": f"https://cdn.example.com/exports/{post_id}.zip",
            "expiresAt": "2024-05-21T10:00:00Z",
            "sizeBytes": 5242880,
        }


def _update(op_id: str, stage: str, pct: int) -> None:
    op = _operations.get(op_id)
    if op and not op["done"]:
        op["metadata"].update(stage=stage, progressPercent=pct, updateTime=_now())
```

---

## 反模式 (Anti-patterns)

| 反模式 | 問題 | 正確做法 |
|--------|------|---------|
| 同步等待 30 秒再回 `200` | 連線逾時、重試風暴、資源浪費 | 立即回 `202` + Operation 物件 |
| Operation 端點回 `200` 但 body 含 `"status": "still running"` | 違反 RFC 9110 語意；輪詢端點應用 `done` 布林值清楚表達 | 回 `200` + `{ "done": false, "metadata": {...} }` |
| 操作完成後立即刪除 Operation 紀錄 | 客戶端若稍有延遲就會遭遇 `404`，無法得知結果 | 完成後至少保留 24 小時；建議保留 30 天 |
| 不提供取消機制 | 長時間操作若客戶端已不需要結果，服務端仍在浪費算力 | 實作 `POST /operations/{id}:cancel` |
| 每個服務各自定義不同的 LRO 結構 | 提升客戶端整合複雜度；無法共用 SDK 或 middleware | 統一採用 `{ name, done, metadata, result/error }` 結構 |
| 取消請求直接回 `204 No Content` | 客戶端無從確認操作最終狀態 | 回 `200` + 最終 Operation 物件（`done: true` + `error`） |

---

## 邊界情況 (Edge Cases)

### Operation 過期後再查

若客戶端在 TTL 到期後才輪詢，伺服器應回傳 `404 Not Found`，並在錯誤訊息中說明原因：

```json
{
  "code": 404,
  "message": "Operation op_abc789 has expired and is no longer available. Results are retained for 30 days after completion."
}
```

不應回傳 `410 Gone`（雖然語意更精確），因為多數客戶端的重試邏輯只針對 `404` 特殊處理；如果使用 `410`，需確保客戶端 SDK 也一併處理。

### 取消已完成的 Operation

如果操作在取消請求到達前已完成，伺服器應回傳 `400 Bad Request`，並在 body 中附上當前的 Operation 狀態（`done: true` + `result`），讓客戶端了解最終結果：

```json
{
  "code": 400,
  "message": "Operation already completed successfully.",
  "operation": {
    "name": "operations/op_abc789",
    "done": true,
    "result": { "downloadUrl": "..." }
  }
}
```

### Operation 失敗的錯誤資訊位置

錯誤細節應放在 `Operation.error` 欄位，而非 HTTP 層的 `4xx`/`5xx`。輪詢端點本身（`GET /operations/{id}`）即使在操作失敗的情況下，也應回傳 `200 OK`——因為「成功取得了一個失敗的操作狀態」本身是一次成功的查詢。唯一應該回傳 `5xx` 的情境，是查詢操作狀態這個動作本身在伺服器端發生了錯誤。

### 並行操作的衝突

若同一資源有多個 LRO 同時進行，伺服器可選擇：

1. **拒絕**：回傳 `409 Conflict`，說明已有進行中的操作。
2. **排隊**：接受請求並回傳 `202`，在 `metadata` 中標記排隊位置。
3. **搶占 (preemption)**：新操作取消舊操作（適用於宣告式 declarative API 的場景）。

選擇哪種策略應在 API 文件中明確說明。

---

## 來源 (Sources)

- RFC 7231 §6.3.3 — 202 Accepted 語意定義：https://datatracker.ietf.org/doc/html/rfc7231#section-6.3.3
- RFC 9110 — HTTP Semantics（取代並整合 RFC 7231）：https://www.rfc-editor.org/rfc/rfc9110
- Google AIP-151 — Long-Running Operations：https://google.aip.dev/151
