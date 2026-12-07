/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：接口记录（每次创建或修改接口后一律追加写入，禁止覆盖已有内容）
 * 格式：接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间
 * 统一响应格式：{ "code": 0, "msg": "提示信息", "data": {...} }，code=0 成功，非 0 失败
 */

# LLM 智能应用平台 · 接口文档

## 1. 健康检查
- 接口路径：/api/health
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "status": "up", "time": "2026-11-16T14:40:00.000Z" } }
```
- 修改时间：2026-11-16

## 2. 数据库连接测试
- 接口路径：/api/database/test
- HTTP 方法：POST
- 请求参数（含示例）：JSON Body
```json
{ "host": "localhost", "port": 3306, "username": "root", "password": "root" }
```
- 响应格式（JSON 示例）：
成功：
```json
{ "code": 0, "msg": "数据库连接成功", "data": { "host": "localhost", "port": 3306, "username": "root", "version": "8.0.30", "targetDb": "zhangtao_project", "dbExists": true } }
```
失败（密码错误等）：
```json
{ "code": 1, "msg": "数据库连接失败：Access denied for user...", "data": null }
```
- 修改时间：2026-11-16

## 3. 科技新闻分页查询
- 接口路径：/api/news
- HTTP 方法：GET
- 请求参数（含示例）：Query 可选参数 /api/news?page=1&pageSize=10
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "list": [ { "zhangtao_id": 1, "zhangtao_title": "国产大模型 DeepSeek 发布新一代推理模型", "zhangtao_summary": "...", "zhangtao_category": "人工智能", "zhangtao_source": "DeepSeek 官方", "zhangtao_publish_time": "2026-11-14 10:00:00", "zhangtao_views": 12843 } ], "total": 10, "page": 1, "pageSize": 10 } }
```
- 修改时间：2026-11-16

## 4. AI 智能聊天（多轮对话 + 历史压缩）
- 接口路径：/api/ai/chat
- HTTP 方法：POST
- 请求参数（含示例）：JSON Body（sessionId 首次为空，后端自动创建并返回）
```json
{ "sessionId": "s_xxxxxxxx", "message": "你好，请介绍一下你自己" }
```
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "sessionId": "s_xxxxxxxx", "reply": "你好！我是...", "historyCount": 2, "compressed": false, "llmUsage": { "prompt_tokens": 120, "completion_tokens": 80, "total_tokens": 200 } } }
```
- 说明：服务端打印请求体与模型返回（取证留痕）；历史超过 20 轮自动触发 LLM 摘要压缩
- 修改时间：2026-11-16

## 5. AI 聊天会话重置
- 接口路径：/api/ai/chat/reset
- HTTP 方法：POST
- 请求参数（含示例）：JSON Body
```json
{ "sessionId": "s_xxxxxxxx" }
```
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "会话已重置", "data": { "sessionId": "s_yyyyyyyy" } }
```
- 修改时间：2026-11-16

## 6. 知识库文件上传（RAG）
- 接口路径：/api/kb/upload
- HTTP 方法：POST
- 请求参数（含示例）：multipart/form-data，字段名 file（仅 .txt / .pdf，不超过 5MB）
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "知识库文件上传并解析成功", "data": { "id": "kb_xxxx", "originalName": "公司产品手册.txt", "size": 12345, "ext": ".txt", "chunkCount": 2, "totalChars": 3456, "uploadTime": "2026-11-16T14:40:00.000Z" } }
```
失败（扩展名不支持）：
```json
{ "code": 1, "msg": "仅支持 .txt / .pdf 文件", "data": null }
```
- 修改时间：2026-11-16

## 7. 知识库文件列表
- 接口路径：/api/kb/list
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "files": [ { "id": "kb_xxxx", "originalName": "公司产品手册.txt", "size": 12345, "ext": ".txt", "chunkCount": 2, "totalChars": 3456, "uploadTime": "..." } ], "totalFiles": 2 } }
```
- 修改时间：2026-11-16

