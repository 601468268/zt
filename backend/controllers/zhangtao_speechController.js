/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：语音识别接口控制器（上传音频 → SenseVoiceSmall 转写 → 落库）
 */
'use strict';

const multer = require('multer');
const {
  ZHANGTAO_AUDIO_EXTS,
  zhangtaoTranscribeAudio,
  zhangtaoPolishTranscript,
  zhangtaoSaveSpeechRecord,
  zhangtaoListSpeechRecords
} = require('../models/zhangtao_speechModel');

const ZHANGTAO_MAX_AUDIO_SIZE = 15 * 1024 * 1024; // 15MB

/** multer 内存存储 */
const zhangtaoSpeechStorage = multer.memoryStorage();
const zhangtaoSpeechUpload = multer({
  storage: zhangtaoSpeechStorage,
  limits: { fileSize: ZHANGTAO_MAX_AUDIO_SIZE },
  fileFilter: function (req, file, cb) {
    const zhangtaoLower = (file.originalname || '').toLowerCase();
    const zhangtaoOk = ZHANGTAO_AUDIO_EXTS.some(function (ext) {
      return zhangtaoLower.endsWith(ext);
    });
    if (zhangtaoOk) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 wav / mp3 / ogg / m4a / flac / webm / aac 音频'));
    }
  }
});
const zhangtaoSpeechUploadMiddleware = zhangtaoSpeechUpload.single('file');

/**
 * POST /api/speech/transcribe 上传音频并转写为文字
 */
async function zhangtaoHandleSpeechTranscribe(req, res) {
  try {
    if (!req.file) {
      return res.json({ code: 1, msg: '请先录制或选择音频文件', data: null });
    }
    const zhangtaoFile = req.file;
    console.log('[zhangtao-speech] 收到音频：' + zhangtaoFile.originalname + '（' + zhangtaoFile.mimetype + '，' + zhangtaoFile.size + 'B）');

    const zhangtaoResult = await zhangtaoTranscribeAudio(zhangtaoFile.buffer, zhangtaoFile.mimetype, zhangtaoFile.originalname);

    let zhangtaoPolished = null;
    if (req.body && req.body.polish === '1' && zhangtaoResult.text && zhangtaoResult.text.trim()) {
      try {
        zhangtaoPolished = await zhangtaoPolishTranscript(zhangtaoResult.text);
      } catch (e) {
        console.error('[zhangtao-speech] 文本整理失败（不影响转写结果）：', e.message);
      }
    }

    const zhangtaoRecordId = await zhangtaoSaveSpeechRecord(zhangtaoFile.originalname, zhangtaoResult.text);

    console.log('[zhangtao-speech] 转写完成（记录#' + zhangtaoRecordId + '，模型 ' + zhangtaoResult.model + '）');
    res.json({
      code: 0,
      msg: '语音识别完成',
      data: {
        recordId: zhangtaoRecordId,
        fileName: zhangtaoFile.originalname,
        text: zhangtaoResult.text,
        polished: zhangtaoPolished,
        model: zhangtaoResult.model
      }
    });
  } catch (e) {
    console.error('[zhangtao-speech] 转写失败：', e.message);
    res.json({ code: 1, msg: e.message || '语音识别失败', data: null });
  }
}

/**
 * GET /api/speech/list 语音转写历史记录
 */
async function zhangtaoHandleSpeechList(req, res) {
  try {
    const zhangtaoRecords = await zhangtaoListSpeechRecords();
    res.json({ code: 0, msg: 'OK', data: { records: zhangtaoRecords, totalRecords: zhangtaoRecords.length } });
  } catch (e) {
    console.error('[zhangtao-speech] 历史查询失败：', e.message);
    res.json({ code: 1, msg: e.message, data: null });
  }
}

module.exports = { zhangtaoSpeechUploadMiddleware, zhangtaoHandleSpeechTranscribe, zhangtaoHandleSpeechList };
