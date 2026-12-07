/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：基础 AI 聊天模型
 *       - 会话内存池（Map<sessionId, messages[]>），支持多轮上下文
 *       - 历史轮数 >= 20 时调用 LLM 把早期对话压缩为摘要（保留 system + 摘要 + 最近 6 轮）
 *       - 压缩失败时降级为硬裁剪，保证不超 Token 预算
 */
'use strict';

const crypto = require('crypto');
const { zhangtaoCallLlm } = require('../config/zhangtao_llm');

const zhangtaoChatSessions = new Map();

const SYSTEM_PROMPT =
  '你是「张涛 AI 助手」，一位友好、专业的智能助手，使用简体中文回答。' +
  '回答要简洁准确、条理清晰；涉及代码时给出可运行的示例；不确定的内容要如实说明。';

const MAX_ROUNDS_BEFORE_COMPRESS = 20; // 超过 20 轮触发压缩
const KEEP_LAST_ROUNDS = 6;            // 压缩后保留最近 6 轮原始对话

function zhangtaoNewSessionId() {
  return 's_' + crypto.randomBytes(5).toString('hex') + Date.now().toString(36).slice(-4);
}

function zhangtaoGetOrCreateSession(sessionId) {
  const zhangtaoId = String(sessionId || '').trim();
  if (zhangtaoId && zhangtaoChatSessions.has(zhangtaoId)) {
    return { id: zhangtaoId, messages: zhangtaoChatSessions.get(zhangtaoId) };
  }
  const zhangtaoNewId = zhangtaoNewSessionId();
  zhangtaoChatSessions.set(zhangtaoNewId, [{ role: 'system', content: SYSTEM_PROMPT }]);
  return { id: zhangtaoNewId, messages: zhangtaoChatSessions.get(zhangtaoNewId) };
}

/** 用 LLM 把较早历史压缩为一段摘要 */
async function zhangtaoCompressHistory(messages, keepCount) {
  // messages 形如 [system, user, assistant, ...]，保留末尾 keepCount*2 条 + system
  const zhangtaoOld = messages.slice(1, messages.length - keepCount * 2);
  if (zhangtaoOld.length === 0) return;

  const zhangtaoSummaryPrompt = [
    {
      role: 'system',
      content: '你是对话历史压缩器。请把下面的对话历史压缩成一段 150 字以内的中文摘要，' +
        '保留关键事实（人名、数字、用户目标、已确认的结论），去掉寒暄与重复内容。只输出摘要本身。'
    },
    { role: 'user', content: JSON.stringify(zhangtaoOld) }
  ];

  try {
    const zhangtaoResp = await zhangtaoCallLlm(zhangtaoSummaryPrompt, { temperature: 0.3, maxTokens: 400 });
    const zhangtaoSummary = (zhangtaoResp.content || '').trim();
    const zhangtaoRecent = messages.slice(messages.length - keepCount * 2);
    messages.length = 0;
    messages.push({ role: 'system', content: SYSTEM_PROMPT });
    messages.push({
      role: 'system',
      content: '【较早对话摘要】' + (zhangtaoSummary || '（压缩失败，已截断）')
    });
    messages.push.apply(messages, zhangtaoRecent);
    console.log('[zhangtao-chat] 历史已压缩：' + zhangtaoOld.length + ' 条 → 摘要');
  } catch (e) {
    // 降级：硬裁剪
    console.error('[zhangtao-chat] 历史压缩失败，降级硬裁剪：', e.message);
    const zhangtaoRecent = messages.slice(messages.length - keepCount * 2);
    messages.length = 0;
    messages.push({ role: 'system', content: SYSTEM_PROMPT });
    messages.push.apply(messages, zhangtaoRecent);
  }
}

/** 发送一轮对话 */
async function zhangtaoChat(sessionId, userMessage) {
  const zhangtaoText = String(userMessage || '').trim();
  if (!zhangtaoText) {
    throw new Error('消息内容不能为空');
  }
  if (zhangtaoText.length > 4000) {
    throw new Error('消息过长（最多 4000 字）');
  }

  const zhangtaoSession = zhangtaoGetOrCreateSession(sessionId);
  const zhangtaoMessages = zhangtaoSession.messages;

  zhangtaoMessages.push({ role: 'user', content: zhangtaoText });

  // 计算对话轮数（不含 system 与摘要行）
  const zhangtaoRounds = Math.floor(zhangtaoMessages.filter(function (m) {
    return m.role === 'user' || m.role === 'assistant';
  }).length / 2);
  if (zhangtaoRounds > MAX_ROUNDS_BEFORE_COMPRESS) {
    await zhangtaoCompressHistory(zhangtaoMessages, KEEP_LAST_ROUNDS);
  }

  const zhangtaoResp = await zhangtaoCallLlm(zhangtaoMessages, { temperature: 0.7, maxTokens: 2048 });
  const zhangtaoReply = zhangtaoResp.content.trim() || '（模型未返回内容）';

  zhangtaoMessages.push({ role: 'assistant', content: zhangtaoReply });

  return {
    sessionId: zhangtaoSession.id,
    reply: zhangtaoReply,
    usage: zhangtaoResp.usage,
    historyCount: zhangtaoMessages.length,
    model: process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash'
  };
}

/** 重置会话 */
function zhangtaoResetSession(sessionId) {
  const zhangtaoId = String(sessionId || '').trim();
  if (zhangtaoId && zhangtaoChatSessions.has(zhangtaoId)) {
    zhangtaoChatSessions.delete(zhangtaoId);
  }
  return zhangtaoGetOrCreateSession(zhangtaoId).id;
}

module.exports = { zhangtaoChat, zhangtaoResetSession };
