/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：商业评论情感分析模型（Harness Engineering）
 *       - Excel(.xlsx/.xls) 解析：自动识别“评论内容”列，去空去重
 *       - 先设计返回 JSON 结构，再用提示词工程约束 LLM 结构化输出：
 *         { "index":1, "sentiment":"positive|neutral|negative", "confidence":0.92,
 *           "aspects":["物流","包装"], "summary":"一句话摘要", "featured":true }
 *       - 后端 JSON 解析 + 字段校验 + 失败重试 + 规则兜底
 *       - 结果落库 MySQL（zhangtao_review_batches / zhangtao_reviews）
 */
'use strict';

const crypto = require('crypto');
const XLSX = require('xlsx');

const { zhangtaoPool } = require('../config/zhangtao_db');
const { zhangtaoCallLlm } = require('../config/zhangtao_llm');

const ALLOWED_REVIEW_EXTS = new Set(['.xlsx', '.xls']);
const MAX_REVIEW_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_REVIEWS_PER_FILE = 200;              // 单文件最多分析条数
const LLM_BATCH_SIZE = 40;                     // 每次 LLM 调用最多评论数
const SENTIMENT_ENUM = ['positive', 'neutral', 'negative'];

// ---------- Excel 解析 ----------

/**
 * 解析 Excel Buffer，返回评论文本数组（自动识别“评论内容”列，去空去重）
 */
function zhangtaoParseExcel(buf) {
  let zhangtaoWorkbook;
  try {
    zhangtaoWorkbook = XLSX.read(buf, { type: 'buffer' });
  } catch (e) {
    throw new Error('Excel 文件解析失败，请确认文件格式正确');
  }
  const zhangtaoSheetName = zhangtaoWorkbook.SheetNames[0];
  if (!zhangtaoSheetName) {
    throw new Error('Excel 文件中没有工作表');
  }
  const zhangtaoRows = XLSX.utils.sheet_to_json(
    zhangtaoWorkbook.Sheets[zhangtaoSheetName], { defval: '' }
  );
  if (!zhangtaoRows || zhangtaoRows.length === 0) {
    throw new Error('Excel 中没有数据行');
  }

  const zhangtaoKeys = Object.keys(zhangtaoRows[0]);
  if (zhangtaoKeys.length === 0) {
    throw new Error('Excel 中未识别到列');
  }

  // 1) 优先匹配“评论/评价/内容”列名
  let zhangtaoContentKey = zhangtaoKeys.find(function (k) {
    return /评论|评价|内容|comment|content/i.test(k);
  });
  // 2) 兜底：取中文字符平均长度最大的列
  if (!zhangtaoContentKey) {
    let zhangtaoBestKey = zhangtaoKeys[0];
    let zhangtaoBestLen = -1;
    for (const k of zhangtaoKeys) {
      let zhangtaoTotal = 0;
      for (const row of zhangtaoRows) {
        zhangtaoTotal += String(row[k] || '').replace(/[^\u4e00-\u9fff]/g, '').length;
      }
      const zhangtaoAvg = zhangtaoTotal / zhangtaoRows.length;
      if (zhangtaoAvg > zhangtaoBestLen) {
        zhangtaoBestLen = zhangtaoAvg;
        zhangtaoBestKey = k;
      }
    }
    zhangtaoContentKey = zhangtaoBestKey;
  }

  const zhangtaoReviewSet = new Set();
  for (const row of zhangtaoRows) {
    const zhangtaoText = String(row[zhangtaoContentKey] || '').trim();
    if (zhangtaoText.length >= 4 && !zhangtaoReviewSet.has(zhangtaoText)) {
      zhangtaoReviewSet.add(zhangtaoText);
    }
  }

  const zhangtaoReviews = Array.from(zhangtaoReviewSet);
  if (zhangtaoReviews.length === 0) {
    throw new Error('未解析到有效评论内容（单条至少 4 个字符）');
  }
  if (zhangtaoReviews.length > MAX_REVIEWS_PER_FILE) {
    throw new Error('评论数量过多（最多 ' + MAX_REVIEWS_PER_FILE + ' 条）');
  }
  return zhangtaoReviews;
}

