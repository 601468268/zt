/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：管理后台控制器（/api/admin/*，全部接口经 zhangtaoRequireAuth + zhangtaoRequireRole('admin')）
 *       - 仪表盘统计（前端图表数据源）
 *       - 用户 / 新闻 / 评论 三个实体的增删改查、搜索、分页
 *       - 所有请求与响应数据输出到终端控制台
 */
'use strict';

const {
  zhangtaoGenSalt,
  zhangtaoHashPassword,
  zhangtaoFindUserByUsername
} = require('../models/zhangtao_authModel');
const {
  zhangtaoGetDashboardStats,
  zhangtaoQueryUsers,
  zhangtaoGetUserById,
  zhangtaoInsertUser,
  zhangtaoUpdateUser,
  zhangtaoDeleteUser,
  zhangtaoQueryNewsAdmin,
  zhangtaoGetNewsById,
  zhangtaoInsertNews,
  zhangtaoUpdateNews,
  zhangtaoDeleteNews,
  zhangtaoQueryReviewsAdmin,
  zhangtaoGetReviewById,
  zhangtaoListBatchesAdmin,
  zhangtaoBatchExists,
  zhangtaoInsertReview,
  zhangtaoUpdateReview,
  zhangtaoDeleteReview
} = require('../models/zhangtao_adminModel');

const ZHANGTAO_ROLES = ['user', 'merchant', 'admin'];
const ZHANGTAO_SENTIMENTS = ['positive', 'neutral', 'negative'];

function zhangtaoOk(res, msg, data) {
  return res.json({ code: 0, msg: msg, data: data });
}

function zhangtaoFail(res, msg) {
  return res.json({ code: 1, msg: msg, data: null });
}

function zhangtaoServerError(res, action, e) {
  console.error('[zhangtao-admin] ' + action + '失败：', e.message);
  return res.status(500).json({ code: 1, msg: action + '失败：' + e.message, data: null });
}

/** 路径参数 id 解析（非法 id 直接拒绝，避免 SQL 注入/异常） */
function zhangtaoParseId(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

/** 发布时间归一化：支持 "YYYY-MM-DD HH:mm:ss" 与 datetime-local 的 "YYYY-MM-DDTHH:mm" */
function zhangtaoNormDateTime(value) {
  let zhangtaoText = String(value || '').trim();
  if (!zhangtaoText) return null;
  zhangtaoText = zhangtaoText.replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2}$/.test(zhangtaoText)) zhangtaoText += ' 00:00:00';
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(zhangtaoText)) zhangtaoText += ':00';
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(zhangtaoText)) return null;
  const zhangtaoDate = new Date(zhangtaoText.replace(' ', 'T'));
  return isNaN(zhangtaoDate.getTime()) ? null : zhangtaoText;
}

// ==================== 仪表盘 ====================

/** GET /api/admin/dashboard/stats 仪表盘统计（前端图表真实数据源） */
async function zhangtaoHandleDashboardStats(req, res) {
  try {
    console.log('[zhangtao-admin] 收到仪表盘统计请求：username=' + req.zhangtaoUser.username);
    const zhangtaoStats = await zhangtaoGetDashboardStats();
    console.log('[zhangtao-admin] 仪表盘统计返回：用户 ' + zhangtaoStats.userStats.total +
      ' / 新闻 ' + zhangtaoStats.newsStats.total + ' / 评论 ' + zhangtaoStats.reviewStats.total +
      ' / 批次 ' + zhangtaoStats.reviewStats.batchCount + ' / 在线会话 ' + zhangtaoStats.sessionCount);
    return zhangtaoOk(res, 'OK', zhangtaoStats);
  } catch (e) {
    return zhangtaoServerError(res, '获取仪表盘统计', e);
  }
}

// ==================== 用户管理 ====================

/** GET /api/admin/users 用户列表（分页 + 关键字搜索） */
async function zhangtaoHandleUserList(req, res) {
  try {
    console.log('[zhangtao-admin] 用户列表请求参数：page=' + (req.query.page || 1) +
      '，pageSize=' + (req.query.pageSize || 10) + '，keyword=' + (req.query.keyword || '(无)'));
    const zhangtaoResult = await zhangtaoQueryUsers(req.query.page, req.query.pageSize, req.query.keyword);
    return zhangtaoOk(res, 'OK', zhangtaoResult);
  } catch (e) {
    return zhangtaoServerError(res, '获取用户列表', e);
  }
}

