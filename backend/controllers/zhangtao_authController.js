/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：用户认证控制器（验证码 / 注册 / 登录 / 我的信息 / 登出）
 *       - 所有请求与响应数据输出到终端控制台
 */
'use strict';

const crypto = require('crypto');
const {
  ZHANGTAO_SESSION_TTL_DAYS,
  zhangtaoGenSalt,
  zhangtaoHashPassword,
  zhangtaoVerifyPassword,
  zhangtaoFindUserByUsername,
  zhangtaoInsertUser,
  zhangtaoCountUsers,
  zhangtaoCreateSession,
  zhangtaoDeleteSession,
  zhangtaoUpdateLastLogin,
  zhangtaoCountUsersByRole,
  zhangtaoGetUserStats
} = require('../models/zhangtao_authModel');
const { zhangtaoCreateCaptcha, zhangtaoVerifyCaptcha } = require('../config/zhangtao_captcha');

function zhangtaoFormatDateTime(d) {
  function p(n) { return String(n).padStart(2, '0'); }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
    p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

/** GET /api/auth/captcha 获取图形验证码 */
function zhangtaoHandleCaptcha(req, res) {
  const zhangtaoCaptcha = zhangtaoCreateCaptcha();
  console.log('[zhangtao-auth] 验证码来源：服务端内存生成（5 分钟有效、一次性使用，不落库）');
  return res.json({ code: 0, msg: 'OK', data: zhangtaoCaptcha });
}

/** POST /api/auth/register 注册 */
async function zhangtaoHandleRegister(req, res) {
  try {
    const zhangtaoBody = req.body || {};
    const zhangtaoUsername = String(zhangtaoBody.username || '').trim();
    const zhangtaoPassword = String(zhangtaoBody.password || '');
    const zhangtaoNickname = String(zhangtaoBody.nickname || '').trim().slice(0, 20);
    const zhangtaoCaptchaId = String(zhangtaoBody.captchaId || '');
    const zhangtaoCaptchaText = String(zhangtaoBody.captchaText || '').trim();

    console.log('[zhangtao-auth] 注册请求参数：username=' + zhangtaoUsername +
      '，nickname=' + (zhangtaoNickname || '(空)') + '，密码=' + '*'.repeat(zhangtaoPassword.length) + '（不输出明文）');

    if (!zhangtaoVerifyCaptcha(zhangtaoCaptchaId, zhangtaoCaptchaText)) {
      return res.json({ code: 1, msg: '验证码错误或已过期，请重新获取', data: null });
    }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(zhangtaoUsername)) {
      return res.json({ code: 1, msg: '用户名需为 3-20 位字母、数字或下划线', data: null });
    }
    if (zhangtaoPassword.length < 6 || zhangtaoPassword.length > 32) {
      return res.json({ code: 1, msg: '密码长度需为 6-32 位', data: null });
    }
    const zhangtaoExists = await zhangtaoFindUserByUsername(zhangtaoUsername);
    if (zhangtaoExists) {
      return res.json({ code: 1, msg: '用户名已被注册，请更换', data: null });
    }

    const zhangtaoSalt = zhangtaoGenSalt();
    const zhangtaoHash = zhangtaoHashPassword(zhangtaoPassword, zhangtaoSalt);
    const zhangtaoFinalNick = zhangtaoNickname || zhangtaoUsername;
    await zhangtaoInsertUser(zhangtaoUsername, zhangtaoFinalNick, zhangtaoSalt, zhangtaoHash);

    const zhangtaoCount = await zhangtaoCountUsers();
    console.log('[zhangtao-auth] 注册成功：username=' + zhangtaoUsername + '（当前用户总数 ' + zhangtaoCount + '）');
    return res.json({
      code: 0,
      msg: '注册成功，请登录',
      data: { username: zhangtaoUsername, nickname: zhangtaoFinalNick, role: 'user' }
    });
  } catch (e) {
    if (e && e.code === 'ER_DUP_ENTRY') {
      return res.json({ code: 1, msg: '用户名已被注册，请更换', data: null });
    }
    console.error('[zhangtao-auth] 注册失败：', e.message);
    return res.status(500).json({ code: 1, msg: '注册失败：' + e.message, data: null });
  }
}

