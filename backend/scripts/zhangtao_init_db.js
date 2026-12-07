/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：数据库初始化脚本（幂等，可重复执行）
 *       建库 + 建表 + 插入真实业务意义测试数据（每表不少于 8 条）
 *       完整 SQL 同时记录于 backend/zhangtao_database.md
 * 用法：node backend/scripts/zhangtao_init_db.js
 */
'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'zhangtao_project';

// ---------- 新闻种子数据（8 条科技新闻） ----------
const zhangtaoNewsSeed = [
  ['国产大模型 DeepSeek 发布新一代推理模型，数学与代码能力大幅提升',
   'DeepSeek 官方发布新一代推理模型，在数学竞赛与代码生成基准测试中刷新纪录，推理成本较上一代下降约四成，已向开发者开放 API 调用。',
   '人工智能', 'DeepSeek 官方', '2026-11-14 10:00:00', 12843],
  ['我国首条 2nm 级芯片试验线完成流片，国产半导体产业链再进一步',
   '某晶圆厂宣布首条 2nm 级试验线完成流片验证，良率超预期，标志着国产先进制程研发进入新阶段，预计两年内实现小规模量产。',
   '半导体', '科技日报', '2026-11-12 09:30:00', 9651],
  ['人形机器人量产元年：多家厂商宣布千台级交付计划',
   '随着核心零部件成本下降，多家人形机器人厂商公布千台级量产交付计划，主要面向工业巡检、仓储搬运与服务接待场景。',
   '机器人', '新华科技', '2026-11-10 14:20:00', 7312],
  ['嫦娥八号完成月球科研站选址勘测，多项载荷数据传回',
   '嫦娥八号探测器完成月球南极区域科研站候选选址的高精度勘测，水冰探测载荷传回关键数据，为2030年前后建成月球科研站基本型奠定基础。',
   '航天', '央视新闻', '2026-11-08 20:15:00', 15230],
  ['量子计算云平台开放公测，量子比特规模突破 500',
   '国内首个 500 量子比特超导量子计算云平台开放公测，提供在线编程与算法库，金融、制药、物流等行业用户可申请试用。',
   '量子计算', '中国科学报', '2026-11-06 11:00:00', 5487],
  ['6G 原型样机亮相全球通信大会，峰值速率达 1Tbps',
   '在最新一届全球通信大会上，国内团队展示的 6G 原型样机实现 1Tbps 峰值速率与亚毫秒级时延，太赫兹通信与智能超表面技术成为亮点。',
   '通信', '通信世界', '2026-11-04 16:45:00', 8920],
  ['新能源电池技术突破：固态电池量产装车时间表公布',
   '多家电池企业公布固态电池量产装车时间表，能量密度突破 500Wh/kg，续航里程有望突破 1000 公里，安全性显著提升。',
   '新能源', '第一电动', '2026-11-02 08:50:00', 11076],
  ['开源社区推动国产操作系统装机量破亿，生态加速成熟',
   '国产操作系统在开源社区推动下累计装机量突破一亿套，办公、教育、工业控制等领域的软件生态适配数量翻倍增长。',
   '软件', '开源中国', '2026-10-30 13:10:00', 6345]
];

// ---------- 评论批次种子数据（8 个批次，模拟历史分析记录） ----------
const zhangtaoBatchSeed = [
  ['rv_seed_20261101_01', '华为MateBook评测.xlsx', 2, 1, 0, 1, 1, '2026-11-01 10:12:00'],
  ['rv_seed_20261102_02', '小米手环用户反馈.xlsx', 2, 1, 1, 0, 1, '2026-11-02 11:30:00'],
  ['rv_seed_20261103_03', '瑞幸咖啡门店评论.xlsx', 2, 1, 0, 1, 1, '2026-11-03 09:05:00'],
  ['rv_seed_20261104_04', '京东物流服务评价.xlsx', 2, 1, 1, 0, 1, '2026-11-04 15:40:00'],
  ['rv_seed_20261105_05', '海底捞门店体验.xlsx', 2, 1, 0, 1, 1, '2026-11-05 12:25:00'],
  ['rv_seed_20261106_06', 'AirPods Pro 使用感受.xlsx', 2, 1, 1, 0, 1, '2026-11-06 17:55:00'],
  ['rv_seed_20261107_07', '美的空调售后评论.xlsx', 2, 0, 1, 1, 0, '2026-11-07 10:08:00'],
  ['rv_seed_20261108_08', '比亚迪汉车主口碑.xlsx', 2, 1, 1, 0, 1, '2026-11-08 14:36:00']
];