## 8. 删除知识库文件
- 接口路径：/api/kb/:id
- HTTP 方法：DELETE
- 请求参数（含示例）：路径参数 /api/kb/kb_xxxx
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "删除成功", "data": { "id": "kb_xxxx" } }
```
- 修改时间：2026-11-16

## 9. 知识库元信息
- 接口路径：/api/kb/meta
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "totalFiles": 2, "allowedExts": [".txt", ".pdf"], "maxFileSize": 5242880 } }
```
- 修改时间：2026-11-16

## 10. 知识库智能客服（RAG 问答）
- 接口路径：/api/kb-chat
- HTTP 方法：POST
- 请求参数（含示例）：JSON Body
```json
{ "sessionId": "kbs_xxxxxxxx", "message": "GalaxyHome Pro 的保修期是多久？" }
```
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "sessionId": "kbs_xxxxxxxx", "reply": "根据产品手册，GalaxyHome Pro 主机保修 24 个月...", "retrieved": [ { "fileName": "公司产品手册.txt", "score": 0.83 } ], "historyCount": 1 } }
```
- 说明：基于 TF-IDF + 余弦相似度检索 Top-3 片段注入提示词，回答带引用来源
- 修改时间：2026-11-16

## 11. 知识库客服会话重置
- 接口路径：/api/kb-chat/reset
- HTTP 方法：POST
- 请求参数（含示例）：JSON Body
```json
{ "sessionId": "kbs_xxxxxxxx" }
```
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "会话已重置", "data": { "sessionId": "kbs_yyyyyyyy" } }
```
- 修改时间：2026-11-16

