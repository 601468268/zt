/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：商业评论情感分析控制器
 *       - POST /api/review/upload：上传 Excel（.xlsx/.xls）→ 解析 → LLM 分类 → 落库 → 返回结果
 *       - GET /api/review/list：历史分析批次（含统计与明细）
 */
'use strict';

const path = require('path');
const multer = require('multer');

const {
  zhangtaoParseExcel,
  zhangtaoAnalyzeReviews,
  zhangtaoSaveBatch,
  zhangtaoListBatches,
  ALLOWED_REVIEW_EXTS,
  MAX_REVIEW_FILE_SIZE
} = require('../models/zhangtao_reviewModel');

// Excel 用内存存储，解析 Buffer 即可，无需落盘
const zhangtaoReviewUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_REVIEW_FILE_SIZE, files: 1 },
  fileFilter: function (req, file, cb) {
    const zhangtaoExt = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_REVIEW_EXTS.has(zhangtaoExt)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 .xlsx / .xls 格式的 Excel 文件'));
    }
  }
});

const zhangtaoReviewUploadMiddleware = zhangtaoReviewUpload.single('file');

/** POST /api/review/upload */
async function zhangtaoHandleReviewUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 1, msg: '请选择要上传的 Excel 文件', data: null });
    }

    console.log('[zhangtao-review] 收到文件：' + req.file.originalname + '（' + req.file.size + ' bytes）');

    // 1) 解析 Excel
    const zhangtaoReviews = zhangtaoParseExcel(req.file.buffer);
    console.log('[zhangtao-review] 解析出 ' + zhangtaoReviews.length + ' 条评论');

    // 2) LLM 分类
    const zhangtaoAnalyzed = await zhangtaoAnalyzeReviews(zhangtaoReviews);

    // 3) 落库
    const zhangtaoBatchNo = await zhangtaoSaveBatch(req.file.originalname, zhangtaoAnalyzed.list);

    // 4) 组装响应
    const zhangtaoStats = { positive: 0, neutral: 0, negative: 0, featured: 0 };
    for (const r of zhangtaoAnalyzed.list) {
      zhangtaoStats[r.sentiment]++;
      if (r.featured) zhangtaoStats.featured++;
    }

    console.log('[zhangtao-review] 分析完成：好评 ' + zhangtaoStats.positive +
      ' / 中评 ' + zhangtaoStats.neutral +
      ' / 差评 ' + zhangtaoStats.negative +
      ' / 精选 ' + zhangtaoStats.featured +
      '（LLM 调用 ' + zhangtaoAnalyzed.llmCallCount + ' 次）');

    return res.json({
      code: 0,
      msg: '评论分析完成',
      data: {
        batchNo: zhangtaoBatchNo,
        fileName: req.file.originalname,
        createdAt: new Date().toISOString(),
        stats: {
          total: zhangtaoAnalyzed.list.length,
          positive: zhangtaoStats.positive,
          neutral: zhangtaoStats.neutral,
          negative: zhangtaoStats.negative,
          featured: zhangtaoStats.featured
        },
        llmCallCount: zhangtaoAnalyzed.llmCallCount,
        reviews: zhangtaoAnalyzed.list
      }
    });
  } catch (e) {
    console.error('[zhangtao-review] 分析失败：', e.message);
    return res.status(400).json({ code: 1, msg: e.message || '评论分析失败', data: null });
  }
}

/** GET /api/review/list */
async function zhangtaoHandleReviewList(req, res) {
  try {
    const zhangtaoBatches = await zhangtaoListBatches();
    return res.json({
      code: 0,
      msg: 'OK',
      data: { batches: zhangtaoBatches, totalBatches: zhangtaoBatches.length }
    });
  } catch (e) {
    console.error('[zhangtao-review] 列表查询失败：', e.message);
    return res.status(500).json({ code: 1, msg: '列表查询失败：' + e.message, data: null });
  }
}

module.exports = {
  zhangtaoReviewUploadMiddleware,
  zhangtaoHandleReviewUpload,
  zhangtaoHandleReviewList
};