// ---------- 提示词构造 ----------

function zhangtaoBuildSystemPrompt() {
  return '你是一位专业的商业评论情感分析助手。请对用户给出的每条评论逐条判断情感倾向。\n' +
    '情感三分类标准：\n' +
    '- positive（好评）：整体满意、认可、推荐或体验良好；\n' +
    '- negative（差评）：明显不满、投诉、失望或体验糟糕；\n' +
    '- neutral（中评）：好坏参半、客观描述或无明确倾向。\n' +
    'featured（精选评论）判定标准：仅当评论包含具体细节（如具体场景、数据、明确建议、典型体验）且对潜在买家或商家有明显参考价值时才为 true；' +
    '简单笼统、纯情绪化、无实质内容的评论一律为 false；预计每批仅有约三分之一到四成的评论符合精选标准，请只挑最有代表性的。\n' +
    '输出要求：只输出一个 JSON 对象，不要输出任何解释性文字、Markdown 代码块标记或多余内容。格式如下：\n' +
    '{"results":[{"index":1,"sentiment":"positive","confidence":0.92,"aspects":["物流","包装"],"summary":"一句话总结该评论","featured":true}]}\n' +
    '约束：index 必须与输入评论的编号一一对应且数量一致；sentiment 只能是 positive/neutral/negative；' +
    'confidence 是 0~1 的小数；aspects 是评论涉及维度的字符串数组（可为空数组）；summary 不超过 50 字；featured 是布尔值。';
}

function zhangtaoBuildUserPrompt(reviews, offset) {
  const zhangtaoLines = reviews.map(function (text, i) {
    return (offset + i + 1) + '. ' + text;
  });
  return '请分析以下 ' + reviews.length + ' 条商业评论，按编号逐条返回结果：\n' + zhangtaoLines.join('\n');
}

// ---------- LLM 结果解析与校验 ----------

/** 从模型输出中提取 JSON（容忍代码块围栏与前后杂质文本） */
function zhangtaoExtractJson(raw) {
  let zhangtaoText = String(raw || '').trim();
  if (!zhangtaoText) return null;
  // 去掉 ```json ... ``` 围栏
  zhangtaoText = zhangtaoText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  // 取最外层花括号
  const zhangtaoStart = zhangtaoText.indexOf('{');
  const zhangtaoEnd = zhangtaoText.lastIndexOf('}');
  if (zhangtaoStart === -1 || zhangtaoEnd <= zhangtaoStart) return null;
  try {
    return JSON.parse(zhangtaoText.slice(zhangtaoStart, zhangtaoEnd + 1));
  } catch (e) {
    return null;
  }
}

/** 校验单条结果，返回规范化对象或 null */
function zhangtaoValidateItem(item, expectedIndex) {
  if (!item || typeof item !== 'object') return null;
  const zhangtaoIndex = Number(item.index);
  if (zhangtaoIndex !== expectedIndex) return null;
  const zhangtaoSentiment = String(item.sentiment || '').toLowerCase();
  if (SENTIMENT_ENUM.indexOf(zhangtaoSentiment) === -1) return null;
  const zhangtaoConfidence = Number(item.confidence);
  if (!isFinite(zhangtaoConfidence) || zhangtaoConfidence < 0 || zhangtaoConfidence > 1) return null;
  const zhangtaoAspects = Array.isArray(item.aspects)
    ? item.aspects.map(function (a) { return String(a).slice(0, 20); }).filter(Boolean)
    : [];
  const zhangtaoSummary = String(item.summary || '').slice(0, 200);
  const zhangtaoFeatured = item.featured === true;
  return {
    index: zhangtaoIndex,
    sentiment: zhangtaoSentiment,
    confidence: Math.round(zhangtaoConfidence * 1000) / 1000,
    aspects: zhangtaoAspects,
    summary: zhangtaoSummary,
    featured: zhangtaoFeatured
  };
}

