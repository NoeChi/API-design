# Express Blog API — 參考實作

## 介紹

本專案是 **api-design skill** 規則的具體實作範例，以部落格領域（文章 / 留言 / 長時間作業）為題，示範下列設計規則：

- 正確使用 HTTP 動詞（GET / POST / PATCH / DELETE）
- 建立資源時回傳 `201 Created` + `Location` 標頭
- 刪除資源時回傳 `204 No Content`
- 長時間作業（LRO）回傳 `202 Accepted` + Operation 資源
- PATCH 使用 JSON Merge Patch（RFC 7396）語意：`null` 值表示刪除欄位
- 錯誤統一使用 RFC 7807 Problem Details，`Content-Type: application/problem+json`
- 集合端點支援 `pageSize` / `pageToken` cursor 分頁

所有儲存皆在記憶體中；重啟伺服器即清除資料。

---

## 執行

```bash
npm install && npm start
```

預設埠號：**3000**。可透過環境變數覆蓋：

```bash
PORT=8080 npm start
```

---

## 端點清單

### 文章（Posts）

#### GET /posts — 列出文章（分頁）

```bash
curl http://localhost:3000/posts
curl "http://localhost:3000/posts?pageSize=5&pageToken=<token>"
```

#### POST /posts — 建立文章

```bash
curl -X POST http://localhost:3000/posts \
  -H "Content-Type: application/json" \
  -d '{"title":"第一篇文章","content":"Hello World","authorId":"user-1","tags":["intro"]}'
```

回應：`201 Created`，`Location: /posts/{id}`

#### GET /posts/:postId — 取得單篇文章

```bash
curl http://localhost:3000/posts/<postId>
```

#### PATCH /posts/:postId — 更新文章（Merge Patch）

```bash
curl -X PATCH http://localhost:3000/posts/<postId> \
  -H "Content-Type: application/merge-patch+json" \
  -d '{"title":"新標題","tags":null}'
```

`null` 表示刪除該欄位。

#### DELETE /posts/:postId — 刪除文章

```bash
curl -X DELETE http://localhost:3000/posts/<postId>
```

回應：`204 No Content`

---

### 文章自訂方法（Custom Methods）

#### POST /posts/:postId:publish — 發布文章

```bash
curl -X POST "http://localhost:3000/posts/<postId>:publish"
```

將 `status` 從 `DRAFT` 改為 `PUBLISHED`，並記錄 `publishedAt`。

#### POST /posts/:postId:exportZip — 匯出 ZIP（LRO）

```bash
curl -X POST "http://localhost:3000/posts/<postId>:exportZip"
```

回應：`202 Accepted` + Operation 物件。作業約 2 秒後完成，可輪詢 `/operations/{id}` 取得結果。

---

### 作業（Operations）

#### GET /operations/:operationId — 查詢作業狀態

```bash
curl http://localhost:3000/operations/<operationId>
```

#### POST /operations/:operationId:cancel — 取消作業

```bash
curl -X POST "http://localhost:3000/operations/<operationId>:cancel"
```

若作業已結束，回傳 `409 Conflict`。

---

### 留言（Comments，文章子資源）

#### GET /posts/:postId/comments — 列出留言（分頁）

```bash
curl "http://localhost:3000/posts/<postId>/comments?pageSize=10"
```

#### POST /posts/:postId/comments — 新增留言

```bash
curl -X POST "http://localhost:3000/posts/<postId>/comments" \
  -H "Content-Type: application/json" \
  -d '{"authorId":"user-2","content":"很棒的文章！"}'
```

回應：`201 Created`，`Location: /posts/{postId}/comments/{id}`

---

## 參照規則

| 端點 | 對應規則檔案 |
|------|-------------|
| `GET /posts` | `05-standard-methods`、`07-pagination` |
| `POST /posts` | `05-standard-methods`、`04-resource-identification`、`06-create-201-location` |
| `GET /posts/:id` | `05-standard-methods`、`08-errors` |
| `PATCH /posts/:id` | `05-standard-methods`、`RFC 7396 Merge Patch` |
| `DELETE /posts/:id` | `05-standard-methods`、`06-delete-204` |
| `POST /posts/:id:publish` | `06-custom-methods` |
| `POST /posts/:id:exportZip` | `06-custom-methods`、`09-lro` |
| `GET /operations/:id` | `09-lro` |
| `POST /operations/:id:cancel` | `09-lro`、`06-custom-methods` |
| `GET /posts/:id/comments` | `05-standard-methods`、`07-pagination` |
| `POST /posts/:id/comments` | `05-standard-methods`、`06-create-201-location` |
| 全域錯誤處理 | `08-errors` (RFC 7807 Problem Details) |