// ---------- 评论明细种子数据（16 条，与 Excel 模拟数据内容不重复） ----------
const zhangtaoReviewSeed = [
  ['rv_seed_20261101_01', 'MateBook X Pro 屏幕素质顶级，3.1K 触控屏看文档和修图都很舒服，机身也很轻，通勤背着毫无压力。', 'positive', 0.95, '屏幕,便携性', '屏幕与便携性出色，整体满意。', 1],
  ['rv_seed_20261101_01', '键盘手感偏软，接口只有两个 C 口，扩展坞必须随身带，性价比一般。', 'negative', 0.88, '键盘,接口', '接口少、键盘手感一般。', 0],
  ['rv_seed_20261102_02', '小米手环 9 续航真的强，一周只充一次电，睡眠监测数据很准，性价比之王。', 'positive', 0.93, '续航,睡眠监测', '续航与监测表现优秀。', 1],
  ['rv_seed_20261102_02', '表盘选择挺多，但第三方应用太少，消息提醒偶尔延迟，整体够用。', 'neutral', 0.82, '表盘,提醒', '功能够用但有延迟问题。', 0],
  ['rv_seed_20261103_03', '生椰拿铁永远的神，出餐速度快，小程序下单到店即取，店员态度也好。', 'positive', 0.94, '口味,出餐速度,服务', '口味稳定出餐快。', 1],
  ['rv_seed_20261103_03', '门店排队人太多，下午高峰期等了二十分钟，新品桂花拿铁太甜了，不推荐。', 'negative', 0.87, '排队,口味', '高峰期排队久，新品偏甜。', 0],
  ['rv_seed_20261104_04', '京东自营物流依然稳，次日达没失手过，快递员电话沟通及时，包装完好。', 'positive', 0.96, '物流速度,服务', '次日达稳定，服务到位。', 1],
  ['rv_seed_20261104_04', '大件配送预约时间不太灵活，改期只能电话客服，App 上操作不方便。', 'neutral', 0.80, '配送预约', '配送改期流程繁琐。', 0],
  ['rv_seed_20261105_05', '海底捞服务没得说，等位有小吃有美甲，服务员看到带孩子马上送来儿童餐具，体验满分。', 'positive', 0.97, '服务,环境', '服务细节到位，体验满分。', 1],
  ['rv_seed_20261105_05', '菜品价格又涨了，人均一百五吃不太饱，锅底味道不如以前浓郁。', 'negative', 0.85, '价格,口味', '价格上涨口味下降。', 0],
  ['rv_seed_20261106_06', 'AirPods Pro 降噪依旧第一梯队，通透模式自然，与 iPhone 无缝切换，戴着跑步也稳。', 'positive', 0.95, '降噪,连接,佩戴', '降噪与生态体验出色。', 1],
  ['rv_seed_20261106_06', '续航比上代有提升，但充电盒容易划花，无线充电发热明显，其他还行。', 'neutral', 0.78, '续航,充电', '续航提升但充电发热。', 0],
  ['rv_seed_20261107_07', '安装师傅准时上门，收费透明，外机噪音比预期大一点，制冷效果符合预期。', 'neutral', 0.75, '安装,噪音,制冷', '整体合格，噪音略大。', 0],
  ['rv_seed_20261107_07', '用了两年外机主板坏了，售后上门要先收 80 元检测费，维修报价接近半台新机，体验很差。', 'negative', 0.90, '售后,维修费用', '售后维修费用高，体验差。', 1],
  ['rv_seed_20261108_08', '比亚迪汉 EV 空间大、加速快，车机流畅，家充一公里不到一毛钱，真香。', 'positive', 0.94, '空间,动力,用车成本', '空间动力与成本优势明显。', 1],
  ['rv_seed_20261108_08', '高速智驾领航变道偏保守，冬季续航缩水约三成，整体可以接受。', 'neutral', 0.81, '智驾,续航', '智驾保守冬季续航缩水。', 0]
];

