/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：注册页逻辑（表单校验 + 图形验证码 + 密码加盐哈希存储）
 *       - 请求参数、服务器返回数据与数据来源全部输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoUserInput = document.getElementById('zhangtaoRegUser');
  var zhangtaoNickInput = document.getElementById('zhangtaoRegNick');
  var zhangtaoPassInput = document.getElementById('zhangtaoRegPass');
  var zhangtaoPass2Input = document.getElementById('zhangtaoRegPass2');
  var zhangtaoCaptchaInput = document.getElementById('zhangtaoRegCaptcha');
  var zhangtaoCaptchaBox = document.getElementById('zhangtaoRegCaptchaBox');
  var zhangtaoRegBtn = document.getElementById('zhangtaoRegBtn');
  var zhangtaoMsgOk = document.getElementById('zhangtaoRegMsgOk');
  var zhangtaoMsgErr = document.getElementById('zhangtaoRegMsgErr');
  var zhangtaoUserErr = document.getElementById('zhangtaoRegUserErr');
  var zhangtaoNickErr = document.getElementById('zhangtaoRegNickErr');
  var zhangtaoPassErr = document.getElementById('zhangtaoRegPassErr');
  var zhangtaoPass2Err = document.getElementById('zhangtaoRegPass2Err');
  var zhangtaoCaptchaErr = document.getElementById('zhangtaoRegCaptchaErr');

  if (!zhangtaoRegBtn) return;

  var zhangtaoCaptchaId = '';

  console.log('[zhangtao-auth-register] 注册页已加载');
  console.log('[zhangtao-auth-register] 数据来源说明：注册信息写入 MySQL 表 zhangtao_users（密码 scrypt 加盐哈希，不存明文）；验证码由服务端内存生成（5 分钟有效）');

  function zhangtaoShowErr(el, text) {
    el.textContent = text;
    el.classList.add('zhangtao_field_err_show');
  }

  function zhangtaoHideErr(el) {
    el.textContent = '';
    el.classList.remove('zhangtao_field_err_show');
  }

  /** 获取并渲染图形验证码 */
  function zhangtaoRefreshCaptcha() {
    console.log('[zhangtao-auth-register] 发起请求 → GET /api/auth/captcha');
    fetch('/api/auth/captcha')
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-auth-register] 验证码返回：', {
          code: result.code,
          captchaId: result.data && result.data.captchaId,
          expiresIn: result.data && result.data.expiresIn
        });
        if (result.code === 0) {
          zhangtaoCaptchaId = result.data.captchaId;
          zhangtaoCaptchaBox.innerHTML = result.data.svg;
        } else {
          console.error('[zhangtao-auth-register] 验证码获取失败：', result.msg);
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-register] 验证码请求异常：', err);
      });
  }

  /** 客户端表单校验 */
  function zhangtaoValidate() {
    var ok = true;
    var u = zhangtaoUserInput.value.trim();
    var n = zhangtaoNickInput.value.trim();
    var p = zhangtaoPassInput.value;
    var p2 = zhangtaoPass2Input.value;
    var c = zhangtaoCaptchaInput.value.trim();

    if (!u) { zhangtaoShowErr(zhangtaoUserErr, '请输入用户名'); ok = false; }
    else if (!/^[a-zA-Z0-9_]{3,20}$/.test(u)) { zhangtaoShowErr(zhangtaoUserErr, '用户名为 3-20 位字母、数字或下划线'); ok = false; }
    else { zhangtaoHideErr(zhangtaoUserErr); }

    if (n.length > 20) { zhangtaoShowErr(zhangtaoNickErr, '昵称最多 20 个字符'); ok = false; }
    else { zhangtaoHideErr(zhangtaoNickErr); }

    if (!p) { zhangtaoShowErr(zhangtaoPassErr, '请输入密码'); ok = false; }
    else if (p.length < 6 || p.length > 32) { zhangtaoShowErr(zhangtaoPassErr, '密码长度需为 6-32 位'); ok = false; }
    else { zhangtaoHideErr(zhangtaoPassErr); }

    if (!p2) { zhangtaoShowErr(zhangtaoPass2Err, '请再次输入密码'); ok = false; }
    else if (p !== p2) { zhangtaoShowErr(zhangtaoPass2Err, '两次输入的密码不一致'); ok = false; }
    else { zhangtaoHideErr(zhangtaoPass2Err); }

    if (!c) { zhangtaoShowErr(zhangtaoCaptchaErr, '请输入验证码'); ok = false; }
    else if (c.length !== 4) { zhangtaoShowErr(zhangtaoCaptchaErr, '验证码为 4 位字符'); ok = false; }
    else { zhangtaoHideErr(zhangtaoCaptchaErr); }

    return ok;
  }

  // 点击验证码刷新
  zhangtaoCaptchaBox.addEventListener('click', zhangtaoRefreshCaptcha);

  // 提交注册
  zhangtaoRegBtn.addEventListener('click', function () {
    if (!zhangtaoValidate()) return;

    var zhangtaoPayload = {
      username: zhangtaoUserInput.value.trim(),
      nickname: zhangtaoNickInput.value.trim(),
      password: zhangtaoPassInput.value,
      captchaId: zhangtaoCaptchaId,
      captchaText: zhangtaoCaptchaInput.value.trim()
    };

    console.log('[zhangtao-auth-register] 请求参数：', {
      username: zhangtaoPayload.username,
      nickname: zhangtaoPayload.nickname || '(空)',
      password: '******（不输出明文）',
      captchaId: zhangtaoPayload.captchaId,
      captchaText: zhangtaoPayload.captchaText
    });
    console.log('[zhangtao-auth-register] 发起请求 → POST /api/auth/register');

    zhangtaoMsgOk.classList.remove('zhangtao_msg_show');
    zhangtaoMsgErr.classList.remove('zhangtao_msg_show');
    zhangtaoRegBtn.disabled = true;
    zhangtaoRegBtn.textContent = '正在注册…';

    fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zhangtaoPayload)
    })
      .then(function (res) {
        console.log('[zhangtao-auth-register] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-auth-register] 服务器返回数据：', result);
        zhangtaoRegBtn.disabled = false;
        zhangtaoRegBtn.textContent = '注 册';

        if (result.code === 0) {
          console.log('[zhangtao-auth-register] 注册成功，数据来源：MySQL 表 zhangtao_users（密码已加盐哈希存储）');
          zhangtaoMsgOk.textContent = '注册成功！账号 ' + result.data.username + ' 已创建，即将跳转到登录页…';
          zhangtaoMsgOk.classList.add('zhangtao_msg_show');
          setTimeout(function () {
            window.location.href = 'login.html';
          }, 1500);
        } else {
          console.error('[zhangtao-auth-register] 注册失败：', result.msg);
          zhangtaoMsgErr.textContent = result.msg;
          zhangtaoMsgErr.classList.add('zhangtao_msg_show');
          zhangtaoCaptchaInput.value = '';
          zhangtaoRefreshCaptcha();
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-register] 请求异常：', err);
        zhangtaoRegBtn.disabled = false;
        zhangtaoRegBtn.textContent = '注 册';
        zhangtaoMsgErr.textContent = '网络错误：' + err.message;
        zhangtaoMsgErr.classList.add('zhangtao_msg_show');
      });
  });

  // 回车快捷注册
  zhangtaoCaptchaInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') zhangtaoRegBtn.click();
  });

  zhangtaoRefreshCaptcha();
})();