## 12. 商业评论 Excel 上传与 LLM 情感分析（Harness Engineering，核心功能）
- 接口路径：/api/review/upload
- HTTP 方法：POST
- 请求参数（含示例）：multipart/form-data，字段名 file（仅 .xlsx / .xls，不超过 10MB，Excel 第一行表头含"评论内容"列，最多 200 条评论）
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "评论分析完成", "data": { "batchNo": "rv_0279b83a377dca", "fileName": "zhangtao_comments_demo.xlsx", "createdAt": "2026-11-16T14:40:00.000Z", "stats": { "total": 24, "positive": 13, "neutral": 4, "negative": 7, "featured": 24 }, "llmCallCount": 1, "reviews": [ { "index": 1, "content": "音箱音质很棒，低音浑厚，物流也快。", "sentiment": "positive", "confidence": 0.95, "aspects": ["音质", "物流"], "summary": "音质出色，物流快，整体满意。", "featured": true } ] } }
```
失败（扩展名不支持）：
```json
{ "code": 1, "msg": "仅支持 .xlsx / .xls 格式的 Excel 文件", "data": null }
```
- 说明：sentiment 取值 positive（好评）/ neutral（中评）/ negative（差评）；LLM 输出 JSON 经解析、字段校验、失败重试、规则兜底后落库 MySQL；每批最多 40 条分块调用
- 修改时间：2026-11-16

## 13. 评论分析历史批次列表
- 接口路径：/api/review/list
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
```json
{ "code": 0, "msg": "OK", "data": { "batches": [ { "batchNo": "rv_0279b83a377dca", "fileName": "zhangtao_comments_demo.xlsx", "createdAt": "2026-11-16 14:40:00", "stats": { "total": 24, "positive": 13, "neutral": 4, "negative": 7, "featured": 24 }, "reviews": [ { "content": "...", "sentiment": "positive", "confidence": 0.95, "aspects": ["音质"], "summary": "...", "featured": true } ] } ], "totalBatches": 9 } }
```
- 修改时间：2026-11-16

---

## 14. 图片智能识别（识图）
- 接口路径：/api/vision/analyze
- HTTP 方法：POST
- 请求参数（含示例）：multipart/form-data，字段 file（JPG/PNG/GIF/WebP/BMP，不超过 5MB），可选字段 question（自定义问题，不超过 200 字）
- 响应格式（JSON 示例）：
成功：
{ "code": 0, "msg": "图片识别完成", "data": { "recordId": 9, "fileName": "校园风景照.jpg", "description": "图片类型：照片。主要内容：大学校园一角...", "model": "Qwen/Qwen3-VL-8B-Instruct" } }
失败（格式不支持）：
{ "code": 1, "msg": "仅支持 JPG / PNG / GIF / WebP / BMP 图片", "data": null }
- 说明：调用 Qwen/Qwen3-VL-8B-Instruct 视觉大模型，识别结果落库 zhangtao_vision_records
- 修改时间：2026-11-16

## 15. 识图历史记录
- 接口路径：/api/vision/list
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "records": [ { "id": 1, "imageName": "城市夜景照片.jpg", "description": "...", "createdAt": "2026-11-16 15:00:00" } ], "totalRecords": 8 } }
- 修改时间：2026-11-16

## 16. 语音识别（音频转文字）
- 接口路径：/api/speech/transcribe
- HTTP 方法：POST
- 请求参数（含示例）：multipart/form-data，字段 file（wav/mp3/ogg/m4a/flac/webm/aac，不超过 15MB，浏览器录音生成的 WAV 亦可），可选字段 polish=1（转写后用大模型整理润色）
- 响应格式（JSON 示例）：
成功：
{ "code": 0, "msg": "语音识别完成", "data": { "recordId": 9, "fileName": "录音_20261116_150100.wav", "text": "今天开会主要讨论了三件事...", "polished": "【整理后文本】...", "model": "FunAudioLLM/SenseVoiceSmall" } }
失败（格式不支持）：
{ "code": 1, "msg": "仅支持 wav / mp3 / ogg / m4a / flac / webm / aac 音频", "data": null }
- 说明：调用 FunAudioLLM/SenseVoiceSmall 转写；polish=1 时再调用 DeepSeek-V4-Flash 整理文本；转写结果落库 zhangtao_speech_records
- 修改时间：2026-11-16

## 17. 语音转写历史记录
- 接口路径：/api/speech/list
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "records": [ { "id": 1, "audioName": "录音_20261101_会议纪要.wav", "transcript": "今天开会主要讨论了三件事...", "createdAt": "2026-11-16 15:00:00" } ], "totalRecords": 8 } }
- 修改时间：2026-11-16

## 模型配置（backend/.env，2026-11-16 更新）
- 对话/评论/RAG 文本模型：LLM_MODEL=deepseek-ai/DeepSeek-V4-Flash
- 视觉模型：LLM_VISION_MODEL=Qwen/Qwen3-VL-8B-Instruct
- 语音转写模型：LLM_ASR_MODEL=FunAudioLLM/SenseVoiceSmall

## 18. 获取图形验证码
- 接口路径：/api/auth/captcha
- HTTP 方法：GET
- 请求参数：无
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "captchaId": "a1b2c3d4e5f6a7b8", "svg": "<svg xmlns=...>...</svg>", "expiresIn": 300 } }
- 说明：验证码文本保存在服务端内存（5 分钟有效、一次性使用），前端拿到 svg 字符串直接渲染，点击可刷新
- 修改时间：2026-11-19

## 19. 用户注册
- 接口路径：/api/auth/register
- HTTP 方法：POST
- 请求参数（含示例）：
{ "username": "zhangsan", "nickname": "张三", "password": "123456", "captchaId": "a1b2c3d4e5f6a7b8", "captchaText": "AB3K" }
- 响应格式（JSON 示例）：
成功：
{ "code": 0, "msg": "注册成功，请登录", "data": { "username": "zhangsan", "nickname": "张三", "role": "user" } }
失败（验证码错误）：
{ "code": 1, "msg": "验证码错误或已过期，请重新获取", "data": null }
失败（用户名重复）：
{ "code": 1, "msg": "用户名已被注册，请更换", "data": null }
- 说明：用户名 3-20 位字母数字下划线；密码 6-32 位，使用 scrypt 加盐哈希存储（不存明文）；数据写入 zhangtao_users 表
- 修改时间：2026-11-19

## 20. 用户登录
- 接口路径：/api/auth/login
- HTTP 方法：POST
- 请求参数（含示例）：
{ "username": "zhangtao", "password": "123456", "captchaId": "a1b2c3d4e5f6a7b8", "captchaText": "AB3K" }
- 响应格式（JSON 示例）：
成功：
{ "code": 0, "msg": "登录成功", "data": { "token": "64位随机hex", "expiresAt": "2026-11-26 10:00:00", "user": { "id": 2, "username": "zhangtao", "nickname": "张涛", "role": "user" } } }
失败（密码错误）：
{ "code": 1, "msg": "用户名或密码错误", "data": null }
- 说明：校验 zhangtao_users 表的密码哈希；成功后签发随机 token 写入 zhangtao_login_sessions 表（有效期 7 天），前端存 localStorage 保持登录态
- 修改时间：2026-11-19

## 21. 当前登录用户信息
- 接口路径：/api/auth/me
- HTTP 方法：GET
- 请求参数：请求头 Authorization: Bearer <token>
- 响应格式（JSON 示例）：
成功：
{ "code": 0, "msg": "OK", "data": { "user": { "id": 2, "username": "zhangtao", "nickname": "张涛", "role": "user", "createdAt": "2026-11-19 10:00:00", "lastLoginAt": "2026-11-19 11:30:00", "expiresAt": "2026-11-26 11:30:00" } } }
失败（未登录）：
HTTP 401 { "code": 401, "msg": "未登录，请先登录", "data": null }
- 修改时间：2026-11-19

## 22. 退出登录
- 接口路径：/api/auth/logout
- HTTP 方法：POST
- 请求参数：请求头 Authorization: Bearer <token>
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "已退出登录", "data": null }
- 说明：删除 zhangtao_login_sessions 表中对应的会话记录
- 修改时间：2026-11-19

## 23. 商家中心概览（多角色接口鉴权演示）
- 接口路径：/api/auth/merchant/overview
- HTTP 方法：GET
- 请求参数：请求头 Authorization: Bearer <token>（需登录且角色为 merchant）
- 响应格式（JSON 示例）：
成功（商家）：
{ "code": 0, "msg": "OK", "data": { "shopName": "数码之家旗舰店", "username": "techstore", "role": "merchant", "registeredAt": "2026-11-19 10:00:00", "lastLoginAt": "2026-11-19 12:00:00", "merchantCount": 3, "tips": "商家专属接口访问成功（普通用户访问此接口返回 403）" } }
失败（普通用户访问）：
HTTP 403 { "code": 403, "msg": "权限不足：当前账号为 user 角色，该接口仅限 merchant 访问", "data": null }
- 说明：中间件链 zhangtaoRequireAuth + zhangtaoRequireRole('merchant')，数据来源 MySQL 表 zhangtao_users
- 修改时间：2026-11-19

## 24. 管理后台概览（多角色接口鉴权演示）
- 接口路径：/api/auth/admin/overview
- HTTP 方法：GET
- 请求参数：请求头 Authorization: Bearer <token>（需登录且角色为 admin）
- 响应格式（JSON 示例）：
成功（管理员）：
{ "code": 0, "msg": "OK", "data": { "adminName": "管理员", "username": "admin", "role": "admin", "stats": { "totalUsers": 8, "merchantCount": 3, "adminCount": 1, "sessionCount": 2 }, "tips": "管理员专属接口访问成功（非管理员访问此接口返回 403）" } }
失败（商家访问）：
HTTP 403 { "code": 403, "msg": "权限不足：当前账号为 merchant 角色，该接口仅限 admin 访问", "data": null }
- 说明：中间件链 zhangtaoRequireAuth + zhangtaoRequireRole('admin')，数据来源 MySQL 表 zhangtao_users + zhangtao_login_sessions
- 修改时间：2026-11-19

## 25. 管理后台 - 仪表盘统计（前端图表真实数据源）
- 接口路径：/api/admin/dashboard/stats
- HTTP 方法：GET
- 请求参数：请求头 Authorization: Bearer <token>（需登录且角色为 admin；未登录 401，非 admin 403）
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "userStats": { "total": 8, "admin": 1, "merchant": 3, "user": 4 }, "newsStats": { "total": 10, "categoryDist": [ { "category": "人工智能", "count": 2 } ] }, "reviewStats": { "total": 16, "positive": 7, "neutral": 5, "negative": 4, "featured": 8, "batchCount": 8 }, "aiStats": { "vision": 8, "speech": 8 }, "sessionCount": 2, "registTrend": [ { "date": "2026-11-13", "count": 0 }, { "date": "2026-11-19", "count": 8 } ], "topNews": [ { "id": 1, "title": "...", "views": 12843 } ] } }
- 说明：中间件链 zhangtaoRequireAuth + zhangtaoRequireRole('admin')；数据来源 MySQL 表 zhangtao_users / zhangtao_news / zhangtao_reviews / zhangtao_review_batches / zhangtao_vision_records / zhangtao_speech_records / zhangtao_login_sessions
- 修改时间：2026-11-19

## 26. 管理后台 - 用户列表（分页+搜索）
- 接口路径：/api/admin/users
- HTTP 方法：GET
- 请求参数：?page=1&pageSize=10&keyword=admin（keyword 模糊匹配用户名/昵称；Authorization 头同上，下同）
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "list": [ { "zhangtao_id": 1, "zhangtao_username": "admin", "zhangtao_nickname": "管理员", "zhangtao_role": "admin", "zhangtao_created_at": "2026-11-19 10:00:00", "zhangtao_last_login_at": "2026-11-19 12:00:00" } ], "total": 8, "page": 1, "pageSize": 10 } }
- 说明：数据来源 MySQL 表 zhangtao_users
- 修改时间：2026-11-19

## 27. 管理后台 - 用户详情
- 接口路径：/api/admin/users/:id
- HTTP 方法：GET
- 请求参数：路径参数 id=1
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "user": { "zhangtao_id": 1, "zhangtao_username": "admin", "zhangtao_nickname": "管理员", "zhangtao_role": "admin", "zhangtao_created_at": "...", "zhangtao_last_login_at": "..." }, "sessionCount": 2 } }
- 说明：数据来源 MySQL 表 zhangtao_users + zhangtao_login_sessions
- 修改时间：2026-11-19

## 28. 管理后台 - 创建用户
- 接口路径：/api/admin/users
- HTTP 方法：POST
- 请求参数（JSON 示例）：{ "username": "newuser01", "nickname": "新用户", "role": "user", "password": "123456" }
- 响应格式（JSON 示例）：{ "code": 0, "msg": "用户创建成功", "data": { "username": "newuser01", "role": "user" } }
- 说明：密码 scrypt 加盐哈希存储（不存明文）；username 唯一，3-20 位字母数字下划线；role 取值 user/merchant/admin
- 修改时间：2026-11-19

## 29. 管理后台 - 修改用户
- 接口路径：/api/admin/users/:id
- HTTP 方法：PUT
- 请求参数（JSON 示例）：{ "nickname": "新昵称", "role": "merchant", "password": "" }（password 留空表示不修改密码）
- 响应格式（JSON 示例）：{ "code": 0, "msg": "用户修改成功", "data": null }
- 说明：不能修改当前登录账号自己的角色；数据来源 MySQL 表 zhangtao_users
- 修改时间：2026-11-19

## 30. 管理后台 - 删除用户
- 接口路径：/api/admin/users/:id
- HTTP 方法：DELETE
- 请求参数：路径参数 id=9
- 响应格式（JSON 示例）：{ "code": 0, "msg": "用户删除成功（同时删除其登录会话）", "data": null }
- 说明：不能删除当前登录的管理员账号；事务内级联删除 zhangtao_login_sessions 中该用户的会话
- 修改时间：2026-11-19

## 31. 管理后台 - 新闻列表（分页+搜索）
- 接口路径：/api/admin/news
- HTTP 方法：GET
- 请求参数：?page=1&pageSize=10&keyword=芯片（keyword 模糊匹配标题）
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "list": [ { "zhangtao_id": 2, "zhangtao_title": "我国首条 2nm 级芯片试验线完成流片...", "zhangtao_summary": "...", "zhangtao_category": "半导体", "zhangtao_source": "科技日报", "zhangtao_publish_time": "2026-11-12 09:30:00", "zhangtao_views": 9651 } ], "total": 1, "page": 1, "pageSize": 10 } }
- 说明：数据来源 MySQL 表 zhangtao_news
- 修改时间：2026-11-19

## 32. 管理后台 - 新闻详情
- 接口路径：/api/admin/news/:id
- HTTP 方法：GET
- 请求参数：路径参数 id=2
- 响应格式（JSON 示例）：{ "code": 0, "msg": "OK", "data": { "zhangtao_id": 2, "zhangtao_title": "...", "zhangtao_summary": "...", "zhangtao_category": "半导体", "zhangtao_source": "科技日报", "zhangtao_publish_time": "2026-11-12 09:30:00", "zhangtao_views": 9651 } }
- 说明：数据来源 MySQL 表 zhangtao_news
- 修改时间：2026-11-19

## 33. 管理后台 - 创建新闻
- 接口路径：/api/admin/news
- HTTP 方法：POST
- 请求参数（JSON 示例）：{ "title": "测试新闻标题", "summary": "摘要内容", "category": "人工智能", "source": "测试来源", "publishTime": "2026-11-19 15:00:00", "views": 0 }
- 响应格式（JSON 示例）：{ "code": 0, "msg": "新闻创建成功", "data": null }
- 说明：标题必填不超过 200 字；publishTime 支持 "YYYY-MM-DD HH:mm:ss"；数据来源 MySQL 表 zhangtao_news
- 修改时间：2026-11-19

## 34. 管理后台 - 修改新闻
- 接口路径：/api/admin/news/:id
- HTTP 方法：PUT
- 请求参数（JSON 示例）：{ "title": "...", "summary": "...", "category": "人工智能", "source": "...", "publishTime": "2026-11-19 15:00:00", "views": 100 }
- 响应格式（JSON 示例）：{ "code": 0, "msg": "新闻修改成功", "data": null }
- 说明：数据来源 MySQL 表 zhangtao_news
- 修改时间：2026-11-19

## 35. 管理后台 - 删除新闻
- 接口路径：/api/admin/news/:id
- HTTP 方法：DELETE
- 请求参数：路径参数 id=11
- 响应格式（JSON 示例）：{ "code": 0, "msg": "新闻删除成功", "data": null }
- 说明：数据来源 MySQL 表 zhangtao_news
- 修改时间：2026-11-19

## 36. 管理后台 - 评论列表（分页+搜索+情感筛选）
- 接口路径：/api/admin/reviews
- HTTP 方法：GET
- 请求参数：?page=1&pageSize=10&keyword=快递&sentiment=positive（keyword 模糊匹配评论内容；sentiment 取 positive/neutral/negative，可空）
- 响应格式（JSON 示例）：
{ "code": 0, "msg": "OK", "data": { "list": [ { "zhangtao_id": 7, "zhangtao_batch_no": "rv_seed_20261104_04", "zhangtao_content": "京东自营物流依然稳...", "zhangtao_sentiment": "positive", "zhangtao_confidence": 0.96, "zhangtao_featured": 1, "zhangtao_created_at": "..." } ], "total": 1, "page": 1, "pageSize": 10 } }
- 说明：数据来源 MySQL 表 zhangtao_reviews
- 修改时间：2026-11-19

## 37. 管理后台 - 评论详情
- 接口路径：/api/admin/reviews/:id
- HTTP 方法：GET
- 请求参数：路径参数 id=7
- 响应格式（JSON 示例）：{ "code": 0, "msg": "OK", "data": { "zhangtao_id": 7, "zhangtao_batch_no": "rv_seed_20261104_04", "zhangtao_content": "...", "zhangtao_sentiment": "positive", "zhangtao_confidence": 0.96, "zhangtao_aspects": "物流速度,服务", "zhangtao_summary": "...", "zhangtao_featured": 1, "zhangtao_created_at": "...", "batch_file_name": "京东物流服务评价.xlsx" } }
- 说明：LEFT JOIN zhangtao_review_batches 取批次文件名；数据来源 MySQL 表 zhangtao_reviews + zhangtao_review_batches
- 修改时间：2026-11-19

## 38. 管理后台 - 批次列表（创建评论时选择批次）
- 接口路径：/api/admin/batches
- HTTP 方法：GET
- 请求参数：无（Authorization 头）
- 响应格式（JSON 示例）：{ "code": 0, "msg": "OK", "data": { "list": [ { "zhangtao_batch_no": "rv_seed_20261108_08", "zhangtao_file_name": "比亚迪汉车主口碑.xlsx", "zhangtao_total_count": 2 } ] } }
- 说明：数据来源 MySQL 表 zhangtao_review_batches
- 修改时间：2026-11-19

## 39. 管理后台 - 创建评论
- 接口路径：/api/admin/reviews
- HTTP 方法：POST
- 请求参数（JSON 示例）：{ "batchNo": "rv_seed_20261101_01", "content": "管理员录入的测试评论内容", "sentiment": "positive", "featured": true }
- 响应格式（JSON 示例）：{ "code": 0, "msg": "评论创建成功（批次统计已同步重算）", "data": null }
- 说明：批次必须存在；创建后自动按明细重算 zhangtao_review_batches 统计，保证仪表盘一致
- 修改时间：2026-11-19

## 40. 管理后台 - 修改评论
- 接口路径：/api/admin/reviews/:id
- HTTP 方法：PUT
- 请求参数（JSON 示例）：{ "content": "修改后的评论内容", "sentiment": "neutral", "featured": false }
- 响应格式（JSON 示例）：{ "code": 0, "msg": "评论修改成功（批次统计已同步重算）", "data": null }
- 说明：修改后自动重算所属批次统计
- 修改时间：2026-11-19

## 41. 管理后台 - 删除评论
- 接口路径：/api/admin/reviews/:id
- HTTP 方法：DELETE
- 请求参数：路径参数 id=17
- 响应格式（JSON 示例）：{ "code": 0, "msg": "评论删除成功（批次统计已同步重算）", "data": null }
- 说明：删除后自动重算所属批次统计
- 修改时间：2026-11-19

## 42. 管理后台 - 鉴权说明（全部 /api/admin/* 接口通用）
- 未登录访问：HTTP 401 { "code": 401, "msg": "未登录，请先登录", "data": null }
- 非 admin 角色访问（如 merchant/user）：HTTP 403 { "code": 403, "msg": "权限不足：当前账号为 merchant 角色，该接口仅限 admin 访问", "data": null }
- 说明：路由级统一中间件 zhangtaoRequireAuth + zhangtaoRequireRole('admin')，鉴权不会失效
- 修改时间：2026-11-19
