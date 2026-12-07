/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：管理后台数据访问层（MySQL）
 *       - 仪表盘统计：用户 / 新闻 / 评论 / 批次 / 识图 / 语音 / 在线会话 / 近7天注册趋势 / 新闻分类分布
 *       - 三个管理实体：用户（zhangtao_users）、新闻（zhangtao_news）、评论（zhangtao_reviews）
 *         均支持 增删改查 + 关键字搜索 + 分页
 *       - 评论增删改后自动重算所属批次统计，保证仪表盘与明细数据一致
 */
'use strict';

const { zhangtaoPool } = require('../config/zhangtao_db');

/** 页码参数归一化（page>=1，1<=pageSize<=50） */
function zhangtaoToPage(page, pageSize) {
  return {
    page: Math.max(1, Number(page) || 1),
    pageSize: Math.min(50, Math.max(1, Number(pageSize) || 10))
  };
}

/** 关键字转模糊查询片段 */
function zhangtaoLikeKeyword(keyword) {
  return '%' + String(keyword || '').trim() + '%';
}

/** 日期格式化为 yyyy-mm-dd */
function zhangtaoDayStr(d) {
  function p(n) { return String(n).padStart(2, '0'); }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// ==================== 仪表盘统计 ====================

/**
 * 仪表盘统计（全部数据来自 MySQL 各业务表，前端图表直接用本接口数据渲染）
 */
async function zhangtaoGetDashboardStats() {
  const [zhangtaoUserRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total, ' +
    "SUM(CASE WHEN zhangtao_role = 'admin' THEN 1 ELSE 0 END) AS admin, " +
    "SUM(CASE WHEN zhangtao_role = 'merchant' THEN 1 ELSE 0 END) AS merchant, " +
    "SUM(CASE WHEN zhangtao_role = 'user' THEN 1 ELSE 0 END) AS user " +
    'FROM zhangtao_users'
  );
  const [zhangtaoNewsRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total FROM zhangtao_news'
  );
  const [zhangtaoCategoryRows] = await zhangtaoPool.query(
    'SELECT zhangtao_category AS category, COUNT(*) AS cnt FROM zhangtao_news ' +
    'GROUP BY zhangtao_category ORDER BY cnt DESC, category ASC'
  );
  const [zhangtaoReviewRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total, ' +
    "SUM(CASE WHEN zhangtao_sentiment = 'positive' THEN 1 ELSE 0 END) AS positive, " +
    "SUM(CASE WHEN zhangtao_sentiment = 'neutral' THEN 1 ELSE 0 END) AS neutral, " +
    "SUM(CASE WHEN zhangtao_sentiment = 'negative' THEN 1 ELSE 0 END) AS negative, " +
    'SUM(CASE WHEN zhangtao_featured = 1 THEN 1 ELSE 0 END) AS featured ' +
    'FROM zhangtao_reviews'
  );
  const [zhangtaoBatchRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total FROM zhangtao_review_batches'
  );
  const [zhangtaoVisionRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total FROM zhangtao_vision_records'
  );
  const [zhangtaoSpeechRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total FROM zhangtao_speech_records'
  );
  const [zhangtaoSessionRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total FROM zhangtao_login_sessions'
  );
  // 近 7 天（含今天）注册趋势
  const [zhangtaoTrendRows] = await zhangtaoPool.query(
    "SELECT DATE_FORMAT(zhangtao_created_at, '%Y-%m-%d') AS d, COUNT(*) AS c " +
    'FROM zhangtao_users WHERE zhangtao_created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) ' +
    'GROUP BY d ORDER BY d ASC'
  );
  // 热门新闻 TOP5
  const [zhangtaoTopNewsRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id AS id, zhangtao_title AS title, zhangtao_views AS views ' +
    'FROM zhangtao_news ORDER BY zhangtao_views DESC LIMIT 5'
  );

  // 补齐近 7 天中无注册记录的日期（count=0），保证折线图坐标连续
  const zhangtaoTrendMap = {};
  for (const r of zhangtaoTrendRows) zhangtaoTrendMap[r.d] = Number(r.c);
  const zhangtaoTrend = [];
  for (let i = 6; i >= 0; i--) {
    const zhangtaoD = new Date();
    zhangtaoD.setDate(zhangtaoD.getDate() - i);
    const zhangtaoKey = zhangtaoDayStr(zhangtaoD);
    zhangtaoTrend.push({ date: zhangtaoKey, count: zhangtaoTrendMap[zhangtaoKey] || 0 });
  }

  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_users / zhangtao_news / zhangtao_reviews / ' +
    'zhangtao_review_batches / zhangtao_vision_records / zhangtao_speech_records / zhangtao_login_sessions（仪表盘统计）');

  return {
    userStats: {
      total: Number(zhangtaoUserRows[0].total),
      admin: Number(zhangtaoUserRows[0].admin || 0),
      merchant: Number(zhangtaoUserRows[0].merchant || 0),
      user: Number(zhangtaoUserRows[0].user || 0)
    },
    newsStats: {
      total: Number(zhangtaoNewsRows[0].total),
      categoryDist: zhangtaoCategoryRows.map(function (r) {
        return { category: r.category, count: Number(r.cnt) };
      })
    },
    reviewStats: {
      total: Number(zhangtaoReviewRows[0].total),
      positive: Number(zhangtaoReviewRows[0].positive || 0),
      neutral: Number(zhangtaoReviewRows[0].neutral || 0),
      negative: Number(zhangtaoReviewRows[0].negative || 0),
      featured: Number(zhangtaoReviewRows[0].featured || 0),
      batchCount: Number(zhangtaoBatchRows[0].total)
    },
    aiStats: {
      vision: Number(zhangtaoVisionRows[0].total),
      speech: Number(zhangtaoSpeechRows[0].total)
    },
    sessionCount: Number(zhangtaoSessionRows[0].total),
    registTrend: zhangtaoTrend,
    topNews: zhangtaoTopNewsRows
  };
}