// ---------- 识图记录种子数据（8 条） ----------
const zhangtaoVisionSeed = [
  ['城市夜景照片.jpg', '图片类型：照片。主要内容：傍晚的城市天际线，高楼林立、灯光璀璨，前景是一条穿城而过的河流，河面倒映着霓虹灯光。颜色与风格：主色调为深蓝与暖黄，冷暖对比明显。一句话总结：一张展现现代化都市夜景风光的摄影作品。'],
  ['产品发布会海报.png', '图片类型：海报。主要内容：海报中央是一部智能手机，周围环绕"新一代旗舰，震撼发布"的宣传语，底部标注发布会时间与地点。文字内容：新一代旗舰，震撼发布；11 月 20 日 14:00 线上直播。颜色与风格：以黑金配色为主，科技感强。一句话总结：手机新品发布会的宣传海报。'],
  ['课堂笔记截图.png', '图片类型：截图。主要内容：一份手写课堂笔记的照片，记录了高等数学中"泰勒展开"的定义与三个例题的解题步骤。文字内容：泰勒展开式 f(x)=f(a)+f\'(a)(x-a)+...。颜色与风格：白纸黑字，红色笔标注重点。一句话总结：高等数学泰勒展开的课堂笔记。'],
  ['校园风景照.jpg', '图片类型：照片。主要内容：大学校园一角，绿树成荫的道路旁是红砖教学楼，几位学生背着书包经过，远处可见图书馆的钟楼。颜色与风格：以绿色和红棕色为主，画面明亮自然。一句话总结：宁静优美的大学校园风景。'],
  ['数据图表.png', '图片类型：图表。主要内容：一张柱状图，展示某电商平台 2026 年 1-6 月的月度销售额变化，销售额从 1 月的 3200 万元逐月增长至 6 月的 5600 万元。文字内容：横轴为月份，纵轴为销售额（万元）。颜色与风格：蓝色柱体配浅灰背景，简洁清晰。一句话总结：展示上半年销售额逐月上升趋势的柱状图。'],
  ['美食照片.jpg', '图片类型：照片。主要内容：一碗热气腾腾的牛肉拉面，配有青菜与半个卤蛋，餐桌上还摆着一碟小菜和一双筷子，背景是木质餐桌。颜色与风格：暖色调，食物色泽诱人。一句话总结：一碗令人食欲大开的牛肉拉面。'],
  ['软件界面截图.png', '图片类型：截图。主要内容：某音乐 App 的播放界面，正在播放歌曲《晴天》，界面显示专辑封面、歌词与进度条，底部有播放控制按钮。文字内容：晴天 - 周杰伦；歌词片段。颜色与风格：深色主题界面，封面色彩丰富。一句话总结：音乐播放器 App 的播放界面截图。'],
  ['宠物照片.jpg', '图片类型：照片。主要内容：一只橘色的猫趴在窗台上晒太阳，眯着眼睛，旁边放着一盆绿植，阳光透过窗户洒在地板上。颜色与风格：暖黄色调，画面温馨。一句话总结：一只慵懒晒太阳的橘猫。']
];

