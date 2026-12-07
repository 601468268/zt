/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：AI 聊天控制器（后端代理：API Key 仅保存在服务端）
 */
'use strict';

const { zhangtaoChat, zhangtaoResetSession } = require('../models/zhangtao_chatModel');

/** POST /api/ai/chat */
async function zhangtaoHandleChat(req, res) {
  const zhangtaoMessage = (req.body && req.body.message) || '';
  const zhangtaoSessionId = (req.body && req.body.sessionId) || '';

  try {
    const zhangtaoResult = await zhangtaoChat(zhangtaoSessionId, zhangtaoMessage);
    return res.json({ code: 0, msg: 'OK', data: zhangtaoResult });
  } catch (e) {
    console.error('[zhangtao-chat] 对话失败：', e.message);
    return res.status(500).json({ code: 1, msg: e.message, data: null });
  }
}

/** POST /api/ai/chat/reset */
function zhangtaoHandleChatReset(req, res) {
  const zhangtaoSessionId = (req.body && req.body.sessionId) || '';
  const zhangtaoNewId = zhangtaoResetSession(zhangtaoSessionId);
  return res.json({ code: 0, msg: '会话已重置', data: { sessionId: zhangtaoNewId } });
}

module.exports = { zhangtaoHandleChat, zhangtaoHandleChatReset };
