/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：登录页逻辑（表单校验 + 图形验证码 + token 保持登录态）
 *       - 请求参数、服务器返回数据与数据来源全部输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoLoginForm = document.getElementById('zhangtaoLoginForm');
  var zhangtaoUserInput = document.getElementById('zhangtaoLoginUser');
  var zhangtaoPassInput = document.getElementById('zhangtaoLoginPass');
  var zhangtaoCaptchaInput = document.getElementById('zhangtaoLoginCaptcha');
  var zhangtaoCaptchaBox = document.getElementById('zhangtaoCaptchaBox');
  var zhangtaoLoginBtn = document.getElementById('zhangtaoLoginBtn');
  var zhangtaoMsgErr = document.getElementById('zhangtaoLoginMsgErr');
  var zhangtaoUserErr = document.getElementById('zhangtaoLoginUserErr');
  var zhangtaoPassErr = document.getElementById('zhangtaoLoginPassErr');
  var zhangtaoCaptchaErr = document.getElementById('zhangtaoLoginCaptchaErr');
  var zhangtaoLoggedCard = document.getElementById('zhangtaoLoggedCard');
  var zhangtaoLoggedUser = document.getElementById('zhangtaoLoggedUser');
  var zhangtaoLoggedRole = document.getElementById('zhangtaoLoggedRole');
  var zhangtaoLoggedMeta = document.getElementById('zhangtaoLoggedMeta');
  var zhangtaoLogoutBtn = document.getElementById('zhangtaoLogoutBtn');
  var zhangtaoEnterBtn = document.getElementById('zhangtaoEnterBtn');

  if (!zhangtaoLoginForm) return;

  var zhangtaoCaptchaId = '';

  console.log('[zhangtao-auth-login] 登录页已加载');
  console.log('[zhangtao-auth-login] 数据来源说明：登录校验读取 MySQL 表 zhangtao_users（scrypt 加盐哈希比对），');
  console.log('[zhangtao-auth-login]               登录成功后 token 写入 MySQL 表 zhangtao_login_sessions；验证码由服务端内存生成（5 分钟有效）');

  function zhangtaoShowErr(el, text) {
    el.textContent = text;
    el.classList.add('zhangtao_field_err_show');
  }

  function zhangtaoHideErr(el) {
    el.textContent = '';
    el.classList.remove('zhangtao_field_err_show');
  }

  /** 本地生成演示验证码 SVG（静态展示 / 后端未启动时使用） */
  function zhangtaoDemoCaptcha() {
    var zhangtaoChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var zhangtaoCode = '';
    for (var i = 0; i < 4; i++) {
      zhangtaoCode += zhangtaoChars.charAt(Math.floor(Math.random() * zhangtaoChars.length));
    }
    zhangtaoCaptchaId = 'demo-' + Date.now();
    var zhangtaoLines = '';
    for (var j = 0; j < 3; j++) {
      var y1 = 8 + Math.random() * 34;
      var y2 = 8 + Math.random() * 34;
      zhangtaoLines += '<line x1="0" y1="' + y1 + '" x2="120" y2="' + y2 + '" stroke="#94a3b8" stroke-width="1" opacity="0.5"/>';
    }
    var zhangtaoText = '';
    for (var k = 0; k < 4; k++) {
      var x = 12 + k * 26;
      var y = 32 + Math.random() * 6;
      var rot = Math.floor(Math.random() * 30 - 15);
      var color = ['#4f46e5', '#0891b2', '#c026d3', '#ea580c'][k];
      zhangtaoText += '<text x="' + x + '" y="' + y + '" font-size="22" font-family="Arial" font-weight="bold" fill="' + color + '" transform="rotate(' + rot + ' ' + x + ' ' + y + ')">' + zhangtaoCode.charAt(k) + '</text>';
    }
    zhangtaoCaptchaBox.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="46" viewBox="0 0 120 46">' +
      '<rect width="120" height="46" rx="6" fill="#f1f5f9"/>' + zhangtaoLines + zhangtaoText + '</svg>';
    console.log('[zhangtao-auth-login] 演示验证码（静态展示）：' + zhangtaoCode + '（本地后端未启动，无法完成真实登录）');
  }

  /** 获取并渲染图形验证码 */
  function zhangtaoRefreshCaptcha() {
    console.log('[zhangtao-auth-login] 发起请求 → GET /api/auth/captcha');
    fetch('/api/auth/captcha')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-auth-login] 验证码返回：', {
          code: result.code,
          captchaId: result.data && result.data.captchaId,
          expiresIn: result.data && result.data.expiresIn
        });
        if (result.code === 0) {
          zhangtaoCaptchaId = result.data.captchaId;
          zhangtaoCaptchaBox.innerHTML = result.data.svg;
        } else {
          zhangtaoDemoCaptcha();
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-login] 验证码请求异常：', err.message);
        zhangtaoDemoCaptcha();
      });
  }

  /** 客户端表单校验 */
  function zhangtaoValidate() {
    var ok = true;
    var u = zhangtaoUserInput.value.trim();
    var p = zhangtaoPassInput.value;
    var c = zhangtaoCaptchaInput.value.trim();

    if (!u) { zhangtaoShowErr(zhangtaoUserErr, '请输入用户名'); ok = false; }
    else if (!/^[a-zA-Z0-9_]{3,20}$/.test(u)) { zhangtaoShowErr(zhangtaoUserErr, '用户名为 3-20 位字母、数字或下划线'); ok = false; }
    else { zhangtaoHideErr(zhangtaoUserErr); }

    if (!p) { zhangtaoShowErr(zhangtaoPassErr, '请输入密码'); ok = false; }
    else { zhangtaoHideErr(zhangtaoPassErr); }

    if (!c) { zhangtaoShowErr(zhangtaoCaptchaErr, '请输入验证码'); ok = false; }
    else if (c.length !== 4) { zhangtaoShowErr(zhangtaoCaptchaErr, '验证码为 4 位字符'); ok = false; }
    else { zhangtaoHideErr(zhangtaoCaptchaErr); }

    return ok;
  }

  /** 按角色返回落地页：user→首页，merchant→商家中心，admin→管理后台 */
  function zhangtaoGetRolePage(role) {
    if (role === 'admin') return 'admin.html';
    if (role === 'merchant') return 'merchant.html';
    return 'index.html';
  }

  /** 多角色跳转：登录成功后按角色进入对应页面 */
  function zhangtaoRedirectByRole(role) {
    var page = zhangtaoGetRolePage(role);
    console.log('[zhangtao-auth-login] 多角色跳转：role=' + role + ' → ' + page);
    window.location.href = page;
  }

  /** 登录成功：显示已登录卡片 */
  function zhangtaoShowLogged(user) {
    zhangtaoLoginForm.style.display = 'none';
    zhangtaoLoggedUser.textContent = user.nickname || user.username;
    zhangtaoLoggedRole.textContent = user.role === 'admin' ? '管理员' : (user.role === 'merchant' ? '商家' : '普通用户');
    zhangtaoLoggedRole.setAttribute('data-role', user.role);
    zhangtaoLoggedMeta.textContent = user.lastLoginAt || '-';
    zhangtaoLoggedCard.style.display = 'block';
  }

  function zhangtaoHideLogged() {
    zhangtaoLoggedCard.style.display = 'none';
    zhangtaoLoginForm.style.display = 'block';
  }

  /** 页面加载时检查本地 token 是否仍有效（登录态保持） */
  function zhangtaoCheckLogin() {
    var token = localStorage.getItem('zhangtao_token');
    if (!token) return;
    console.log('[zhangtao-auth-login] 检测到本地 token，发起请求 → GET /api/auth/me');
    fetch('/api/auth/me', {
      headers: { 'Authorization': 'Bearer ' + token }
    })
      .then(function (res) {
        console.log('[zhangtao-auth-login] me 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-auth-login] me 服务器返回数据：', result);
        if (result.code === 0) {
          console.log('[zhangtao-auth-login] 数据来源：MySQL 表 zhangtao_login_sessions + zhangtao_users（会话有效，登录态保持）');
          zhangtaoShowLogged(result.data.user);
        } else {
          console.warn('[zhangtao-auth-login] 本地 token 已失效，清除');
          localStorage.removeItem('zhangtao_token');
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-login] me 请求异常：', err);
      });
  }

  // 点击验证码刷新
  zhangtaoCaptchaBox.addEventListener('click', zhangtaoRefreshCaptcha);

  // 提交登录
  zhangtaoLoginBtn.addEventListener('click', function () {
    if (!zhangtaoValidate()) return;

    var zhangtaoPayload = {
      username: zhangtaoUserInput.value.trim(),
      password: zhangtaoPassInput.value,
      captchaId: zhangtaoCaptchaId,
      captchaText: zhangtaoCaptchaInput.value.trim()
    };

    console.log('[zhangtao-auth-login] 请求参数：', {
      username: zhangtaoPayload.username,
      password: '******（不输出明文）',
      captchaId: zhangtaoPayload.captchaId,
      captchaText: zhangtaoPayload.captchaText
    });
    console.log('[zhangtao-auth-login] 发起请求 → POST /api/auth/login');

    zhangtaoMsgErr.classList.remove('zhangtao_msg_show');
    zhangtaoLoginBtn.disabled = true;
    zhangtaoLoginBtn.textContent = '正在登录…';

    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zhangtaoPayload)
    })
      .then(function (res) {
        console.log('[zhangtao-auth-login] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-auth-login] 服务器返回数据：', result);
        zhangtaoLoginBtn.disabled = false;
        zhangtaoLoginBtn.textContent = '登 录';

        if (result.code === 0) {
          localStorage.setItem('zhangtao_token', result.data.token);
          console.log('[zhangtao-auth-login] 登录成功，token 已保存到 localStorage（有效期 7 天）');
          console.log('[zhangtao-auth-login] 数据来源：MySQL 表 zhangtao_users（校验）+ zhangtao_login_sessions（签发会话）');
          zhangtaoShowLogged(result.data.user);
          zhangtaoCaptchaInput.value = '';
          zhangtaoRefreshCaptcha();
          setTimeout(function () {
            zhangtaoRedirectByRole(result.data.user.role);
          }, 1200);
        } else {
          console.error('[zhangtao-auth-login] 登录失败：', result.msg);
          zhangtaoMsgErr.textContent = result.msg;
          zhangtaoMsgErr.classList.add('zhangtao_msg_show');
          zhangtaoCaptchaInput.value = '';
          zhangtaoRefreshCaptcha();
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-login] 请求异常：', err);
        zhangtaoLoginBtn.disabled = false;
        zhangtaoLoginBtn.textContent = '登 录';
        zhangtaoMsgErr.textContent = '网络错误：' + err.message;
        zhangtaoMsgErr.classList.add('zhangtao_msg_show');
      });
  });

  // 回车快捷登录
  zhangtaoCaptchaInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') zhangtaoLoginBtn.click();
  });

  // 按角色进入对应页面（已登录状态下手动进入）
  zhangtaoEnterBtn.addEventListener('click', function () {
    zhangtaoRedirectByRole(zhangtaoLoggedRole.getAttribute('data-role') || 'user');
  });

  // 退出登录
  zhangtaoLogoutBtn.addEventListener('click', function () {
    var token = localStorage.getItem('zhangtao_token');
    console.log('[zhangtao-auth-login] 发起请求 → POST /api/auth/logout');
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }
    })
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-auth-login] 登出返回：', result);
        console.log('[zhangtao-auth-login] 数据来源：删除 MySQL 表 zhangtao_login_sessions 中的会话记录');
        localStorage.removeItem('zhangtao_token');
        zhangtaoHideLogged();
        zhangtaoCaptchaInput.value = '';
        zhangtaoRefreshCaptcha();
      })
      .catch(function (err) {
        console.error('[zhangtao-auth-login] 登出异常：', err);
      });
  });

  zhangtaoRefreshCaptcha();
  zhangtaoCheckLogin();
})();
