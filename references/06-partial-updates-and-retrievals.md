# 部分更新與部分讀取 (Partial Updates and Retrievals)

## 規則 (Rules)

- 使用 `PATCH` 方法進行部分更新，`PUT` 保留給完整資源取代。
- 預設選用 **JSON Merge Patch (RFC 7396)**；結構簡單、大多數情況夠用。
- 需要原子化多步操作（陣列插入、移動、測試）時，改用 **JSON Patch (RFC 6902)**。
- 當目標語言無法區分「欄位未提供」與「欄位設為 `null`」時，採用 **Field Mask (AIP-161)** 搭配 `PATCH` 表達更新意圖。
- 部分讀取透過 `?fields=` 查詢參數 (query parameter) 實作，僅在回應酬載 (payload) 明顯過大、或頻寬敏感的場景才引入。
- `PATCH` 請求在伺服器無法完成部分更新時，應回傳 `422 Unprocessable Content`，而非靜默忽略未知欄位。

---

## 為什麼 (Why)

完整取代 (`PUT`) 要求用戶端 (client) 送出整份資源，欄位多時傳輸量龐大，
且多個用戶端並行修改不同欄位時，後寫者會覆蓋先寫者的變更，產生更新衝突 (update collision)。
`PATCH` 方法（RFC 5789）讓用戶端只描述「要改什麼」；
伺服器將 patch 文件 (patch document) 套用在目前資源上，只有被明確指定的欄位才會異動。

部分讀取的動機是節省頻寬：行動裝置 (mobile device) 呼叫列表端點 (list endpoint) 時，
往往只需要兩三個欄位，強制回傳完整物件反而是負擔。
但部分讀取會使快取鍵 (cache key) 爆炸性增長，因此應審慎評估是否值得引入。

---

## 部分更新 (Partial Update)

### JSON Merge Patch (RFC 7396) — 預設選擇

Merge Patch 的格式與普通 JSON 物件完全相同，語法上沒有任何額外負擔。
規則只有兩條：

1. **出現的欄位** → 以提供的值覆寫資源中對應欄位。
2. **`null` 值** → 從資源中刪除 (remove) 該欄位；這是 Merge Patch 對 `null` 的特殊語意。
3. **缺席的欄位** → 不異動，維持原值。

`Content-Type` 應為 `application/merge-patch+json`。

**情境：** 部落格文章的 `title` 由 "Hello" 改成 "Hello World"，同時刪除 `summary` 欄位，保留其餘欄位不動。

原始資源：

```json
{
  "id": "post-42",
  "title": "Hello",
  "summary": "An intro post.",
  "tags": ["beginner", "tutorial"],
  "publishedAt": "2026-01-10T08:00:00Z"
}
```

Merge Patch 請求：

```http
PATCH /posts/post-42 HTTP/1.1
Content-Type: application/merge-patch+json

{
  "title": "Hello World",
  "summary": null
}
```

套用後結果：

```json
{
  "id": "post-42",
  "title": "Hello World",
  "tags": ["beginner", "tutorial"],
  "publishedAt": "2026-01-10T08:00:00Z"
}
```

`summary` 因為值為 `null` 而被刪除；`tags` 與 `publishedAt` 未出現在 patch 中，保持不變。

**Merge Patch 的限制：** 因為 `null` 被保留給「刪除」語意，資源本身就無法合法地存放 `null` 值。
此外，陣列只能整體取代，無法只增減其中一個元素。

---

### JSON Patch (RFC 6902) — 較複雜情況

JSON Patch 使用一個操作陣列 (array of operations) 描述變更，每個操作物件包含三個欄位：
`op`（操作類型）、`path`（JSON Pointer，指向目標位置）、`value`（新值，部分操作可省略）。

支援的操作類型：

| `op`      | 說明                               |
| --------- | ---------------------------------- |
| `add`     | 在指定路徑加入值（陣列可插入元素） |
| `remove`  | 移除指定路徑的值                   |
| `replace` | 取代指定路徑的值（路徑必須存在）   |
| `move`    | 將值從一個路徑移至另一個路徑       |
| `copy`    | 複製值到另一個路徑                 |
| `test`    | 驗證指定路徑的值是否符合預期       |

`Content-Type` 應為 `application/json-patch+json`。

**相同情境，改用 JSON Patch 表達：** 更新 `title`、刪除 `summary`、在 `tags` 陣列尾端新增 `"api"`。

```http
PATCH /posts/post-42 HTTP/1.1
Content-Type: application/json-patch+json

[
  { "op": "replace", "path": "/title",    "value": "Hello World" },
  { "op": "remove",  "path": "/summary"                          },
  { "op": "add",     "path": "/tags/-",   "value": "api"         }
]
```

