/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：用户认证数据访问层（MySQL）
 *       - 密码使用 Node 原生 crypto.scryptSync 加盐哈希存储（不存明文）
 *       - 登录态使用随机 token，保存在 zhangtao_login_sessions 表（有效期 7 天）
 */
'use strict';

const crypto = require('crypto');
const { zhangtaoPool } = require('../config/zhangtao_db');

const ZHANGTAO_SESSION_TTL_DAYS = 7;

function zhangtaoGenSalt() {
  return crypto.randomBytes(16).toString('hex');
}

/** scrypt 加盐哈希（高阶功能：密码加密存储） */
function zhangtaoHashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

/** 恒定时间比较，防止时序攻击 */
function zhangtaoVerifyPassword(password, salt, hash) {
  const zhangtaoCalc = zhangtaoHashPassword(password, salt);
  const zhangtaoA = Buffer.from(zhangtaoCalc, 'hex');
  const zhangtaoB = Buffer.from(hash, 'hex');
  return zhangtaoA.length === zhangtaoB.length && crypto.timingSafeEqual(zhangtaoA, zhangtaoB);
}

async function zhangtaoFindUserByUsername(username) {
  const [rows] = await zhangtaoPool.query(
    'SELECT * FROM zhangtao_users WHERE zhangtao_username = ? LIMIT 1',
    [username]
  );
  return rows[0] || null;
}

async function zhangtaoInsertUser(username, nickname, salt, hash) {
  await zhangtaoPool.query(
    'INSERT INTO zhangtao_users (zhangtao_username, zhangtao_password_hash, zhangtao_password_salt, zhangtao_nickname, zhangtao_role) VALUES (?,?,?,?,?)',
    [username, hash, salt, nickname, 'user']
  );
  console.log('[zhangtao-auth-model] 数据来源：写入 MySQL 表 zhangtao_users（密码 scrypt 加盐哈希，不存明文）');
}

async function zhangtaoCountUsers() {
  const [rows] = await zhangtaoPool.query('SELECT COUNT(*) AS c FROM zhangtao_users');
  return rows[0].c;
}

async function zhangtaoCreateSession(token, userId, expiresAt) {
  await zhangtaoPool.query(
    'INSERT INTO zhangtao_login_sessions (zhangtao_token, zhangtao_user_id, zhangtao_expires_at) VALUES (?,?,?)',
    [token, userId, expiresAt]
  );
  console.log('[zhangtao-auth-model] 数据来源：写入 MySQL 表 zhangtao_login_sessions（token 会话，有效期 ' + ZHANGTAO_SESSION_TTL_DAYS + ' 天）');
}

async function zhangtaoFindSession(token) {
  const [rows] = await zhangtaoPool.query(
    'SELECT s.zhangtao_expires_at, u.zhangtao_id, u.zhangtao_username, u.zhangtao_nickname, u.zhangtao_role, ' +
    'u.zhangtao_created_at, u.zhangtao_last_login_at ' +
    'FROM zhangtao_login_sessions s JOIN zhangtao_users u ON u.zhangtao_id = s.zhangtao_user_id ' +
    'WHERE s.zhangtao_token = ? LIMIT 1',
    [token]
  );
  return rows[0] || null;
}

async function zhangtaoDeleteSession(token) {
  await zhangtaoPool.query('DELETE FROM zhangtao_login_sessions WHERE zhangtao_token = ?', [token]);
  console.log('[zhangtao-auth-model] 数据来源：删除 MySQL 表 zhangtao_login_sessions 中的会话记录（登出）');
}

async function zhangtaoUpdateLastLogin(userId) {
  await zhangtaoPool.query('UPDATE zhangtao_users SET zhangtao_last_login_at = NOW() WHERE zhangtao_id = ?', [userId]);
}

async function zhangtaoCleanExpiredSessions() {
  await zhangtaoPool.query('DELETE FROM zhangtao_login_sessions WHERE zhangtao_expires_at < NOW()');
}

/** 统计某角色用户数量（商家中心概览用） */
async function zhangtaoCountUsersByRole(role) {
  const [rows] = await zhangtaoPool.query('SELECT COUNT(*) AS c FROM zhangtao_users WHERE zhangtao_role = ?', [role]);
  return rows[0].c;
}

/** 平台用户统计（管理后台概览用） */
async function zhangtaoGetUserStats() {
  const [rows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS zhangtao_total, ' +
    'SUM(CASE WHEN zhangtao_role = \'merchant\' THEN 1 ELSE 0 END) AS zhangtao_merchants, ' +
    'SUM(CASE WHEN zhangtao_role = \'admin\' THEN 1 ELSE 0 END) AS zhangtao_admins ' +
    'FROM zhangtao_users'
  );
  const [sess] = await zhangtaoPool.query('SELECT COUNT(*) AS c FROM zhangtao_login_sessions');
  console.log('[zhangtao-auth-model] 数据来源：MySQL 表 zhangtao_users + zhangtao_login_sessions（平台统计）');
  return {
    totalUsers: Number(rows[0].zhangtao_total),
    merchantCount: Number(rows[0].zhangtao_merchants || 0),
    adminCount: Number(rows[0].zhangtao_admins || 0),
    sessionCount: Number(sess[0].c)
  };
}

module.exports = {
  ZHANGTAO_SESSION_TTL_DAYS,
  zhangtaoGenSalt,
  zhangtaoHashPassword,
  zhangtaoVerifyPassword,
  zhangtaoFindUserByUsername,
  zhangtaoInsertUser,
  zhangtaoCountUsers,
  zhangtaoCreateSession,
  zhangtaoFindSession,
  zhangtaoDeleteSession,
  zhangtaoUpdateLastLogin,
  zhangtaoCleanExpiredSessions,
  zhangtaoCountUsersByRole,
  zhangtaoGetUserStats
};
