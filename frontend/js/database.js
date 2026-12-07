/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：数据库连接测试页逻辑（服务器返回数据输出到浏览器控制台）
 */
(function () {
  'use strict';

  var zhangtaoBtn = document.getElementById('zhangtaoDbTestBtn');
  var zhangtaoHostInput = document.getElementById('zhangtaoDbHost');
  var zhangtaoPortInput = document.getElementById('zhangtaoDbPort');
  var zhangtaoUserInput = document.getElementById('zhangtaoDbUser');
  var zhangtaoPassInput = document.getElementById('zhangtaoDbPassword');
  var zhangtaoMsgOk = document.getElementById('zhangtaoDbMsgOk');
  var zhangtaoMsgErr = document.getElementById('zhangtaoDbMsgErr');

  if (!zhangtaoBtn) return;

  console.log('[zhangtao-db] 数据库连接测试页已加载');

  zhangtaoBtn.addEventListener('click', function () {
    var zhangtaoPayload = {
      host: zhangtaoHostInput.value.trim() || 'localhost',
      port: Number(zhangtaoPortInput.value.trim()) || 3306,
      username: zhangtaoUserInput.value.trim(),
      password: zhangtaoPassInput.value
    };

    zhangtaoMsgOk.classList.remove('zhangtao_msg_show');
    zhangtaoMsgErr.classList.remove('zhangtao_msg_show');

    if (!zhangtaoPayload.username) {
      zhangtaoMsgErr.textContent = '请输入用户名';
      zhangtaoMsgErr.classList.add('zhangtao_msg_show');
      return;
    }

    zhangtaoBtn.disabled = true;
    zhangtaoBtn.textContent = '正在测试…';

    console.log('[zhangtao-db] 请求参数：', { host: zhangtaoPayload.host, port: zhangtaoPayload.port, username: zhangtaoPayload.username });
    console.log('[zhangtao-db] 发起请求 → POST /api/database/test');

    fetch('/api/database/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zhangtaoPayload)
    })
      .then(function (res) {
        console.log('[zhangtao-db] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-db] 服务器返回数据：', result);
        zhangtaoBtn.disabled = false;
        zhangtaoBtn.textContent = '测试连接';

        if (result.code === 0) {
          var d = result.data;
          console.log('[zhangtao-db] 数据来源：直连 MySQL 服务器 ' + zhangtaoPayload.host + ':' + zhangtaoPayload.port + '（返回服务器版本与目标库状态，未读取业务表）');
          zhangtaoMsgOk.textContent =
            '连接成功！MySQL 版本：' + d.version +
            '；目标数据库 ' + d.targetDb + (d.dbExists ? ' 已存在' : ' 不存在（可先执行数据库初始化脚本）');
          zhangtaoMsgOk.classList.add('zhangtao_msg_show');
        } else {
          zhangtaoMsgErr.textContent = result.msg;
          zhangtaoMsgErr.classList.add('zhangtao_msg_show');
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-db] 请求异常：', err);
        zhangtaoBtn.disabled = false;
        zhangtaoBtn.textContent = '测试连接';
        zhangtaoMsgErr.textContent = '网络错误：' + err.message;
        zhangtaoMsgErr.classList.add('zhangtao_msg_show');
      });
  });
})();
