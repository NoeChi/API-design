# 資源層級結構 (Resource Hierarchy)

## 規則 (Rules)

- **嵌套深度 (nesting depth) 上限為 2 層**：路徑中最多允許兩組「集合 (collection) + 資源 ID」的配對，例如 `/posts/{postId}/comments/{commentId}` 可接受；超過兩層的路徑（如 `/orgs/{a}/teams/{b}/users/{c}/keys/{d}`）會讓 URL 過長且難以維護。
- **依擁有關係決定是否嵌套**：當子資源 (child resource) 沒有父資源 (parent resource) 便無法存在時，使用嵌套路徑；若子資源擁有獨立生命週期 (independent lifecycle)，改用頂層集合 (top-level collection) 加篩選參數 (filter parameter)。
- **單例子資源 (singleton sub-resource) 省略 ID 區段**：每個使用者只有一份個人資料 (profile)，因此路徑應為 `/users/{userId}/profile`，而非 `/users/{userId}/profiles/{profileId}`。
- **跨父資源查詢 (cross-parent query) 使用頂層路徑加篩選參數**：如需跨多篇文章查詢留言，應呼叫 `GET /comments?postId=xyz`，而非在每篇文章路徑下重複嵌套。
- **集合識別符 (collection identifier) 必須使用複數名詞**：`posts`、`comments`、`users` 等，採簡明的美式英文 camelCase 格式（如 `blogPosts`）。
- **層級應反映領域中的擁有或包含關係 (ownership / containment)**，而非反映內部資料庫的儲存結構 (storage layout)。
- **子資源若可直接以唯一 ID 存取，應考慮提升為頂層資源**：這能降低 URL 複雜度，並讓每段子路徑都成為合法的資源參考。

---

## 為什麼 (Why)

設計良好的資源層級結構能讓 API 呼叫者一眼看出資源之間的關聯，同時避免不必要的複雜性。

### 嵌套反映擁有關係，而不是儲存關係

資料庫裡的外鍵 (foreign key) 關聯不等於 URL 應該嵌套。URL 的嵌套應傳達的是「這個子資源在語意上屬於這個父資源」的訊號，而不只是「這兩張表有關聯」。以部落格為例，留言 (comment) 在語意上確實屬於特定文章 (post)，但留言本身也有唯一識別碼，若未來要做跨文章的留言搜尋，嵌套路徑會製造障礙。

### 嵌套深度過深的代價

Google AIP-122 要求資源名稱 (resource name) 中的各個路徑區段 (path segment) 必須是合法的集合識別符或資源 ID，每增加一層嵌套就等於強制呼叫者記住更多上下文。Zalando 指引的規則 147 明確建議不超過三層子資源，並指出過深的結構會讓 URL 超過瀏覽器 2000 字元的限制。Microsoft Azure 指引同樣強調「保持淺層層級 (shallow hierarchy)」以降低認知負擔。

### 單例子資源的特殊性

有些子資源在其父資源下只會有一個實例，例如使用者的個人資料、訂單的配送地址。為此引入一個不需要的 ID 區段只會讓 URL 語意模糊。Google AIP-122 支援省略這類 ID 區段的設計；Zalando 規則 134 則以 `maxItems = minItems = 1` 來描述單例 (singleton) 的概念，並允許以 `self` 作為虛擬識別符。

### 篩選參數取代過深的嵌套

當查詢需要跨越多個父資源時，嵌套路徑無法優雅地表達。例如「取得所有熱門文章中的留言」不應該透過多層嵌套路由來實現，而是透過 `GET /comments?featured=true` 這類頂層路徑加篩選的方式。Microsoft Azure 指引明確偏好以查詢參數 (query parameter) 來篩選集合，而非增加嵌套層級。

---

## 範例 (Examples)

### HTTP

