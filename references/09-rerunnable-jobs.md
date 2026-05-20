# 可重跑任務 (Rerunnable Jobs / Scheduled Jobs)

## 規則 (Rules)

- **Job（任務定義）** 與 **Execution（一次執行）** 是兩個獨立的一級資源（first-class resource）；不可混用同一個物件表達兩者。
- Job 持有靜態設定：排程表達式（schedule）、預設參數（parameters）、擁有者、描述；Execution 持有動態執行紀錄：`startTime`、`endTime`、`state`、`result`。
- 觸發一次執行使用自訂方法（custom method）`POST /jobs/{jobId}:run`，而非 `POST /jobs/{jobId}/executions`，以清楚表達「觸發」語義，符合 Google AIP-152 規範。
- 在請求標頭加上 `Idempotency-Key`（業界慣例，源自 RFC 草案精神）可讓呼叫端在網路超時後安全地重試，而不會重複觸發多次 Execution。
- Execution 歷史透過 `GET /jobs/{jobId}/executions` 以標準分頁（page_token / page_size）列出，不在 Job 資源內嵌入陣列。
- Execution 一旦進入終態（`SUCCEEDED`、`FAILED`、`CANCELLED`），即為不可變（immutable）；只有 Job 定義可被 `PATCH` 更新。
- 長時間執行的 Execution 應遵循 Google AIP-151 Long-Running Operations 精神：回傳操作物件（operation object）或等效的非同步狀態追蹤端點，讓呼叫端可輪詢進度。
- 排程欄位使用標準 POSIX cron 語法（五欄位：分 時 日 月 星期），並以 UTC 時區為預設，若支援其他時區須在 Job 資源明確標示 `timeZone` 欄位。

---

## 為什麼 (Why)

**為何要把 Job 與 Execution 分成兩個資源？**

1. **歷史追蹤**：每一次執行都有獨立的時間戳記、狀態與產出。若兩者合一，每次執行都會覆蓋前一次紀錄，無法回溯。
2. **參數覆寫（parameter override）**：呼叫 `:run` 時可以傳入一次性的參數覆寫，不影響 Job 的預設設定，讓臨時重跑（ad-hoc run）更靈活。
3. **權限控制（authorization）**：建立或修改 Job 定義需要較高的管理權限；觸發或查閱 Execution 可以授予較低的執行者角色，兩個資源有獨立的 IAM 語義。
4. **可重跑性（rerunability）**：即使排程失誤（missfire）或系統中斷，操作人員可以針對特定時間點重新觸發一次 Execution，而不需要修改 Job 定義。
5. **關注點分離（separation of concerns）**：定義「做什麼、何時做」是設計時決策；「何時真正跑、跑得怎樣」是執行時事件，概念上屬於不同生命週期。

---

## 資料模型 (Data Models)

### Job（任務定義）

```json
{
  "name": "jobs/daily-export",
  "displayName": "每日文章匯出",
  "description": "每天凌晨 2 點將所有已發布文章打包成 ZIP 並上傳至 GCS。",
  "schedule": "0 2 * * *",
  "timeZone": "UTC",
  "parameters": {
    "format": "zip",
    "destination": "gs://my-bucket/exports/",
    "includeUnpublished": false
  },
  "state": "ENABLED",
  "createTime": "2026-01-10T08:00:00Z",
  "updateTime": "2026-04-15T12:30:00Z",
  "lastRunTime": "2026-05-19T02:00:03Z"
}
```

**欄位說明：**

| 欄位 | 類型 | 說明 |
|------|------|------|
| `name` | string | 資源名稱，格式 `jobs/{jobId}` |
| `schedule` | string | POSIX cron 表達式，五欄位，UTC |
| `timeZone` | string | IANA 時區名稱，預設 `"UTC"` |
| `parameters` | object | 執行時傳入的預設參數 |
| `state` | enum | `ENABLED` \| `DISABLED` \| `DELETING` |
| `lastRunTime` | timestamp | 最近一次觸發的時間（唯讀） |

### Execution（一次執行）

```json
{
  "name": "jobs/daily-export/executions/exec_7f3a91b",
  "job": "jobs/daily-export",
  "startTime": "2026-05-19T02:00:03Z",
  "endTime": "2026-05-19T02:04:47Z",
  "state": "SUCCEEDED",
  "trigger": "SCHEDULED",
  "parameterOverrides": {},
  "result": {
    "outputUri": "gs://my-bucket/exports/2026-05-19.zip",
    "recordsExported": 1423,
    "fileSizeBytes": 8741920
  },
  "idempotencyKey": "sched-2026-05-19T02:00:00Z"
}
```

