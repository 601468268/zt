/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：图形验证码（纯 Node 手写 SVG 生成，无第三方依赖）
 *       - 验证码文本保存在服务端内存 Map，5 分钟有效，一次性使用
 *       - 前端拿到 SVG 字符串直接渲染，点击可刷新
 */
'use strict';

const crypto = require('crypto');

// 排除易混淆字符 0/O/1/I
const ZHANGTAO_CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ZHANGTAO_CAPTCHA_TTL = 5 * 60 * 1000;
const zhangtaoCaptchaStore = new Map();

function zhangtaoRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 生成带干扰线与噪点的 SVG 验证码图片 */
function zhangtaoBuildSvg(text) {
  const zhangtaoColors = ['#5d7bff', '#8a5dff', '#20a4f3', '#26b574', '#f39c12', '#e74c3c'];
  let zhangtaoChars = '';
  for (let i = 0; i < text.length; i++) {
    const x = 14 + i * 30;
    const y = zhangtaoRandomInt(27, 36);
    const rotate = zhangtaoRandomInt(-22, 22);
    const color = zhangtaoColors[zhangtaoRandomInt(0, zhangtaoColors.length - 1)];
    zhangtaoChars += '<text x="' + x + '" y="' + y + '" font-size="' + zhangtaoRandomInt(24, 30) +
      '" font-family="Arial" font-weight="bold" fill="' + color +
      '" transform="rotate(' + rotate + ' ' + x + ' ' + y + ')">' + text[i] + '</text>';
  }
  let zhangtaoNoise = '';
  for (let i = 0; i < 4; i++) {
    zhangtaoNoise += '<line x1="' + zhangtaoRandomInt(0, 132) + '" y1="' + zhangtaoRandomInt(0, 44) +
      '" x2="' + zhangtaoRandomInt(0, 132) + '" y2="' + zhangtaoRandomInt(0, 44) +
      '" stroke="' + zhangtaoColors[zhangtaoRandomInt(0, zhangtaoColors.length - 1)] +
      '" stroke-width="1" opacity="0.45"/>';
  }
  for (let i = 0; i < 26; i++) {
    zhangtaoNoise += '<circle cx="' + zhangtaoRandomInt(0, 132) + '" cy="' + zhangtaoRandomInt(0, 44) +
      '" r="1.2" fill="' + zhangtaoColors[zhangtaoRandomInt(0, zhangtaoColors.length - 1)] + '" opacity="0.5"/>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="132" height="44" viewBox="0 0 132 44">' +
    '<rect width="132" height="44" rx="8" fill="#f2f5ff"/>' + zhangtaoNoise + zhangtaoChars + '</svg>';
}

/** 生成验证码，返回 { captchaId, svg, expiresIn } */
function zhangtaoCreateCaptcha() {
  // 顺带清理过期验证码
  const zhangtaoNow = Date.now();
  for (const [id, item] of zhangtaoCaptchaStore) {
    if (item.expiresAt < zhangtaoNow) zhangtaoCaptchaStore.delete(id);
  }

  let zhangtaoText = '';
  for (let i = 0; i < 4; i++) {
    zhangtaoText += ZHANGTAO_CAPTCHA_CHARS[zhangtaoRandomInt(0, ZHANGTAO_CAPTCHA_CHARS.length - 1)];
  }
  const zhangtaoId = crypto.randomBytes(8).toString('hex');
  zhangtaoCaptchaStore.set(zhangtaoId, {
    text: zhangtaoText,
    expiresAt: zhangtaoNow + ZHANGTAO_CAPTCHA_TTL
  });
  console.log('[zhangtao-captcha] 生成验证码：' + zhangtaoText + '（演示日志，便于测试时查看）');
  return { captchaId: zhangtaoId, svg: zhangtaoBuildSvg(zhangtaoText), expiresIn: 300 };
}

/** 校验验证码（大小写不敏感，一次性使用，用完即删） */
function zhangtaoVerifyCaptcha(captchaId, captchaText) {
  if (!captchaId || !captchaText) return false;
  const zhangtaoItem = zhangtaoCaptchaStore.get(captchaId);
  if (!zhangtaoItem) return false;
  zhangtaoCaptchaStore.delete(captchaId);
  if (zhangtaoItem.expiresAt < Date.now()) return false;
  return zhangtaoItem.text.toUpperCase() === String(captchaText).trim().toUpperCase();
}

module.exports = { zhangtaoCreateCaptcha, zhangtaoVerifyCaptcha };
