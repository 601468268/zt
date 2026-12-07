/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：登录鉴权中间件（Authorization: Bearer <token>）
 *       - 校验 token 是否存在、是否过期
 *       - 通过后把用户信息挂到 req.zhangtaoUser
 */
'use strict';

const { zhangtaoFindSession } = require('../models/zhangtao_authModel');

async function zhangtaoRequireAuth(req, res, next) {
  try {
    const zhangtaoHeader = req.headers.authorization || '';
    const zhangtaoToken = zhangtaoHeader.indexOf('Bearer ') === 0 ? zhangtaoHeader.slice(7) : '';
    if (!zhangtaoToken) {
      return res.status(401).json({ code: 401, msg: '未登录，请先登录', data: null });
    }
    const zhangtaoSession = await zhangtaoFindSession(zhangtaoToken);
    if (!zhangtaoSession) {
      return res.status(401).json({ code: 401, msg: '登录已失效，请重新登录', data: null });
    }
    if (new Date(zhangtaoSession.zhangtao_expires_at).getTime() < Date.now()) {
      return res.status(401).json({ code: 401, msg: '登录已过期，请重新登录', data: null });
    }
    req.zhangtaoUser = {
      id: zhangtaoSession.zhangtao_id,
      username: zhangtaoSession.zhangtao_username,
      nickname: zhangtaoSession.zhangtao_nickname,
      role: zhangtaoSession.zhangtao_role,
      createdAt: zhangtaoSession.zhangtao_created_at,
      lastLoginAt: zhangtaoSession.zhangtao_last_login_at,
      expiresAt: zhangtaoSession.zhangtao_expires_at
    };
    req.zhangtaoToken = zhangtaoToken;
    console.log('[zhangtao-auth] 鉴权通过：username=' + req.zhangtaoUser.username + '，数据来源：MySQL 表 zhangtao_login_sessions + zhangtao_users');
    return next();
  } catch (e) {
    console.error('[zhangtao-auth] 鉴权异常：', e.message);
    return res.status(500).json({ code: 1, msg: '鉴权失败：' + e.message, data: null });
  }
}

/**
 * 角色鉴权中间件工厂（在 zhangtaoRequireAuth 之后使用）
 * 用法：zhangtaoAuthRouter.get('/x', zhangtaoRequireAuth, zhangtaoRequireRole('merchant'), handler)
 * 角色不符返回 403
 */
function zhangtaoRequireRole(zhangtaoAllowedRoles) {
  const zhangtaoRoles = Array.isArray(zhangtaoAllowedRoles) ? zhangtaoAllowedRoles : [zhangtaoAllowedRoles];
  return function (req, res, next) {
    if (!req.zhangtaoUser) {
      return res.status(401).json({ code: 401, msg: '未登录，请先登录', data: null });
    }
    if (zhangtaoRoles.indexOf(req.zhangtaoUser.role) < 0) {
      console.log('[zhangtao-auth] 权限不足：username=' + req.zhangtaoUser.username +
        '，当前角色=' + req.zhangtaoUser.role + '，需要角色=' + zhangtaoRoles.join('/'));
      return res.status(403).json({
        code: 403,
        msg: '权限不足：当前账号为 ' + req.zhangtaoUser.role + ' 角色，该接口仅限 ' + zhangtaoRoles.join(' / ') + ' 访问',
        data: null
      });
    }
    return next();
  };
}

module.exports = { zhangtaoRequireAuth, zhangtaoRequireRole };