**Execution state 狀態機：**

```
PENDING → RUNNING → SUCCEEDED
                  ↘ FAILED
                  ↘ CANCELLED
```

| 欄位 | 類型 | 說明 |
|------|------|------|
| `name` | string | 資源名稱，格式 `jobs/{jobId}/executions/{executionId}` |
| `state` | enum | `PENDING` \| `RUNNING` \| `SUCCEEDED` \| `FAILED` \| `CANCELLED` |
| `trigger` | enum | `SCHEDULED` \| `MANUAL`（區分自動與手動觸發） |
| `parameterOverrides` | object | 本次執行的覆寫參數，空物件代表使用預設值 |
| `idempotencyKey` | string | 由伺服器記錄，用於去重 |

---

## API Surface

| 方法 | 端點 | 說明 |
|------|------|------|
| `POST` | `/jobs` | 建立 Job |
| `GET` | `/jobs` | 列出所有 Jobs（支援分頁） |
| `GET` | `/jobs/{jobId}` | 讀取單一 Job |
| `PATCH` | `/jobs/{jobId}` | 部分更新 Job（使用 field mask） |
| `DELETE` | `/jobs/{jobId}` | 刪除 Job（軟刪除或硬刪除） |
| `POST` | `/jobs/{jobId}:run` | 手動觸發一次 Execution（自訂方法） |
| `POST` | `/jobs/{jobId}:disable` | 停用 Job 排程（自訂方法） |
| `POST` | `/jobs/{jobId}:enable` | 啟用 Job 排程（自訂方法） |
| `GET` | `/jobs/{jobId}/executions` | 列出 Execution 歷史（分頁） |
| `GET` | `/jobs/{jobId}/executions/{executionId}` | 讀取單一 Execution |
| `POST` | `/jobs/{jobId}/executions/{executionId}:cancel` | 取消進行中的 Execution |

> **注意**：`:run`、`:disable`、`:enable`、`:cancel` 均為動詞自訂方法（verb custom method），遵循 Google AIP-136 命名慣例，以冒號分隔動作與資源名稱。

---

## 排程語法速查 (POSIX Cron Quick Reference)

```
┌──────── 分鐘 (0–59)
│ ┌────── 小時 (0–23)
│ │ ┌──── 日   (1–31)
│ │ │ ┌── 月   (1–12)
│ │ │ │ ┌ 星期 (0–7, 0 與 7 皆代表週日)
│ │ │ │ │
* * * * *
```

| 表達式 | 含義 |
|--------|------|
| `0 2 * * *` | 每天 02:00 UTC |
| `0 */6 * * *` | 每 6 小時整點 |
| `30 8 * * 1` | 每週一 08:30 UTC |
| `0 0 1 * *` | 每月 1 日 00:00 UTC |
| `*/15 * * * *` | 每 15 分鐘 |

---

## 範例 (Examples)

### HTTP — "每日文章匯出" Job 完整週期

**1. 建立 Job**

```http
POST /jobs HTTP/1.1
Content-Type: application/json

{
  "displayName": "每日文章匯出",
  "schedule": "0 2 * * *",
  "timeZone": "UTC",
  "parameters": {
    "format": "zip",
    "destination": "gs://my-bucket/exports/"
  }
}
```

```http
HTTP/1.1 201 Created
Location: /jobs/daily-export

{
  "name": "jobs/daily-export",
  "state": "ENABLED",
  "createTime": "2026-05-20T10:00:00Z"
}
```

**2. 手動觸發一次 Execution（帶 Idempotency-Key）**

```http
POST /jobs/daily-export:run HTTP/1.1
Content-Type: application/json
Idempotency-Key: "manual-run-2026-05-20-001"

{
  "parameterOverrides": {
    "includeUnpublished": true
  }
}
```

```http
HTTP/1.1 202 Accepted
Location: /jobs/daily-export/executions/exec_9c2b14d

{
  "name": "jobs/daily-export/executions/exec_9c2b14d",
  "state": "PENDING",
  "trigger": "MANUAL",
  "startTime": "2026-05-20T10:05:00Z"
}
```

**3. 輪詢 Execution 狀態**

```http
GET /jobs/daily-export/executions/exec_9c2b14d HTTP/1.1
```

```http
HTTP/1.1 200 OK

{
  "name": "jobs/daily-export/executions/exec_9c2b14d",
  "state": "SUCCEEDED",
  "startTime": "2026-05-20T10:05:00Z",
  "endTime": "2026-05-20T10:09:31Z",
  "result": {
    "outputUri": "gs://my-bucket/exports/manual-2026-05-20.zip",
    "recordsExported": 2891
  }
}
```