/** GET /api/admin/users/:id 用户详情 */
async function zhangtaoHandleUserDetail(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    const zhangtaoDetail = await zhangtaoGetUserById(zhangtaoId);
    if (!zhangtaoDetail) return zhangtaoFail(res, '用户不存在（id=' + zhangtaoId + '）');
    return zhangtaoOk(res, 'OK', zhangtaoDetail);
  } catch (e) {
    return zhangtaoServerError(res, '获取用户详情', e);
  }
}

/** POST /api/admin/users 创建用户 */
async function zhangtaoHandleUserCreate(req, res) {
  try {
    const zhangtaoBody = req.body || {};
    const zhangtaoUsername = String(zhangtaoBody.username || '').trim();
    const zhangtaoPassword = String(zhangtaoBody.password || '');
    const zhangtaoNickname = String(zhangtaoBody.nickname || '').trim().slice(0, 20);
    const zhangtaoRole = String(zhangtaoBody.role || 'user');

    console.log('[zhangtao-admin] 创建用户请求：username=' + zhangtaoUsername +
      '，nickname=' + (zhangtaoNickname || '(空)') + '，role=' + zhangtaoRole +
      '，密码=' + '*'.repeat(zhangtaoPassword.length) + '（不输出明文）');

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(zhangtaoUsername)) {
      return zhangtaoFail(res, '用户名需为 3-20 位字母、数字或下划线');
    }
    if (zhangtaoPassword.length < 6 || zhangtaoPassword.length > 32) {
      return zhangtaoFail(res, '密码长度需为 6-32 位');
    }
    if (ZHANGTAO_ROLES.indexOf(zhangtaoRole) < 0) {
      return zhangtaoFail(res, '角色只能为 user / merchant / admin');
    }
    const zhangtaoExists = await zhangtaoFindUserByUsername(zhangtaoUsername);
    if (zhangtaoExists) {
      return zhangtaoFail(res, '用户名已存在，请更换');
    }

    const zhangtaoSalt = zhangtaoGenSalt();
    const zhangtaoHash = zhangtaoHashPassword(zhangtaoPassword, zhangtaoSalt);
    await zhangtaoInsertUser(zhangtaoUsername, zhangtaoNickname || zhangtaoUsername, zhangtaoRole, zhangtaoSalt, zhangtaoHash);
    console.log('[zhangtao-admin] 创建用户成功：username=' + zhangtaoUsername + '，角色=' + zhangtaoRole);
    return zhangtaoOk(res, '用户创建成功', { username: zhangtaoUsername, role: zhangtaoRole });
  } catch (e) {
    if (e && e.code === 'ER_DUP_ENTRY') return zhangtaoFail(res, '用户名已存在，请更换');
    return zhangtaoServerError(res, '创建用户', e);
  }
}