// ---------- 规则兜底分类（LLM 输出始终无法解析时使用） ----------

function zhangtaoFallbackClassify(text) {
  const zhangtaoPositiveHits = (text.match(/满意|好评|推荐|喜欢|很棒|不错|给力|优秀|实惠|值得|赞|快|贴心|惊喜/g) || []).length;
  const zhangtaoNegativeHits = (text.match(/差|烂|失望|退货|投诉|太慢|坏|故障|问题|坑|后悔|垃圾|差评|生气|退款/g) || []).length;
  let zhangtaoSentiment = 'neutral';
  if (zhangtaoPositiveHits > zhangtaoNegativeHits) zhangtaoSentiment = 'positive';
  else if (zhangtaoNegativeHits > zhangtaoPositiveHits) zhangtaoSentiment = 'negative';
  return {
    sentiment: zhangtaoSentiment,
    confidence: 0.6,
    aspects: [],
    summary: '（规则兜底判定，请人工复核）',
    featured: text.length >= 30
  };
}

// ---------- 主流程：分析评论 ----------

/**
 * 分析一批评论（分块调用 LLM，JSON 校验 + 重试 + 兜底）
 * @returns {Array<{content,sentiment,confidence,aspects,summary,featured}>}
 */
async function zhangtaoAnalyzeReviews(reviews) {
  const zhangtaoSystemPrompt = zhangtaoBuildSystemPrompt();
  const zhangtaoResultsByIndex = new Map();
  let zhangtaoCallCount = 0;

  for (let zhangtaoOffset = 0; zhangtaoOffset < reviews.length; zhangtaoOffset += LLM_BATCH_SIZE) {
    const zhangtaoChunk = reviews.slice(zhangtaoOffset, zhangtaoOffset + LLM_BATCH_SIZE);
    const zhangtaoUserPrompt = zhangtaoBuildUserPrompt(zhangtaoChunk, zhangtaoOffset);
    let zhangtaoParsed = null;

    // 第 1 次调用
    try {
      const zhangtaoResp = await zhangtaoCallLlm(
        [{ role: 'system', content: zhangtaoSystemPrompt }, { role: 'user', content: zhangtaoUserPrompt }],
        { temperature: 0.1, maxTokens: 4096 }
      );
      zhangtaoCallCount++;
      zhangtaoParsed = zhangtaoExtractJson(zhangtaoResp.content);
    } catch (e) {
      console.error('[zhangtao-review] LLM 调用失败：', e.message);
    }

    // JSON 解析失败 → 重试 1 次（更强约束）
    if (!zhangtaoParsed || !Array.isArray(zhangtaoParsed.results)) {
      console.warn('[zhangtao-review] JSON 解析失败，重试一次…');
      try {
        const zhangtaoRetryPrompt = zhangtaoUserPrompt +
          '\n\n注意：上一次你没有输出合法 JSON。本次必须只输出一个 JSON 对象，' +
          '形如 {"results":[{"index":1,"sentiment":"positive","confidence":0.9,"aspects":[],"summary":"...","featured":false}]}，' +
          'results 数组长度必须等于 ' + zhangtaoChunk.length + '。';
        const zhangtaoRetryResp = await zhangtaoCallLlm(
          [{ role: 'system', content: zhangtaoSystemPrompt }, { role: 'user', content: zhangtaoRetryPrompt }],
          { temperature: 0.05, maxTokens: 4096 }
        );
        zhangtaoCallCount++;
        zhangtaoParsed = zhangtaoExtractJson(zhangtaoRetryResp.content);
      } catch (e) {
        console.error('[zhangtao-review] 重试失败：', e.message);
      }
    }

    // 逐条校验
    let zhangtaoValidCount = 0;
    if (zhangtaoParsed && Array.isArray(zhangtaoParsed.results)) {
      for (const item of zhangtaoParsed.results) {
        const zhangtaoValidated = zhangtaoValidateItem(item, zhangtaoOffset + (Number(item.index) || 0));
        if (zhangtaoValidated) {
          zhangtaoResultsByIndex.set(zhangtaoValidated.index, zhangtaoValidated);
          zhangtaoValidCount++;
        }
      }
    }

    // 缺失的条目 → 规则兜底
    for (let i = 0; i < zhangtaoChunk.length; i++) {
      const zhangtaoGlobalIndex = zhangtaoOffset + i + 1;
      if (!zhangtaoResultsByIndex.has(zhangtaoGlobalIndex)) {
        zhangtaoResultsByIndex.set(zhangtaoGlobalIndex, zhangtaoFallbackClassify(zhangtaoChunk[i]));
      }
    }
    console.log('[zhangtao-review] 第 ' + (zhangtaoOffset / LLM_BATCH_SIZE + 1) + ' 批：LLM 有效 ' + zhangtaoValidCount + ' / ' + zhangtaoChunk.length);
  }

  // 组装最终结果（保持原顺序）
  const zhangtaoFinal = [];
  for (let i = 1; i <= reviews.length; i++) {
    const zhangtaoItem = zhangtaoResultsByIndex.get(i);
    zhangtaoFinal.push({
      content: reviews[i - 1],
      sentiment: zhangtaoItem.sentiment,
      confidence: zhangtaoItem.confidence,
      aspects: zhangtaoItem.aspects,
      summary: zhangtaoItem.summary,
      featured: zhangtaoItem.featured
    });
  }

  // 精选评论二次收口（保证“精选”真正有筛选意义）：
  // 仅保留 LLM 标记且置信度 >= 0.85 的条目，且最多不超过总数的 40%（按置信度从高到低取）
  const zhangtaoMaxFeatured = Math.max(1, Math.round(zhangtaoFinal.length * 0.4));
  const zhangtaoFeaturedCandidates = zhangtaoFinal
    .map(function (r, idx) { return { idx: idx, r: r }; })
    .filter(function (x) { return x.r.featured && x.r.confidence >= 0.85; })
    .sort(function (a, b) { return b.r.confidence - a.r.confidence; })
    .slice(0, zhangtaoMaxFeatured);
  zhangtaoFinal.forEach(function (r) { r.featured = false; });
  zhangtaoFeaturedCandidates.forEach(function (x) { zhangtaoFinal[x.idx].featured = true; });
  console.log('[zhangtao-review] 精选收口：' + zhangtaoFeaturedCandidates.length + ' / ' + zhangtaoFinal.length);

  return { list: zhangtaoFinal, llmCallCount: zhangtaoCallCount };
}