// ==================== 用户管理 ====================

/** 分页 + 关键字（用户名/昵称）搜索用户列表 */
async function zhangtaoQueryUsers(page, pageSize, keyword) {
  const zhangtaoPage = zhangtaoToPage(page, pageSize);
  const zhangtaoKw = zhangtaoLikeKeyword(keyword);
  const zhangtaoHasKw = String(keyword || '').trim().length > 0;
  const zhangtaoWhere = zhangtaoHasKw
    ? 'WHERE zhangtao_username LIKE ? OR zhangtao_nickname LIKE ?'
    : '';
  const zhangtaoOffset = (zhangtaoPage.page - 1) * zhangtaoPage.pageSize;

  const zhangtaoListParams = zhangtaoHasKw
    ? [zhangtaoKw, zhangtaoKw, zhangtaoPage.pageSize, zhangtaoOffset]
    : [zhangtaoPage.pageSize, zhangtaoOffset];
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_username, zhangtao_nickname, zhangtao_role, ' +
    'zhangtao_created_at, zhangtao_last_login_at ' +
    'FROM zhangtao_users ' + zhangtaoWhere +
    ' ORDER BY zhangtao_id ASC LIMIT ? OFFSET ?',
    zhangtaoListParams
  );
  const zhangtaoCountParams = zhangtaoHasKw ? [zhangtaoKw, zhangtaoKw] : [];
  const [zhangtaoCountRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS c FROM zhangtao_users ' + zhangtaoWhere,
    zhangtaoCountParams
  );

  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_users（用户列表，关键字=' +
    (zhangtaoHasKw ? String(keyword).trim() : '无') + '，共 ' + zhangtaoCountRows[0].c + ' 条）');

  return {
    list: zhangtaoRows,
    total: zhangtaoCountRows[0].c,
    page: zhangtaoPage.page,
    pageSize: zhangtaoPage.pageSize
  };
}

/** 用户详情（含在线会话数） */
async function zhangtaoGetUserById(id) {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_username, zhangtao_nickname, zhangtao_role, ' +
    'zhangtao_created_at, zhangtao_last_login_at ' +
    'FROM zhangtao_users WHERE zhangtao_id = ? LIMIT 1',
    [id]
  );
  if (!zhangtaoRows[0]) return null;
  const [zhangtaoSessRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS c FROM zhangtao_login_sessions WHERE zhangtao_user_id = ?',
    [id]
  );
  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_users + zhangtao_login_sessions（用户详情 id=' + id + '）');
  return { user: zhangtaoRows[0], sessionCount: Number(zhangtaoSessRows[0].c) };
}

/** 创建用户（密码哈希由控制器传入） */
async function zhangtaoInsertUser(username, nickname, role, salt, hash) {
  await zhangtaoPool.query(
    'INSERT INTO zhangtao_users ' +
    '(zhangtao_username, zhangtao_password_hash, zhangtao_password_salt, zhangtao_nickname, zhangtao_role) ' +
    'VALUES (?,?,?,?,?)',
    [username, hash, salt, nickname, role]
  );
  console.log('[zhangtao-admin-model] 数据来源：写入 MySQL 表 zhangtao_users（新建用户 ' + username + '，密码 scrypt 加盐哈希存储）');
}