**4. 列出 Execution 歷史**

```http
GET /jobs/daily-export/executions?pageSize=5&orderBy=startTime+desc HTTP/1.1
```

```http
HTTP/1.1 200 OK

{
  "executions": [...],
  "nextPageToken": "CgVleGVj..."
}
```

---

### Node.js (Express)

```javascript
import express from 'express';
import { randomUUID } from 'crypto';

const app = express();
app.use(express.json());

// In-memory store（生產環境請換成資料庫）
const jobs = new Map();
const executions = new Map();
const idempotencyCache = new Map(); // key → executionId

// 建立 Job
app.post('/jobs', (req, res) => {
  const jobId = `job_${randomUUID().slice(0, 8)}`;
  const job = {
    name: `jobs/${jobId}`,
    ...req.body,
    state: 'ENABLED',
    createTime: new Date().toISOString(),
    updateTime: new Date().toISOString(),
  };
  jobs.set(jobId, job);
  res.status(201).json(job);
});

// 觸發一次 Execution（自訂方法 :run）
app.post('/jobs/:jobId\\:run', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  const idempotencyKey = req.headers['idempotency-key'];

  // 冪等性 (idempotency) 去重
  if (idempotencyKey && idempotencyCache.has(idempotencyKey)) {
    const existingId = idempotencyCache.get(idempotencyKey);
    const existing = executions.get(existingId);
    return res.status(200).json(existing);
  }

  const execId = `exec_${randomUUID().slice(0, 7)}`;
  const execution = {
    name: `jobs/${req.params.jobId}/executions/${execId}`,
    job: job.name,
    state: 'PENDING',
    trigger: 'MANUAL',
    parameterOverrides: req.body.parameterOverrides ?? {},
    startTime: new Date().toISOString(),
    idempotencyKey: idempotencyKey ?? null,
  };

  executions.set(execId, execution);
  if (idempotencyKey) idempotencyCache.set(idempotencyKey, execId);

  // 模擬非同步執行
  setTimeout(() => {
    execution.state = 'SUCCEEDED';
    execution.endTime = new Date().toISOString();
    execution.result = { recordsExported: 1423 };
  }, 5000);

  res.status(202).json(execution);
});

// 列出 Execution 歷史
app.get('/jobs/:jobId/executions', (req, res) => {
  const history = [...executions.values()].filter(
    (e) => e.job === `jobs/${req.params.jobId}`
  );
  res.json({ executions: history });
});

// 讀取單一 Execution
app.get('/jobs/:jobId/executions/:execId', (req, res) => {
  const exec = executions.get(req.params.execId);
  if (!exec) return res.status(404).json({ error: 'Execution not found' });
  res.json(exec);
});

app.listen(3000, () => console.log('Server running on port 3000'));
```

---

### Python (FastAPI)

```python
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
from typing import Any, Optional
from datetime import datetime, timezone
from uuid import uuid4

app = FastAPI()

# In-memory store（生產環境請換成資料庫）
jobs: dict[str, dict] = {}
executions: dict[str, dict] = {}
idempotency_cache: dict[str, str] = {}


class JobCreate(BaseModel):
    displayName: str
    schedule: str
    timeZone: str = "UTC"
    parameters: dict[str, Any] = {}


class RunRequest(BaseModel):
    parameterOverrides: dict[str, Any] = {}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@app.post("/jobs", status_code=201)
def create_job(body: JobCreate):
    job_id = f"job_{uuid4().hex[:8]}"
    job = {
        "name": f"jobs/{job_id}",
        **body.model_dump(),
        "state": "ENABLED",
        "createTime": now_iso(),
        "updateTime": now_iso(),
    }
    jobs[job_id] = job
    return job


@app.post("/jobs/{job_id}:run", status_code=202)
def run_job(
    job_id: str,
    body: RunRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
):
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    # 冪等性去重
    if idempotency_key and idempotency_key in idempotency_cache:
        existing_id = idempotency_cache[idempotency_key]
        return executions[existing_id]

    exec_id = f"exec_{uuid4().hex[:7]}"
    execution = {
        "name": f"jobs/{job_id}/executions/{exec_id}",
        "job": job["name"],
        "state": "PENDING",
        "trigger": "MANUAL",
        "parameterOverrides": body.parameterOverrides,
        "startTime": now_iso(),
        "idempotencyKey": idempotency_key,
    }
    executions[exec_id] = execution

    if idempotency_key:
        idempotency_cache[idempotency_key] = exec_id

    return execution


@app.get("/jobs/{job_id}/executions")
def list_executions(job_id: str, page_size: int = 10):
    history = [
        e for e in executions.values()
        if e["job"] == f"jobs/{job_id}"
    ]
    return {"executions": history[:page_size]}


@app.get("/jobs/{job_id}/executions/{exec_id}")
def get_execution(job_id: str, exec_id: str):
    exec = executions.get(exec_id)
    if not exec:
        raise HTTPException(status_code=404, detail="Execution not found")
    return exec
```

