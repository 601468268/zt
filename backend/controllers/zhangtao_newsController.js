/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：科技新闻控制器
 */
'use strict';

const { zhangtaoQueryNews } = require('../models/zhangtao_newsModel');

/** GET /api/news?page=1&pageSize=10 */
async function zhangtaoHandleNewsList(req, res) {
  try {
    const zhangtaoResult = await zhangtaoQueryNews(req.query.page, req.query.pageSize);
    return res.json({
      code: 0,
      msg: 'OK',
      data: zhangtaoResult
    });
  } catch (e) {
    console.error('[zhangtao-news] 查询失败：', e.message);
    return res.status(500).json({ code: 1, msg: '新闻查询失败：' + e.message, data: null });
  }
}

module.exports = { zhangtaoHandleNewsList };