/** PUT /api/admin/users/:id 修改用户 */
async function zhangtaoHandleUserUpdate(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    const zhangtaoBody = req.body || {};
    const zhangtaoNickname = String(zhangtaoBody.nickname || '').trim().slice(0, 20);
    const zhangtaoRole = String(zhangtaoBody.role || '');
    const zhangtaoPassword = String(zhangtaoBody.password || '');

    console.log('[zhangtao-admin] 修改用户请求：id=' + zhangtaoId +
      '，nickname=' + (zhangtaoNickname || '(空)') + '，role=' + zhangtaoRole +
      '，重置密码=' + (zhangtaoPassword ? '是（' + zhangtaoPassword.length + ' 位）' : '否'));

    if (ZHANGTAO_ROLES.indexOf(zhangtaoRole) < 0) {
      return zhangtaoFail(res, '角色只能为 user / merchant / admin');
    }
    if (zhangtaoPassword && (zhangtaoPassword.length < 6 || zhangtaoPassword.length > 32)) {
      return zhangtaoFail(res, '密码长度需为 6-32 位');
    }
    // 自我保护：不能修改自己的角色（防止管理员把自己降级导致无法管理）
    if (zhangtaoId === Number(req.zhangtaoUser.id) && zhangtaoRole !== req.zhangtaoUser.role) {
      return zhangtaoFail(res, '不能修改当前登录账号自己的角色');
    }
    const zhangtaoOld = await zhangtaoGetUserById(zhangtaoId);
    if (!zhangtaoOld) return zhangtaoFail(res, '用户不存在（id=' + zhangtaoId + '）');

    const zhangtaoFields = { nickname: zhangtaoNickname || zhangtaoOld.user.zhangtao_nickname, role: zhangtaoRole };
    if (zhangtaoPassword) {
      zhangtaoFields.passwordSalt = zhangtaoGenSalt();
      zhangtaoFields.passwordHash = zhangtaoHashPassword(zhangtaoPassword, zhangtaoFields.passwordSalt);
    }
    await zhangtaoUpdateUser(zhangtaoId, zhangtaoFields);
    console.log('[zhangtao-admin] 修改用户成功：id=' + zhangtaoId + '，数据来源：MySQL 表 zhangtao_users');
    return zhangtaoOk(res, '用户修改成功', null);
  } catch (e) {
    return zhangtaoServerError(res, '修改用户', e);
  }
}

/** DELETE /api/admin/users/:id 删除用户 */
async function zhangtaoHandleUserDelete(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    console.log('[zhangtao-admin] 删除用户请求：id=' + zhangtaoId + '，操作者=' + req.zhangtaoUser.username);
    // 自我保护：不能删除自己
    if (zhangtaoId === Number(req.zhangtaoUser.id)) {
      return zhangtaoFail(res, '不能删除当前登录的管理员账号');
    }
    const zhangtaoOld = await zhangtaoGetUserById(zhangtaoId);
    if (!zhangtaoOld) return zhangtaoFail(res, '用户不存在（id=' + zhangtaoId + '）');
    await zhangtaoDeleteUser(zhangtaoId);
    return zhangtaoOk(res, '用户删除成功（同时删除其登录会话）', null);
  } catch (e) {
    return zhangtaoServerError(res, '删除用户', e);
  }
}

// ==================== 新闻管理 ====================

/** GET /api/admin/news 新闻列表（分页 + 关键字搜索） */
async function zhangtaoHandleNewsList(req, res) {
  try {
    console.log('[zhangtao-admin] 新闻列表请求参数：page=' + (req.query.page || 1) +
      '，pageSize=' + (req.query.pageSize || 10) + '，keyword=' + (req.query.keyword || '(无)'));
    const zhangtaoResult = await zhangtaoQueryNewsAdmin(req.query.page, req.query.pageSize, req.query.keyword);
    return zhangtaoOk(res, 'OK', zhangtaoResult);
  } catch (e) {
    return zhangtaoServerError(res, '获取新闻列表', e);
  }
}

/** GET /api/admin/news/:id 新闻详情 */
async function zhangtaoHandleNewsDetail(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    const zhangtaoDetail = await zhangtaoGetNewsById(zhangtaoId);
    if (!zhangtaoDetail) return zhangtaoFail(res, '新闻不存在（id=' + zhangtaoId + '）');
    return zhangtaoOk(res, 'OK', zhangtaoDetail);
  } catch (e) {
    return zhangtaoServerError(res, '获取新闻详情', e);
  }
}

/** 从请求体抽取新闻字段并校验 */
function zhangtaoExtractNewsFields(body) {
  const zhangtaoTitle = String(body.title || '').trim();
  const zhangtaoSummary = String(body.summary || '').trim().slice(0, 500);
  const zhangtaoCategory = String(body.category || '').trim();
  const zhangtaoSource = String(body.source || '').trim();
  const zhangtaoAuthor = String(body.author || '').trim().slice(0, 50);
  const zhangtaoPublishTime = zhangtaoNormDateTime(body.publishTime);
  const zhangtaoViews = Number(body.views);

  if (!zhangtaoTitle || zhangtaoTitle.length > 200) {
    return { error: '新闻标题必填且不超过 200 字' };
  }
  if (!zhangtaoPublishTime) {
    return { error: '发布时间格式错误（如 2026-11-19 10:00:00）' };
  }
  if (!isFinite(zhangtaoViews) || zhangtaoViews < 0) {
    return { error: '浏览量需为不小于 0 的数字' };
  }
  return {
    fields: {
      title: zhangtaoTitle,
      summary: zhangtaoSummary,
      category: zhangtaoCategory || '未分类',
      source: zhangtaoSource || '未知来源',
      author: zhangtaoAuthor || '平台编辑',
      publishTime: zhangtaoPublishTime,
      views: Math.floor(zhangtaoViews)
    }
  };
}

