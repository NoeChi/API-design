/**
 * express-blog-api — Reference Implementation
 *
 * This file is an original reference implementation that demonstrates the
 * api-design skill rules applied to a blog domain. It is intentionally kept
 * in a single file for readability. All storage is in-memory; restart the
 * server to reset state.
 *
 * Cross-cutting conventions followed throughout:
 *   - HTTP methods match resource semantics (GET/POST/PATCH/DELETE)
 *   - 201 + Location header on every resource creation
 *   - 204 No Content on successful deletion
 *   - 202 Accepted + Operation body for long-running operations (LROs)
 *   - JSON Merge Patch (RFC 7396) semantics on PATCH
 *   - RFC 7807 Problem Details on all error responses
 *   - Collection responses carry pagination cursors (pageToken / nextPageToken)
 */

import express from 'express';
import crypto from 'crypto';

// ---------------------------------------------------------------------------
// App setup
// ---------------------------------------------------------------------------

const app = express();
const PORT = process.env.PORT ?? 3000;

// Accept both standard JSON and Merge-Patch bodies.
app.use(express.json({ type: ['application/json', 'application/merge-patch+json'] }));

// ---------------------------------------------------------------------------
// In-memory stores
// ---------------------------------------------------------------------------

/** @type {Map<string, Object>} */
const posts = new Map();

/** @type {Map<string, Object>} */
const comments = new Map(); // key = commentId, value includes postId

/** @type {Map<string, Object>} */
const operations = new Map();

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

/** Generate a unique, sortable-ish ID using crypto.randomUUID as a base. */
function newId() {
  return crypto.randomUUID().replace(/-/g, '');
}

/** Return an RFC 3339 UTC timestamp string for now. */
function nowUtc() {
  return new Date().toISOString();
}

/**
 * Build an RFC 7807 Problem Details object.
 * @param {number} status
 * @param {string} title
 * @param {string} detail
 * @param {Object} [extra]
 */
function problem(status, title, detail, extra = {}) {
  return { type: 'about:blank', status, title, detail, ...extra };
}

/**
 * Send an RFC 7807 error response.
 * SKILL: 08-errors (Problem Details / application/problem+json)
 */
function sendProblem(res, status, title, detail, extra = {}) {
  res.status(status)
    .type('application/problem+json')
    .json(problem(status, title, detail, extra));
}

/**
 * Encode a cursor from a numeric offset.  Simple base64 over JSON so the
 * token is opaque to the caller (a real implementation would use a keyset).
 */
function encodeCursor(offset) {
  return Buffer.from(JSON.stringify({ offset })).toString('base64url');
}

function decodeCursor(token) {
  try {
    return JSON.parse(Buffer.from(token, 'base64url').toString());
  } catch {
    return null;
  }
}

/**
 * Generic in-memory paginator.
 * @param {Array} items   Ordered array of all items.
 * @param {Object} query  { pageSize, pageToken }
 * @returns {{ page: Array, nextPageToken: string|null }}
 */
function paginate(items, query) {
  const size = Math.min(Math.max(parseInt(query.pageSize) || 20, 1), 100);
  const cursor = query.pageToken ? decodeCursor(query.pageToken) : { offset: 0 };
  if (!cursor) return { page: [], nextPageToken: null };

  const { offset } = cursor;
  const page = items.slice(offset, offset + size);
  const nextOffset = offset + size;
  const nextPageToken = nextOffset < items.length ? encodeCursor(nextOffset) : null;
  return { page, nextPageToken };
}

// ---------------------------------------------------------------------------
// Operations helpers
// ---------------------------------------------------------------------------

/** Create a new Operation record and return it. */
function createOperation(metadata = {}) {
  const id = newId();
  const op = {
    name: `operations/${id}`,
    done: false,
    metadata,
    result: null,
    error: null,
  };
  operations.set(id, op);
  return { id, op };
}

/** Mark an operation as done with a result payload. */
function resolveOperation(id, result) {
  const op = operations.get(id);
  if (!op) return;
  op.done = true;
  op.result = result;
}

/** Mark an operation as done with an error payload. */
function failOperation(id, error) {
  const op = operations.get(id);
  if (!op) return;
  op.done = true;
  op.error = error;
}

// ---------------------------------------------------------------------------
// Routes — Posts collection
// ---------------------------------------------------------------------------

