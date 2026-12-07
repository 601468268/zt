/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：管理后台路由（/api/admin）
 *       - 全部接口统一串 登录鉴权（zhangtaoRequireAuth）+ 角色鉴权（zhangtaoRequireRole('admin')）
 *       - 未登录访问返回 401，非 admin 角色访问返回 403，鉴权不会失效
 */
'use strict';

const express = require('express');
const {
  zhangtaoHandleDashboardStats,
  zhangtaoHandleUserList,
  zhangtaoHandleUserDetail,
  zhangtaoHandleUserCreate,
  zhangtaoHandleUserUpdate,
  zhangtaoHandleUserDelete,
  zhangtaoHandleNewsList,
  zhangtaoHandleNewsDetail,
  zhangtaoHandleNewsCreate,
  zhangtaoHandleNewsUpdate,
  zhangtaoHandleNewsDelete,
  zhangtaoHandleReviewList,
  zhangtaoHandleReviewDetail,
  zhangtaoHandleBatchList,
  zhangtaoHandleReviewCreate,
  zhangtaoHandleReviewUpdate,
  zhangtaoHandleReviewDelete
} = require('../controllers/zhangtao_adminController');
const { zhangtaoRequireAuth, zhangtaoRequireRole } = require('../middlewares/zhangtao_authMiddleware');

const zhangtaoAdminRouter = express.Router();

// 关键：所有管理接口统一鉴权（登录 + 管理员角色），任何未登录/非管理员请求在此被拦截
zhangtaoAdminRouter.use(zhangtaoRequireAuth, zhangtaoRequireRole('admin'));

// 仪表盘（前端图表真实数据源）
zhangtaoAdminRouter.get('/dashboard/stats', zhangtaoHandleDashboardStats);

// 用户管理（增删改查 + 搜索 + 分页）
zhangtaoAdminRouter.get('/users', zhangtaoHandleUserList);
zhangtaoAdminRouter.get('/users/:id', zhangtaoHandleUserDetail);
zhangtaoAdminRouter.post('/users', zhangtaoHandleUserCreate);
zhangtaoAdminRouter.put('/users/:id', zhangtaoHandleUserUpdate);
zhangtaoAdminRouter.delete('/users/:id', zhangtaoHandleUserDelete);

// 新闻管理（增删改查 + 搜索 + 分页）
zhangtaoAdminRouter.get('/news', zhangtaoHandleNewsList);
zhangtaoAdminRouter.get('/news/:id', zhangtaoHandleNewsDetail);
zhangtaoAdminRouter.post('/news', zhangtaoHandleNewsCreate);
zhangtaoAdminRouter.put('/news/:id', zhangtaoHandleNewsUpdate);
zhangtaoAdminRouter.delete('/news/:id', zhangtaoHandleNewsDelete);

// 评论管理（增删改查 + 搜索 + 情感筛选 + 分页）
zhangtaoAdminRouter.get('/reviews', zhangtaoHandleReviewList);
zhangtaoAdminRouter.get('/reviews/:id', zhangtaoHandleReviewDetail);
zhangtaoAdminRouter.post('/reviews', zhangtaoHandleReviewCreate);
zhangtaoAdminRouter.put('/reviews/:id', zhangtaoHandleReviewUpdate);
zhangtaoAdminRouter.delete('/reviews/:id', zhangtaoHandleReviewDelete);

// 批次列表（创建评论时选择所属批次）
zhangtaoAdminRouter.get('/batches', zhangtaoHandleBatchList);

module.exports = zhangtaoAdminRouter;
