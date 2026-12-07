/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：用户认证路由（/api/auth）
 */
'use strict';

const express = require('express');
const {
  zhangtaoHandleCaptcha,
  zhangtaoHandleRegister,
  zhangtaoHandleLogin,
  zhangtaoHandleMe,
  zhangtaoHandleLogout,
  zhangtaoHandleMerchantOverview,
  zhangtaoHandleAdminOverview
} = require('../controllers/zhangtao_authController');
const { zhangtaoRequireAuth, zhangtaoRequireRole } = require('../middlewares/zhangtao_authMiddleware');

const zhangtaoAuthRouter = express.Router();

zhangtaoAuthRouter.get('/captcha', zhangtaoHandleCaptcha);
zhangtaoAuthRouter.post('/register', zhangtaoHandleRegister);
zhangtaoAuthRouter.post('/login', zhangtaoHandleLogin);
zhangtaoAuthRouter.get('/me', zhangtaoRequireAuth, zhangtaoHandleMe);
zhangtaoAuthRouter.post('/logout', zhangtaoRequireAuth, zhangtaoHandleLogout);

// 多角色接口鉴权演示：商家中心（仅 merchant）、管理后台（仅 admin）
zhangtaoAuthRouter.get('/merchant/overview', zhangtaoRequireAuth, zhangtaoRequireRole('merchant'), zhangtaoHandleMerchantOverview);
zhangtaoAuthRouter.get('/admin/overview', zhangtaoRequireAuth, zhangtaoRequireRole('admin'), zhangtaoHandleAdminOverview);

module.exports = zhangtaoAuthRouter;
