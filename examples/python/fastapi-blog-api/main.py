"""
FastAPI Blog API – minimal reference implementation.
Mirrors the Express blog-api endpoint-for-endpoint using Pydantic models
and in-memory dicts.  All storage is process-local and non-persistent.
"""

from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional

from fastapi import BackgroundTasks, FastAPI, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def utc_now() -> str:
    """Return the current UTC time as an RFC 3339 string."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def new_id() -> str:
    return str(uuid.uuid4())


# ---------------------------------------------------------------------------
# In-memory stores
# ---------------------------------------------------------------------------

posts_db: dict[str, dict] = {}
comments_db: dict[str, dict] = {}   # key = comment id, value includes postId
operations_db: dict[str, dict] = {}

# ---------------------------------------------------------------------------
# Enums & Pydantic models
# ---------------------------------------------------------------------------


class PostStatus(str, Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class PostCreate(BaseModel):
    title: str
    content: str
    authorId: str
    tags: list[str] = Field(default_factory=list)


class PostPatch(BaseModel):
    """Fields that may appear in a merge-patch request (all optional)."""
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[list[str]] = None
    status: Optional[PostStatus] = None


class PostOut(BaseModel):
    id: str
    title: str
    content: str
    authorId: str
    status: PostStatus
    tags: list[str]
    publishedAt: Optional[str]
    createdAt: str
    updatedAt: str


class CommentCreate(BaseModel):
    authorId: str
    content: str


class CommentOut(BaseModel):
    id: str
    postId: str
    authorId: str
    content: str
    createdAt: str


class PagedPosts(BaseModel):
    posts: list[PostOut]
    nextPageToken: Optional[str]


class PagedComments(BaseModel):
    comments: list[CommentOut]
    nextPageToken: Optional[str]


class OperationOut(BaseModel):
    name: str
    done: bool
    metadata: Optional[dict[str, Any]]
    result: Optional[dict[str, Any]] = None
    error: Optional[dict[str, Any]] = None


# ---------------------------------------------------------------------------
# Application & exception handler
# ---------------------------------------------------------------------------

app = FastAPI(title="Blog API", version="0.1.0")


# Rule: errors use RFC 7807 Problem Details (application/problem+json)
@app.exception_handler(Exception)
async def problem_details_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catch-all that wraps any unhandled exception in RFC 7807 shape."""
    status = getattr(exc, "status_code", 500)
    return JSONResponse(
        status_code=status,
        content={
            "type": "about:blank",
            "title": exc.__class__.__name__,
            "detail": str(exc),
            "status": status,
            "instance": str(request.url),
        },
        headers={"Content-Type": "application/problem+json"},
    )


class APIError(Exception):
    """Thin wrapper that carries an HTTP status code for problem-details."""
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code


@app.exception_handler(APIError)
async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "type": "about:blank",
            "title": "Error",
            "detail": str(exc),
            "status": exc.status_code,
            "instance": str(request.url),
        },
        headers={"Content-Type": "application/problem+json"},
    )


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


def _get_post_or_404(post_id: str) -> dict:
    post = posts_db.get(post_id)
    if post is None:
        raise APIError(404, f"Post '{post_id}' not found.")
    return post


def _paginate(items: list, page_size: int, page_token: Optional[str]):
    """Simple offset-based cursor pagination using a base64-free numeric token."""
    try:
        offset = int(page_token) if page_token else 0
    except ValueError:
        offset = 0
    page = items[offset: offset + page_size]
    next_token = str(offset + page_size) if offset + page_size < len(items) else None
    return page, next_token


# ---------------------------------------------------------------------------
# Post endpoints
# ---------------------------------------------------------------------------


# Rule: list resources with GET; support pageSize / pageToken for pagination
@app.get("/posts", response_model=PagedPosts, status_code=200)
async def list_posts(
    pageSize: int = 20,
    pageToken: Optional[str] = None,
):
    all_posts = list(posts_db.values())
    page, next_token = _paginate(all_posts, pageSize, pageToken)
    return PagedPosts(posts=[PostOut(**p) for p in page], nextPageToken=next_token)


# Rule: create resources with POST; return 201 + Location header pointing to the new resource
@app.post("/posts", response_model=PostOut, status_code=201)
async def create_post(body: PostCreate, response: Response):
    now = utc_now()
    post = {
        "id": new_id(),
        "title": body.title,
        "content": body.content,
        "authorId": body.authorId,
        "status": PostStatus.DRAFT,
        "tags": body.tags,
        "publishedAt": None,
        "createdAt": now,
        "updatedAt": now,
    }
    posts_db[post["id"]] = post
    # Rule: Location header points to the canonical URL of the newly created resource
    response.headers["Location"] = f"/posts/{post['id']}"
    return PostOut(**post)


# Rule: fetch a single resource by its resource ID
@app.get("/posts/{post_id}", response_model=PostOut, status_code=200)
async def get_post(post_id: str):
    return PostOut(**_get_post_or_404(post_id))


