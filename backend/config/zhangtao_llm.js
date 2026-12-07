/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：大模型调用公共模块（硅基流动 OpenAI 兼容接口）
 *       - API Key 仅保存在服务端 .env，前端不接触密钥
 *       - 请求体与模型返回均打印到终端，便于取证与调试
 */
'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const LLM_BASE_URL = process.env.LLM_BASE_URL || 'https://api.siliconflow.cn/v1';
const LLM_MODEL = process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';
const LLM_VISION_MODEL = process.env.LLM_VISION_MODEL || 'Qwen/Qwen3-VL-8B-Instruct';
const LLM_ASR_MODEL = process.env.LLM_ASR_MODEL || 'FunAudioLLM/SenseVoiceSmall';

/**
 * 调用 chat/completions
 * @param {Array<{role:string,content:any}>} messages 消息数组（content 可为字符串或 OpenAI 多模态数组）
 * @param {object} opts { temperature, maxTokens, model } model 为空时使用默认对话模型
 * @returns {Promise<{content:string, usage:object|null}>}
 */
async function zhangtaoCallLlm(messages, opts) {
  const zhangtaoOptions = opts || {};
  const temperature = typeof zhangtaoOptions.temperature === 'number' ? zhangtaoOptions.temperature : 0.7;
  const maxTokens = zhangtaoOptions.maxTokens || 2048;
  const model = zhangtaoOptions.model || LLM_MODEL;

  const zhangtaoBody = {
    model: model,
    messages: messages,
    temperature: temperature,
    max_tokens: maxTokens,
    stream: false
  };

  console.log('[zhangtao-llm] 请求体（发送给LLM的提示词）：', JSON.stringify(zhangtaoBody, null, 2));

  const resp = await fetch(LLM_BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + process.env.LLM_API_KEY
    },
    body: JSON.stringify(zhangtaoBody)
  });

  const data = await resp.json();
  if (!resp.ok || !data || !data.choices || !data.choices.length) {
    const zhangtaoErr = (data && (data.error && data.error.message || data.message)) || ('HTTP ' + resp.status);
    console.error('[zhangtao-llm] 调用失败：', zhangtaoErr);
    throw new Error('大模型调用失败：' + zhangtaoErr);
  }

  const zhangtaoContent = (data.choices[0].message && data.choices[0].message.content) || '';
  console.log('[zhangtao-llm] 模型返回：', zhangtaoContent);
  return { content: zhangtaoContent, usage: data.usage || null };
}

/**
 * 调用 audio/transcriptions 语音转写（FunAudioLLM/SenseVoiceSmall）
 * @param {Buffer} audioBuffer 音频二进制数据
 * @param {string} mimeType 音频 MIME 类型（如 audio/wav）
 * @param {string} fileName 原始文件名（含扩展名）
 * @returns {Promise<{text:string}>}
 */
async function zhangtaoCallAsr(audioBuffer, mimeType, fileName) {
  const zhangtaoForm = new FormData();
  zhangtaoForm.append('file', new Blob([audioBuffer], { type: mimeType || 'audio/wav' }), fileName || 'audio.wav');
  zhangtaoForm.append('model', LLM_ASR_MODEL);

  console.log('[zhangtao-llm] 语音转写请求：模型=' + LLM_ASR_MODEL + ' 文件=' + fileName + ' 大小=' + audioBuffer.length + 'B');

  const resp = await fetch(LLM_BASE_URL + '/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + process.env.LLM_API_KEY },
    body: zhangtaoForm
  });

  const data = await resp.json();
  if (!resp.ok || !data || typeof data.text !== 'string') {
    const zhangtaoErr = (data && (data.message || JSON.stringify(data))) || ('HTTP ' + resp.status);
    console.error('[zhangtao-llm] 语音转写失败：', zhangtaoErr);
    throw new Error('语音识别失败：' + zhangtaoErr);
  }

  console.log('[zhangtao-llm] 语音转写返回：', data.text);
  return { text: data.text };
}

module.exports = { zhangtaoCallLlm, zhangtaoCallAsr, LLM_MODEL, LLM_VISION_MODEL, LLM_ASR_MODEL };
