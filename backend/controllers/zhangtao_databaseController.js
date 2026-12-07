/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：数据库连接测试控制器
 *       POST /api/database/test 用页面输入的用户名/密码尝试连接 MySQL
 */
'use strict';

const mysql = require('mysql2/promise');

/** POST /api/database/test */
async function zhangtaoHandleDatabaseTest(req, res) {
  const zhangtaoUsername = String((req.body && req.body.username) || '').trim();
  const zhangtaoPassword = String((req.body && req.body.password) || '').trim();
  const zhangtaoHost = String((req.body && req.body.host) || process.env.DB_HOST || 'localhost').trim();
  const zhangtaoPort = Number((req.body && req.body.port) || process.env.DB_PORT || 3306);

  if (!zhangtaoUsername) {
    return res.json({ code: 1, msg: '请输入用户名', data: null });
  }

  console.log('[zhangtao-db-test] 尝试连接 MySQL：' + zhangtaoUsername + '@' + zhangtaoHost + ':' + zhangtaoPort);

  let zhangtaoConn = null;
  try {
    zhangtaoConn = await mysql.createConnection({
      host: zhangtaoHost,
      port: zhangtaoPort,
      user: zhangtaoUsername,
      password: zhangtaoPassword,
      connectTimeout: 5000
    });
    const [zhangtaoRows] = await zhangtaoConn.query('SELECT VERSION() AS zhangtao_version');
    const [zhangtaoDbs] = await zhangtaoConn.query('SHOW DATABASES');
    const zhangtaoDbNames = zhangtaoDbs.map(function (r) { return Object.values(r)[0]; });
    const zhangtaoTargetDb = process.env.DB_NAME || 'zhangtao_project';

    console.log('[zhangtao-db-test] 连接成功，MySQL 版本：' + zhangtaoRows[0].zhangtao_version);
    return res.json({
      code: 0,
      msg: '数据库连接成功',
      data: {
        host: zhangtaoHost,
        port: zhangtaoPort,
        username: zhangtaoUsername,
        version: zhangtaoRows[0].zhangtao_version,
        targetDb: zhangtaoTargetDb,
        dbExists: zhangtaoDbNames.indexOf(zhangtaoTargetDb) !== -1
      }
    });
  } catch (e) {
    console.error('[zhangtao-db-test] 连接失败：', e.message);
    return res.json({
      code: 1,
      msg: '数据库连接失败：' + e.message,
      data: null
    });
  } finally {
    if (zhangtaoConn) {
      try { await zhangtaoConn.end(); } catch (e) { /* 忽略关闭异常 */ }
    }
  }
}

module.exports = { zhangtaoHandleDatabaseTest };