/** POST /api/admin/news 创建新闻 */
async function zhangtaoHandleNewsCreate(req, res) {
  try {
    console.log('[zhangtao-admin] 创建新闻请求：title=' + String((req.body || {}).title || '').slice(0, 30) + '…');
    const zhangtaoChecked = zhangtaoExtractNewsFields(req.body || {});
    if (zhangtaoChecked.error) return zhangtaoFail(res, zhangtaoChecked.error);
    await zhangtaoInsertNews(zhangtaoChecked.fields);
    return zhangtaoOk(res, '新闻创建成功', null);
  } catch (e) {
    return zhangtaoServerError(res, '创建新闻', e);
  }
}

/** PUT /api/admin/news/:id 修改新闻 */
async function zhangtaoHandleNewsUpdate(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    console.log('[zhangtao-admin] 修改新闻请求：id=' + zhangtaoId);
    const zhangtaoChecked = zhangtaoExtractNewsFields(req.body || {});
    if (zhangtaoChecked.error) return zhangtaoFail(res, zhangtaoChecked.error);
    const zhangtaoOld = await zhangtaoGetNewsById(zhangtaoId);
    if (!zhangtaoOld) return zhangtaoFail(res, '新闻不存在（id=' + zhangtaoId + '）');
    await zhangtaoUpdateNews(zhangtaoId, zhangtaoChecked.fields);
    return zhangtaoOk(res, '新闻修改成功', null);
  } catch (e) {
    return zhangtaoServerError(res, '修改新闻', e);
  }
}

/** DELETE /api/admin/news/:id 删除新闻 */
async function zhangtaoHandleNewsDelete(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    console.log('[zhangtao-admin] 删除新闻请求：id=' + zhangtaoId + '，操作者=' + req.zhangtaoUser.username);
    const zhangtaoOld = await zhangtaoGetNewsById(zhangtaoId);
    if (!zhangtaoOld) return zhangtaoFail(res, '新闻不存在（id=' + zhangtaoId + '）');
    await zhangtaoDeleteNews(zhangtaoId);
    return zhangtaoOk(res, '新闻删除成功', null);
  } catch (e) {
    return zhangtaoServerError(res, '删除新闻', e);
  }
}

// ==================== 评论管理 ====================

/** GET /api/admin/reviews 评论列表（分页 + 关键字 + 情感筛选） */
async function zhangtaoHandleReviewList(req, res) {
  try {
    console.log('[zhangtao-admin] 评论列表请求参数：page=' + (req.query.page || 1) +
      '，pageSize=' + (req.query.pageSize || 10) + '，keyword=' + (req.query.keyword || '(无)') +
      '，sentiment=' + (req.query.sentiment || '(全部)'));
    const zhangtaoResult = await zhangtaoQueryReviewsAdmin(
      req.query.page, req.query.pageSize, req.query.keyword, req.query.sentiment
    );
    return zhangtaoOk(res, 'OK', zhangtaoResult);
  } catch (e) {
    return zhangtaoServerError(res, '获取评论列表', e);
  }
}

/** GET /api/admin/reviews/:id 评论详情 */
async function zhangtaoHandleReviewDetail(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    const zhangtaoDetail = await zhangtaoGetReviewById(zhangtaoId);
    if (!zhangtaoDetail) return zhangtaoFail(res, '评论不存在（id=' + zhangtaoId + '）');
    return zhangtaoOk(res, 'OK', zhangtaoDetail);
  } catch (e) {
    return zhangtaoServerError(res, '获取评论详情', e);
  }
}

