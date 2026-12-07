/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：科技新闻列表页逻辑（服务器数据输出到控制台）
 */
(function () {
  'use strict';

  var zhangtaoListEl = document.getElementById('zhangtaoNewsList');
  var zhangtaoTotalEl = document.getElementById('zhangtaoNewsTotal');
  var zhangtaoPageInfo = document.getElementById('zhangtaoNewsPageInfo');
  var zhangtaoPrevBtn = document.getElementById('zhangtaoNewsPrev');
  var zhangtaoNextBtn = document.getElementById('zhangtaoNewsNext');

  if (!zhangtaoListEl) return;

  var zhangtaoPage = 1;
  var zhangtaoPageSize = 5;
  var zhangtaoTotalPages = 1;

  console.log('[zhangtao-news] 科技新闻页已加载');

  function zhangtaoFormatTime(isoStr) {
    try {
      var d = new Date(isoStr);
      return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    } catch (e) { return isoStr; }
  }

  function zhangtaoRender(list) {
    zhangtaoListEl.innerHTML = '';
    if (!list || list.length === 0) {
      zhangtaoListEl.innerHTML = '<p class="zhangtao_kb_empty">暂无新闻数据</p>';
      return;
    }
    list.forEach(function (n) {
      var item = document.createElement('div');
      item.className = 'zhangtao_news_item';

      var title = document.createElement('h3');
      title.textContent = n.zhangtao_title;

      var summary = document.createElement('p');
      summary.textContent = n.zhangtao_summary || '';

      var meta = document.createElement('div');
      meta.className = 'zhangtao_news_meta';

      var tag = document.createElement('span');
      tag.className = 'zhangtao_tag';
      tag.textContent = n.zhangtao_category || '综合';

      var source = document.createElement('span');
      source.textContent = '来源：' + (n.zhangtao_source || '未知');

      var time = document.createElement('span');
      time.textContent = zhangtaoFormatTime(n.zhangtao_publish_time);

      var views = document.createElement('span');
      views.textContent = '阅读 ' + (n.zhangtao_views || 0);

      meta.appendChild(tag);
      meta.appendChild(source);
      meta.appendChild(time);
      meta.appendChild(views);

      item.appendChild(title);
      item.appendChild(summary);
      item.appendChild(meta);
      zhangtaoListEl.appendChild(item);
    });
  }

  function zhangtaoLoadNews() {
    var url = '/api/news?page=' + zhangtaoPage + '&pageSize=' + zhangtaoPageSize;
    console.log('[zhangtao-news] 发起请求 → GET ' + url);
    fetch(url)
      .then(function (res) {
        console.log('[zhangtao-news] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-news] 服务器返回数据：', result);
        if (result.code !== 0) {
          console.error('[zhangtao-news] 加载失败：', result.msg);
          zhangtaoListEl.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + result.msg + '</p>';
          return;
        }
        console.log('[zhangtao-news] 数据来源：MySQL 数据库 zhangtao_project · zhangtao_news 表（共 ' + result.data.total + ' 条）');
        var data = result.data;
        zhangtaoTotalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
        zhangtaoTotalEl.textContent = data.total;
        zhangtaoPageInfo.textContent = '第 ' + data.page + ' / ' + zhangtaoTotalPages + ' 页';
        zhangtaoPrevBtn.disabled = data.page <= 1;
        zhangtaoNextBtn.disabled = data.page >= zhangtaoTotalPages;
        zhangtaoRender(data.list);
      })
      .catch(function (err) {
        console.error('[zhangtao-news] 请求异常：', err);
        zhangtaoListEl.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + err.message + '</p>';
      });
  }

  zhangtaoPrevBtn.addEventListener('click', function () {
    if (zhangtaoPage > 1) {
      zhangtaoPage--;
      zhangtaoLoadNews();
    }
  });

  zhangtaoNextBtn.addEventListener('click', function () {
    if (zhangtaoPage < zhangtaoTotalPages) {
      zhangtaoPage++;
      zhangtaoLoadNews();
    }
  });

  zhangtaoLoadNews();
})();