// SKILL: 05-standard-methods (List) + 07-pagination (pageToken cursor)
app.get('/posts', (req, res) => {
  const allPosts = [...posts.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const { page, nextPageToken } = paginate(allPosts, req.query);
  res.json({ posts: page, nextPageToken });
});

// SKILL: 05-standard-methods (Create) + 04-resource-identification + 06-create-201-location
app.post('/posts', (req, res) => {
  const { title, content, authorId, tags = [] } = req.body ?? {};

  if (!title || typeof title !== 'string') {
    return sendProblem(res, 422, 'Unprocessable Entity', '`title` is required and must be a string.');
  }
  if (!authorId || typeof authorId !== 'string') {
    return sendProblem(res, 422, 'Unprocessable Entity', '`authorId` is required and must be a string.');
  }

  const id = newId();
  const now = nowUtc();
  const post = {
    id,
    title,
    content: content ?? '',
    authorId,
    status: 'DRAFT',
    tags,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  posts.set(id, post);

  res.status(201).location(`/posts/${id}`).json(post);
});

// ---------------------------------------------------------------------------
// Routes — Post singleton
// ---------------------------------------------------------------------------

// SKILL: 05-standard-methods (Get) + 08-errors (404 Problem Detail)
app.get('/posts/:postId', (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }
  res.json(post);
});

// SKILL: 05-standard-methods (Update/Patch) + RFC-7396 Merge Patch semantics
app.patch('/posts/:postId', (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }

  const patch = req.body ?? {};

  // RFC 7396: iterate patch keys; null value means remove the field.
  // Immutable fields (id, createdAt) are silently ignored.
  const IMMUTABLE = new Set(['id', 'createdAt']);
  for (const [key, value] of Object.entries(patch)) {
    if (IMMUTABLE.has(key)) continue;
    if (value === null) {
      delete post[key];
    } else {
      post[key] = value;
    }
  }
  post.updatedAt = nowUtc();

  res.json(post);
});

// SKILL: 05-standard-methods (Delete) + 06-delete-204
app.delete('/posts/:postId', (req, res) => {
  if (!posts.has(req.params.postId)) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }
  posts.delete(req.params.postId);
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Routes — Custom methods on Post
// ---------------------------------------------------------------------------

// SKILL: 06-custom-methods (colon-verb pattern) + 05-standard-methods side effects
// Express requires escaping the literal colon when it follows a param segment.
app.post('/posts/:postId\\:publish', (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }
  if (post.status === 'PUBLISHED') {
    return sendProblem(res, 409, 'Conflict', `Post '${req.params.postId}' is already published.`);
  }
  post.status = 'PUBLISHED';
  post.publishedAt = nowUtc();
  post.updatedAt = post.publishedAt;
  res.json(post);
});

// SKILL: 06-custom-methods (LRO) + 09-lro (202 Accepted + Operation resource)
app.post('/posts/:postId\\:exportZip', (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }

  const { id: opId, op } = createOperation({ postId: req.params.postId, requestedAt: nowUtc() });

  // Simulate async work: mark the operation done after 2 seconds.
  setTimeout(() => {
    resolveOperation(opId, {
      downloadUrl: `https://example.com/exports/${req.params.postId}.zip`,
      generatedAt: nowUtc(),
    });
  }, 2000);

  res.status(202).json(op);
});

// ---------------------------------------------------------------------------
// Routes — Operations
// ---------------------------------------------------------------------------

// SKILL: 09-lro (poll endpoint for long-running operations)
app.get('/operations/:operationId', (req, res) => {
  const op = operations.get(req.params.operationId);
  if (!op) {
    return sendProblem(res, 404, 'Not Found', `Operation '${req.params.operationId}' does not exist.`);
  }
  res.json(op);
});

// SKILL: 09-lro (cancel custom method; 409 if already done)
app.post('/operations/:operationId\\:cancel', (req, res) => {
  const op = operations.get(req.params.operationId);
  if (!op) {
    return sendProblem(res, 404, 'Not Found', `Operation '${req.params.operationId}' does not exist.`);
  }
  if (op.done) {
    return sendProblem(res, 409, 'Conflict', 'Operation is already in a terminal state and cannot be cancelled.');
  }
  failOperation(req.params.operationId, { code: 'CANCELLED', message: 'Cancelled by user request.' });
  res.json(operations.get(req.params.operationId));
});

// ---------------------------------------------------------------------------
// Routes — Comments (sub-resource)
// ---------------------------------------------------------------------------

// SKILL: 05-standard-methods (List sub-resource) + 07-pagination
app.get('/posts/:postId/comments', (req, res) => {
  if (!posts.has(req.params.postId)) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }
  const postComments = [...comments.values()]
    .filter(c => c.postId === req.params.postId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const { page, nextPageToken } = paginate(postComments, req.query);
  res.json({ comments: page, nextPageToken });
});

// SKILL: 05-standard-methods (Create sub-resource) + 06-create-201-location
app.post('/posts/:postId/comments', (req, res) => {
  if (!posts.has(req.params.postId)) {
    return sendProblem(res, 404, 'Not Found', `Post '${req.params.postId}' does not exist.`);
  }

  const { authorId, content } = req.body ?? {};
  if (!authorId || typeof authorId !== 'string') {
    return sendProblem(res, 422, 'Unprocessable Entity', '`authorId` is required and must be a string.');
  }
  if (!content || typeof content !== 'string') {
    return sendProblem(res, 422, 'Unprocessable Entity', '`content` is required and must be a string.');
  }

  const id = newId();
  const comment = {
    id,
    postId: req.params.postId,
    authorId,
    content,
    createdAt: nowUtc(),
  };
  comments.set(id, comment);

  res.status(201).location(`/posts/${req.params.postId}/comments/${id}`).json(comment);
});

// ---------------------------------------------------------------------------
// Global error-handling middleware
// SKILL: 08-errors (catch-all → RFC 7807 Problem Details)
// ---------------------------------------------------------------------------

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error(err);
  const status = err.status ?? err.statusCode ?? 500;
  sendProblem(res, status, 'Internal Server Error', err.message ?? 'An unexpected error occurred.');
});

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`express-blog-api listening on http://localhost:${PORT}`);
});

export default app;