// ---------- 落库 ----------

function zhangtaoNewBatchNo() {
  return 'rv_' + crypto.randomBytes(5).toString('hex') + Date.now().toString(36).slice(-4);
}

/** 保存批次与明细 */
async function zhangtaoSaveBatch(fileName, results) {
  const zhangtaoBatchNo = zhangtaoNewBatchNo();
  const zhangtaoStats = { positive: 0, neutral: 0, negative: 0, featured: 0 };
  for (const r of results) {
    zhangtaoStats[r.sentiment]++;
    if (r.featured) zhangtaoStats.featured++;
  }

  const zhangtaoConn = await zhangtaoPool.getConnection();
  try {
    await zhangtaoConn.beginTransaction();
    await zhangtaoConn.query(
      'INSERT INTO zhangtao_review_batches ' +
      '(zhangtao_batch_no, zhangtao_file_name, zhangtao_total_count, zhangtao_positive_count, zhangtao_neutral_count, zhangtao_negative_count, zhangtao_featured_count) ' +
      'VALUES (?,?,?,?,?,?,?)',
      [zhangtaoBatchNo, fileName, results.length, zhangtaoStats.positive, zhangtaoStats.neutral, zhangtaoStats.negative, zhangtaoStats.featured]
    );
    for (const r of results) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_reviews ' +
        '(zhangtao_batch_no, zhangtao_content, zhangtao_sentiment, zhangtao_confidence, zhangtao_aspects, zhangtao_summary, zhangtao_featured) ' +
        'VALUES (?,?,?,?,?,?,?)',
        [zhangtaoBatchNo, r.content, r.sentiment, r.confidence, r.aspects.join(','), r.summary, r.featured ? 1 : 0]
      );
    }
    await zhangtaoConn.commit();
    console.log('[zhangtao-review] 批次 ' + zhangtaoBatchNo + ' 落库成功（' + results.length + ' 条）');
  } catch (e) {
    await zhangtaoConn.rollback();
    throw e;
  } finally {
    zhangtaoConn.release();
  }
  return zhangtaoBatchNo;
}

