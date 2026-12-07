/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：识图接口路由 /api/vision
 */
'use strict';

const express = require('express');
const {
  zhangtaoVisionUploadMiddleware,
  zhangtaoHandleVisionAnalyze,
  zhangtaoHandleVisionList
} = require('../controllers/zhangtao_visionController');

const zhangtaoVisionRouter = express.Router();

// 上传图片并识别
zhangtaoVisionRouter.post('/analyze', zhangtaoVisionUploadMiddleware, zhangtaoHandleVisionAnalyze);
// 识图历史记录
zhangtaoVisionRouter.get('/list', zhangtaoHandleVisionList);

// multer 错误处理（4 参中间件必须放在路由之后）
zhangtaoVisionRouter.use(function (err, req, res, next) {
  if (err) {
    console.error('[zhangtao-vision] 上传错误：', err.message);
    let zhangtaoMsg = err.message || '上传失败';
    if (err.code === 'LIMIT_FILE_SIZE') zhangtaoMsg = '图片超过 5MB 限制';
    return res.json({ code: 1, msg: zhangtaoMsg, data: null });
  }
  next();
});

module.exports = zhangtaoVisionRouter;
