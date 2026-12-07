/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：商业评论情感分析路由（/api/review）
 */
'use strict';

const express = require('express');
const {
  zhangtaoReviewUploadMiddleware,
  zhangtaoHandleReviewUpload,
  zhangtaoHandleReviewList
} = require('../controllers/zhangtao_reviewController');

const zhangtaoReviewRouter = express.Router();

zhangtaoReviewRouter.post('/upload', zhangtaoReviewUploadMiddleware, zhangtaoHandleReviewUpload);
zhangtaoReviewRouter.get('/list', zhangtaoHandleReviewList);

// Multer 错误处理中间件（4 个参数，放在路由定义之后）
zhangtaoReviewRouter.use('/upload', function (err, req, res, next) {
  if (err && err.message) {
    return res.status(400).json({ code: 1, msg: err.message, data: null });
  }
  next();
});

module.exports = zhangtaoReviewRouter;
