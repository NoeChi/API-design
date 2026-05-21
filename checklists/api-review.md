# API Review 檢核清單 (API Review Checklist)

> 給 reviewer 使用。先確認 `checklists/new-endpoint.md` 自我檢核已通過，再用這份做最終把關。

## 基本檢核
- [ ] 提交者已完成 `checklists/new-endpoint.md` 全部勾選
- [ ] PR 描述清楚說明變更目的與影響範圍

## 一致性 (Consistency)
- [ ] 與既有 API 命名風格一致（資源、欄位、enum）
- [ ] 與既有 API 錯誤格式一致（皆採 RFC 7807）
- [ ] 分頁參數風格與專案其他端點一致
- [ ] 時間 / 金額 / ID 格式與其他端點一致

## 向後相容 (Backward Compatibility)
- [ ] 沒有破壞性變更 (breaking change)
- [ ] 若有破壞性變更，已標註版本策略（如 `/v2`）
- [ ] 移除欄位 / 改名 已有 deprecation 公告與時程
- [ ] 新增必填欄位前考慮過 fallback 行為

## 錯誤處理 (Error Handling)
- [ ] 錯誤碼分類合理（4xx 客戶端錯誤、5xx 伺服器錯誤）
- [ ] 409 Conflict vs 422 Unprocessable Entity 區分正確
- [ ] 錯誤訊息對人類友善，且不洩露內部實作
- [ ] 至少一個負面測試 (404, 400, 401/403)

## 效能與規模 (Performance & Scale)
- [ ] 列表端點預設 page size 合理
- [ ] 是否需要 caching headers（`ETag`, `Cache-Control`）已評估
- [ ] N+1 查詢風險已評估
- [ ] 大量資料的回應已分頁或串流

## 安全 (Security)
- [ ] 認證方式明確（JWT / OAuth / API Key）
- [ ] 授權檢查在每個 endpoint 都有
- [ ] 沒有 IDOR / BOLA 風險（操作他人資源被擋）
- [ ] PII 欄位的存取已記錄與限制
- [ ] 輸入驗證涵蓋所有欄位

## 可觀測性 (Observability)
- [ ] 端點有 metric / log 標籤
- [ ] 慢操作 (LRO) 的進度可被追蹤
- [ ] Error responses 含 `instance` 或 `traceId` 以便除錯

## 文件與測試
- [ ] OpenAPI 規格與實作同步
- [ ] 範例 request/response 涵蓋成功與失敗
- [ ] 整合測試涵蓋每個 endpoint 至少一個 happy path 與一個 negative case

## Reviewer 主觀判斷
- [ ] 此 API 對外部使用者直觀
- [ ] 若有疑慮，已與設計者討論並達成共識