```http
# ✅ 嵌套路徑 — 留言屬於特定文章（子資源依賴父資源存在）
GET /posts/42/comments
GET /posts/42/comments/7

# ✅ 單例子資源 — 每位使用者只有一份個人資料，省略 ID 區段
GET /users/vhugo/profile
PUT /users/vhugo/profile

# ✅ 頂層集合加篩選 — 跨文章查詢留言，子資源有獨立生命週期
GET /comments?postId=42
GET /comments?authorId=vhugo&postId=42

# ✅ 建立文章下的留言（父資源 ID 由路徑提供）
POST /posts/42/comments

# ❌ 嵌套過深（超過 2 層）
GET /users/vhugo/blogs/myblog/posts/42/comments/7/replies/3
```

### Node.js (Express)

```javascript
import express from 'express';
const app = express();
app.use(express.json());

// 嵌套路由：留言屬於特定文章
app.get('/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;
  const comments = await db.comments.findAll({ where: { postId } });
  res.json({ data: comments });
});

app.get('/posts/:postId/comments/:commentId', async (req, res) => {
  const { postId, commentId } = req.params;
  const comment = await db.comments.findOne({
    where: { id: commentId, postId },
  });
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  res.json(comment);
});

app.post('/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;
  const comment = await db.comments.create({ ...req.body, postId });
  res.status(201).json(comment);
});

// 單例子資源：每位使用者只有一份個人資料
app.get('/users/:userId/profile', async (req, res) => {
  const { userId } = req.params;
  const profile = await db.profiles.findOne({ where: { userId } });
  if (!profile) return res.status(404).json({ error: 'Profile not found' });
  res.json(profile);
});

app.put('/users/:userId/profile', async (req, res) => {
  const { userId } = req.params;
  const [, [updated]] = await db.profiles.update(req.body, {
    where: { userId },
    returning: true,
  });
  res.json(updated);
});

// 頂層集合加篩選：跨父資源查詢留言
app.get('/comments', async (req, res) => {
  const { postId, authorId, page = 1, limit = 20 } = req.query;
  const where = {};
  if (postId) where.postId = postId;
  if (authorId) where.authorId = authorId;
  const comments = await db.comments.findAll({
    where,
    limit: Number(limit),
    offset: (Number(page) - 1) * Number(limit),
  });
  res.json({ data: comments, page: Number(page) });
});
```

### Python (FastAPI)

```python
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel
from typing import Optional

app = FastAPI()


class CommentIn(BaseModel):
    content: str
    author_id: str


class ProfileIn(BaseModel):
    display_name: str
    bio: Optional[str] = None


# 嵌套路由：留言屬於特定文章
@app.get("/posts/{post_id}/comments")
async def list_comments(post_id: str):
    comments = await db.comments.find_all(post_id=post_id)
    return {"data": comments}


@app.get("/posts/{post_id}/comments/{comment_id}")
async def get_comment(post_id: str, comment_id: str):
    comment = await db.comments.find_one(id=comment_id, post_id=post_id)
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    return comment


@app.post("/posts/{post_id}/comments", status_code=201)
async def create_comment(post_id: str, body: CommentIn):
    # 確認文章存在，再建立留言（子資源不能脫離父資源而存在）
    post = await db.posts.find_one(id=post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    comment = await db.comments.create(post_id=post_id, **body.dict())
    return comment


# 單例子資源：每位使用者只有一份個人資料，省略 ID 區段
@app.get("/users/{user_id}/profile")
async def get_profile(user_id: str):
    profile = await db.profiles.find_one(user_id=user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@app.put("/users/{user_id}/profile")
async def upsert_profile(user_id: str, body: ProfileIn):
    profile = await db.profiles.upsert(user_id=user_id, **body.dict())
    return profile


# 頂層集合加篩選：跨父資源查詢留言
@app.get("/comments")
async def search_comments(
    post_id: Optional[str] = Query(None),
    author_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    comments = await db.comments.find_all(
        post_id=post_id,
        author_id=author_id,
        offset=(page - 1) * limit,
        limit=limit,
    )
    return {"data": comments, "page": page}
```

