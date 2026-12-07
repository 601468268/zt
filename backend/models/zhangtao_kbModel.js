/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库（RAG）数据访问层
 *       - 文件上传：TXT 直接读（UTF-8/GBK 自动识别），PDF 用 pdf-parse
 *       - 文本分块 + 简化中文分词（N-gram）+ 停用词过滤
 *       - TF-IDF 向量化 + 余弦相似度 Top-K 检索
 *       - JSON 索引文件持久化（读取时剥离 UTF-8 BOM）
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const STORE_PATH = path.join(__dirname, '..', 'data', 'zhangtao_kb_store.json');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_EXTS = new Set(['.txt', '.pdf']);
const CHUNK_MAX_CHARS = 600;           // 每块最多字符数
const CHUNK_OVERLAP_CHARS = 50;        // 分块重叠字符
const KB_TOP_K = 3;                    // 检索召回 chunk 数

// 停用词（常见中文停用词 + 英文常见停用词 + 标点符号）
const STOP_WORDS = new Set([
  '的', '了', '是', '在', '和', '与', '或', '不', '也', '都', '就', '被', '把', '让',
  '有', '没', '我', '你', '他', '她', '它', '我们', '你们', '他们', '这', '那', '这个', '那个',
  '什么', '怎么', '为什么', '如何', '可以', '能', '要', '会', '应该', '必须', '需要', '请',
  '吗', '呢', '吧', '啊', '哦', '嗯', '哈', '呀', '之', '乎', '者', '也', '及', '等', '以', '为',
  '一个', '一些', '这个', '那个', '这些', '那些', '自己', '大家', '进行', '通过', '如果',
  'from', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might',
  'must', 'of', 'to', 'in', 'for', 'on', 'with', 'at', 'by', 'as', 'into', 'through',
  'and', 'or', 'but', 'nor', 'so', 'yet', 'if', 'then', 'else', 'than', 'because', 'while', 'when',
  'where', 'how', 'what', 'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'it', 'its',
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'he', 'him', 'his', 'she', 'her', 'hers',
  'we', 'us', 'our', 'ours', 'they', 'them', 'their', 'theirs', 'not', 'no', 'yes'
]);

// ---------- JSON store 读写 ----------

function zhangtaoLoadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const zhangtaoDefault = { files: [], globalVocabulary: [], chunkIdToFileId: {}, documentFreq: {}, totalChunks: 0 };
      fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(zhangtaoDefault, null, 2), 'utf8');
      return zhangtaoDefault;
    }
    // 去掉可能存在的 UTF-8 BOM（PowerShell 等工具写入时会带 BOM）
    let zhangtaoRaw = fs.readFileSync(STORE_PATH, 'utf8');
    if (zhangtaoRaw.charCodeAt(0) === 0xFEFF) {
      zhangtaoRaw = zhangtaoRaw.slice(1);
    }
    const zhangtaoStore = JSON.parse(zhangtaoRaw);
    zhangtaoStore.files = zhangtaoStore.files || [];
    zhangtaoStore.globalVocabulary = zhangtaoStore.globalVocabulary || [];
    zhangtaoStore.chunkIdToFileId = zhangtaoStore.chunkIdToFileId || {};
    zhangtaoStore.documentFreq = zhangtaoStore.documentFreq || {};
    return zhangtaoStore;
  } catch (e) {
    console.error('[zhangtao-kb] 加载知识库索引失败：', e.message);
    return { files: [], globalVocabulary: [], chunkIdToFileId: {}, documentFreq: {}, totalChunks: 0 };
  }
}

function zhangtaoSaveStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

// ---------- 文件解析 ----------

async function zhangtaoParseTextFile(filePath, ext) {
  if (ext === '.txt') {
    // 先按 UTF-8 读；若出现替换字符（说明实际是 GBK 编码）则回退 GBK 解码
    const buf = fs.readFileSync(filePath);
    let content = buf.toString('utf8');
    if (content.charCodeAt(0) === 0xFEFF) {
      content = content.slice(1); // 去 BOM
    }
    if (content.includes('\uFFFD')) {
      try {
        content = new TextDecoder('gbk').decode(buf);
      } catch (e) { /* 无 GBK 支持时保留 UTF-8 结果 */ }
    }
    return content;
  }
  if (ext === '.pdf') {
    const pdfParse = require('pdf-parse');
    const buf = fs.readFileSync(filePath);
    const data = await pdfParse(buf);
    return data.text || '';
  }
  throw new Error('不支持的文件扩展名：' + ext);
}

