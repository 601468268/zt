/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：识图（图片理解）模型层
 *       - 调用 Qwen/Qwen3-VL 多模态大模型识别图片内容
 *       - 识别记录持久化到 MySQL 表 zhangtao_vision_records
 */
'use strict';

const { zhangtaoPool } = require('../config/zhangtao_db');
const { zhangtaoCallLlm, LLM_VISION_MODEL } = require('../config/zhangtao_llm');

/** 支持的图片 MIME 类型 → data URL 前缀 */
const ZHANGTAO_IMAGE_MIME = {
  'image/jpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/gif': 'image/gif',
  'image/webp': 'image/webp',
  'image/bmp': 'image/bmp'
};

/**
 * 构建识图系统提示词
 */
function zhangtaoBuildVisionPrompt() {
  return '你是专业的图像识别与理解助手。请仔细观察用户提供的图片，用简体中文输出结构化的识别结果：\n' +
    '1. 图片类型：判断是照片、截图、海报、绘画、图表还是其他类型；\n' +
    '2. 主要内容：描述图片中的主体对象、人物、场景与环境；\n' +
    '3. 文字内容：如果图片中有文字（如标语、招牌、界面文字），请尽量原样转写；\n' +
    '4. 颜色与风格：概括主色调与整体视觉风格；\n' +
    '5. 一句话总结：用一句话概括这张图片表达的信息。\n' +
    '要求：描述客观准确、分点清晰，不确定的内容用"可能/疑似"表述，不要编造细节。';
}

/**
 * 调用视觉大模型分析图片
 * @param {Buffer} imageBuffer 图片二进制数据
 * @param {string} mimeType 图片 MIME 类型
 * @param {string} userQuestion 用户自定义问题（可为空，为空时用默认识别要求）
 * @returns {Promise<{description:string, model:string, usage:object|null}>}
 */
async function zhangtaoAnalyzeImage(imageBuffer, mimeType, userQuestion) {
  if (!ZHANGTAO_IMAGE_MIME[mimeType]) {
    throw new Error('不支持的图片格式：' + mimeType);
  }
  const zhangtaoDataUrl = 'data:' + ZHANGTAO_IMAGE_MIME[mimeType] + ';base64,' + imageBuffer.toString('base64');
  const zhangtaoQuestion = (userQuestion && userQuestion.trim()) || '请识别并详细描述这张图片。';

  const zhangtaoMessages = [
    { role: 'system', content: zhangtaoBuildVisionPrompt() },
    {
      role: 'user',
      content: [
        { type: 'text', text: zhangtaoQuestion },
        { type: 'image_url', image_url: { url: zhangtaoDataUrl } }
      ]
    }
  ];

  const zhangtaoResult = await zhangtaoCallLlm(zhangtaoMessages, { temperature: 0.3, maxTokens: 1024, model: LLM_VISION_MODEL });
  return { description: zhangtaoResult.content, model: LLM_VISION_MODEL, usage: zhangtaoResult.usage };
}

/**
 * 保存一条识图记录
 * @param {string} imageName 文件名
 * @param {string} description 识别结果
 * @returns {Promise<number>} 记录 ID
 */
async function zhangtaoSaveVisionRecord(imageName, description) {
  const [result] = await zhangtaoPool.execute(
    'INSERT INTO zhangtao_vision_records (zhangtao_image_name, zhangtao_description) VALUES (?, ?)',
    [imageName, description]
  );
  return result.insertId;
}

/**
 * 查询识图历史记录（倒序，最近 20 条）
 * @returns {Promise<Array>}
 */
async function zhangtaoListVisionRecords() {
  const [rows] = await zhangtaoPool.query(
    'SELECT zhangtao_id, zhangtao_image_name, zhangtao_description, zhangtao_created_at ' +
    'FROM zhangtao_vision_records ORDER BY zhangtao_id DESC LIMIT 20'
  );
  console.log('[zhangtao-vision-model] 数据来源：MySQL 表 zhangtao_vision_records（返回 ' + rows.length + ' 条）');
  return rows.map(function (r) {
    return {
      id: r.zhangtao_id,
      imageName: r.zhangtao_image_name,
      description: r.zhangtao_description,
      createdAt: r.zhangtao_created_at
    };
  });
}

module.exports = { zhangtaoAnalyzeImage, zhangtaoSaveVisionRecord, zhangtaoListVisionRecords };
