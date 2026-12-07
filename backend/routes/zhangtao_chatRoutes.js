/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：AI 聊天路由（/api/ai/chat）
 */
'use strict';

const express = require('express');
const { zhangtaoHandleChat, zhangtaoHandleChatReset } = require('../controllers/zhangtao_chatController');

const zhangtaoChatRouter = express.Router();

zhangtaoChatRouter.post('/', zhangtaoHandleChat);
zhangtaoChatRouter.post('/reset', zhangtaoHandleChatReset);

module.exports = zhangtaoChatRouter;