// ---------- 文本分块 ----------

function zhangtaoSplitIntoChunks(text, maxChars, overlapChars) {
  const zhangtaoClean = text.replace(/\s+/g, ' ').trim();
  if (!zhangtaoClean) return [];

  // 按句子切分（中文句号/问号/感叹号 + 换行），保证块在句尾
  const zhangtaoSentences = zhangtaoClean
    .split(/(?<=[。！？.!?])\s*/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length > 0; });

  const zhangtaoChunks = [];
  let zhangtaoCurrent = '';

  for (const s of zhangtaoSentences) {
    if ((zhangtaoCurrent + s).length <= maxChars) {
      zhangtaoCurrent += s;
    } else {
      if (zhangtaoCurrent) {
        zhangtaoChunks.push(zhangtaoCurrent.trim());
      }
      // 如果单句本身就超长，直接按 maxChars 硬切
      if (s.length > maxChars) {
        let i = 0;
        while (i < s.length) {
          zhangtaoChunks.push(s.slice(i, i + maxChars));
          i += maxChars - overlapChars;
        }
        zhangtaoCurrent = '';
      } else {
        zhangtaoCurrent = s;
      }
    }
  }
  if (zhangtaoCurrent.trim()) {
    zhangtaoChunks.push(zhangtaoCurrent.trim());
  }
  return zhangtaoChunks;
}

// ---------- 中文分词 + 停用词过滤 ----------

function zhangtaoTokenize(text) {
  const zhangtaoClean = String(text)
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!zhangtaoClean) return [];

  const zhangtaoTerms = [];
  for (const raw of zhangtaoClean.split(' ')) {
    if (!raw) continue;
    if (/^[\u4e00-\u9fff]+$/.test(raw)) {
      // 纯中文：整词 + 2-gram + 3-gram 滑动窗口
      if (!STOP_WORDS.has(raw)) {
        zhangtaoTerms.push(raw);
      }
      if (raw.length >= 2) {
        for (let i = 0; i <= raw.length - 2; i++) {
          const bi = raw.slice(i, i + 2);
          if (!STOP_WORDS.has(bi)) zhangtaoTerms.push(bi);
        }
      }
      if (raw.length >= 3) {
        for (let i = 0; i <= raw.length - 3; i++) {
          const tri = raw.slice(i, i + 3);
          if (!STOP_WORDS.has(tri)) zhangtaoTerms.push(tri);
        }
      }
    } else {
      // 英文/数字/混合：转小写后加入（长度 >= 2 才有意义）
      const zhangtaoLower = raw.toLowerCase();
      if (zhangtaoLower.length >= 2 && !STOP_WORDS.has(zhangtaoLower)) {
        zhangtaoTerms.push(zhangtaoLower);
      }
    }
  }
  return zhangtaoTerms;
}

/** 统计 token 频率 */
function zhangtaoTermFreq(tokens) {
  const tf = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }
  return tf;
}

// ---------- 文件上传主流程 ----------

/**
 * 处理上传文件：解析 → 分块 → TF-IDF 向量化 → 存入索引
 * @param {object} file multer file 对象
 * @returns {object} { fileId, originalName, chunkCount, totalChars, size }
 */
