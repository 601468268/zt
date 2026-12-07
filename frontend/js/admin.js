/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：管理后台壳层逻辑（仅 admin 角色）
 *       - 登录态 + 角色校验：未登录跳转登录页；非 admin 显示 403 提示（并真实请求管理接口演示 403）
 *       - 左侧导航切换：仪表盘 / 用户管理 / 新闻管理 / 评论管理
 *       - 仪表盘：统计卡片 + 环形图 / 柱状图 / 折线图，全部由 /api/admin/dashboard/stats 真实数据驱动
 *       - 提供全局工具 window.zhangtaoAdminUtil（api 请求 / 弹窗 / 分页器），供三个管理模块复用
 *       - 所有请求与响应数据输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoToken = localStorage.getItem('zhangtao_token');
  var zhangtaoNav = document.getElementById('zhangtaoAdminNav');
  var zhangtaoPageTitle = document.getElementById('zhangtaoAdminPageTitle');
  var zhangtaoName = document.getElementById('zhangtaoAdminName');
  var zhangtaoRoleTag = document.getElementById('zhangtaoAdminRoleTag');
  var zhangtaoLogout = document.getElementById('zhangtaoAdminLogout');
  var zhangtaoForbidden = document.getElementById('zhangtaoAdminForbidden');
  var zhangtaoForbiddenMsg = document.getElementById('zhangtaoAdminForbiddenMsg');
  var zhangtaoContent = document.getElementById('zhangtaoAdminContent');

  if (!zhangtaoNav) return;

  console.log('[zhangtao-admin] 管理后台页已加载');
  console.log('[zhangtao-admin] 数据来源说明：鉴权读 MySQL 表 zhangtao_login_sessions + zhangtao_users；' +
    '后台数据全部来自 /api/admin/* 接口（MySQL 各业务表），前端图表不写死任何数据');

  // ==================== 全局工具（供 admin_users / admin_news / admin_reviews 复用） ====================

  var zhangtaoUtil = {
    /** 统一请求封装：自动带 token，请求/响应全部 console 输出 */
    api: function (method, url, body) {
      console.log('[zhangtao-admin] 发起请求 → ' + method + ' ' + url +
        (body ? '，请求体：' + JSON.stringify(body) : ''));
      return fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + zhangtaoToken
        },
        body: body ? JSON.stringify(body) : undefined
      }).then(function (res) {
        return res.json().then(function (data) {
          console.log('[zhangtao-admin] ' + method + ' ' + url + ' → HTTP ' + res.status, data);
          return { http: res.status, data: data };
        });
      }).catch(function (err) {
        console.error('[zhangtao-admin] 请求异常 ' + method + ' ' + url + '：', err);
        return { http: 0, data: { code: 1, msg: '网络错误：' + err.message, data: null } };
      });
    },

    /** HTML 转义，防止 XSS */
    esc: function (s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    /** 情感枚举转中文 */
    sentText: function (s) {
      return s === 'positive' ? '好评' : (s === 'negative' ? '差评' : '中评');
    },

    /** 角色转中文 */
    roleText: function (r) {
      return r === 'admin' ? '管理员' : (r === 'merchant' ? '商家' : '普通用户');
    },

    /** 打开模态框（bodyHtml 内可继续绑定事件），返回 overlay（含 _zhangtaoClose 关闭方法） */
    showModal: function (title, bodyHtml) {
      var zhangtaoOld = document.querySelector('.zhangtao_modal_overlay');
      if (zhangtaoOld) zhangtaoOld.parentNode.removeChild(zhangtaoOld);
      var overlay = document.createElement('div');
      overlay.className = 'zhangtao_modal_overlay';
      overlay.innerHTML =
        '<div class="zhangtao_modal_box">' +
        '<div class="zhangtao_modal_head"><h3>' + this.esc(title) + '</h3>' +
        '<button type="button" class="zhangtao_modal_close">×</button></div>' +
        '<div class="zhangtao_modal_body">' + bodyHtml + '</div>' +
        '</div>';
      document.body.appendChild(overlay);
      function zhangtaoClose() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }
      overlay.querySelector('.zhangtao_modal_close').addEventListener('click', zhangtaoClose);
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) zhangtaoClose();
      });
      overlay._zhangtaoClose = zhangtaoClose;
      return overlay;
    },

    /** 在模态框内展示接口返回的错误信息 */
    showModalErr: function (overlay, msg) {
      var el = overlay.querySelector('.zhangtao_modal_err');
      if (el) {
        el.textContent = msg;
        el.classList.remove('zhangtao_msg_hidden');
      }
    },

    /** 删除确认框 */
    confirmBox: function (title, msg, onOk) {
      var overlay = this.showModal(title,
        '<p class="zhangtao_modal_text">' + this.esc(msg) + '</p>' +
        '<div class="zhangtao_modal_foot">' +
        '<button type="button" class="zhangtao_btn zhangtao_btn_ghost" data-act="cancel">取消</button>' +
        '<button type="button" class="zhangtao_btn zhangtao_btn_danger" data-act="ok">确认删除</button>' +
        '</div>');
      overlay.querySelector('[data-act="cancel"]').addEventListener('click', function () {
        overlay._zhangtaoClose();
      });
      overlay.querySelector('[data-act="ok"]').addEventListener('click', function () {
        overlay._zhangtaoClose();
        onOk();
      });
    },

    /** 分页器：res = {list,total,page,pageSize} */
    renderPager: function (el, res, onPage) {
      var totalPages = Math.max(1, Math.ceil(res.total / res.pageSize));
      el.innerHTML =
        '<span class="zhangtao_pager_info">共 ' + res.total + ' 条 · 第 ' + res.page + ' / ' + totalPages + ' 页</span>' +
        '<button type="button" class="zhangtao_btn zhangtao_btn_ghost zhangtao_pager_btn" data-page="' + (res.page - 1) + '"' +
        (res.page <= 1 ? ' disabled' : '') + '>上一页</button>' +
        '<button type="button" class="zhangtao_btn zhangtao_btn_ghost zhangtao_pager_btn" data-page="' + (res.page + 1) + '"' +
        (res.page >= totalPages ? ' disabled' : '') + '>下一页</button>';
      var btns = el.querySelectorAll('.zhangtao_pager_btn');
      for (var i = 0; i < btns.length; i++) {
        (function (btn) {
          btn.addEventListener('click', function () {
            if (btn.disabled) return;
            onPage(Number(btn.getAttribute('data-page')));
          });
        })(btns[i]);
      }
    },

    /** 空数据行占位 */
    emptyRow: function (colspan, msg) {
      return '<tr><td colspan="' + colspan + '" class="zhangtao_table_empty">' +
        this.esc(msg || '暂无数据') + '</td></tr>';
    }
  };
  window.zhangtaoAdminUtil = zhangtaoUtil;

  // ==================== 左侧导航切换 ====================

  var zhangtaoNavItems = zhangtaoNav.querySelectorAll('.zhangtao_admin_nav_item');
  for (var i = 0; i < zhangtaoNavItems.length; i++) {
    (function (item) {
      item.addEventListener('click', function () {
        for (var j = 0; j < zhangtaoNavItems.length; j++) {
          zhangtaoNavItems[j].classList.remove('active');
        }
        item.classList.add('active');
        zhangtaoPageTitle.textContent = item.getAttribute('data-title') || '';
        var sections = zhangtaoContent.querySelectorAll('.zhangtao_admin_section');
        for (var k = 0; k < sections.length; k++) {
          sections[k].classList.add('zhangtao_msg_hidden');
        }
        var target = document.getElementById(item.getAttribute('data-section'));
        if (target) target.classList.remove('zhangtao_msg_hidden');
        console.log('[zhangtao-admin] 切换后台页面：' + item.getAttribute('data-title'));
      });
    })(zhangtaoNavItems[i]);
  }

  // ==================== Canvas 图表（原生实现，无任何第三方库） ====================

  /** 初始化 canvas（高分屏清晰渲染），返回 {ctx,w,h} */
  function zhangtaoSetupCanvas(canvas, height) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 600;
    var h = height || canvas.clientHeight || 260;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  var ZHANGTAO_COLORS = {
    positive: '#34d399',
    neutral: '#fbbf24',
    negative: '#f87171'
  };

  /** 环形图：items = [{label, value, color}] */
  function zhangtaoDrawDonut(canvas, items, centerTitle) {
    var c = zhangtaoSetupCanvas(canvas, 240);
    var total = 0;
    for (var i = 0; i < items.length; i++) total += items[i].value;
    var cx = c.w / 2;
    var cy = c.h / 2;
    var rOuter = Math.min(c.w, c.h) / 2 - 18;
    var rInner = rOuter * 0.62;

    if (total === 0) {
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.font = '14px "Microsoft YaHei"';
      c.ctx.textAlign = 'center';
      c.ctx.textBaseline = 'middle';
      c.ctx.fillText('暂无评论数据', cx, cy);
      return total;
    }

    var start = -Math.PI / 2;
    for (var k = 0; k < items.length; k++) {
      var angle = (items[k].value / total) * Math.PI * 2;
      c.ctx.beginPath();
      c.ctx.moveTo(cx, cy);
      c.ctx.arc(cx, cy, rOuter, start, start + angle - 0.02);
      c.ctx.closePath();
      c.ctx.fillStyle = items[k].color;
      c.ctx.fill();
      start += angle;
    }
    // 中心文字
    c.ctx.beginPath();
    c.ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    c.ctx.fillStyle = '#141828';
    c.ctx.fill();
    c.ctx.fillStyle = '#e8ecf8';
    c.ctx.font = 'bold 22px "Microsoft YaHei"';
    c.ctx.textAlign = 'center';
    c.ctx.textBaseline = 'middle';
    c.ctx.fillText(String(total), cx, cy - 10);
    c.ctx.fillStyle = '#93a2c4';
    c.ctx.font = '12px "Microsoft YaHei"';
    c.ctx.fillText(centerTitle || '评论总数', cx, cy + 14);
    return total;
  }

  /** 柱状图：labels / values 一一对应 */
  function zhangtaoDrawBar(canvas, labels, values) {
    var c = zhangtaoSetupCanvas(canvas, 260);
    var padL = 40;
    var padR = 12;
    var padT = 34;
    var padB = 40;
    var plotW = c.w - padL - padR;
    var plotH = c.h - padT - padB;

    if (!labels.length) {
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.font = '14px "Microsoft YaHei"';
      c.ctx.textAlign = 'center';
      c.ctx.textBaseline = 'middle';
      c.ctx.fillText('暂无新闻数据', c.w / 2, c.h / 2);
      return;
    }

    var maxV = 0;
    for (var i = 0; i < values.length; i++) maxV = Math.max(maxV, values[i]);
    maxV = maxV || 1;
    var niceMax = Math.ceil(maxV / 4) * 4;
    var step = niceMax / 4;

    // 网格线 + Y 轴刻度
    c.ctx.font = '11px "Microsoft YaHei"';
    c.ctx.textAlign = 'right';
    c.ctx.textBaseline = 'middle';
    for (var g = 0; g <= 4; g++) {
      var gy = padT + plotH - (plotH * g / 4);
      c.ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      c.ctx.beginPath();
      c.ctx.moveTo(padL, gy);
      c.ctx.lineTo(c.w - padR, gy);
      c.ctx.stroke();
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.fillText(String(Math.round(step * g)), padL - 8, gy);
    }

    // 柱子
    var slot = plotW / labels.length;
    var barW = Math.min(46, slot * 0.55);
    c.ctx.textAlign = 'center';
    for (var b = 0; b < labels.length; b++) {
      var bh = values[b] / niceMax * plotH;
      var bx = padL + slot * b + (slot - barW) / 2;
      var by = padT + plotH - bh;
      var grad = c.ctx.createLinearGradient(0, by, 0, padT + plotH);
      grad.addColorStop(0, '#8ab6ff');
      grad.addColorStop(1, '#5d7bff');
      c.ctx.fillStyle = grad;
      c.ctx.fillRect(bx, by, barW, bh);
      // 数值标注
      c.ctx.fillStyle = '#e8ecf8';
      c.ctx.font = 'bold 11px "Microsoft YaHei"';
      c.ctx.fillText(String(values[b]), bx + barW / 2, by - 8);
      // X 轴标签（过长截断）
      var label = String(labels[b]);
      if (label.length > 6) label = label.slice(0, 6) + '…';
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.font = '11px "Microsoft YaHei"';
      c.ctx.fillText(label, padL + slot * b + slot / 2, c.h - padB + 20);
    }
  }

  /** 折线图：labels / values 一一对应 */
  function zhangtaoDrawLine(canvas, labels, values) {
    var c = zhangtaoSetupCanvas(canvas, 260);
    var padL = 40;
    var padR = 16;
    var padT = 34;
    var padB = 40;
    var plotW = c.w - padL - padR;
    var plotH = c.h - padT - padB;

    var maxV = 0;
    for (var i = 0; i < values.length; i++) maxV = Math.max(maxV, values[i]);
    maxV = maxV || 1;
    var niceMax = Math.ceil(maxV / 4) * 4;
    var step = niceMax / 4;

    // 网格 + Y 轴
    c.ctx.font = '11px "Microsoft YaHei"';
    c.ctx.textAlign = 'right';
    c.ctx.textBaseline = 'middle';
    for (var g = 0; g <= 4; g++) {
      var gy = padT + plotH - (plotH * g / 4);
      c.ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      c.ctx.beginPath();
      c.ctx.moveTo(padL, gy);
      c.ctx.lineTo(c.w - padR, gy);
      c.ctx.stroke();
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.fillText(String(Math.round(step * g)), padL - 8, gy);
    }

    var n = labels.length;
    var pts = [];
    for (var p = 0; p < n; p++) {
      var px = n === 1 ? padL + plotW / 2 : padL + (plotW * p) / (n - 1);
      var py = padT + plotH - (values[p] / niceMax) * plotH;
      pts.push({ x: px, y: py });
    }

    // 折线
    c.ctx.strokeStyle = '#7ee2a8';
    c.ctx.lineWidth = 2;
    c.ctx.beginPath();
    c.ctx.moveTo(pts[0].x, pts[0].y);
    for (var l = 1; l < pts.length; l++) c.ctx.lineTo(pts[l].x, pts[l].y);
    c.ctx.stroke();

    // 数据点 + 数值 + X 轴标签（MM-DD）
    c.ctx.textAlign = 'center';
    for (var d = 0; d < pts.length; d++) {
      c.ctx.beginPath();
      c.ctx.arc(pts[d].x, pts[d].y, 4, 0, Math.PI * 2);
      c.ctx.fillStyle = '#7ee2a8';
      c.ctx.fill();
      c.ctx.strokeStyle = '#141828';
      c.ctx.lineWidth = 2;
      c.ctx.stroke();
      c.ctx.fillStyle = '#e8ecf8';
      c.ctx.font = 'bold 11px "Microsoft YaHei"';
      c.ctx.fillText(String(values[d]), pts[d].x, pts[d].y - 12);
      c.ctx.fillStyle = '#93a2c4';
      c.ctx.font = '11px "Microsoft YaHei"';
      c.ctx.fillText(String(labels[d]).slice(5), pts[d].x, c.h - padB + 20);
    }
  }

  // ==================== 仪表盘 ====================

  var zhangtaoDashLoaded = false;

  /** 渲染统计卡片（全部来自接口返回，无写死数据） */
  function zhangtaoRenderCards(stats) {
    var cards = [
      { label: '用户总数', value: stats.userStats.total, cls: 'zhangtao_stat_positive' },
      { label: '管理员', value: stats.userStats.admin, cls: '' },
      { label: '商家', value: stats.userStats.merchant, cls: 'zhangtao_stat_featured' },
      { label: '普通用户', value: stats.userStats.user, cls: '' },
      { label: '新闻总数', value: stats.newsStats.total, cls: 'zhangtao_stat_neutral' },
      { label: '评论总数', value: stats.reviewStats.total, cls: 'zhangtao_stat_positive' },
      { label: '精选评论', value: stats.reviewStats.featured, cls: 'zhangtao_stat_featured' },
      { label: '分析批次', value: stats.reviewStats.batchCount, cls: '' },
      { label: '识图记录', value: stats.aiStats.vision, cls: 'zhangtao_stat_neutral' },
      { label: '语音转写', value: stats.aiStats.speech, cls: '' },
      { label: '在线会话', value: stats.sessionCount, cls: '' }
    ];
    var html = '';
    for (var i = 0; i < cards.length; i++) {
      html += '<div class="zhangtao_stat_card zhangtao_dash_stat ' + cards[i].cls + '">' +
        '<b>' + cards[i].value + '</b><span>' + cards[i].label + '</span></div>';
    }
    document.getElementById('zhangtaoDashCards').innerHTML = html;
  }

  function zhangtaoRenderSentimentChart(reviewStats) {
    var items = [
      { label: '好评', value: reviewStats.positive, color: ZHANGTAO_COLORS.positive, key: 'positive' },
      { label: '中评', value: reviewStats.neutral, color: ZHANGTAO_COLORS.neutral, key: 'neutral' },
      { label: '差评', value: reviewStats.negative, color: ZHANGTAO_COLORS.negative, key: 'negative' }
    ];
    var total = zhangtaoDrawDonut(document.getElementById('zhangtaoChartSentiment'), items, '评论总数');

    var legend = document.getElementById('zhangtaoChartSentimentLegend');
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var percent = total > 0 ? Math.round(items[i].value / total * 100) : 0;
      html += '<div class="zhangtao_legend_item">' +
        '<i class="zhangtao_legend_dot" style="background:' + items[i].color + '"></i>' +
        '<span>' + items[i].label + '</span>' +
        '<b>' + items[i].value + ' 条</b>' +
        '<em>' + percent + '%</em>' +
        '</div>';
    }
    legend.innerHTML = html;
  }

  function zhangtaoRenderCategoryChart(categoryDist) {
    var labels = [];
    var values = [];
    for (var i = 0; i < categoryDist.length; i++) {
      labels.push(categoryDist[i].category);
      values.push(categoryDist[i].count);
    }
    zhangtaoDrawBar(document.getElementById('zhangtaoChartCategory'), labels, values);
  }

  function zhangtaoRenderTrendChart(trend) {
    var labels = [];
    var values = [];
    for (var i = 0; i < trend.length; i++) {
      labels.push(trend[i].date);
      values.push(trend[i].count);
    }
    zhangtaoDrawLine(document.getElementById('zhangtaoChartTrend'), labels, values);
  }

  function zhangtaoRenderTopNews(topNews) {
    var el = document.getElementById('zhangtaoDashTopNews');
    if (!topNews.length) {
      el.innerHTML = '<li class="zhangtao_topnews_empty">暂无新闻数据</li>';
      return;
    }
    var html = '';
    for (var i = 0; i < topNews.length; i++) {
      html += '<li>' +
        '<span class="zhangtao_topnews_rank">' + (i + 1) + '</span>' +
        '<span class="zhangtao_topnews_title" title="' + zhangtaoUtil.esc(topNews[i].title) + '">' +
        zhangtaoUtil.esc(topNews[i].title) + '</span>' +
        '<span class="zhangtao_topnews_views">' + topNews[i].views + ' 次浏览</span>' +
        '</li>';
    }
    el.innerHTML = html;
  }

  function zhangtaoLoadDashboard() {
    if (zhangtaoDashLoaded) return;
    zhangtaoDashLoaded = true;
    zhangtaoUtil.api('GET', '/api/admin/dashboard/stats').then(function (r) {
      if (r.data.code === 0) {
        console.log('[zhangtao-admin] 仪表盘渲染数据来源：MySQL 表 zhangtao_users / zhangtao_news / zhangtao_reviews / ' +
          'zhangtao_review_batches / zhangtao_vision_records / zhangtao_speech_records / zhangtao_login_sessions（均为实时统计，非写死数据）');
        zhangtaoRenderCards(r.data.data);
        zhangtaoRenderSentimentChart(r.data.data.reviewStats);
        zhangtaoRenderCategoryChart(r.data.data.newsStats.categoryDist);
        zhangtaoRenderTrendChart(r.data.data.registTrend);
        zhangtaoRenderTopNews(r.data.data.topNews);
      } else if (r.data.code === 401) {
        console.warn('[zhangtao-admin] 登录失效（401），跳转登录页');
        localStorage.removeItem('zhangtao_token');
        window.location.href = 'login.html';
      } else if (r.data.code === 403) {
        zhangtaoShowForbidden(r.data.msg);
      } else {
        console.error('[zhangtao-admin] 仪表盘加载失败：', r.data.msg);
      }
    });
  }

  // ==================== 鉴权流程 ====================

  function zhangtaoShowForbidden(msg) {
    zhangtaoForbidden.classList.remove('zhangtao_msg_hidden');
    zhangtaoContent.classList.add('zhangtao_msg_hidden');
    zhangtaoForbiddenMsg.textContent = msg;
  }

  function zhangtaoInit() {
    if (!zhangtaoToken) {
      console.warn('[zhangtao-admin] 未登录，无法访问后台管理，跳转登录页');
      window.location.href = 'login.html';
      return;
    }
    zhangtaoUtil.api('GET', '/api/auth/me').then(function (r) {
      if (r.data.code !== 0) {
        console.warn('[zhangtao-admin] 登录态失效，跳转登录页');
        localStorage.removeItem('zhangtao_token');
        window.location.href = 'login.html';
        return;
      }
      var user = r.data.data.user;
      console.log('[zhangtao-admin] 当前用户：' + user.username + '，角色：' + user.role +
        '（数据来源：MySQL 表 zhangtao_login_sessions + zhangtao_users）');
      if (user.role !== 'admin') {
        // 非管理员：前端拦截 + 真实请求管理接口演示后端 403 鉴权
        console.warn('[zhangtao-admin] 当前账号为 ' + user.role + ' 角色，无后台管理权限');
        zhangtaoShowForbidden('当前账号「' + user.username + '」为 ' + zhangtaoUtil.roleText(user.role) +
          ' 角色，无权限访问管理后台。请使用管理员账号登录（测试账号：admin，密码 123456）。');
        zhangtaoUtil.api('GET', '/api/admin/dashboard/stats').then(function (r2) {
          console.error('[zhangtao-admin] 接口级鉴权演示：非管理员访问 /api/admin/dashboard/stats → HTTP ' +
            r2.http + '，code=' + r2.data.code + '，msg=' + r2.data.msg);
        });
        return;
      }
      zhangtaoName.textContent = user.nickname;
      zhangtaoRoleTag.textContent = '管理员 admin';
      zhangtaoLoadDashboard();
    });
  }

  // 退出登录
  zhangtaoLogout.addEventListener('click', function (e) {
    e.preventDefault();
    zhangtaoUtil.api('POST', '/api/auth/logout').then(function (r) {
      console.log('[zhangtao-admin] 登出返回：', r.data);
      localStorage.removeItem('zhangtao_token');
      window.location.href = 'login.html';
    });
  });

  // 页面尺寸变化时重绘图表（保持可读性）
  window.addEventListener('resize', function () {
    if (!zhangtaoDashLoaded || zhangtaoForbidden && !zhangtaoForbidden.classList.contains('zhangtao_msg_hidden')) return;
    zhangtaoUtil.api('GET', '/api/admin/dashboard/stats').then(function (r) {
      if (r.data.code === 0) {
        zhangtaoRenderSentimentChart(r.data.data.reviewStats);
        zhangtaoRenderCategoryChart(r.data.data.newsStats.categoryDist);
        zhangtaoRenderTrendChart(r.data.data.registTrend);
      }
    });
  });

  zhangtaoInit();
})();
