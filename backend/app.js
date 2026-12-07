/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：后端入口（Node.js + Express，RESTful + MVC，端口 104）
 *       - 所有接口以 /api/ 为前缀
 *       - express.static 托管 frontend/ 目录
 *       - 允许所有跨域来源
 *       - 统一 JSON 响应 { code, msg, data }
 */
'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const path = require('path');
const express = require('express');
const cors = require('cors');

const zhangtaoDatabaseRouter = require('./routes/zhangtao_databaseRoutes');
const zhangtaoNewsRouter = require('./routes/zhangtao_newsRoutes');
const zhangtaoChatRouter = require('./routes/zhangtao_chatRoutes');
const zhangtaoKbRouter = require('./routes/zhangtao_kbRoutes');
const zhangtaoKbChatRouter = require('./routes/zhangtao_kbChatRoutes');
const zhangtaoReviewRouter = require('./routes/zhangtao_reviewRoutes');
const zhangtaoVisionRouter = require('./routes/zhangtao_visionRoutes');
const zhangtaoSpeechRouter = require('./routes/zhangtao_speechRoutes');
const zhangtaoAuthRouter = require('./routes/zhangtao_authRoutes');
const zhangtaoAdminRouter = require('./routes/zhangtao_adminRoutes');

const PORT = 104;

const zhangtaoApp = express();

// 允许所有跨域来源
zhangtaoApp.use(cors());

zhangtaoApp.use(express.json({ limit: '1mb' }));
zhangtaoApp.use(express.urlencoded({ extended: true }));

// 请求日志
zhangtaoApp.use(function (req, res, next) {
  console.log('[zhangtao-app] ' + req.method + ' ' + req.originalUrl);
  next();
});

// 健康检查
zhangtaoApp.get('/api/health', function (req, res) {
  res.json({ code: 0, msg: 'OK', data: { status: 'up', time: new Date().toISOString() } });
});

// 业务路由
zhangtaoApp.use('/api/database', zhangtaoDatabaseRouter);
zhangtaoApp.use('/api/news', zhangtaoNewsRouter);
zhangtaoApp.use('/api/ai/chat', zhangtaoChatRouter);
zhangtaoApp.use('/api/kb-chat', zhangtaoKbChatRouter);
zhangtaoApp.use('/api/kb', zhangtaoKbRouter);
zhangtaoApp.use('/api/review', zhangtaoReviewRouter);
zhangtaoApp.use('/api/vision', zhangtaoVisionRouter);
zhangtaoApp.use('/api/speech', zhangtaoSpeechRouter);
zhangtaoApp.use('/api/auth', zhangtaoAuthRouter);
zhangtaoApp.use('/api/admin', zhangtaoAdminRouter);

// 托管前端静态文件
zhangtaoApp.use(express.static(path.join(__dirname, '..', 'frontend')));

// 404 统一响应
zhangtaoApp.use(function (req, res) {
  res.status(404).json({ code: 1, msg: '接口不存在：' + req.originalUrl, data: null });
});

// 全局错误处理
zhangtaoApp.use(function (err, req, res, next) {
  console.error('[zhangtao-app] 服务器错误：', err);
  res.status(500).json({ code: 1, msg: '服务器内部错误：' + (err.message || '未知错误'), data: null });
});

zhangtaoApp.listen(PORT, function () {
  console.log('==================================================');
  console.log('  LLM 智能应用平台（学号 24001010104 · 张涛）');
  console.log('  后端已启动：http://localhost:' + PORT);
  console.log('  前端页面由 express.static 托管');
  console.log('==================================================');
});