# Rule: partial updates use PATCH with application/merge-patch+json (RFC 7396)
@app.patch(
    "/posts/{post_id}",
    response_model=PostOut,
    status_code=200,
    openapi_extra={"requestBody": {"content": {"application/merge-patch+json": {}}}},
)
async def patch_post(post_id: str, body: PostPatch):
    post = _get_post_or_404(post_id)
    patch_data = body.model_dump(exclude_none=True)
    post.update(patch_data)
    post["updatedAt"] = utc_now()
    return PostOut(**post)


# Rule: delete a resource with DELETE; respond 204 No Content on success
@app.delete("/posts/{post_id}", status_code=204)
async def delete_post(post_id: str):
    _get_post_or_404(post_id)
    del posts_db[post_id]
    # Also remove child comments
    for cid in [cid for cid, c in comments_db.items() if c["postId"] == post_id]:
        del comments_db[cid]


# Rule: custom verbs use the :{verb} suffix on the resource URL (AIP-136)
@app.post("/posts/{post_id}:publish", response_model=PostOut, status_code=200)
async def publish_post(post_id: str):
    post = _get_post_or_404(post_id)
    post["status"] = PostStatus.PUBLISHED
    post["publishedAt"] = utc_now()
    post["updatedAt"] = post["publishedAt"]
    return PostOut(**post)


# ---------------------------------------------------------------------------
# Export / long-running operation endpoints
# ---------------------------------------------------------------------------


async def _run_export(operation_id: str) -> None:
    """Simulate a slow export; runs as a background coroutine."""
    await asyncio.sleep(2)
    op = operations_db.get(operation_id)
    if op and not op.get("cancelled"):
        op["done"] = True
        op["result"] = {"zipUrl": f"/exports/{operation_id}.zip"}


# Rule: long-running operations return 202 Accepted + an Operation resource (AIP-151)
@app.post("/posts/{post_id}:exportZip", response_model=OperationOut, status_code=202)
async def export_post_zip(post_id: str, background_tasks: BackgroundTasks):
    _get_post_or_404(post_id)
    op_id = new_id()
    op_name = f"operations/{op_id}"
    operation = {
        "name": op_name,
        "done": False,
        "metadata": {"postId": post_id, "startTime": utc_now()},
        "result": None,
        "error": None,
        "cancelled": False,
    }
    operations_db[op_id] = operation
    # Rule: kick off background work without blocking the HTTP response
    background_tasks.add_task(_run_export, op_id)
    return OperationOut(**{k: v for k, v in operation.items() if k != "cancelled"})


# Rule: poll a long-running operation with GET on its resource name
@app.get("/operations/{operation_id}", response_model=OperationOut, status_code=200)
async def get_operation(operation_id: str):
    op = operations_db.get(operation_id)
    if op is None:
        raise APIError(404, f"Operation '{operation_id}' not found.")
    return OperationOut(**{k: v for k, v in op.items() if k != "cancelled"})


# Rule: cancel a long-running operation with a custom :cancel verb; return 409 if already done
@app.post("/operations/{operation_id}:cancel", response_model=OperationOut, status_code=200)
async def cancel_operation(operation_id: str):
    op = operations_db.get(operation_id)
    if op is None:
        raise APIError(404, f"Operation '{operation_id}' not found.")
    if op["done"]:
        raise APIError(409, f"Operation '{operation_id}' is already complete and cannot be cancelled.")
    op["cancelled"] = True
    op["done"] = True
    op["error"] = {"code": 409, "message": "Operation cancelled by client."}
    return OperationOut(**{k: v for k, v in op.items() if k != "cancelled"})


# ---------------------------------------------------------------------------
# Comment sub-resource endpoints
# ---------------------------------------------------------------------------


# Rule: sub-resources are nested under the parent resource URL
@app.get("/posts/{post_id}/comments", response_model=PagedComments, status_code=200)
async def list_comments(
    post_id: str,
    pageSize: int = 20,
    pageToken: Optional[str] = None,
):
    _get_post_or_404(post_id)
    all_comments = [c for c in comments_db.values() if c["postId"] == post_id]
    page, next_token = _paginate(all_comments, pageSize, pageToken)
    return PagedComments(
        comments=[CommentOut(**c) for c in page],
        nextPageToken=next_token,
    )


# Rule: create a sub-resource with POST on the parent collection URL; return 201 + Location
@app.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=201)
async def create_comment(post_id: str, body: CommentCreate, response: Response):
    _get_post_or_404(post_id)
    comment = {
        "id": new_id(),
        "postId": post_id,
        "authorId": body.authorId,
        "content": body.content,
        "createdAt": utc_now(),
    }
    comments_db[comment["id"]] = comment
    response.headers["Location"] = f"/posts/{post_id}/comments/{comment['id']}"
    return CommentOut(**comment)