/** GET /api/admin/batches 批次列表（创建评论时选择批次） */
async function zhangtaoHandleBatchList(req, res) {
  try {
    console.log('[zhangtao-admin] 批次列表请求（创建评论选择所属批次用）');
    const zhangtaoBatches = await zhangtaoListBatchesAdmin();
    return zhangtaoOk(res, 'OK', { list: zhangtaoBatches });
  } catch (e) {
    return zhangtaoServerError(res, '获取批次列表', e);
  }
}

/** 校验评论请求体，返回 {error} 或 {fields} */
function zhangtaoExtractReviewFields(body, needBatch) {
  const zhangtaoBatchNo = String(body.batchNo || '').trim();
  const zhangtaoContent = String(body.content || '').trim();
  const zhangtaoSentiment = String(body.sentiment || '');
  const zhangtaoFeatured = body.featured === true || body.featured === 1 || body.featured === '1';

  if (needBatch && !zhangtaoBatchNo) {
    return { error: '请选择评论所属批次' };
  }
  if (zhangtaoContent.length < 4) {
    return { error: '评论内容至少 4 个字符' };
  }
  if (ZHANGTAO_SENTIMENTS.indexOf(zhangtaoSentiment) < 0) {
    return { error: '情感只能为 positive / neutral / negative' };
  }
  return {
    fields: {
      batchNo: zhangtaoBatchNo,
      content: zhangtaoContent,
      sentiment: zhangtaoSentiment,
      featured: zhangtaoFeatured
    }
  };
}

/** POST /api/admin/reviews 创建评论 */
async function zhangtaoHandleReviewCreate(req, res) {
  try {
    console.log('[zhangtao-admin] 创建评论请求：batchNo=' + String((req.body || {}).batchNo || '') +
      '，sentiment=' + String((req.body || {}).sentiment || ''));
    const zhangtaoChecked = zhangtaoExtractReviewFields(req.body || {}, true);
    if (zhangtaoChecked.error) return zhangtaoFail(res, zhangtaoChecked.error);
    const zhangtaoBatchOk = await zhangtaoBatchExists(zhangtaoChecked.fields.batchNo);
    if (!zhangtaoBatchOk) return zhangtaoFail(res, '所选批次不存在');
    const f = zhangtaoChecked.fields;
    await zhangtaoInsertReview(f.batchNo, f.content, f.sentiment, f.featured);
    return zhangtaoOk(res, '评论创建成功（批次统计已同步重算）', null);
  } catch (e) {
    return zhangtaoServerError(res, '创建评论', e);
  }
}

/** PUT /api/admin/reviews/:id 修改评论 */
async function zhangtaoHandleReviewUpdate(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    console.log('[zhangtao-admin] 修改评论请求：id=' + zhangtaoId);
    const zhangtaoChecked = zhangtaoExtractReviewFields(req.body || {}, false);
    if (zhangtaoChecked.error) return zhangtaoFail(res, zhangtaoChecked.error);
    const f = zhangtaoChecked.fields;
    const zhangtaoOkFlag = await zhangtaoUpdateReview(zhangtaoId, f.content, f.sentiment, f.featured);
    if (!zhangtaoOkFlag) return zhangtaoFail(res, '评论不存在（id=' + zhangtaoId + '）');
    return zhangtaoOk(res, '评论修改成功（批次统计已同步重算）', null);
  } catch (e) {
    return zhangtaoServerError(res, '修改评论', e);
  }
}

/** DELETE /api/admin/reviews/:id 删除评论 */
async function zhangtaoHandleReviewDelete(req, res) {
  try {
    const zhangtaoId = zhangtaoParseId(req.params.id);
    if (!zhangtaoId) return zhangtaoFail(res, '参数 id 非法');
    console.log('[zhangtao-admin] 删除评论请求：id=' + zhangtaoId + '，操作者=' + req.zhangtaoUser.username);
    const zhangtaoOkFlag = await zhangtaoDeleteReview(zhangtaoId);
    if (!zhangtaoOkFlag) return zhangtaoFail(res, '评论不存在（id=' + zhangtaoId + '）');
    return zhangtaoOk(res, '评论删除成功（批次统计已同步重算）', null);
  } catch (e) {
    return zhangtaoServerError(res, '删除评论', e);
  }
}

module.exports = {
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
};
