/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：主页登录守卫（仅 index.html 引入）
 *       - 未登录（无 token）→ 跳转登录页 login.html，不允许进入主页
 *       - token 失效/过期 → 清除 token 并跳转登录页
 *       - 校验通过 → 控制台输出当前登录用户与数据来源
 *       - 与后端管理接口 401/403 鉴权配合，保证未注册、未登录用户无法访问受保护内容
 */
(function () {
  'use strict';

  // GitHub Pages 静态展示模式：无后端服务，跳过登录守卫，仅作页面展示
  if (location.hostname.indexOf('github.io') !== -1) {
    console.log('[zhangtao-guard] GitHub Pages 静态展示模式，跳过登录校验');
    return;
  }

  function zhangtaoToLogin() {
    console.warn('[zhangtao-guard] 未登录，禁止访问主页，跳转登录页 login.html');
    window.location.href = 'login.html';
  }

  var zhangtaoToken = localStorage.getItem('zhangtao_token');
  if (!zhangtaoToken) {
    zhangtaoToLogin();
    return;
  }

  console.log('[zhangtao-guard] 检测到本地 token，向服务端校验登录态…');
  fetch('/api/auth/me', {
    headers: { 'Authorization': 'Bearer ' + zhangtaoToken }
  }).then(function (res) {
    return res.json();
  }).then(function (data) {
    if (data.code !== 0) {
      console.warn('[zhangtao-guard] 登录态失效（' + data.msg + '），清除 token 并跳转登录页');
      localStorage.removeItem('zhangtao_token');
      zhangtaoToLogin();
      return;
    }
    console.log('[zhangtao-guard] 登录校验通过：username=' + data.data.user.username +
      '，角色=' + data.data.user.role +
      '，数据来源：MySQL 表 zhangtao_login_sessions + zhangtao_users');
  }).catch(function (err) {
    console.error('[zhangtao-guard] 登录校验请求异常：', err);
    zhangtaoToLogin();
  });
})();
