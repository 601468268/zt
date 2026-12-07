/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库客服路由（/api/kb-chat）
 */
'use strict';

const express = require('express');
const { zhangtaoHandleKbChat, zhangtaoHandleKbChatReset } = require('../controllers/zhangtao_kbChatController');

const zhangtaoKbChatRouter = express.Router();

zhangtaoKbChatRouter.post('/', zhangtaoHandleKbChat);
zhangtaoKbChatRouter.post('/reset', zhangtaoHandleKbChatReset);

module.exports = zhangtaoKbChatRouter;
