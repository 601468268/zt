/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：MySQL 连接池（配置从 backend/.env 读取，凭据不写入代码）
 */
'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');

const zhangtaoPool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'zhangtao_project',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true // DATETIME 直接返回字符串，避免时区偏移导致时间显示错乱
});

module.exports = { zhangtaoPool };