---

## 反模式 (Anti-patterns)

- ❌ `/orgs/{orgId}/teams/{teamId}/users/{userId}/keys/{keyId}` → ✅ 提升 `keys` 為頂層資源：`/keys/{keyId}`，並在建立時帶入父資源關聯，或使用 `/users/{userId}/keys/{keyId}`（保持最多兩層嵌套）。
- ❌ `/users/{userId}/profiles/{profileId}`（單例資源卻加上 ID） → ✅ `/users/{userId}/profile`（省略 ID 區段，因為一個使用者只有一份個人資料）。
- ❌ `GET /posts/{postId}/comments?targetPostId=99`（在嵌套路由下試圖跨父查詢） → ✅ `GET /comments?postId=99`（使用頂層路徑加篩選參數）。
- ❌ `/post_list/{postId}/comment_list/{commentId}`（路徑區段使用複合詞加底線，反映資料表名稱） → ✅ `/posts/{postId}/comments/{commentId}`（集合識別符用複數名詞，反映領域語意而非儲存結構）。
- ❌ 路由設計以資料庫 JOIN 關係為依據，把多對多的中間表也暴露成嵌套資源 → ✅ 將中間資源提升為頂層資源或透過篩選參數存取，只有真正的擁有/包含關係才使用嵌套路徑。
- ❌ 對同一個資源同時提供嵌套路徑 `/posts/{postId}/comments/{commentId}` 與頂層路徑 `/comments/{commentId}`，卻沒有明確的正規路徑 (canonical path) → ✅ 選擇一條正規路徑並在回應中一致地使用它；若兩條路徑都要保留，須在文件中說明哪條是正規路徑，並在回應體 (response body) 中的 `self` 連結統一使用正規路徑。

---

## 邊界情況 (Edge cases)

- **刪除父資源時的子資源處理 (cascade delete)**：若子資源在語意上依賴父資源，應在刪除父資源時一併刪除子資源（或回傳 409 Conflict 要求呼叫者先刪除子資源）。API 文件應明確說明此行為。
- **子資源的 ID 在不同父資源下重複**：嵌套路徑中的子資源 ID 只需在同一父資源下唯一（locally unique），不必全域唯一。若業務上需要全域唯一的子資源 ID，考慮將其提升為頂層資源。
- **單例子資源不存在時的回應**：首次 `GET /users/{userId}/profile` 應回傳 `404 Not Found`，而非空物件；建立時使用 `PUT`（語意為「建立或取代」），以避免 `POST` 的冪等性 (idempotency) 問題。
- **頂層篩選與嵌套路徑並存**：部分 API 同時提供 `GET /posts/{postId}/comments`（取某篇文章所有留言）與 `GET /comments?postId={postId}`（相同語意）。若要這麼做，兩條路徑應回傳相同的資料結構與分頁格式，並在文件中說明它們是等效的。
- **動作 (action) 操作不應產生新的嵌套層級**：例如「封存文章」應使用 `POST /posts/{postId}:archive`（Google AIP 風格）或 `POST /posts/{postId}/archive`（動作端點），而非建立 `/posts/{postId}/archived-versions/{versionId}` 這樣新的子集合，除非「封存版本」本身是一個有獨立生命週期的資源。
- **巢狀資源的存取控制 (access control)**：父資源的存取權限不自動繼承給子資源。若 `GET /posts/{postId}` 需要登入，`GET /posts/{postId}/comments` 的存取控制規則應在設計時獨立定義，而非假設兩者一致。

---

## 來源 (Sources)

- Google AIP-122 – Resource Names: <https://google.aip.dev/122>
- Google AIP-141 – Quantities: <https://google.aip.dev/141>
- Microsoft Azure REST API Guidelines: <https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md>
- Zalando RESTful API Guidelines: <https://opensource.zalando.com/restful-api-guidelines/>
