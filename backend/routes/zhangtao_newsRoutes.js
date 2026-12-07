/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：科技新闻路由（/api/news）
 */
'use strict';

const express = require('express');
const { zhangtaoHandleNewsList } = require('../controllers/zhangtao_newsController');

const zhangtaoNewsRouter = express.Router();

zhangtaoNewsRouter.get('/', zhangtaoHandleNewsList);

module.exports = zhangtaoNewsRouter;
