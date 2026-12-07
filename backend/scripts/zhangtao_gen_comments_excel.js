/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：商业评论 Excel 模拟数据生成脚本
 *       - 生成 24 条银河智能音箱 GalaxyHome Pro 的商业评论（好评/中评/差评混合）
 *       - 内容全部互不重复（含去重校验）
 *       - 输出到项目根目录：zhangtao_comments_demo.xlsx
 * 用法：node backend/scripts/zhangtao_gen_comments_excel.js
 */
'use strict';

const path = require('path');
const XLSX = require('xlsx');

const zhangtaoReviews = [
  '音质超出预期，低音下潜有力，人声清晰，比之前两千多的蓝牙音箱强不少，杜比全景声看电影沉浸感拉满。',
  '买来放在卧室当闹钟用，每天早上语音播报天气和日程很贴心，就是唤醒偶尔要喊两遍。',
  '外观设计很有质感，织物网罩和金属底座的搭配高级，摆在客厅很上档次，朋友来家里都问是什么牌子。',
  '物流很快，前一天晚上下单第二天上午就到了，包装严实，双层纸箱加泡沫保护，完全不用担心磕碰。',
  '连续对话功能真的聪明，问完天气接着问明天适合穿什么，它能结合上下文回答，不用重复喊唤醒词。',
  '智能家居联动很方便，家里的小米台灯、空调、扫地机都接上了，语音就能控制全屋设备。',
  '用了一个月整体满意，就是触控屏在阳光下反光比较明显，室内用没问题，音质对得起这个价格。',
  '语音识别对小孩的声音不太友好，我家孩子问它问题经常识别错误，希望后续升级能优化儿童声纹。',
  '客服态度很好，我不懂怎么连 AirPlay，客服视频指导我十分钟搞定，还送了三个月音乐会员。',
  '电池续航比官方标称的短一些，中等音量实测八小时左右，好在支持边充边用，客厅固定使用影响不大。',
  '做工精致，缝隙均匀，按键手感扎实，看得出是用心做的产品，比某些大牌代工产品还细致。',
  'App 里场景模式很丰富，起床模式自动播新闻开灯，睡眠模式定时关闭，用起来挺省心。',
  '总体还行，对得起首发优惠价，但如果恢复原价 1999 元的话，性价比就比较一般了。',
  '等了三天才发货，说好的次日达没有兑现，客服只回了一句抱歉，购物体验大打折扣。',
  '用了两周出现一次死机，长按重启后恢复正常，联系客服说等固件更新，希望尽快修复。',
  '音质不错但体积比想象中大一圈，桌面放不下只能挂墙，建议官方出一个紧凑版。',
  '太让我失望了，新机器开机就有电流声，联系售后让我寄修，来回折腾一周，新机器就要修。',
  '价格跳水太快，我刚买完两周就降价两百，申请价保还各种推诿，老用户不是用户吗？',
  '语音助手经常听错指令，我说播放新闻它给我放相声，连续两次都要重新说，体验很差。',
  '蓝牙连接不稳定，手机放隔壁房间就断断续续，同样的位置别的音箱都没问题，怀疑是这台机器的问题。',
  '整体体验不错，偶尔有小问题但不影响使用，家里老人也很快学会了语音控制，全家都喜欢。',
  '触控屏响应有些迟钝，滑动翻页偶尔卡顿，不过作为音箱来说屏幕只是辅助，可以接受。',
  '音质和智能功能都满意，就是机身有点重，从客厅搬到卧室不太方便，建议加个提手。',
  '售后响应速度可以，提交工单十分钟内就回电了，远程诊断后给我换了新机，服务态度值得肯定。'
];

// 评论时间（按顺序分配，模拟真实时间线）
const zhangtaoTimes = [
  '2026-11-15 09:23:00', '2026-11-15 10:02:00', '2026-11-14 21:45:00', '2026-11-14 16:30:00',
  '2026-11-14 11:18:00', '2026-11-13 20:51:00', '2026-11-13 15:07:00', '2026-11-13 09:40:00',
  '2026-11-12 19:26:00', '2026-11-12 14:33:00', '2026-11-12 10:11:00', '2026-11-11 22:05:00',
  '2026-11-11 17:48:00', '2026-11-11 12:20:00', '2026-11-10 20:36:00', '2026-11-10 15:52:00',
  '2026-11-10 10:44:00', '2026-11-09 21:13:00', '2026-11-09 16:27:00', '2026-11-09 11:35:00',
  '2026-11-08 19:58:00', '2026-11-08 14:09:00', '2026-11-08 09:31:00', '2026-11-07 18:24:00'
];

function zhangtaoGenerate() {
  // 去重校验：确保模拟数据无重复内容
  const zhangtaoSet = new Set(zhangtaoReviews);
  if (zhangtaoSet.size !== zhangtaoReviews.length) {
    throw new Error('模拟数据存在重复评论，已终止生成');
  }

  const zhangtaoRows = zhangtaoReviews.map(function (text, i) {
    return {
      '序号': i + 1,
      '商品名称': '银河 GalaxyHome Pro 智能音箱',
      '评论内容': text,
      '评论时间': zhangtaoTimes[i] || ''
    };
  });

  const zhangtaoSheet = XLSX.utils.json_to_sheet(zhangtaoRows);
  zhangtaoSheet['!cols'] = [{ wch: 6 }, { wch: 26 }, { wch: 60 }, { wch: 20 }];

  const zhangtaoBook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(zhangtaoBook, zhangtaoSheet, '商业评论');

  const zhangtaoOutPath = path.join(__dirname, '..', '..', 'zhangtao_comments_demo.xlsx');
  XLSX.writeFile(zhangtaoBook, zhangtaoOutPath);

  // 回读校验
  const zhangtaoReadBack = XLSX.readFile(zhangtaoOutPath);
  const zhangtaoReadRows = XLSX.utils.sheet_to_json(zhangtaoReadBack.Sheets[zhangtaoReadBack.SheetNames[0]], { defval: '' });
  const zhangtaoContents = zhangtaoReadRows.map(function (r) { return String(r['评论内容'] || '').trim(); });
  const zhangtaoReadSet = new Set(zhangtaoContents);

  console.log('[zhangtao-excel] 已生成：' + zhangtaoOutPath);
  console.log('[zhangtao-excel] 评论条数：' + zhangtaoReadRows.length + '，唯一内容数：' + zhangtaoReadSet.size +
    '，重复检查：' + (zhangtaoReadSet.size === zhangtaoReadRows.length ? '通过（无重复）' : '存在重复！'));
}

zhangtaoGenerate();