/** 修改用户（nickname/role，可选重置密码） */
async function zhangtaoUpdateUser(id, fields) {
  if (fields.passwordHash) {
    await zhangtaoPool.query(
      'UPDATE zhangtao_users SET zhangtao_nickname = ?, zhangtao_role = ?, ' +
      'zhangtao_password_hash = ?, zhangtao_password_salt = ? WHERE zhangtao_id = ?',
      [fields.nickname, fields.role, fields.passwordHash, fields.passwordSalt, id]
    );
  } else {
    await zhangtaoPool.query(
      'UPDATE zhangtao_users SET zhangtao_nickname = ?, zhangtao_role = ? WHERE zhangtao_id = ?',
      [fields.nickname, fields.role, id]
    );
  }
  console.log('[zhangtao-admin-model] 数据来源：更新 MySQL 表 zhangtao_users（用户 id=' + id + '）');
}

/** 删除用户（级联删除其登录会话） */
async function zhangtaoDeleteUser(id) {
  const zhangtaoConn = await zhangtaoPool.getConnection();
  try {
    await zhangtaoConn.beginTransaction();
    await zhangtaoConn.query('DELETE FROM zhangtao_login_sessions WHERE zhangtao_user_id = ?', [id]);
    await zhangtaoConn.query('DELETE FROM zhangtao_users WHERE zhangtao_id = ?', [id]);
    await zhangtaoConn.commit();
    console.log('[zhangtao-admin-model] 数据来源：删除 MySQL 表 zhangtao_users 用户 id=' + id + '（并级联删除 zhangtao_login_sessions 会话）');
  } catch (e) {
    await zhangtaoConn.rollback();
    throw e;
  } finally {
    zhangtaoConn.release();
  }
}

// ==================== 新闻管理 ====================

/** 分页 + 关键字（标题）搜索新闻列表 */
async function zhangtaoQueryNewsAdmin(page, pageSize, keyword) {
  const zhangtaoPage = zhangtaoToPage(page, pageSize);
  const zhangtaoKw = zhangtaoLikeKeyword(keyword);
  const zhangtaoHasKw = String(keyword || '').trim().length > 0;
  const zhangtaoWhere = zhangtaoHasKw ? 'WHERE zhangtao_title LIKE ?' : '';
  const zhangtaoOffset = (zhangtaoPage.page - 1) * zhangtaoPage.pageSize;

  const zhangtaoListParams = zhangtaoHasKw
    ? [zhangtaoKw, zhangtaoPage.pageSize, zhangtaoOffset]
    : [zhangtaoPage.pageSize, zhangtaoOffset];
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_title, zhangtao_summary, zhangtao_category, zhangtao_source, zhangtao_author, ' +
    'zhangtao_publish_time, zhangtao_views ' +
    'FROM zhangtao_news ' + zhangtaoWhere +
    ' ORDER BY zhangtao_id DESC LIMIT ? OFFSET ?',
    zhangtaoListParams
  );
  const zhangtaoCountParams = zhangtaoHasKw ? [zhangtaoKw] : [];
  const [zhangtaoCountRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS c FROM zhangtao_news ' + zhangtaoWhere,
    zhangtaoCountParams
  );

  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_news（新闻列表，关键字=' +
    (zhangtaoHasKw ? String(keyword).trim() : '无') + '，共 ' + zhangtaoCountRows[0].c + ' 条）');

  return {
    list: zhangtaoRows,
    total: zhangtaoCountRows[0].c,
    page: zhangtaoPage.page,
    pageSize: zhangtaoPage.pageSize
  };
}

/** 新闻详情 */
async function zhangtaoGetNewsById(id) {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_title, zhangtao_summary, zhangtao_category, zhangtao_source, zhangtao_author, ' +
    'zhangtao_publish_time, zhangtao_views FROM zhangtao_news WHERE zhangtao_id = ? LIMIT 1',
    [id]
  );
  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_news（新闻详情 id=' + id + '）');
  return zhangtaoRows[0] || null;
}

/** 创建新闻 */
async function zhangtaoInsertNews(fields) {
  await zhangtaoPool.query(
    'INSERT INTO zhangtao_news ' +
    '(zhangtao_title, zhangtao_summary, zhangtao_category, zhangtao_source, zhangtao_author, zhangtao_publish_time, zhangtao_views) ' +
    'VALUES (?,?,?,?,?,?,?)',
    [fields.title, fields.summary, fields.category, fields.source, fields.author, fields.publishTime, fields.views]
  );
  console.log('[zhangtao-admin-model] 数据来源：写入 MySQL 表 zhangtao_news（新建新闻《' + fields.title + '》）');
}

