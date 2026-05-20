# 命名 (Naming)

## 規則 (Rules)

- **集合資源使用複數名詞**：路徑中的資源集合一律使用複數形式，例如 `/posts`、`/comments`、`/authors`，而非 `/post`、`/comment`。
- **路徑片段 (path segment) 中的 ID 為不透明字串**：資源識別碼應採用 UUID 或 ULID 等不透明格式，不得在 URL 路徑中使用 camelCase，例如路徑片段應寫成 `{post_id}` 或 `{postId}` 但URL 本身中只出現值，如 `/posts/01HXQ...`，而非帶有大寫的識別碼。
- **JSON 欄位名稱風格全域一致**：選擇 `camelCase`（如 `authorId`）或 `snake_case`（如 `author_id`）其中一種後，整個 API 必須統一，不得混用。
- **URL 路徑中不得含有動詞**：對於動作型操作，使用 `:verb` 自訂方法形式（custom method），例如 `/posts/{id}:publish`，而非 `/publishPost/{id}`。
- **縮寫字 (acronym) 首字母大寫、其餘小寫**：超過兩個字元的縮寫詞僅將首字母大寫，如 `userId` 而非 `userID`，`htmlContent` 而非 `HTMLContent`；廣泛使用的縮寫（API、URL、HTTP）在整個 API 中保持一致慣例即可。
- **避免非業界標準的縮略語**：不要自創縮略語，例如應寫 `description` 而非 `desc`；如為廣泛接受的業界詞彙（如 `url`、`id`）則可使用。

---

## 為什麼 (Why)

複數名詞讓 URL 本身就能傳達「集合」語意：`GET /posts` 返回文章列表，`GET /posts/{id}` 返回單篇文章，結構清晰且無歧義。Microsoft REST API Guidelines 與 Google AIP-122 都明確建議資源集合使用複數形式，因為這能讓路徑的階層關係（hierarchy）對呼叫端（caller）更直觀，也更容易產生程式碼與文件自動化工具的一致輸出。

JSON 欄位命名風格的一致性雖然看似細節，卻直接影響 SDK 自動生成、API 文件可讀性與前後端協作效率。Zalando RESTful API Guidelines 指出，混用命名風格會讓消費方（consumer）難以預測欄位格式，增加整合成本。路徑中排除動詞則是遵循 REST 的統一介面原則（uniform interface）：HTTP 方法本身已表達語意（GET 讀取、POST 建立、DELETE 刪除），再在 URL 加入動詞等於重複表達，且會造成風格混亂。對於確實無法對應到標準 HTTP 方法的動作，Google AIP-141 建議採用 `:verb` 後綴的自訂方法，保持路徑結構可預測。

---

## 範例 (Examples)

### HTTP

**良好示範（Good）**

```http
# 取得所有文章
GET /posts HTTP/1.1
Host: api.example.com

# 回應
HTTP/1.1 200 OK
Content-Type: application/json

{
  "posts": [
    {
      "id": "01HXQ7Z4BVCXMYJ3DKSH1P0N2F",
      "title": "RESTful API 設計入門",
      "authorId": "01HXQ5RAMD1KBW9FQSJ6YT8CE0",
      "htmlContent": "<p>本文介紹...</p>",
      "createdAt": "2026-05-20T08:00:00Z"
    }
  ]
}
```

```http
# 取得單篇文章的所有留言
GET /posts/01HXQ7Z4BVCXMYJ3DKSH1P0N2F/comments HTTP/1.1
Host: api.example.com

# 回應
HTTP/1.1 200 OK
Content-Type: application/json

{
  "comments": [
    {
      "id": "01HXQ9ABCDE12345FGHIJ67890K",
      "postId": "01HXQ7Z4BVCXMYJ3DKSH1P0N2F",
      "authorId": "01HXQBR2N9WQY3ZMV0STXU4LPG",
      "body": "寫得很好！",
      "createdAt": "2026-05-20T09:15:00Z"
    }
  ]
}
```

```http
# 自訂方法：發布文章（動作型操作使用 :verb 形式）
POST /posts/01HXQ7Z4BVCXMYJ3DKSH1P0N2F:publish HTTP/1.1
Host: api.example.com
Content-Type: application/json

{}

# 回應
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "01HXQ7Z4BVCXMYJ3DKSH1P0N2F",
  "status": "published",
  "publishedAt": "2026-05-20T10:00:00Z"
}
```

---

### Node.js (Express)

```javascript
const express = require('express');
const router = express.Router();

// 正確：複數名詞、無動詞、路徑 ID 為不透明字串
router.get('/posts', async (req, res) => {
  const posts = await db.post.findMany();
  res.json({ posts });
});

router.get('/posts/:postId', async (req, res) => {
  const { postId } = req.params; // 不透明字串，例如 ULID
  const post = await db.post.findUnique({ where: { id: postId } });
  if (!post) return res.status(404).json({ error: 'Post not found' });
  res.json({ post });
});

router.get('/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;
  const comments = await db.comment.findMany({ where: { postId } });
  res.json({ comments });
});

// 自訂方法：:publish（動作型操作）
router.post('/posts/:postId\\:publish', async (req, res) => {
  const { postId } = req.params;
  const post = await db.post.update({
    where: { id: postId },
    data: { status: 'published', publishedAt: new Date() },
  });
  res.json({ post });
});
```