`/tags/-` 是 JSON Pointer 的慣例，`-` 代表陣列末端。
JSON Patch 的操作具有原子性 (atomicity)：若任一操作失敗，整批操作全部回滾，伺服器回傳 `409 Conflict` 或 `422 Unprocessable Content`。

**何時選用 JSON Patch？**

- 需要在陣列特定位置插入或刪除元素。
- 需要跨欄位移動值（`move` / `copy`）。
- 需要在套用前先驗證當前狀態（`test`）以防衝突。
- 資源本身的合法值中包含 `null`，不能讓 `null` 代表刪除。

---

### Field Mask (Google AIP-161)

某些語言（例如 Java、Go 的 Protocol Buffers）或序列化格式，無法區分「某欄位在 JSON 中根本沒出現」和「某欄位出現且值為 `null`」。
以 Go 為例，一個 `*string` 指標若為 `nil`，反序列化時可能代表「未提供」或「明確設為空值」，兩者在 wire format 上看起來完全一樣。

Field Mask 的做法是引入一個獨立的 `update_mask` 欄位（或 HTTP query parameter `?updateMask=`），
用點分路徑 (dot-separated path) 明確列出「這次打算更新哪些欄位」。
伺服器只處理 mask 中列出的路徑，忽略其餘欄位的一切值，包括 `null`。

**Field Mask 格式範例：**

```http
PATCH /posts/post-42?updateMask=title,tags HTTP/1.1
Content-Type: application/json

{
  "title": "Hello World",
  "tags":  ["beginner", "tutorial", "api"]
}
```

或在請求體中內嵌 mask：

```json
{
  "update_mask": "title,tags",
  "title": "Hello World",
  "tags": ["beginner", "tutorial", "api"]
}
```

只有 `title` 和 `tags` 會被更新；`summary`、`publishedAt` 即使出現在請求體中也不會被異動。

根據 AIP-161，若用戶端提供 `update_mask=*`（萬用字元），伺服器應視同完整更新，
等同 `PUT` 的語意，但仍使用 `PATCH` 方法。

---

## 部分讀取 (Partial Retrieval)

### `fields` 查詢參數

透過 `?fields=` 讓用戶端指定只需要哪些欄位，伺服器只回傳指定欄位，
其餘欄位從回應 (response) 物件中省略。

```http
GET /posts/post-42?fields=id,title,tags HTTP/1.1
```

回應：

```json
{
  "id": "post-42",
  "title": "Hello World",
  "tags": ["beginner", "tutorial", "api"]
}
```

巢狀欄位 (nested field) 可用點分路徑表示，例如 `?fields=id,author.name`。

### 為什麼需要 / 何時不需要

需要部分讀取的場景：列表端點回傳大量物件但 UI 只顯示少數欄位、行動裝置在低頻寬環境下呼叫 API。

通常不需要的場景：資源本身很小（五個欄位以內）；回應已被 CDN 快取，引入 `fields` 會使快取命中率 (cache hit rate) 大幅下降；團隊沒有能力維護欄位投影邏輯 (field projection logic)。

---

## 範例 (Examples)

### HTTP

以下並排展示 Merge Patch 與 JSON Patch 對同一個部落格文章的更新操作：

**Merge Patch — 更新標題並新增標籤（整體取代陣列）：**

```http
PATCH /posts/post-42 HTTP/1.1
Content-Type: application/merge-patch+json

{
  "title": "Hello World",
  "tags": ["beginner", "tutorial", "api"]
}
```

**JSON Patch — 更新標題並在陣列尾端附加一個標籤：**

```http
PATCH /posts/post-42 HTTP/1.1
Content-Type: application/json-patch+json

[
  { "op": "replace", "path": "/title",  "value": "Hello World" },
  { "op": "add",     "path": "/tags/-", "value": "api"         }
]
```

兩者的最終 `title` 相同；差異在於 JSON Patch 可以只附加一個標籤而不影響既有標籤，
Merge Patch 則必須帶入完整陣列才能取代。

---

### Node.js (Express)

根據 `Content-Type` 分派：`application/merge-patch+json` 使用 `json-merge-patch` 套件；
`application/json-patch+json` 使用 `fast-json-patch` 套件。

```javascript
// npm: json-merge-patch, fast-json-patch
router.patch('/posts/:id', async (req, res) => {
  const ct = req.headers['content-type'] || '';
  const existing = await db.posts.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  if (ct.includes('application/merge-patch+json')) {
    // null 欄位 → 刪除，缺席欄位 → 保留（RFC 7396）
    const updated = mergePatch.apply(existing, req.body);
    return res.json(await db.posts.save(updated));
  }
  if (ct.includes('application/json-patch+json')) {
    const errs = jsonpatch.validate(req.body, existing);
    if (errs) return res.status(422).json({ error: errs });
    const updated = jsonpatch.applyPatch(existing, req.body).newDocument;
    return res.json(await db.posts.save(updated));
  }
  return res.status(415).json({ error: 'Unsupported Media Type' });
});

// 部分讀取：?fields=id,title
router.get('/posts/:id', async (req, res) => {
  const post = await db.posts.findById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Not found' });
  const fields = req.query.fields?.split(',').map(f => f.trim());
  if (fields) return res.json(Object.fromEntries(fields.map(f => [f, post[f]])));
  return res.json(post);
});
```