/** POST /api/auth/login 登录 */
async function zhangtaoHandleLogin(req, res) {
  try {
    const zhangtaoBody = req.body || {};
    const zhangtaoUsername = String(zhangtaoBody.username || '').trim();
    const zhangtaoPassword = String(zhangtaoBody.password || '');
    const zhangtaoCaptchaId = String(zhangtaoBody.captchaId || '');
    const zhangtaoCaptchaText = String(zhangtaoBody.captchaText || '').trim();

    console.log('[zhangtao-auth] 登录请求参数：username=' + zhangtaoUsername +
      '，密码=' + '*'.repeat(zhangtaoPassword.length) + '（不输出明文）');

    if (!zhangtaoVerifyCaptcha(zhangtaoCaptchaId, zhangtaoCaptchaText)) {
      return res.json({ code: 1, msg: '验证码错误或已过期，请重新获取', data: null });
    }
    if (!zhangtaoUsername || !zhangtaoPassword) {
      return res.json({ code: 1, msg: '请输入用户名和密码', data: null });
    }

    const zhangtaoUser = await zhangtaoFindUserByUsername(zhangtaoUsername);
    console.log('[zhangtao-auth] 数据来源：MySQL 表 zhangtao_users（校验用户名与密码哈希）');
    if (!zhangtaoUser ||
      !zhangtaoVerifyPassword(zhangtaoPassword, zhangtaoUser.zhangtao_password_salt, zhangtaoUser.zhangtao_password_hash)) {
      return res.json({ code: 1, msg: '用户名或密码错误', data: null });
    }

    const zhangtaoToken = crypto.randomBytes(32).toString('hex');
    const zhangtaoExpires = new Date(Date.now() + ZHANGTAO_SESSION_TTL_DAYS * 24 * 3600 * 1000);
    await zhangtaoCreateSession(zhangtaoToken, zhangtaoUser.zhangtao_id, zhangtaoFormatDateTime(zhangtaoExpires));
    await zhangtaoUpdateLastLogin(zhangtaoUser.zhangtao_id);

    console.log('[zhangtao-auth] 登录成功：username=' + zhangtaoUsername +
      '，token 已签发（有效期 ' + ZHANGTAO_SESSION_TTL_DAYS + ' 天）');
    return res.json({
      code: 0,
      msg: '登录成功',
      data: {
        token: zhangtaoToken,
        expiresAt: zhangtaoFormatDateTime(zhangtaoExpires),
        user: {
          id: zhangtaoUser.zhangtao_id,
          username: zhangtaoUser.zhangtao_username,
          nickname: zhangtaoUser.zhangtao_nickname,
          role: zhangtaoUser.zhangtao_role
        }
      }
    });
  } catch (e) {
    console.error('[zhangtao-auth] 登录失败：', e.message);
    return res.status(500).json({ code: 1, msg: '登录失败：' + e.message, data: null });
  }
}

/** GET /api/auth/me 当前登录用户信息（需登录） */
function zhangtaoHandleMe(req, res) {
  console.log('[zhangtao-auth] 返回当前登录用户信息：', req.zhangtaoUser);
  return res.json({ code: 0, msg: 'OK', data: { user: req.zhangtaoUser } });
}

/** POST /api/auth/logout 退出登录（需登录） */
async function zhangtaoHandleLogout(req, res) {
  try {
    await zhangtaoDeleteSession(req.zhangtaoToken);
    console.log('[zhangtao-auth] 用户已退出登录：username=' + req.zhangtaoUser.username);
    return res.json({ code: 0, msg: '已退出登录', data: null });
  } catch (e) {
    console.error('[zhangtao-auth] 登出失败：', e.message);
    return res.status(500).json({ code: 1, msg: '登出失败：' + e.message, data: null });
  }
}

/** GET /api/auth/merchant/overview 商家中心概览（仅商家角色，接口级鉴权） */
async function zhangtaoHandleMerchantOverview(req, res) {
  try {
    const zhangtaoMerchantCount = await zhangtaoCountUsersByRole('merchant');
    console.log('[zhangtao-auth] 商家概览数据来源：MySQL 表 zhangtao_users（商家统计）');
    return res.json({
      code: 0,
      msg: 'OK',
      data: {
        shopName: req.zhangtaoUser.nickname,
        username: req.zhangtaoUser.username,
        role: req.zhangtaoUser.role,
        registeredAt: req.zhangtaoUser.createdAt,
        lastLoginAt: req.zhangtaoUser.lastLoginAt,
        merchantCount: zhangtaoMerchantCount,
        tips: '商家专属接口访问成功（普通用户访问此接口返回 403）'
      }
    });
  } catch (e) {
    console.error('[zhangtao-auth] 商家概览失败：', e.message);
    return res.status(500).json({ code: 1, msg: '获取商家概览失败：' + e.message, data: null });
  }
}

/** GET /api/auth/admin/overview 管理后台概览（仅管理员角色，接口级鉴权） */
async function zhangtaoHandleAdminOverview(req, res) {
  try {
    const zhangtaoStats = await zhangtaoGetUserStats();
    console.log('[zhangtao-auth] 管理后台概览返回：', zhangtaoStats);
    return res.json({
      code: 0,
      msg: 'OK',
      data: {
        adminName: req.zhangtaoUser.nickname,
        username: req.zhangtaoUser.username,
        role: req.zhangtaoUser.role,
        stats: zhangtaoStats,
        tips: '管理员专属接口访问成功（非管理员访问此接口返回 403）'
      }
    });
  } catch (e) {
    console.error('[zhangtao-auth] 管理概览失败：', e.message);
    return res.status(500).json({ code: 1, msg: '获取管理概览失败：' + e.message, data: null });
  }
}

module.exports = {
  zhangtaoHandleCaptcha,
  zhangtaoHandleRegister,
  zhangtaoHandleLogin,
  zhangtaoHandleMe,
  zhangtaoHandleLogout,
  zhangtaoHandleMerchantOverview,
  zhangtaoHandleAdminOverview
};