---

### Python (FastAPI)

```python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import datetime

app = FastAPI()

# --- 資料模型（camelCase 欄位，全 API 統一） ---

class Author(BaseModel):
    id: str
    displayName: str          # camelCase，而非 display_name 或 DisplayName
    profileUrl: str           # camelCase，縮寫詞首字母大寫

class Post(BaseModel):
    id: str
    title: str
    authorId: str             # camelCase；userId 同理，非 userID
    htmlContent: str          # acronym 首字母大寫；非 HTMLContent
    createdAt: datetime.datetime

class Comment(BaseModel):
    id: str
    postId: str
    authorId: str
    body: str
    createdAt: datetime.datetime

# --- 路由（複數名詞、無動詞） ---

@app.get("/posts", response_model=List[Post])
async def list_posts():
    """取得所有文章。"""
    return fake_db.get_all_posts()

@app.get("/posts/{post_id}", response_model=Post)
async def get_post(post_id: str):
    """取得單篇文章，post_id 為不透明 ULID/UUID。"""
    post = fake_db.get_post(post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@app.get("/posts/{post_id}/comments", response_model=List[Comment])
async def list_comments(post_id: str):
    """取得特定文章下的所有留言。"""
    return fake_db.get_comments_by_post(post_id)

@app.get("/authors/{author_id}", response_model=Author)
async def get_author(author_id: str):
    """取得作者資訊。"""
    author = fake_db.get_author(author_id)
    if not author:
        raise HTTPException(status_code=404, detail="Author not found")
    return author

# 自訂方法：POST /posts/{post_id}:publish
@app.post("/posts/{post_id}:publish", response_model=Post)
async def publish_post(post_id: str):
    """發布文章（動作型自訂方法，非 /publishPost）。"""
    post = fake_db.publish_post(post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post
```

---

## 反模式 (Anti-patterns)

- ❌ `/post` → ✅ `/posts`（集合應使用複數名詞）
- ❌ `/getComments` → ✅ `GET /comments`（路徑中不得有動詞，HTTP 方法已表達語意）
- ❌ `/posts/publishPost/123` → ✅ `POST /posts/123:publish`（動作型操作使用 `:verb` 自訂方法）
- ❌ `{ "userID": "abc" }` → ✅ `{ "userId": "abc" }`（縮寫詞超過兩字元僅首字母大寫）
- ❌ `{ "HTMLContent": "..." }` → ✅ `{ "htmlContent": "..." }`（複合詞縮寫同上原則）
- ❌ `{ "desc": "..." }` → ✅ `{ "description": "..." }`（避免非業界標準縮略語）
- ❌ `/posts?authorID=abc` → ✅ `/posts?authorId=abc`（查詢參數命名風格同 JSON 欄位規則）
- ❌ `{ "author_id": "...", "postId": "..." }` → ✅ 統一使用 `camelCase` 或 `snake_case`，不可混用）

---

## 邊界情況 (Edge cases)

- **單數資源（singleton resource）**：若資源在其父層下只有唯一一個實例，可使用單數名詞，如 `/users/{userId}/profile`；但這是例外，需在 API 文件中明確說明。
- **複合詞資源名稱**：多個單字組成的資源名稱在 URL 路徑中使用連字號（hyphen，`-`），如 `/blog-posts`，而非底線或 camelCase；JSON 欄位則依既定風格（camelCase 或 snake_case）處理。
- **廣泛接受的兩字元縮寫**：`id`、`db` 等兩字元內的縮寫可全小寫使用；超過兩字元的縮寫（如 `html`、`url`、`api`）在 camelCase 語境中僅首字母大寫（`htmlContent`、`apiKey`）。
- **版本前綴**：若 API 加入版本前綴（如 `/v1/posts`），版本號本身不算資源名稱，命名規則不適用於版本片段。
- **不透明 ID 的格式一致性**：選定 UUID v4 或 ULID 後，整個 API 應統一使用同一格式，避免混用，以利客戶端快取（cache）與日誌追蹤（tracing）。

---

## 來源 (Sources)

- Google AIP-122 – Resource names: <https://google.aip.dev/122>
- Google AIP-140 – Field names: <https://google.aip.dev/140>
- Google AIP-141 – Quantities and units / Custom methods: <https://google.aip.dev/141>
- Microsoft REST API Guidelines: <https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md>
- Zalando RESTful API Guidelines: <https://opensource.zalando.com/restful-api-guidelines/>
- RFC 3986 – Uniform Resource Identifier (URI): Generic Syntax: <https://www.rfc-editor.org/rfc/rfc3986>
- RFC 9110 – HTTP Semantics: <https://www.rfc-editor.org/rfc/rfc9110>
