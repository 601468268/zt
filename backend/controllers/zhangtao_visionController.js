/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：识图接口控制器（上传图片 → 视觉大模型识别 → 落库）
 */
'use strict';

const multer = require('multer');
const {
  zhangtaoAnalyzeImage,
  zhangtaoSaveVisionRecord,
  zhangtaoListVisionRecords
} = require('../models/zhangtao_visionModel');

const ZHANGTAO_ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
const ZHANGTAO_MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

/** multer 内存存储（图片直接进内存转 base64，不落盘） */
const zhangtaoVisionStorage = multer.memoryStorage();
const zhangtaoVisionUpload = multer({
  storage: zhangtaoVisionStorage,
  limits: { fileSize: ZHANGTAO_MAX_IMAGE_SIZE },
  fileFilter: function (req, file, cb) {
    if (ZHANGTAO_ALLOWED_IMAGE_MIME.indexOf(file.mimetype) !== -1) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 JPG / PNG / GIF / WebP / BMP 图片'));
    }
  }
});
const zhangtaoVisionUploadMiddleware = zhangtaoVisionUpload.single('file');

/**
 * POST /api/vision/analyze 上传图片并识别
 */
async function zhangtaoHandleVisionAnalyze(req, res) {
  try {
    if (!req.file) {
      return res.json({ code: 1, msg: '请选择要识别的图片文件', data: null });
    }
    const zhangtaoFile = req.file;
    console.log('[zhangtao-vision] 收到图片：' + zhangtaoFile.originalname + '（' + zhangtaoFile.mimetype + '，' + zhangtaoFile.size + 'B）');

    const zhangtaoQuestion = req.body && req.body.question ? String(req.body.question).slice(0, 200) : '';

    const zhangtaoResult = await zhangtaoAnalyzeImage(zhangtaoFile.buffer, zhangtaoFile.mimetype, zhangtaoQuestion);
    const zhangtaoRecordId = await zhangtaoSaveVisionRecord(zhangtaoFile.originalname, zhangtaoResult.description);

    console.log('[zhangtao-vision] 识别完成（记录#' + zhangtaoRecordId + '，模型 ' + zhangtaoResult.model + '）');
    res.json({
      code: 0,
      msg: '图片识别完成',
      data: {
        recordId: zhangtaoRecordId,
        fileName: zhangtaoFile.originalname,
        description: zhangtaoResult.description,
        model: zhangtaoResult.model
      }
    });
  } catch (e) {
    console.error('[zhangtao-vision] 识别失败：', e.message);
    res.json({ code: 1, msg: e.message || '图片识别失败', data: null });
  }
}

/**
 * GET /api/vision/list 识图历史记录
 */
async function zhangtaoHandleVisionList(req, res) {
  try {
    const zhangtaoRecords = await zhangtaoListVisionRecords();
    res.json({ code: 0, msg: 'OK', data: { records: zhangtaoRecords, totalRecords: zhangtaoRecords.length } });
  } catch (e) {
    console.error('[zhangtao-vision] 历史查询失败：', e.message);
    res.json({ code: 1, msg: e.message, data: null });
  }
}

module.exports = { zhangtaoVisionUploadMiddleware, zhangtaoHandleVisionAnalyze, zhangtaoHandleVisionList };
