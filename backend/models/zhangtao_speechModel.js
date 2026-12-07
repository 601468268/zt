/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：语音识别模型层
 *       - 调用 FunAudioLLM/SenseVoiceSmall 将音频转写为文本
 *       - 转写记录持久化到 MySQL 表 zhangtao_speech_records
 */
'use strict';

const { zhangtaoPool } = require('../config/zhangtao_db');
const { zhangtaoCallAsr, zhangtaoCallLlm, LLM_ASR_MODEL } = require('../config/zhangtao_llm');

/** 支持的音频扩展名 */
const ZHANGTAO_AUDIO_EXTS = ['.wav', '.mp3', '.ogg', '.m4a', '.flac', '.webm', '.aac'];

/**
 * 转写音频为文本
 * @param {Buffer} audioBuffer 音频二进制数据
 * @param {string} mimeType 音频 MIME 类型
 * @param {string} fileName 原始文件名
 * @returns {Promise<{text:string, model:string}>}
 */
async function zhangtaoTranscribeAudio(audioBuffer, mimeType, fileName) {
  const zhangtaoResult = await zhangtaoCallAsr(audioBuffer, mimeType, fileName);
  return { text: zhangtaoResult.text, model: LLM_ASR_MODEL };
}

/**
 * 用对话大模型整理/润色转写文本（语音内容智能整理）
 * @param {string} transcript 转写文本
 * @returns {Promise<string>}
 */
async function zhangtaoPolishTranscript(transcript) {
  const zhangtaoMessages = [
    {
      role: 'system',
      content: '你是语音内容整理助手。用户提供一段语音转写的文字（可能存在口语化、重复、识别误差），请整理成通顺、条理清晰的文本：修正明显的识别错别字、去掉口头禅与重复内容，保留原意，最后用一句话概括要点。使用简体中文输出。'
    },
    { role: 'user', content: '请整理以下语音转写内容：\n' + transcript }
  ];
  const zhangtaoResult = await zhangtaoCallLlm(zhangtaoMessages, { temperature: 0.4, maxTokens: 1024 });
  return zhangtaoResult.content;
}

/**
 * 保存一条语音转写记录
 * @param {string} audioName 音频文件名
 * @param {string} transcript 转写文本
 * @returns {Promise<number>} 记录 ID
 */
async function zhangtaoSaveSpeechRecord(audioName, transcript) {
  const [result] = await zhangtaoPool.execute(
    'INSERT INTO zhangtao_speech_records (zhangtao_audio_name, zhangtao_transcript) VALUES (?, ?)',
    [audioName, transcript]
  );
  return result.insertId;
}

/**
 * 查询语音转写历史记录（倒序，最近 20 条）
 * @returns {Promise<Array>}
 */
async function zhangtaoListSpeechRecords() {
  const [rows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_audio_name, zhangtao_transcript, zhangtao_created_at ' +
    'FROM zhangtao_speech_records ORDER BY zhangtao_id DESC LIMIT 20'
  );
  console.log('[zhangtao-speech-model] 数据来源：MySQL 表 zhangtao_speech_records（返回 ' + rows.length + ' 条）');
  return rows.map(function (r) {
    return {
      id: r.zhangtao_id,
      audioName: r.zhangtao_audio_name,
      transcript: r.zhangtao_transcript,
      createdAt: r.zhangtao_created_at
    };
  });
}

module.exports = {
  ZHANGTAO_AUDIO_EXTS,
  zhangtaoTranscribeAudio,
  zhangtaoPolishTranscript,
  zhangtaoSaveSpeechRecord,
  zhangtaoListSpeechRecords
};
