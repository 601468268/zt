/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库（RAG）管理控制器
 *       - 文件上传（multer 配置，中文文件名编码双重探测还原）
 *       - 列表查询 / 删除 / 元信息
 */
'use strict';

const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const {
  zhangtaoIndexFile,
  zhangtaoListFiles,
  zhangtaoDeleteFile,
  zhangtaoFileCount,
  ALLOWED_EXTS,
  MAX_FILE_SIZE,
  UPLOADS_DIR
} = require('../models/zhangtao_kbModel');

// ---------- Multer 配置 ----------
// Multer 底层 busboy 按 latin1 解码 multipart 里的 filename，而浏览器发的是 UTF-8 字节，
// Windows 命令行/老客户端可能发 GBK。这里双重探测还原真实中文文件名。
function zhangtaoFixFilename(file) {
  if (!file || !file.originalname) return;
  const raw = file.originalname;

  // 纯 ASCII：无需处理
  if (!/[\u0080-\u00ff]/.test(raw)) return;
  // 已经是正确中文（含汉字且无 latin1 扩展字节）：无需处理
  if (/[\u4e00-\u9fff]/.test(raw)) return;

  const bytes = Buffer.from(raw, 'latin1');

  // 1) 浏览器标准：UTF-8 字节被按 latin1 误解
  const asUtf8 = bytes.toString('utf8');
  if (!asUtf8.includes('\uFFFD')) {
    file.originalname = asUtf8;
    return;
  }

  // 2) Windows 命令行：GBK 字节被按 latin1 误解
  try {
    const asGbk = new TextDecoder('gbk').decode(bytes);
    if (!asGbk.includes('\uFFFD')) {
      file.originalname = asGbk;
      return;
    }
  } catch (e) { /* 运行环境无 GBK 支持时忽略 */ }
}

const zhangtaoStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    zhangtaoFixFilename(file);
    cb(null, UPLOADS_DIR);
  },
  filename: function (req, file, cb) {
    zhangtaoFixFilename(file);
    const zhangtaoExt = path.extname(file.originalname).toLowerCase();
    const zhangtaoHash = crypto.randomBytes(4).toString('hex') + Date.now().toString(36).slice(-4);
    cb(null, 'kb_' + zhangtaoHash + zhangtaoExt);
  }
});

const zhangtaoUpload = multer({
  storage: zhangtaoStorage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: function (req, file, cb) {
    zhangtaoFixFilename(file);
    const zhangtaoExt = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTS.has(zhangtaoExt)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 .txt / .pdf 文件'));
    }
  }
});

// 模块级导出（供 routes 引用）
const zhangtaoUploadMiddleware = zhangtaoUpload.single('file');

// ---------- Controller ----------

/** POST /api/kb/upload */
async function zhangtaoHandleKbUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ code: 1, msg: '请选择要上传的文件', data: null });
    }
    const zhangtaoResult = await zhangtaoIndexFile(req.file);
    console.log('[zhangtao-kb] 上传成功：' + zhangtaoResult.originalName +
      ' chunks=' + zhangtaoResult.chunkCount +
      ' size=' + zhangtaoResult.size);
    return res.json({
      code: 0,
      msg: '知识库文件上传并解析成功',
      data: zhangtaoResult
    });
  } catch (e) {
    console.error('[zhangtao-kb] 上传失败：', e.message);
    return res.status(400).json({ code: 1, msg: e.message || '上传失败', data: null });
  }
}

/** GET /api/kb/list */
function zhangtaoHandleKbList(req, res) {
  return res.json({
    code: 0,
    msg: 'OK',
    data: {
      files: zhangtaoListFiles(),
      totalFiles: zhangtaoFileCount()
    }
  });
}

/** DELETE /api/kb/:id */
function zhangtaoHandleKbDelete(req, res) {
  const zhangtaoId = String(req.params.id || '').trim();
  if (!zhangtaoId) {
    return res.status(400).json({ code: 1, msg: '缺少文件 ID', data: null });
  }
  const zhangtaoOk = zhangtaoDeleteFile(zhangtaoId);
  if (!zhangtaoOk) {
    return res.status(404).json({ code: 1, msg: '文件不存在', data: null });
  }
  console.log('[zhangtao-kb] 删除知识库文件：' + zhangtaoId);
  return res.json({ code: 0, msg: '删除成功', data: { id: zhangtaoId } });
}

/** GET /api/kb/meta */
function zhangtaoHandleKbMeta(req, res) {
  return res.json({
    code: 0,
    msg: 'OK',
    data: {
      totalFiles: zhangtaoFileCount(),
      allowedExts: Array.from(ALLOWED_EXTS),
      maxFileSize: MAX_FILE_SIZE
    }
  });
}

module.exports = {
  zhangtaoUploadMiddleware,
  zhangtaoHandleKbUpload,
  zhangtaoHandleKbList,
  zhangtaoHandleKbDelete,
  zhangtaoHandleKbMeta
};
