/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：数据库连接测试路由（/api/database）
 */
'use strict';

const express = require('express');
const { zhangtaoHandleDatabaseTest } = require('../controllers/zhangtao_databaseController');

const zhangtaoDatabaseRouter = express.Router();

zhangtaoDatabaseRouter.post('/test', zhangtaoHandleDatabaseTest);

module.exports = zhangtaoDatabaseRouter;
