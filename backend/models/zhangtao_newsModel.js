/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：科技新闻数据访问层（MySQL）
 */
'use strict';

const { zhangtaoPool } = require('../config/zhangtao_db');

/** 分页查询新闻列表 */
async function zhangtaoQueryNews(page, pageSize) {
  const zhangtaoPage = Math.max(1, Number(page) || 1);
  const zhangtaoSize = Math.min(50, Math.max(1, Number(pageSize) || 10));
  const zhangtaoOffset = (zhangtaoPage - 1) * zhangtaoSize;

  const [zhangtaoRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_title, zhangtao_summary, zhangtao_category, ' +
    'zhangtao_source, zhangtao_publish_time, zhangtao_views ' +
    'FROM zhangtao_news ORDER BY zhangtao_publish_time DESC LIMIT ? OFFSET ?',
    [zhangtaoSize, zhangtaoOffset]
  );
  const [zhangtaoCountRows] = await zhangtaoPool.query('SELECT COUNT(*) AS zhangtao_c FROM zhangtao_news');
  console.log('[zhangtao-news-model] 数据来源：MySQL 表 zhangtao_news（共 ' + zhangtaoCountRows[0].zhangtao_c + ' 条）');

  return {
    list: zhangtaoRows,
    total: zhangtaoCountRows[0].zhangtao_c,
    page: zhangtaoPage,
    pageSize: zhangtaoSize
  };
}

module.exports = { zhangtaoQueryNews };
