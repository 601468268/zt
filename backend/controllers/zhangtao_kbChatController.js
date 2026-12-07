/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库客服控制器
 */
'use strict';

const { zhangtaoKbChat, zhangtaoKbResetSession } = require('../models/zhangtao_kbChatModel');

/** POST /api/kb-chat */
async function zhangtaoHandleKbChat(req, res) {
  const zhangtaoMessage = (req.body && req.body.message) || '';
  const zhangtaoSessionId = (req.body && req.body.sessionId) || '';

  try {
    const zhangtaoResult = await zhangtaoKbChat(zhangtaoSessionId, zhangtaoMessage);
    return res.json({ code: 0, msg: 'OK', data: zhangtaoResult });
  } catch (e) {
    console.error('[zhangtao-kb-chat] 问答失败：', e.message);
    return res.status(500).json({ code: 1, msg: e.message, data: null });
  }
}

/** POST /api/kb-chat/reset */
function zhangtaoHandleKbChatReset(req, res) {
  const zhangtaoSessionId = (req.body && req.body.sessionId) || '';
  const zhangtaoNewId = zhangtaoKbResetSession(zhangtaoSessionId);
  return res.json({ code: 0, msg: '会话已重置', data: { sessionId: zhangtaoNewId } });
}

module.exports = { zhangtaoHandleKbChat, zhangtaoHandleKbChatReset };