/** 修改新闻 */
async function zhangtaoUpdateNews(id, fields) {
  await zhangtaoPool.query(
    'UPDATE zhangtao_news SET zhangtao_title = ?, zhangtao_summary = ?, zhangtao_category = ?, ' +
    'zhangtao_source = ?, zhangtao_author = ?, zhangtao_publish_time = ?, zhangtao_views = ? WHERE zhangtao_id = ?',
    [fields.title, fields.summary, fields.category, fields.source, fields.author, fields.publishTime, fields.views, id]
  );
  console.log('[zhangtao-admin-model] 数据来源：更新 MySQL 表 zhangtao_news（新闻 id=' + id + '）');
}

/** 删除新闻 */
async function zhangtaoDeleteNews(id) {
  await zhangtaoPool.query('DELETE FROM zhangtao_news WHERE zhangtao_id = ?', [id]);
  console.log('[zhangtao-admin-model] 数据来源：删除 MySQL 表 zhangtao_news（新闻 id=' + id + '）');
}

// ==================== 评论管理 ====================

/** 分页 + 关键字（内容）+ 情感筛选 搜索评论列表 */
async function zhangtaoQueryReviewsAdmin(page, pageSize, keyword, sentiment) {
  const zhangtaoPage = zhangtaoToPage(page, pageSize);
  const zhangtaoHasKw = String(keyword || '').trim().length > 0;
  const zhangtaoHasSent = ['positive', 'neutral', 'negative'].indexOf(sentiment) >= 0;

  const zhangtaoConds = [];
  const zhangtaoParams = [];
  if (zhangtaoHasKw) {
    zhangtaoConds.push('zhangtao_content LIKE ?');
    zhangtaoParams.push(zhangtaoLikeKeyword(keyword));
  }
  if (zhangtaoHasSent) {
    zhangtaoConds.push('zhangtao_sentiment = ?');
    zhangtaoParams.push(sentiment);
  }
  const zhangtaoWhere = zhangtaoConds.length ? 'WHERE ' + zhangtaoConds.join(' AND ') : '';
  const zhangtaoOffset = (zhangtaoPage.page - 1) * zhangtaoPage.pageSize;

  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_batch_no, zhangtao_content, zhangtao_sentiment, ' +
    'zhangtao_confidence, zhangtao_featured, zhangtao_created_at ' +
    'FROM zhangtao_reviews ' + zhangtaoWhere +
    ' ORDER BY zhangtao_id DESC LIMIT ? OFFSET ?',
    zhangtaoParams.concat([zhangtaoPage.pageSize, zhangtaoOffset])
  );
  const [zhangtaoCountRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS c FROM zhangtao_reviews ' + zhangtaoWhere,
    zhangtaoParams
  );

  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_reviews（评论列表，关键字=' +
    (zhangtaoHasKw ? String(keyword).trim() : '无') + '，情感=' + (zhangtaoHasSent ? sentiment : '全部') +
    '，共 ' + zhangtaoCountRows[0].c + ' 条）');

  return {
    list: zhangtaoRows,
    total: zhangtaoCountRows[0].c,
    page: zhangtaoPage.page,
    pageSize: zhangtaoPage.pageSize
  };
}

/** 评论详情（联表查批次文件名） */
async function zhangtaoGetReviewById(id) {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT r.zhangtao_id, r.zhangtao_batch_no, r.zhangtao_content, r.zhangtao_sentiment, ' +
    'r.zhangtao_confidence, r.zhangtao_aspects, r.zhangtao_summary, r.zhangtao_featured, r.zhangtao_created_at, ' +
    'b.zhangtao_file_name AS batch_file_name ' +
    'FROM zhangtao_reviews r LEFT JOIN zhangtao_review_batches b ON b.zhangtao_batch_no = r.zhangtao_batch_no ' +
    'WHERE r.zhangtao_id = ? LIMIT 1',
    [id]
  );
  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_reviews + zhangtao_review_batches（评论详情 id=' + id + '）');
  return zhangtaoRows[0] || null;
}

/** 批次列表（创建评论时选择所属批次用） */
async function zhangtaoListBatchesAdmin() {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_batch_no, zhangtao_file_name, zhangtao_total_count ' +
    'FROM zhangtao_review_batches ORDER BY zhangtao_id DESC LIMIT 50'
  );
  console.log('[zhangtao-admin-model] 数据来源：MySQL 表 zhangtao_review_batches（批次列表，' + zhangtaoRows.length + ' 个）');
  return zhangtaoRows;
}

