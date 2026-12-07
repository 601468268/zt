/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库文件上传路由（/api/kb）
 */
'use strict';

const express = require('express');
const {
  zhangtaoUploadMiddleware,
  zhangtaoHandleKbUpload,
  zhangtaoHandleKbList,
  zhangtaoHandleKbDelete,
  zhangtaoHandleKbMeta
} = require('../controllers/zhangtao_kbController');

const zhangtaoKbRouter = express.Router();

zhangtaoKbRouter.post('/upload', zhangtaoUploadMiddleware, zhangtaoHandleKbUpload);
zhangtaoKbRouter.get('/list', zhangtaoHandleKbList);
zhangtaoKbRouter.delete('/:id', zhangtaoHandleKbDelete);
zhangtaoKbRouter.get('/meta', zhangtaoHandleKbMeta);

// Multer 错误处理中间件（必须放在路由定义之后，4 个参数）
zhangtaoKbRouter.use('/upload', function (err, req, res, next) {
  if (err && err.message) {
    return res.status(400).json({ code: 1, msg: err.message, data: null });
  }
  next();
});

module.exports = zhangtaoKbRouter;
