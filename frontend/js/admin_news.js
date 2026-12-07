/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：后台 · 新闻管理模块
 *       - 实体：MySQL 表 zhangtao_news
 *       - 列表（分页 + 标题搜索）+ 新建 + 编辑 + 详情 + 删除
 *       - 所有请求/响应输出到浏览器控制台，并标注数据来源
 */
(function () {
  'use strict';

  var zhangtaoUtil = window.zhangtaoAdminUtil;
  var zhangtaoTbody = document.getElementById('zhangtaoNewsTbody');
  if (!zhangtaoUtil || !zhangtaoTbody) return;

  var zhangtaoPage = 1;
  var zhangtaoPageSize = 10;
  var zhangtaoKeyword = '';

  var zhangtaoSearchInput = document.getElementById('zhangtaoNewsSearch');
  var zhangtaoSearchBtn = document.getElementById('zhangtaoNewsSearchBtn');
  var zhangtaoResetBtn = document.getElementById('zhangtaoNewsResetBtn');
  var zhangtaoAddBtn = document.getElementById('zhangtaoNewsAddBtn');
  var zhangtaoPager = document.getElementById('zhangtaoNewsPager');

  /** "YYYY-MM-DD HH:mm:ss" → datetime-local 值 "YYYY-MM-DDTHH:mm" */
  function zhangtaoToLocalValue(s) {
    if (!s) return '';
    return String(s).replace(' ', 'T').slice(0, 16);
  }

  /** datetime-local 值 → "YYYY-MM-DD HH:mm:ss"（后端校验归一化） */
  function zhangtaoFromLocalValue(s) {
    return String(s || '').trim() + (String(s || '').trim() ? ':00' : '');
  }

  function zhangtaoRenderRow(n) {
    var title = String(n.zhangtao_title || '');
    return '<tr>' +
      '<td>' + n.zhangtao_id + '</td>' +
      '<td class="zhangtao_table_title" title="' + zhangtaoUtil.esc(title) + '">' +
      zhangtaoUtil.esc(title.length > 24 ? title.slice(0, 24) + '…' : title) + '</td>' +
      '<td><span class="zhangtao_tag">' + zhangtaoUtil.esc(n.zhangtao_category) + '</span></td>' +
      '<td>' + zhangtaoUtil.esc(n.zhangtao_author) + '</td>' +
      '<td>' + zhangtaoUtil.esc(n.zhangtao_source) + '</td>' +
      '<td>' + zhangtaoUtil.esc(n.zhangtao_publish_time) + '</td>' +
      '<td>' + n.zhangtao_views + '</td>' +
      '<td class="zhangtao_table_ops">' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_detail" data-id="' + n.zhangtao_id + '">详情</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_edit" data-id="' + n.zhangtao_id + '">编辑</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_del" data-id="' + n.zhangtao_id + '">删除</a>' +
      '</td>' +
      '</tr>';
  }

  function zhangtaoLoad() {
    console.log('[zhangtao-admin-news] 加载新闻列表：page=' + zhangtaoPage + '，keyword=' + (zhangtaoKeyword || '(无)'));
    zhangtaoUtil.api('GET',
      '/api/admin/news?page=' + zhangtaoPage + '&pageSize=' + zhangtaoPageSize +
      '&keyword=' + encodeURIComponent(zhangtaoKeyword)
    ).then(function (r) {
      if (r.data.code !== 0) {
        console.error('[zhangtao-admin-news] 列表加载失败：', r.data.msg);
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(8, r.data.msg);
        zhangtaoPager.innerHTML = '';
        return;
      }
      var res = r.data.data;
      console.log('[zhangtao-admin-news] 列表数据来源：MySQL 表 zhangtao_news（共 ' + res.total + ' 条）');
      if (!res.list.length) {
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(8, '没有匹配的新闻');
      } else {
        var html = '';
        for (var i = 0; i < res.list.length; i++) html += zhangtaoRenderRow(res.list[i]);
        zhangtaoTbody.innerHTML = html;
      }
      zhangtaoUtil.renderPager(zhangtaoPager, res, function (p) {
        zhangtaoPage = p;
        zhangtaoLoad();
      });
    });
  }

  // 详情
  function zhangtaoOpenDetail(id) {
    console.log('[zhangtao-admin-news] 查看新闻详情 id=' + id);
    zhangtaoUtil.api('GET', '/api/admin/news/' + id).then(function (r) {
      if (r.data.code !== 0) {
        zhangtaoUtil.showModal('新闻详情', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
        return;
      }
      var d = r.data.data;
      console.log('[zhangtao-admin-news] 详情数据来源：MySQL 表 zhangtao_news');
      zhangtaoUtil.showModal(d.zhangtao_title,
        '<div class="zhangtao_detail_list">' +
        '<div class="zhangtao_detail_row"><span>编号</span><b>#' + d.zhangtao_id + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>分类</span><b>' + zhangtaoUtil.esc(d.zhangtao_category) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>作者</span><b>' + zhangtaoUtil.esc(d.zhangtao_author) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>来源</span><b>' + zhangtaoUtil.esc(d.zhangtao_source) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>发布时间</span><b>' + zhangtaoUtil.esc(d.zhangtao_publish_time) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>浏览量</span><b>' + d.zhangtao_views + ' 次</b></div>' +
        '</div>' +
        '<div class="zhangtao_detail_block"><span>摘要</span><p>' + zhangtaoUtil.esc(d.zhangtao_summary || '（无摘要）') + '</p></div>'
      );
    });
  }

  // 新建 / 编辑
  function zhangtaoOpenForm(news) {
    var isEdit = !!news;
    console.log('[zhangtao-admin-news] ' + (isEdit ? '编辑新闻 id=' + news.zhangtao_id : '新建新闻'));
    var overlay = zhangtaoUtil.showModal(isEdit ? '编辑新闻 #' + news.zhangtao_id : '新建新闻',
      '<div class="zhangtao_modal_err zhangtao_msg_hidden"></div>' +
      '<div class="zhangtao_form_row"><label>标题 *</label>' +
      '<input id="zhangtaoNewsFTitle" class="zhangtao_input" maxlength="200" placeholder="新闻标题（不超过 200 字）" value="' +
      zhangtaoUtil.esc(isEdit ? news.zhangtao_title : '') + '"></div>' +
      '<div class="zhangtao_form_row"><label>摘要</label>' +
      '<textarea id="zhangtaoNewsFSummary" class="zhangtao_input zhangtao_textarea" rows="4" placeholder="新闻摘要">' +
      zhangtaoUtil.esc(isEdit ? news.zhangtao_summary : '') + '</textarea></div>' +
      '<div class="zhangtao_form_row zhangtao_form_two_col">' +
      '<div><label>分类</label><input id="zhangtaoNewsFCategory" class="zhangtao_input" maxlength="50" placeholder="如：人工智能" value="' +
      zhangtaoUtil.esc(isEdit ? news.zhangtao_category : '') + '"></div>' +
      '<div><label>作者</label><input id="zhangtaoNewsFAuthor" class="zhangtao_input" maxlength="50" placeholder="如：科技日报" value="' +
      zhangtaoUtil.esc(isEdit ? news.zhangtao_author : '') + '"></div>' +
      '</div>' +
      '<div class="zhangtao_form_row zhangtao_form_two_col">' +
      '<div><label>来源</label><input id="zhangtaoNewsFSource" class="zhangtao_input" maxlength="100" placeholder="如：科技日报" value="' +
      zhangtaoUtil.esc(isEdit ? news.zhangtao_source : '') + '"></div>' +
      '<div><label>浏览量</label><input id="zhangtaoNewsFViews" type="number" min="0" class="zhangtao_input" value="' +
      (isEdit ? news.zhangtao_views : 0) + '"></div>' +
      '</div>' +
      '<div class="zhangtao_form_row"><label>发布时间 *</label><input id="zhangtaoNewsFPublish" type="datetime-local" class="zhangtao_input" value="' +
      zhangtaoToLocalValue(isEdit ? news.zhangtao_publish_time : '') + '"></div>' +
      '<div class="zhangtao_modal_foot">' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_ghost" data-act="cancel">取消</button>' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_primary" data-act="save">保存</button>' +
      '</div>'
    );

    overlay.querySelector('[data-act="cancel"]').addEventListener('click', function () {
      overlay._zhangtaoClose();
    });
    overlay.querySelector('[data-act="save"]').addEventListener('click', function () {
      var title = document.getElementById('zhangtaoNewsFTitle').value.trim();
      var publish = document.getElementById('zhangtaoNewsFPublish').value;
      var views = Number(document.getElementById('zhangtaoNewsFViews').value);

      if (!title) {
        zhangtaoUtil.showModalErr(overlay, '请填写新闻标题');
        return;
      }
      if (!publish) {
        zhangtaoUtil.showModalErr(overlay, '请选择发布时间');
        return;
      }
      if (!isFinite(views) || views < 0) {
        zhangtaoUtil.showModalErr(overlay, '浏览量需为不小于 0 的数字');
        return;
      }

      var body = {
        title: title,
        summary: document.getElementById('zhangtaoNewsFSummary').value.trim(),
        category: document.getElementById('zhangtaoNewsFCategory').value.trim(),
        source: document.getElementById('zhangtaoNewsFSource').value.trim(),
        author: document.getElementById('zhangtaoNewsFAuthor').value.trim(),
        publishTime: zhangtaoFromLocalValue(publish),
        views: Math.floor(views)
      };
      var method = isEdit ? 'PUT' : 'POST';
      var url = isEdit ? '/api/admin/news/' + news.zhangtao_id : '/api/admin/news';
      zhangtaoUtil.api(method, url, body).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-news] ' + (isEdit ? '修改' : '创建') + '成功，数据已写入 MySQL 表 zhangtao_news');
          overlay._zhangtaoClose();
          zhangtaoPage = isEdit ? zhangtaoPage : 1;
          zhangtaoLoad();
        } else {
          zhangtaoUtil.showModalErr(overlay, r.data.msg);
        }
      });
    });
  }

  // 删除
  function zhangtaoOpenDelete(id, title) {
    zhangtaoUtil.confirmBox('删除新闻', '确定删除新闻「' + title + '」（id=' + id + '）吗？操作不可恢复。', function () {
      console.log('[zhangtao-admin-news] 发起删除新闻 id=' + id);
      zhangtaoUtil.api('DELETE', '/api/admin/news/' + id).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-news] 删除成功：MySQL 表 zhangtao_news');
          zhangtaoLoad();
        } else {
          console.error('[zhangtao-admin-news] 删除失败：', r.data.msg);
          zhangtaoUtil.showModal('删除失败', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
        }
      });
    });
  }

  // 表格事件委托
  zhangtaoTbody.addEventListener('click', function (e) {
    var target = e.target;
    if (!target.classList || !target.classList.contains('zhangtao_op_btn')) return;
    var id = Number(target.getAttribute('data-id'));
    var row = target.parentNode.parentNode;
    var titleCell = row ? row.querySelector('.zhangtao_table_title') : null;
    var title = titleCell ? titleCell.getAttribute('title') : '';
    if (target.classList.contains('zhangtao_op_detail')) zhangtaoOpenDetail(id);
    else if (target.classList.contains('zhangtao_op_edit')) {
      console.log('[zhangtao-admin-news] 准备编辑新闻 id=' + id);
      zhangtaoUtil.api('GET', '/api/admin/news/' + id).then(function (r) {
        if (r.data.code === 0) zhangtaoOpenForm(r.data.data);
        else zhangtaoUtil.showModal('提示', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
      });
    }
    else if (target.classList.contains('zhangtao_op_del')) zhangtaoOpenDelete(id, title);
  });

  // 搜索 / 重置 / 新建
  zhangtaoSearchBtn.addEventListener('click', function () {
    zhangtaoKeyword = zhangtaoSearchInput.value.trim();
    zhangtaoPage = 1;
    zhangtaoLoad();
  });
  zhangtaoSearchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') zhangtaoSearchBtn.click();
  });
  zhangtaoResetBtn.addEventListener('click', function () {
    zhangtaoSearchInput.value = '';
    zhangtaoKeyword = '';
    zhangtaoPage = 1;
    zhangtaoLoad();
  });
  zhangtaoAddBtn.addEventListener('click', function () {
    zhangtaoOpenForm(null);
  });

  console.log('[zhangtao-admin-news] 新闻管理模块已就绪（实体：MySQL 表 zhangtao_news）');
  zhangtaoLoad();
})();