/** 批次是否存在 */
async function zhangtaoBatchExists(batchNo) {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS c FROM zhangtao_review_batches WHERE zhangtao_batch_no = ?',
    [batchNo]
  );
  return Number(zhangtaoRows[0].c) > 0;
}

/** 创建评论（管理员人工录入，置信度默认 0.85，随后重算批次统计） */
async function zhangtaoInsertReview(batchNo, content, sentiment, featured) {
  await zhangtaoPool.query(
    'INSERT INTO zhangtao_reviews ' +
    '(zhangtao_batch_no, zhangtao_content, zhangtao_sentiment, zhangtao_confidence, zhangtao_aspects, zhangtao_summary, zhangtao_featured) ' +
    "VALUES (?,?,?,0.85,'', '管理员人工录入', ?)",
    [batchNo, content, sentiment, featured ? 1 : 0]
  );
  console.log('[zhangtao-admin-model] 数据来源：写入 MySQL 表 zhangtao_reviews（新建评论，批次 ' + batchNo + '）');
  await zhangtaoRecalcBatchStats(batchNo);
}

/** 修改评论（随后重算所属批次统计） */
async function zhangtaoUpdateReview(id, content, sentiment, featured) {
  const zhangtaoOld = await zhangtaoGetReviewById(id);
  if (!zhangtaoOld) return false;
  await zhangtaoPool.query(
    'UPDATE zhangtao_reviews SET zhangtao_content = ?, zhangtao_sentiment = ?, zhangtao_featured = ? WHERE zhangtao_id = ?',
    [content, sentiment, featured ? 1 : 0, id]
  );
  console.log('[zhangtao-admin-model] 数据来源：更新 MySQL 表 zhangtao_reviews（评论 id=' + id + '）');
  await zhangtaoRecalcBatchStats(zhangtaoOld.zhangtao_batch_no);
  return true;
}

/** 删除评论（随后重算所属批次统计） */
async function zhangtaoDeleteReview(id) {
  const zhangtaoOld = await zhangtaoGetReviewById(id);
  if (!zhangtaoOld) return false;
  await zhangtaoPool.query('DELETE FROM zhangtao_reviews WHERE zhangtao_id = ?', [id]);
  console.log('[zhangtao-admin-model] 数据来源：删除 MySQL 表 zhangtao_reviews（评论 id=' + id + '）');
  await zhangtaoRecalcBatchStats(zhangtaoOld.zhangtao_batch_no);
  return true;
}

/**
 * 重算批次统计：以 zhangtao_reviews 实际明细为准回写 zhangtao_review_batches，
 * 保证仪表盘（按明细聚合）与批次统计（按批次表读取）始终一致
 */
async function zhangtaoRecalcBatchStats(batchNo) {
  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT COUNT(*) AS total, ' +
    "SUM(CASE WHEN zhangtao_sentiment = 'positive' THEN 1 ELSE 0 END) AS positive, " +
    "SUM(CASE WHEN zhangtao_sentiment = 'neutral' THEN 1 ELSE 0 END) AS neutral, " +
    "SUM(CASE WHEN zhangtao_sentiment = 'negative' THEN 1 ELSE 0 END) AS negative, " +
    'SUM(CASE WHEN zhangtao_featured = 1 THEN 1 ELSE 0 END) AS featured ' +
    'FROM zhangtao_reviews WHERE zhangtao_batch_no = ?',
    [batchNo]
  );
  const r = zhangtaoRows[0];
  await zhangtaoPool.query(
    'UPDATE zhangtao_review_batches SET zhangtao_total_count = ?, zhangtao_positive_count = ?, ' +
    'zhangtao_neutral_count = ?, zhangtao_negative_count = ?, zhangtao_featured_count = ? ' +
    'WHERE zhangtao_batch_no = ?',
    [Number(r.total), Number(r.positive || 0), Number(r.neutral || 0),
     Number(r.negative || 0), Number(r.featured || 0), batchNo]
  );
  console.log('[zhangtao-admin-model] 数据来源：按 zhangtao_reviews 明细重算并更新 zhangtao_review_batches（批次 ' +
    batchNo + '：总 ' + r.total + ' / 好评 ' + (r.positive || 0) + ' / 中评 ' + (r.neutral || 0) +
    ' / 差评 ' + (r.negative || 0) + ' / 精选 ' + (r.featured || 0) + '）');
}

module.exports = {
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
};