async function zhangtaoIndexFile(file) {
  const zhangtaoExt = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTS.has(zhangtaoExt)) {
    throw new Error('仅支持 .txt / .pdf 文件');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('文件过大（最大 5MB）');
  }

  const zhangtaoStore = zhangtaoLoadStore();

  // 解析文本
  const zhangtaoText = await zhangtaoParseTextFile(file.path, zhangtaoExt);
  if (!zhangtaoText.trim()) {
    throw new Error('文件内容为空或无法提取文本');
  }

  // 分块
  const zhangtaoRawChunks = zhangtaoSplitIntoChunks(zhangtaoText, CHUNK_MAX_CHARS, CHUNK_OVERLAP_CHARS);
  if (zhangtaoRawChunks.length === 0) {
    throw new Error('文件分块后为空');
  }

  // 生成 fileId 与 chunk 对象
  const zhangtaoFileId = 'kb_' + crypto.randomBytes(4).toString('hex') + Date.now().toString(36).slice(-4);
  const zhangtaoChunkObjs = [];
  for (let i = 0; i < zhangtaoRawChunks.length; i++) {
    const zhangtaoTokens = zhangtaoTokenize(zhangtaoRawChunks[i]);
    zhangtaoChunkObjs.push({
      id: zhangtaoFileId + '_' + i,
      text: zhangtaoRawChunks[i],
      keywordTokens: Array.from(new Set(zhangtaoTokens)),
      totalTerms: zhangtaoTokens.length
    });
    zhangtaoStore.chunkIdToFileId[zhangtaoFileId + '_' + i] = zhangtaoFileId;
  }

  // 存文件记录
  zhangtaoStore.files.push({
    id: zhangtaoFileId,
    originalName: file.originalname,
    storedName: file.filename,
    size: file.size,
    ext: zhangtaoExt,
    uploadTime: new Date().toISOString(),
    totalChars: zhangtaoText.length,
    chunks: zhangtaoChunkObjs
  });

  // 全量重建 DF / 向量 / 词表（保证删除与新增后索引一致）
  zhangtaoRebuildIndex(zhangtaoStore);
  zhangtaoSaveStore(zhangtaoStore);

  return {
    fileId: zhangtaoFileId,
    originalName: file.originalname,
    chunkCount: zhangtaoChunkObjs.length,
    totalChars: zhangtaoText.length,
    size: file.size
  };
}

/** 重建全局 DF、词汇表与每个 chunk 的 TF-IDF 向量 */
function zhangtaoRebuildIndex(store) {
  const zhangtaoDF = {};
  const zhangtaoVocab = new Set();
  const zhangtaoAllChunkObjs = [];

  for (const f of store.files) {
    for (const c of f.chunks) {
      zhangtaoAllChunkObjs.push(c);
      const zhangtaoUniqueTerms = new Set(c.keywordTokens || []);
      for (const t of zhangtaoUniqueTerms) {
        zhangtaoDF[t] = (zhangtaoDF[t] || 0) + 1;
        zhangtaoVocab.add(t);
      }
    }
  }

  const zhangtaoTotalChunks = zhangtaoAllChunkObjs.length;

  // 计算每个 chunk 的 TF-IDF 向量（只存非零项）
  for (const c of zhangtaoAllChunkObjs) {
    const zhangtaoTFMap = zhangtaoTermFreq(zhangtaoTokenize(c.text));
    const zhangtaoTotalTerms = Object.values(zhangtaoTFMap).reduce(function (a, b) { return a + b; }, 0) || 1;
    const zhangtaoVector = {};
    for (const t of Object.keys(zhangtaoTFMap)) {
      const tf = zhangtaoTFMap[t] / zhangtaoTotalTerms;
      const df = zhangtaoDF[t] || 1;
      const idf = Math.log((zhangtaoTotalChunks + 1) / (df + 1)) + 1; // 平滑
      zhangtaoVector[t] = tf * idf;
    }
    c.vector = zhangtaoVector;
  }

  store.documentFreq = zhangtaoDF;
  store.globalVocabulary = Array.from(zhangtaoVocab);
  store.totalChunks = zhangtaoTotalChunks;
}

// ---------- 列表 / 删除 / 统计 ----------

function zhangtaoListFiles() {
  const zhangtaoStore = zhangtaoLoadStore();
  return (zhangtaoStore.files || []).map(function (f) {
    return {
      id: f.id,
      originalName: f.originalName,
      size: f.size,
      ext: f.ext,
      uploadTime: f.uploadTime,
      totalChars: f.totalChars,
      chunkCount: (f.chunks || []).length
    };
  });
}

function zhangtaoFileCount() {
  return (zhangtaoLoadStore().files || []).length;
}