// ---------- 语音转写记录种子数据（8 条） ----------
const zhangtaoSpeechSeed = [
  ['录音_20261101_会议纪要.wav', '今天开会主要讨论了三件事，第一是下个月的产品发布会时间定在二十号，第二是预算需要再压缩百分之十，第三是市场部要在一周内提交新的推广方案。'],
  ['录音_20261102_课堂笔记.wav', '老师刚才讲的重点是数据库的三大范式，第一范式要求每个字段不可再分，第二范式要求非主属性完全依赖于主键，第三范式要求消除传递依赖。'],
  ['录音_20261103_购物清单.wav', '明天去超市要买的东西有，牛奶两盒，鸡蛋一打，卫生纸一提，还有洗衣液和牙膏，对了差点忘了还要买点水果，苹果和香蕉。'],
  ['录音_20261104_电话留言.wav', '您好，我是快递员，您的包裹已经到了，放在小区门口的快递柜三号柜，取件码发到您手机上了，请及时取件，谢谢。'],
  ['录音_20261105_学习计划.wav', '下周的学习计划是这样的，周一和周三晚上复习英语，周二晚上做数学题，周四晚上整理专业课笔记，周末留出半天时间做大作业。'],
  ['录音_20261106_备忘录.wav', '记得周五之前把实验报告交给老师，报告要包含实验目的、实验步骤、结果分析和总结四部分，另外别忘了在系统里提交电子版。'],
  ['录音_20261107_采访片段.wav', '我觉得这款产品最大的优点是续航时间长，充一次电能用一周，而且重量很轻，戴在手上几乎没有感觉，唯一不足是表带选择有点少。'],
  ['录音_20261108_行程安排.wav', '周六早上八点从学校出发，坐地铁二号线到火车站，十点的高铁去北京，下午三点参加面试，晚上六点和同学吃饭，周日中午返程。']
];

// ---------- 用户种子数据（8 个账号，测试密码均为 123456，scrypt 加盐哈希存储） ----------
// 每行：[用户名, 昵称, 角色, 盐(hex), 密码哈希(hex)]
const zhangtaoUserSeed = [
  ['admin', '管理员', 'admin',
    'bebcf7c82b390fd699f692b353250d05',
    '8401f80265aa76bb2cd305b41de2e3f5241656145108390dc57ad8492655939fe82cd2322709c0a5cec1a9c377119dc7e6616ceeacaf8eae8e1429e0460a54bc'],
  ['zhangtao', '张涛', 'user',
    '9a3e7a34f2d842bf863c6b9887375476',
    'dfc25bb9d83670bead78ab8a4f3c051bfd0f6740244eccd464fafc19ac6ac7ecbc5705cd2b3d2fb7ac5014e8fc316bba5dc06aa2dd5cf4c29f92b3c015bc2047'],
  ['lihua', '李华', 'user',
    '7d661713649e44f488eedaf7e4d315d4',
    'c099d3ea73e69d03cf1b42e1cb06fbd4e52d92780e23721de7b9c6ddf8df7450ce2046d5d169560e0504b3659c65ffdf3f822b60661d7555a31f413266397ed7'],
  ['wangfang', '王芳', 'user',
    '72c723ddd2fe117009015dfa14d5a258',
    'd7f3f30a6d0db281faadaa67e16da2221f6ff5d1f97d904972f063730534d8cb4de09cd82929a6d3454b22fdff12be20c4f4514467b57dccba2b2e6a62b70440'],
  ['techstore', '数码之家旗舰店', 'merchant',
    '8cd19f17ebe1bbfa744bed6a6f6d5f7e',
    '369826cbba14ee7b4bb01a014727244316e01a35b8bd680aff2850b3ecccfe14f2f8e440a0109dc1b6fa9d3f17d534afdc0b243f6d1743aece1472c1718e305e'],
  ['coffeeking', '咖啡老王', 'merchant',
    'd9abe4e704dd3d00fcd8f249b79af51b',
    'd625ef504bca45f47f25e6f6b40fc57703364fc7e184b7ca108fd856981ce56329bb76c2b813d06c09497760cd5a8b050ef91ed605c524320d5897d4430086f5'],
  ['fashionmall', '时尚商城', 'merchant',
    '4f0af923eb8c88b7c3174763f6261e3a',
    '93940ce7182d5cf41971e8a74a1d1c3b47ed2cf11128cf9b3e8b2b51f26b374897791ed772900d47d9bdb757ea0a40935f1487068dc389b2c5043ee37c246caf'],
  ['test001', '测试账号', 'user',
    'd599efd4947289f2c42c2f7bd76cddd5',
    'f4c0bb30c9ee305bde57087605d09bce1c8f2ed9a8ea1ac344786aa5e8af269074d1ef848cef399715f11b414d7291b1e3f1f9b1116ab3be1fdae36799e4287e']
];