---

### Python (FastAPI)

```python
# pip: jsonpatch, json-merge-patch
@app.patch("/posts/{post_id}")
async def patch_post(post_id: str, request: Request) -> Any:
    ct = request.headers.get("content-type", "")
    existing = posts_db.get(post_id)
    if existing is None:
        raise HTTPException(404, "Not found")

    patch_doc = json.loads(await request.body())

    if "application/merge-patch+json" in ct:
        # null 欄位 → 刪除（RFC 7396）
        posts_db[post_id] = json_merge_patch.merge(existing, patch_doc)
        return posts_db[post_id]

    if "application/json-patch+json" in ct:
        try:
            posts_db[post_id] = jsonpatch.JsonPatch(patch_doc).apply(existing)
        except jsonpatch.JsonPatchException as e:
            raise HTTPException(422, str(e))
        return posts_db[post_id]

    raise HTTPException(415, "Unsupported Media Type")

@app.get("/posts/{post_id}")
async def get_post(post_id: str, fields: str | None = None) -> Any:
    post = posts_db.get(post_id)
    if post is None:
        raise HTTPException(404, "Not found")
    if fields:
        keys = {f.strip() for f in fields.split(",")}
        return {k: v for k, v in post.items() if k in keys}
    return post
```

---

## 反模式 (Anti-patterns)

- ❌ 對部分更新使用 `PUT` → ✅ 使用 `PATCH`；`PUT` 代表整份資源取代，只送部分欄位時可能意外清除其餘欄位。
- ❌ 忽略 `Content-Type`，一律當 Merge Patch 解析 → ✅ 根據 `Content-Type` 分派解析邏輯，不支援的媒體類型回傳 `415`。
- ❌ 在 Merge Patch 中用 `null` 表示「有意義的空值」 → ✅ 若業務需要合法 `null`，改用 JSON Patch `replace` 或引入 Field Mask。
- ❌ 靜默丟棄拼錯的欄位名稱 → ✅ 嚴格模式 (strict mode) 下對無法識別的欄位回傳 `422`，避免用戶端以為更新成功。
- ❌ JSON Patch 操作部分成功後持久化中間狀態 → ✅ 整批操作必須原子性成功或全部回滾。

---

## 邊界情況 (Edge cases)

### `null` 的語意衝突

Merge Patch 將 `null` 保留為「刪除欄位」的信號，因此無法透過 Merge Patch 把某欄位設為有意義的 `null`（例如 `closedAt: null` 表示尚未關閉）。
解法：改用 JSON Patch 的 `replace` 操作（不具有刪除語意），或引入 Field Mask（`null` 只是普通值，刪除與否由 mask 決定）。

### 巢狀欄位更新

Merge Patch 對巢狀物件的合併是遞迴 (recursive) 的：
patch `{ "author": { "name": "Bob" } }` 只覆蓋 `author.name`，其餘子欄位（如 `author.email`）保留。
但 `{ "author": null }` 會刪除整個 `author` 物件，而非某個子欄位，此點容易踩坑。
JSON Patch 使用 JSON Pointer 精確定位，`/author/name` 只改 `name`，不存在此歧義。

### 陣列欄位的部分更新

Merge Patch 對陣列只有整體取代語意，無法在特定索引插入或刪除元素。
精細陣列操作有三種選擇：
1. JSON Patch 的 `add`/`remove` 配合 JSON Pointer 索引（`/tags/0`、`/tags/-`）。
2. 為陣列元素提供獨立子資源端點（`DELETE /posts/post-42/tags/beginner`）。
3. Merge Patch 帶入完整新陣列一次取代——最簡單，但高並行 (high concurrency) 下有 lost update 風險，可搭配 `ETag` / `If-Match` 樂觀鎖 (optimistic locking) 防範。

---

## 來源 (Sources)

- RFC 5789 — PATCH Method for HTTP: https://www.rfc-editor.org/rfc/rfc5789
- RFC 7396 — JSON Merge Patch: https://www.rfc-editor.org/rfc/rfc7396
- RFC 6902 — JavaScript Object Notation (JSON) Patch: https://www.rfc-editor.org/rfc/rfc6902
- Google AIP-134 — Standard methods: Update: https://google.aip.dev/134
- Google AIP-161 — Field masks: https://google.aip.dev/161