function zhangtaoDeleteFile(id) {
  const zhangtaoStore = zhangtaoLoadStore();
  const zhangtaoIdx = zhangtaoStore.files.findIndex(function (f) { return f.id === id; });
  if (zhangtaoIdx === -1) return false;

  const zhangtaoFile = zhangtaoStore.files[zhangtaoIdx];

  // 删除物理文件
  try {
    const zhangtaoPhysicalPath = path.join(UPLOADS_DIR, zhangtaoFile.storedName);
    if (fs.existsSync(zhangtaoPhysicalPath)) {
      fs.unlinkSync(zhangtaoPhysicalPath);
    }
  } catch (e) {
    console.error('[zhangtao-kb] 物理文件删除失败：', e.message);
  }

  // 清理 chunk 映射并移除记录
  for (const c of zhangtaoFile.chunks) {
    delete zhangtaoStore.chunkIdToFileId[c.id];
  }
  zhangtaoStore.files.splice(zhangtaoIdx, 1);

  // 重建索引
  zhangtaoRebuildIndex(zhangtaoStore);
  zhangtaoSaveStore(zhangtaoStore);
  return true;
}

// ---------- TF-IDF 检索 ----------

/**
 * 基于 TF-IDF 向量检索 Top-K chunk
 * @param {string} query 用户问题
 * @param {number} k 召回数
 * @returns {Array<{chunk, score, sourceFile}>}
 */
function zhangtaoRetrieve(query, k) {
  const zhangtaoStore = zhangtaoLoadStore();
  const zhangtaoCandidates = [];
  for (const f of zhangtaoStore.files) {
    for (const c of f.chunks) {
      zhangtaoCandidates.push({ chunk: c, sourceFile: f.originalName });
    }
  }
  if (zhangtaoCandidates.length === 0) return [];

  // 查询向量（TF-IDF）
  const zhangtaoQueryTokens = zhangtaoTokenize(query);
  if (zhangtaoQueryTokens.length === 0) return [];
  const zhangtaoQueryTF = zhangtaoTermFreq(zhangtaoQueryTokens);
  const zhangtaoQueryVector = {};
  const zhangtaoDocCount = zhangtaoStore.totalChunks || zhangtaoCandidates.length || 1;
  for (const t of Object.keys(zhangtaoQueryTF)) {
    const tf = zhangtaoQueryTF[t] / zhangtaoQueryTokens.length;
    const df = zhangtaoStore.documentFreq[t] || 1;
    const idf = Math.log((zhangtaoDocCount + 1) / (df + 1)) + 1;
    zhangtaoQueryVector[t] = tf * idf;
  }

  // 余弦相似度
  const zhangtaoScored = zhangtaoCandidates.map(function (item) {
    let zhangtaoDot = 0;
    let zhangtaoNormChunk = 0;
    const zhangtaoVector = item.chunk.vector || {};
    for (const t of Object.keys(zhangtaoQueryVector)) {
      if (zhangtaoVector[t]) {
        zhangtaoDot += zhangtaoQueryVector[t] * zhangtaoVector[t];
      }
    }
    for (const v of Object.values(zhangtaoVector)) {
      zhangtaoNormChunk += v * v;
    }
    let zhangtaoNormQuery = 0;
    for (const v of Object.values(zhangtaoQueryVector)) {
      zhangtaoNormQuery += v * v;
    }
    const zhangtaoDenominator = Math.sqrt(zhangtaoNormChunk) * Math.sqrt(zhangtaoNormQuery) || 1;
    return {
      chunk: item.chunk,
      sourceFile: item.sourceFile,
      score: zhangtaoDot / zhangtaoDenominator
    };
  });

  zhangtaoScored.sort(function (a, b) { return b.score - a.score; });
  return zhangtaoScored.slice(0, k || KB_TOP_K).filter(function (item) { return item.score > 0; });
}

module.exports = {
  zhangtaoIndexFile,
  zhangtaoListFiles,
  zhangtaoDeleteFile,
  zhangtaoFileCount,
  zhangtaoRetrieve,
  zhangtaoLoadStore,
  ALLOWED_EXTS,
  MAX_FILE_SIZE,
  UPLOADS_DIR,
  KB_TOP_K
};
