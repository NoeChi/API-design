# FastAPI Blog API 範例

## 介紹

本專案是一個使用 **FastAPI + Pydantic** 建構的最小化部落格 API 參考實作，展示 RESTful 資源設計、分頁、自訂動詞（custom verb）、長時間執行操作（LRO）與 RFC 7807 問題詳情（Problem Details）等 API 設計規範。

資料儲存於記憶體中（process-local），重啟後清除，適合學習與示範使用。

---

## 安裝

### 方式一：以可編輯模式安裝（推薦開發用）

```bash
cd examples/python/fastapi-blog-api
pip install -e .
```

### 方式二：直接安裝相依套件

```bash
pip install fastapi uvicorn
```

---

## 執行

```bash
cd examples/python/fastapi-blog-api
uvicorn main:app --reload
```

服務預設在 `http://127.0.0.1:8000` 啟動。  
互動式 API 文件：`http://127.0.0.1:8000/docs`

---

## 端點清單

### Posts（文章）

#### 列出所有文章（分頁）

```bash
curl http://localhost:8000/posts
curl "http://localhost:8000/posts?pageSize=5&pageToken=0"
```

#### 建立文章

```bash
curl -X POST http://localhost:8000/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"Hello World","content":"My first post.","authorId":"user-1","tags":["intro"]}'
```

回應狀態：`201 Created`，並附 `Location` header。

#### 取得單篇文章

```bash
curl http://localhost:8000/posts/{post_id}
```

#### 部分更新文章（Merge Patch）

```bash
curl -X PATCH http://localhost:8000/posts/{post_id} \
  -H "Content-Type: application/merge-patch+json" \
  -d '{"title":"Updated Title"}'
```

#### 刪除文章

```bash
curl -X DELETE http://localhost:8000/posts/{post_id}
```

回應狀態：`204 No Content`。

#### 發布文章（自訂動詞）

```bash
curl -X POST http://localhost:8000/posts/{post_id}:publish
```

#### 匯出文章 ZIP（長時間執行操作）

```bash
curl -X POST http://localhost:8000/posts/{post_id}:exportZip
```

回應狀態：`202 Accepted`，回傳 Operation 物件。

---

### Operations（長時間操作）

#### 查詢操作狀態

```bash
curl http://localhost:8000/operations/{operation_id}
```

#### 取消操作

```bash
curl -X POST http://localhost:8000/operations/{operation_id}:cancel
```

若操作已完成，回傳 `409 Conflict`。

---

### Comments（留言，子資源）

#### 列出文章留言（分頁）

```bash
curl http://localhost:8000/posts/{post_id}/comments
```

#### 新增留言

```bash
curl -X POST http://localhost:8000/posts/{post_id}/comments \
  -H "Content-Type: application/json" \
  -d '{"authorId":"user-2","content":"Great post!"}'
```

回應狀態：`201 Created`，並附 `Location` header。

---

## 參照規則對應

| 端點 | 規則說明 |
|------|----------|
| `GET /posts` | 集合資源以 GET 列出；支援 `pageSize`/`pageToken` 分頁（AIP-132） |
| `POST /posts` | 以 POST 建立資源；回傳 201 + `Location` header（AIP-133） |
| `GET /posts/{post_id}` | 以資源 ID 取得單一資源（AIP-131） |
| `PATCH /posts/{post_id}` | 部分更新使用 PATCH + `application/merge-patch+json`（RFC 7396） |
| `DELETE /posts/{post_id}` | 刪除資源回傳 204 No Content（AIP-135） |
| `POST /posts/{post_id}:publish` | 自訂動詞使用 `:verb` 後綴（AIP-136） |
| `POST /posts/{post_id}:exportZip` | 長時間操作回傳 202 + Operation 物件（AIP-151） |
| `GET /operations/{operation_id}` | 輪詢 LRO 狀態（AIP-151） |
| `POST /operations/{operation_id}:cancel` | 取消 LRO；已完成時回傳 409（AIP-151） |
| `GET /posts/{post_id}/comments` | 子資源嵌套在父資源 URL 下（AIP-122） |
| `POST /posts/{post_id}/comments` | 建立子資源以 POST 至父集合 URL（AIP-133） |
| 所有錯誤回應 | 錯誤使用 RFC 7807 Problem Details（`application/problem+json`） |