---

## 反模式 (Anti-patterns)

| 反模式 | 問題 | 正確做法 |
|--------|------|----------|
| Job 與 Execution 混在同一資源，用欄位標記「最新執行狀態」 | 覆蓋歷史、無法追溯、並發更新衝突 | 分離為兩個獨立資源，各自有完整生命週期 |
| 用 `GET /jobs/{jobId}:run` 或 `GET /jobs/{jobId}?action=run` 觸發執行 | GET 語義為冪等讀取，無副作用；瀏覽器預取、CDN 快取可能意外觸發執行 | 一律用 `POST /jobs/{jobId}:run` |
| 無 `Idempotency-Key`，呼叫端逾時後重試，觸發重複 Execution | 資料重複匯出、帳務重複計算、下游系統重複通知 | 要求呼叫端在 `Idempotency-Key` 標頭帶入唯一識別字；伺服器快取已處理的 key 並回傳原始回應 |
| 在 `DELETE /jobs/{jobId}` 時同步刪除所有 Execution 歷史 | 刪除後無法稽核（audit）、無法排查先前的失敗原因 | 軟刪除 Job（設為 `DELETING` 狀態），保留 Execution 歷史至保留期滿再清除 |
| 排程欄位使用自訂格式（如 `"every_day_at_2am"`） | 難以與現有 cron daemon 整合；文件成本高 | 使用 POSIX 五欄位 cron 語法，業界工具廣泛支援 |

---

## 邊界情況 (Edge Cases)

### 並發執行（Concurrent Executions）

同一個 Job 在前一次 Execution 尚未結束時，排程再次觸發，伺服器應明確定義並發策略：

- **ALLOW**：允許並行，同時存在多個 `RUNNING` Execution。
- **FORBID**（建議預設）：若已有 `RUNNING` Execution，新觸發返回 `409 Conflict` 並附上現有 Execution 的 `name`。
- **REPLACE**：取消前一個 Execution，啟動新的。

在 Job 資源加入 `concurrencyPolicy` 欄位（`ALLOW` / `FORBID` / `REPLACE`）讓使用者自行配置。

### 排程失誤（Missfire）重跑歷史

當系統停機導致某個排程時間點未觸發，操作人員需要補跑：

1. 呼叫 `POST /jobs/{jobId}:run`，在請求 body 加入 `scheduledTime` 欄位，明確標記此次執行「補跑的是哪個時間點」。
2. `trigger` 欄位記為 `BACKFILL` 而非 `MANUAL`，方便後續查詢區分。
3. `Idempotency-Key` 建議使用 `backfill-{scheduledTime}` 格式，確保同一個漏跑時間點不被補跑兩次。

### Execution 紀錄保留期（Retention）

- 建議至少保留 90 天的 Execution 歷史；稽核要求高的場景可延長至 1 年。
- 超出保留期的 Execution 可由背景清理作業刪除，不透過 API 公開刪除端點（避免誤用）。
- 若使用者需要長期存檔，應在 Execution 完成時將摘要資料匯出至外部儲存（如 BigQuery），而非依賴 API 層保留。

### 長時間執行的非同步回應（Long-Running Execution）

當 `:run` 啟動的工作預期需數分鐘至數小時：

- 立即回傳 `202 Accepted` + Execution 資源，`state` 為 `PENDING` 或 `RUNNING`。
- 遵循 Google AIP-151 精神，在回應標頭加入 `Operation-Location: /operations/{operationId}`，讓呼叫端也可透過 Operations API 輪詢。
- 呼叫端應使用指數退避（exponential backoff）輪詢，而非固定頻率輪詢。

---

## 來源 (Sources)

- https://google.aip.dev/152 — AIP-152: Run jobs（Job 與 Execution 分離、`:run` 自訂方法）
- https://google.aip.dev/151 — AIP-151: Long-running operations（Execution 非同步生命週期、操作物件模式）
- https://google.aip.dev/136 — AIP-136: Custom methods（自訂方法冒號命名慣例）
- https://pubs.opengroup.org/onlinepubs/9699919799/utilities/crontab.html — POSIX crontab 語法規範
- https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-04.txt — IETF Draft: The Idempotency-Key HTTP Header Field（`Idempotency-Key` 標頭慣例）
