/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：语音识别接口路由 /api/speech
 */
'use strict';

const express = require('express');
const {
  zhangtaoSpeechUploadMiddleware,
  zhangtaoHandleSpeechTranscribe,
  zhangtaoHandleSpeechList
} = require('../controllers/zhangtao_speechController');

const zhangtaoSpeechRouter = express.Router();

// 上传音频并转写为文字
zhangtaoSpeechRouter.post('/transcribe', zhangtaoSpeechUploadMiddleware, zhangtaoHandleSpeechTranscribe);
// 语音转写历史记录
zhangtaoSpeechRouter.get('/list', zhangtaoHandleSpeechList);

// multer 错误处理（4 参中间件必须放在路由之后）
zhangtaoSpeechRouter.use(function (err, req, res, next) {
  if (err) {
    console.error('[zhangtao-speech] 上传错误：', err.message);
    let zhangtaoMsg = err.message || '上传失败';
    if (err.code === 'LIMIT_FILE_SIZE') zhangtaoMsg = '音频超过 15MB 限制';
    return res.json({ code: 1, msg: zhangtaoMsg, data: null });
  }
  next();
});

module.exports = zhangtaoSpeechRouter;