async function zhangtaoInitDatabase() {
  // 先不带库名连接，创建数据库
  const zhangtaoConn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  });

  await zhangtaoConn.query(
    'CREATE DATABASE IF NOT EXISTS `' + DB_NAME + '` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
  );
  await zhangtaoConn.query('USE `' + DB_NAME + '`');
  console.log('[zhangtao-db] 数据库就绪：' + DB_NAME);

  // 新闻表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_news (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_title VARCHAR(200) NOT NULL,
      zhangtao_summary TEXT,
      zhangtao_category VARCHAR(50),
      zhangtao_source VARCHAR(100),
      zhangtao_publish_time DATETIME,
      zhangtao_views INT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 评论批次表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_review_batches (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_batch_no VARCHAR(40) NOT NULL UNIQUE,
      zhangtao_file_name VARCHAR(255) NOT NULL,
      zhangtao_total_count INT NOT NULL DEFAULT 0,
      zhangtao_positive_count INT NOT NULL DEFAULT 0,
      zhangtao_neutral_count INT NOT NULL DEFAULT 0,
      zhangtao_negative_count INT NOT NULL DEFAULT 0,
      zhangtao_featured_count INT NOT NULL DEFAULT 0,
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 评论明细表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_reviews (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_batch_no VARCHAR(40) NOT NULL,
      zhangtao_content TEXT NOT NULL,
      zhangtao_sentiment VARCHAR(10) NOT NULL,
      zhangtao_confidence DECIMAL(4,3) DEFAULT NULL,
      zhangtao_aspects VARCHAR(255) DEFAULT NULL,
      zhangtao_summary VARCHAR(500) DEFAULT NULL,
      zhangtao_featured TINYINT NOT NULL DEFAULT 0,
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX zhangtao_idx_batch (zhangtao_batch_no)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log('[zhangtao-db] 数据表就绪：zhangtao_news / zhangtao_review_batches / zhangtao_reviews');

  // 幂等种子：仅当表为空时插入
  const [zhangtaoNewsRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_news');
  if (zhangtaoNewsRows[0].c === 0) {
    for (const row of zhangtaoNewsSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_news (zhangtao_title, zhangtao_summary, zhangtao_category, zhangtao_source, zhangtao_publish_time, zhangtao_views) VALUES (?,?,?,?,?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入新闻种子数据 ' + zhangtaoNewsSeed.length + ' 条');
  } else {
    console.log('[zhangtao-db] 新闻表已有数据，跳过种子插入');
  }

  const [zhangtaoBatchRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_review_batches');
  if (zhangtaoBatchRows[0].c === 0) {
    for (const row of zhangtaoBatchSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_review_batches (zhangtao_batch_no, zhangtao_file_name, zhangtao_total_count, zhangtao_positive_count, zhangtao_neutral_count, zhangtao_negative_count, zhangtao_featured_count, zhangtao_created_at) VALUES (?,?,?,?,?,?,?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入评论批次种子数据 ' + zhangtaoBatchSeed.length + ' 条');
  } else {
    console.log('[zhangtao-db] 评论批次表已有数据，跳过种子插入');
  }

  const [zhangtaoReviewRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_reviews');
  if (zhangtaoReviewRows[0].c === 0) {
    for (const row of zhangtaoReviewSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_reviews (zhangtao_batch_no, zhangtao_content, zhangtao_sentiment, zhangtao_confidence, zhangtao_aspects, zhangtao_summary, zhangtao_featured) VALUES (?,?,?,?,?,?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入评论明细种子数据 ' + zhangtaoReviewSeed.length + ' 条');
  } else {
    console.log('[zhangtao-db] 评论明细表已有数据，跳过种子插入');
  }

  // 识图记录表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_vision_records (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_image_name VARCHAR(255) NOT NULL,
      zhangtao_description TEXT,
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 语音转写记录表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_speech_records (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_audio_name VARCHAR(255) NOT NULL,
      zhangtao_transcript TEXT,
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log('[zhangtao-db] 数据表就绪：zhangtao_vision_records / zhangtao_speech_records');

  const [zhangtaoVisionRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_vision_records');
  if (zhangtaoVisionRows[0].c === 0) {
    for (const row of zhangtaoVisionSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_vision_records (zhangtao_image_name, zhangtao_description) VALUES (?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入识图记录种子数据 ' + zhangtaoVisionSeed.length + ' 条');
  } else {
    console.log('[zhangtao-db] 识图记录表已有数据，跳过种子插入');
  }

  const [zhangtaoSpeechRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_speech_records');
  if (zhangtaoSpeechRows[0].c === 0) {
    for (const row of zhangtaoSpeechSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_speech_records (zhangtao_audio_name, zhangtao_transcript) VALUES (?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入语音转写种子数据 ' + zhangtaoSpeechSeed.length + ' 条');
  } else {
    console.log('[zhangtao-db] 语音转写表已有数据，跳过种子插入');
  }

  // 用户表
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_users (
      zhangtao_id INT AUTO_INCREMENT PRIMARY KEY,
      zhangtao_username VARCHAR(30) NOT NULL UNIQUE,
      zhangtao_password_hash VARCHAR(128) NOT NULL,
      zhangtao_password_salt VARCHAR(64) NOT NULL,
      zhangtao_nickname VARCHAR(30) DEFAULT NULL,
      zhangtao_role VARCHAR(20) NOT NULL DEFAULT 'user',
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      zhangtao_last_login_at DATETIME DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 登录会话表（token 保持登录态）
  await zhangtaoConn.query(`
    CREATE TABLE IF NOT EXISTS zhangtao_login_sessions (
      zhangtao_token VARCHAR(64) PRIMARY KEY,
      zhangtao_user_id INT NOT NULL,
      zhangtao_expires_at DATETIME NOT NULL,
      zhangtao_created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX zhangtao_idx_session_user (zhangtao_user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log('[zhangtao-db] 数据表就绪：zhangtao_users / zhangtao_login_sessions');

  const [zhangtaoUserRows] = await zhangtaoConn.query('SELECT COUNT(*) AS c FROM zhangtao_users');
  if (zhangtaoUserRows[0].c === 0) {
    for (const row of zhangtaoUserSeed) {
      await zhangtaoConn.query(
        'INSERT INTO zhangtao_users (zhangtao_username, zhangtao_nickname, zhangtao_role, zhangtao_password_salt, zhangtao_password_hash) VALUES (?,?,?,?,?)',
        row
      );
    }
    console.log('[zhangtao-db] 插入用户种子数据 ' + zhangtaoUserSeed.length + ' 条（测试密码均为 123456，scrypt 加盐哈希存储）');
  } else {
    console.log('[zhangtao-db] 用户表已有数据，跳过种子插入');
  }

  await zhangtaoConn.end();
  console.log('[zhangtao-db] 初始化完成');
}

zhangtaoInitDatabase().catch(function (e) {
  console.error('[zhangtao-db] 初始化失败：', e.message);
  process.exit(1);
});
