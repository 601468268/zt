/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：商家中心逻辑（merchant 角色落地页）
 *       - 校验登录态与角色，调用商家专属接口 /api/auth/merchant/overview
 *       - 普通用户访问该接口返回 403（接口级鉴权演示）
 *       - 请求与响应数据输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoBody = document.getElementById('zhangtaoMerchantBody');
  var zhangtaoErr = document.getElementById('zhangtaoMerchantErr');
  var zhangtaoName = document.getElementById('zhangtaoMerchantName');
  var zhangtaoAccount = document.getElementById('zhangtaoMerchantAccount');
  var zhangtaoCount = document.getElementById('zhangtaoMerchantCount');
  var zhangtaoRegAt = document.getElementById('zhangtaoMerchantRegAt');
  var zhangtaoLastLogin = document.getElementById('zhangtaoMerchantLastLogin');
  var zhangtaoLogout = document.getElementById('zhangtaoMerchantLogout');

  if (!zhangtaoBody) return;

  console.log('[zhangtao-merchant] 商家中心页已加载');
  console.log('[zhangtao-merchant] 数据来源说明：身份校验读 MySQL 表 zhangtao_login_sessions + zhangtao_users；');
  console.log('[zhangtao-merchant]               商家统计读 MySQL 表 zhangtao_users（zhangtao_role=merchant）');

  var zhangtaoToken = localStorage.getItem('zhangtao_token');

  function zhangtaoShowErr(text) {
    zhangtaoErr.textContent = text;
    zhangtaoErr.classList.add('zhangtao_msg_show');
  }

  function zhangtaoFormatDate(str) {
    if (!str) return '-';
    var d = new Date(String(str).replace(' ', 'T'));
    if (isNaN(d.getTime())) return str;
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /** 加载商家概览（接口级鉴权：仅 merchant） */
  function zhangtaoLoadOverview() {
    console.log('[zhangtao-merchant] 发起请求 → GET /api/auth/merchant/overview（需要 merchant 角色）');
    fetch('/api/auth/merchant/overview', {
      headers: { 'Authorization': 'Bearer ' + zhangtaoToken }
    })
      .then(function (res) {
        console.log('[zhangtao-merchant] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-merchant] 服务器返回数据：', result);
        if (result.code === 0) {
          console.log('[zhangtao-merchant] 数据来源：MySQL 表 zhangtao_users（商家统计 ' + result.data.merchantCount + ' 家）');
          zhangtaoName.textContent = result.data.shopName;
          zhangtaoAccount.textContent = result.data.username;
          zhangtaoCount.textContent = result.data.merchantCount;
          zhangtaoRegAt.textContent = zhangtaoFormatDate(result.data.registeredAt);
          zhangtaoLastLogin.textContent = zhangtaoFormatDate(result.data.lastLoginAt);
        } else if (result.code === 403) {
          console.warn('[zhangtao-merchant] 权限不足（403）：', result.msg);
          zhangtaoShowErr('权限不足：' + result.msg + '。请使用商家账号登录（测试账号：techstore / coffeeking / fashionmall，密码 123456）');
        } else {
          zhangtaoShowErr(result.msg || '加载失败');
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-merchant] 请求异常：', err);
        zhangtaoShowErr('网络错误：' + err.message);
      });
  }

  /** 校验登录态与角色 */
  function zhangtaoInit() {
    if (!zhangtaoToken) {
      console.warn('[zhangtao-merchant] 未登录，跳转到登录页');
      zhangtaoShowErr('请先登录商家账号（测试账号：techstore，密码 123456），即将跳转登录页…');
      setTimeout(function () { window.location.href = 'login.html'; }, 1500);
      return;
    }
    fetch('/api/auth/me', {
      headers: { 'Authorization': 'Bearer ' + zhangtaoToken }
    })
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-merchant] me 返回：', result);
        if (result.code !== 0) {
          localStorage.removeItem('zhangtao_token');
          zhangtaoShowErr('登录已失效，即将跳转登录页…');
          setTimeout(function () { window.location.href = 'login.html'; }, 1500);
          return;
        }
        console.log('[zhangtao-merchant] 当前用户：', result.data.user.username, '角色：', result.data.user.role);
        if (result.data.user.role !== 'merchant') {
          zhangtaoShowErr('当前账号为 ' + result.data.user.role + ' 角色，本页为商家专属页面。商家概览接口将对您返回 403（接口级鉴权演示）。请用商家账号登录（techstore，密码 123456）。');
        }
        zhangtaoLoadOverview();
      })
      .catch(function (err) {
        console.error('[zhangtao-merchant] me 请求异常：', err);
      });
  }

  // 退出登录
  zhangtaoLogout.addEventListener('click', function (e) {
    e.preventDefault();
    console.log('[zhangtao-merchant] 发起请求 → POST /api/auth/logout');
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + zhangtaoToken }
    })
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-merchant] 登出返回：', result);
        localStorage.removeItem('zhangtao_token');
        window.location.href = 'login.html';
      })
      .catch(function (err) {
        console.error('[zhangtao-merchant] 登出异常：', err);
      });
  });

  zhangtaoInit();
})();
