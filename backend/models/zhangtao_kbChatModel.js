/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库客服模型（RAG 问答）
 *       - TF-IDF 检索 Top-K 片段注入 system prompt
 *       - 独立会话池（kbs_ 前缀），支持多轮追问
 */
'use strict';

const crypto = require('crypto');
const { zhangtaoCallLlm } = require('../config/zhangtao_llm');
const { zhangtaoRetrieve, KB_TOP_K } = require('./zhangtao_kbModel');

const zhangtaoKbChatSessions = new Map();

const KB_SYSTEM_PROMPT_BASE =
  '你是「星辰大学教务处」专属客服机器人，只依据【知识库资料】回答用户问题。' +
  '回答要求：1) 使用简体中文，语气友好专业；2) 优先引用资料中的具体规定与数字；' +
  '3) 如果资料中没有相关信息，明确说明"知识库中暂未收录该内容"，不要编造；' +
  '4) 回答末尾用【来源：xxx】标注引用的资料名称。';

function zhangtaoNewKbSessionId() {
  return 'kbs_' + crypto.randomBytes(5).toString('hex') + Date.now().toString(36).slice(-4);
}

/** 组装带检索上下文的 system prompt */
function zhangtaoBuildKbSystemPrompt(retrieved) {
  if (!retrieved || retrieved.length === 0) {
    return KB_SYSTEM_PROMPT_BASE + '\n\n【知识库资料】\n（知识库为空，暂无资料）';
  }
  const zhangtaoContext = retrieved.map(function (item, i) {
    return '[片段' + (i + 1) + '·来源《' + item.sourceFile + '》]\n' + item.chunk.text;
  }).join('\n\n');
  return KB_SYSTEM_PROMPT_BASE + '\n\n【知识库资料】\n' + zhangtaoContext;
}

/** 发起一轮知识库问答 */
async function zhangtaoKbChat(sessionId, userMessage) {
  const zhangtaoText = String(userMessage || '').trim();
  if (!zhangtaoText) {
    throw new Error('问题内容不能为空');
  }
  if (zhangtaoText.length > 2000) {
    throw new Error('问题过长（最多 2000 字）');
  }

  const zhangtaoId = String(sessionId || '').trim();
  let zhangtaoSession;
  if (zhangtaoId && zhangtaoKbChatSessions.has(zhangtaoId)) {
    zhangtaoSession = { id: zhangtaoId, history: zhangtaoKbChatSessions.get(zhangtaoId) };
  } else {
    const zhangtaoNewId = zhangtaoNewKbSessionId();
    zhangtaoKbChatSessions.set(zhangtaoNewId, []);
    zhangtaoSession = { id: zhangtaoNewId, history: zhangtaoKbChatSessions.get(zhangtaoNewId) };
  }

  // 检索 Top-K
  const zhangtaoRetrieved = zhangtaoRetrieve(zhangtaoText, KB_TOP_K);
  console.log('[zhangtao-kb-chat] 检索到 ' + zhangtaoRetrieved.length + ' 个片段：',
    zhangtaoRetrieved.map(function (r) { return { file: r.sourceFile, score: r.score.toFixed(4) }; }));

  const zhangtaoMessages = [
    { role: 'system', content: zhangtaoBuildKbSystemPrompt(zhangtaoRetrieved) }
  ];
  // 最近 6 轮历史
  const zhangtaoRecent = zhangtaoSession.history.slice(-6);
  zhangtaoMessages.push.apply(zhangtaoMessages, zhangtaoRecent);
  zhangtaoMessages.push({ role: 'user', content: zhangtaoText });

  const zhangtaoResp = await zhangtaoCallLlm(zhangtaoMessages, { temperature: 0.4, maxTokens: 1024 });
  const zhangtaoReply = zhangtaoResp.content.trim() || '（模型未返回内容）';

  zhangtaoSession.history.push({ role: 'user', content: zhangtaoText });
  zhangtaoSession.history.push({ role: 'assistant', content: zhangtaoReply });

  return {
    sessionId: zhangtaoSession.id,
    reply: zhangtaoReply,
    usage: zhangtaoResp.usage,
    retrieved: zhangtaoRetrieved.map(function (item) {
      return {
        sourceFile: item.sourceFile,
        score: Number(item.score.toFixed(4)),
        preview: item.chunk.text.slice(0, 80)
      };
    }),
    historyCount: zhangtaoSession.history.length,
    model: process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash'
  };
}

/** 重置会话 */
function zhangtaoKbResetSession(sessionId) {
  const zhangtaoId = String(sessionId || '').trim();
  if (zhangtaoId && zhangtaoKbChatSessions.has(zhangtaoId)) {
    zhangtaoKbChatSessions.delete(zhangtaoId);
  }
  return zhangtaoNewKbSessionId();
}

module.exports = { zhangtaoKbChat, zhangtaoKbResetSession };