// ---------- 查询 ----------

/** 查询所有批次及明细（最新在前） */
async function zhangtaoListBatches() {
  const [zhangtaoBatchRows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_batch_no, zhangtao_file_name, zhangtao_total_count, ' +
    'zhangtao_positive_count, zhangtao_neutral_count, zhangtao_negative_count, zhangtao_featured_count, zhangtao_created_at ' +
    'FROM zhangtao_review_batches ORDER BY zhangtao_id DESC LIMIT 30'
  );
  if (zhangtaoBatchRows.length === 0) return [];

  const zhangtaoBatchNos = zhangtaoBatchRows.map(function (b) { return b.zhangtao_batch_no; });
  const [zhangtaoReviewRows] = await zhangtaoPool.query(
    'SELECT zhangtao_batch_no, zhangtao_content, zhangtao_sentiment, zhangtao_confidence, zhangtao_aspects, zhangtao_summary, zhangtao_featured ' +
    'FROM zhangtao_reviews WHERE zhangtao_batch_no IN (?) ORDER BY zhangtao_id ASC',
    [zhangtaoBatchNos]
  );

  console.log('[zhangtao-review-model] 数据来源：MySQL 表 zhangtao_review_batches（' + zhangtaoBatchRows.length + ' 个批次）+ zhangtao_reviews（' + zhangtaoReviewRows.length + ' 条评论）');

  const zhangtaoGrouped = {};
  for (const r of zhangtaoReviewRows) {
    if (!zhangtaoGrouped[r.zhangtao_batch_no]) zhangtaoGrouped[r.zhangtao_batch_no] = [];
    zhangtaoGrouped[r.zhangtao_batch_no].push({
      content: r.zhangtao_content,
      sentiment: r.zhangtao_sentiment,
      confidence: Number(r.zhangtao_confidence),
      aspects: r.zhangtao_aspects ? r.zhangtao_aspects.split(',') : [],
      summary: r.zhangtao_summary,
      featured: r.zhangtao_featured === 1
    });
  }

  return zhangtaoBatchRows.map(function (b) {
    return {
      batchNo: b.zhangtao_batch_no,
      fileName: b.zhangtao_file_name,
      createdAt: b.zhangtao_created_at,
      stats: {
        total: b.zhangtao_total_count,
        positive: b.zhangtao_positive_count,
        neutral: b.zhangtao_neutral_count,
        negative: b.zhangtao_negative_count,
        featured: b.zhangtao_featured_count
      },
      reviews: zhangtaoGrouped[b.zhangtao_batch_no] || []
    };
  });
}

module.exports = {
  zhangtaoParseExcel,
  zhangtaoAnalyzeReviews,
  zhangtaoSaveBatch,
  zhangtaoListBatches,
  ALLOWED_REVIEW_EXTS,
  MAX_REVIEW_FILE_SIZE
};
