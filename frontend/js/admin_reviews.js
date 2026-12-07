/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：后台 · 评论管理模块
 *       - 实体：MySQL 表 zhangtao_reviews（所属批次来自 zhangtao_review_batches）
 *       - 列表（分页 + 内容搜索 + 情感筛选）+ 新建 + 编辑 + 详情 + 删除
 *       - 增删改后后端自动重算批次统计，仪表盘与明细保持一致
 *       - 所有请求/响应输出到浏览器控制台，并标注数据来源
 */
(function () {
  'use strict';

  var zhangtaoUtil = window.zhangtaoAdminUtil;
  var zhangtaoTbody = document.getElementById('zhangtaoReviewTbody');
  if (!zhangtaoUtil || !zhangtaoTbody) return;

  var zhangtaoPage = 1;
  var zhangtaoPageSize = 10;
  var zhangtaoKeyword = '';
  var zhangtaoSentiment = '';

  var zhangtaoSearchInput = document.getElementById('zhangtaoReviewSearch');
  var zhangtaoSentimentSelect = document.getElementById('zhangtaoReviewSentiment');
  var zhangtaoSearchBtn = document.getElementById('zhangtaoReviewSearchBtn');
  var zhangtaoResetBtn = document.getElementById('zhangtaoReviewResetBtn');
  var zhangtaoAddBtn = document.getElementById('zhangtaoReviewAddBtn');
  var zhangtaoPager = document.getElementById('zhangtaoReviewPager');

  function zhangtaoRenderRow(rv) {
    var content = String(rv.zhangtao_content || '');
    return '<tr>' +
      '<td>' + rv.zhangtao_id + '</td>' +
      '<td class="zhangtao_table_title" title="' + zhangtaoUtil.esc(content) + '">' +
      zhangtaoUtil.esc(content.length > 22 ? content.slice(0, 22) + '…' : content) + '</td>' +
      '<td><span class="zhangtao_tag zhangtao_sent_' + zhangtaoUtil.esc(rv.zhangtao_sentiment) + '">' +
      zhangtaoUtil.sentText(rv.zhangtao_sentiment) + '</span></td>' +
      '<td>' + Number(rv.zhangtao_confidence).toFixed(2) + '</td>' +
      '<td>' + (Number(rv.zhangtao_featured) === 1 ? '<span class="zhangtao_tag zhangtao_sent_pos">精选</span>' : '-') + '</td>' +
      '<td>' + zhangtaoUtil.esc(rv.zhangtao_batch_no) + '</td>' +
      '<td>' + zhangtaoUtil.esc(rv.zhangtao_created_at) + '</td>' +
      '<td class="zhangtao_table_ops">' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_detail" data-id="' + rv.zhangtao_id + '">详情</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_edit" data-id="' + rv.zhangtao_id + '">编辑</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_del" data-id="' + rv.zhangtao_id + '">删除</a>' +
      '</td>' +
      '</tr>';
  }

  function zhangtaoLoad() {
    console.log('[zhangtao-admin-reviews] 加载评论列表：page=' + zhangtaoPage +
      '，keyword=' + (zhangtaoKeyword || '(无)') + '，sentiment=' + (zhangtaoSentiment || '(全部)'));
    zhangtaoUtil.api('GET',
      '/api/admin/reviews?page=' + zhangtaoPage + '&pageSize=' + zhangtaoPageSize +
      '&keyword=' + encodeURIComponent(zhangtaoKeyword) + '&sentiment=' + encodeURIComponent(zhangtaoSentiment)
    ).then(function (r) {
      if (r.data.code !== 0) {
        console.error('[zhangtao-admin-reviews] 列表加载失败：', r.data.msg);
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(8, r.data.msg);
        zhangtaoPager.innerHTML = '';
        return;
      }
      var res = r.data.data;
      console.log('[zhangtao-admin-reviews] 列表数据来源：MySQL 表 zhangtao_reviews（共 ' + res.total + ' 条）');
      if (!res.list.length) {
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(8, '没有匹配的评论');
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

  /** 加载批次下拉选项（创建评论时选择所属批次） */
  function zhangtaoFillBatchSelect(select, selectedNo) {
    console.log('[zhangtao-admin-reviews] 加载批次列表（用于选择所属批次）');
    zhangtaoUtil.api('GET', '/api/admin/batches').then(function (r) {
      if (r.data.code !== 0) {
        select.innerHTML = '<option value="">批次加载失败</option>';
        return;
      }
      var list = r.data.data.list;
      console.log('[zhangtao-admin-reviews] 批次数据来源：MySQL 表 zhangtao_review_batches（' + list.length + ' 个批次）');
      var html = '<option value="">请选择批次</option>';
      for (var i = 0; i < list.length; i++) {
        html += '<option value="' + zhangtaoUtil.esc(list[i].zhangtao_batch_no) + '"' +
          (selectedNo === list[i].zhangtao_batch_no ? ' selected' : '') + '>' +
          zhangtaoUtil.esc(list[i].zhangtao_file_name) + '（' + list[i].zhangtao_total_count + ' 条）</option>';
      }
      select.innerHTML = html;
    });
  }

  // 详情
  function zhangtaoOpenDetail(id) {
    console.log('[zhangtao-admin-reviews] 查看评论详情 id=' + id);
    zhangtaoUtil.api('GET', '/api/admin/reviews/' + id).then(function (r) {
      if (r.data.code !== 0) {
        zhangtaoUtil.showModal('评论详情', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
        return;
      }
      var d = r.data.data;
      console.log('[zhangtao-admin-reviews] 详情数据来源：MySQL 表 zhangtao_reviews + zhangtao_review_batches');
      var aspects = d.zhangtao_aspects ? d.zhangtao_aspects.split(',').filter(function (s) { return s; }) : [];
      var aspectHtml = aspects.length
        ? aspects.map(function (a) { return '<span class="zhangtao_tag">' + zhangtaoUtil.esc(a) + '</span>'; }).join(' ')
        : '（无）';
      zhangtaoUtil.showModal('评论详情 #' + d.zhangtao_id,
        '<div class="zhangtao_detail_list">' +
        '<div class="zhangtao_detail_row"><span>情感倾向</span><b>' + zhangtaoUtil.sentText(d.zhangtao_sentiment) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>置信度</span><b>' + Number(d.zhangtao_confidence).toFixed(2) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>是否精选</span><b>' + (Number(d.zhangtao_featured) === 1 ? '是' : '否') + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>所属批次</span><b>' + zhangtaoUtil.esc(d.zhangtao_batch_no) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>批次文件</span><b>' + zhangtaoUtil.esc(d.batch_file_name || '（已删除）') + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>时间</span><b>' + zhangtaoUtil.esc(d.zhangtao_created_at) + '</b></div>' +
        '</div>' +
        '<div class="zhangtao_detail_block"><span>评论内容</span><p>' + zhangtaoUtil.esc(d.zhangtao_content) + '</p></div>' +
        '<div class="zhangtao_detail_block"><span>涉及维度</span><p>' + aspectHtml + '</p></div>' +
        '<div class="zhangtao_detail_block"><span>一句话总结</span><p>' + zhangtaoUtil.esc(d.zhangtao_summary || '（无）') + '</p></div>'
      );
    });
  }

  /** 情感下拉选项 */
  function zhangtaoSentimentOptions(selected) {
    var opts = [['positive', '好评'], ['neutral', '中评'], ['negative', '差评']];
    var html = '';
    for (var i = 0; i < opts.length; i++) {
      html += '<option value="' + opts[i][0] + '"' + (selected === opts[i][0] ? ' selected' : '') + '>' +
        opts[i][1] + '</option>';
    }
    return html;
  }

  // 新建 / 编辑
  function zhangtaoOpenForm(review) {
    var isEdit = !!review;
    console.log('[zhangtao-admin-reviews] ' + (isEdit ? '编辑评论 id=' + review.zhangtao_id : '新建评论'));
    var overlay = zhangtaoUtil.showModal(isEdit ? '编辑评论 #' + review.zhangtao_id : '新建评论',
      '<div class="zhangtao_modal_err zhangtao_msg_hidden"></div>' +
      '<div class="zhangtao_form_row"><label>评论内容 *</label>' +
      '<textarea id="zhangtaoReviewFContent" class="zhangtao_input zhangtao_textarea" rows="4" placeholder="至少 4 个字符">' +
      zhangtaoUtil.esc(isEdit ? review.zhangtao_content : '') + '</textarea></div>' +
      '<div class="zhangtao_form_row zhangtao_form_two_col">' +
      '<div><label>情感倾向 *</label><select id="zhangtaoReviewFSentiment" class="zhangtao_input">' +
      zhangtaoSentimentOptions(isEdit ? review.zhangtao_sentiment : '') + '</select></div>' +
      '<div><label>是否精选</label><label class="zhangtao_checkbox_row">' +
      '<input type="checkbox" id="zhangtaoReviewFFeatured"' + (isEdit && Number(review.zhangtao_featured) === 1 ? ' checked' : '') + '> 精选评论</label></div>' +
      '</div>' +
      '<div class="zhangtao_form_row"' + (isEdit ? ' style="display:none"' : '') + '>' +
      '<label>所属批次 *</label><select id="zhangtaoReviewFBatch" class="zhangtao_input"></select></div>' +
      '<div class="zhangtao_modal_foot">' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_ghost" data-act="cancel">取消</button>' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_primary" data-act="save">保存</button>' +
      '</div>'
    );

    var batchSelect = overlay.querySelector('#zhangtaoReviewFBatch');
    if (!isEdit) zhangtaoFillBatchSelect(batchSelect, '');

    overlay.querySelector('[data-act="cancel"]').addEventListener('click', function () {
      overlay._zhangtaoClose();
    });
    overlay.querySelector('[data-act="save"]').addEventListener('click', function () {
      var content = document.getElementById('zhangtaoReviewFContent').value.trim();
      var sentiment = document.getElementById('zhangtaoReviewFSentiment').value;
      var featured = document.getElementById('zhangtaoReviewFFeatured').checked;

      if (content.length < 4) {
        zhangtaoUtil.showModalErr(overlay, '评论内容至少 4 个字符');
        return;
      }
      var body = { content: content, sentiment: sentiment, featured: featured };
      if (!isEdit) {
        body.batchNo = batchSelect.value;
        if (!body.batchNo) {
          zhangtaoUtil.showModalErr(overlay, '请选择评论所属批次');
          return;
        }
      }
      var method = isEdit ? 'PUT' : 'POST';
      var url = isEdit ? '/api/admin/reviews/' + review.zhangtao_id : '/api/admin/reviews';
      zhangtaoUtil.api(method, url, body).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-reviews] ' + (isEdit ? '修改' : '创建') + '成功：数据已写入 MySQL 表 zhangtao_reviews，' +
            '批次统计已同步重算（zhangtao_review_batches），仪表盘数据保持一致');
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
  function zhangtaoOpenDelete(id, content) {
    zhangtaoUtil.confirmBox('删除评论', '确定删除评论 #' + id + '（' + content + '…）吗？所属批次统计将同步重算。', function () {
      console.log('[zhangtao-admin-reviews] 发起删除评论 id=' + id);
      zhangtaoUtil.api('DELETE', '/api/admin/reviews/' + id).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-reviews] 删除成功：MySQL 表 zhangtao_reviews，批次统计已同步重算（zhangtao_review_batches）');
          zhangtaoLoad();
        } else {
          console.error('[zhangtao-admin-reviews] 删除失败：', r.data.msg);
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
    var content = titleCell ? titleCell.getAttribute('title') : '';
    if (target.classList.contains('zhangtao_op_detail')) zhangtaoOpenDetail(id);
    else if (target.classList.contains('zhangtao_op_edit')) {
      console.log('[zhangtao-admin-reviews] 准备编辑评论 id=' + id);
      zhangtaoUtil.api('GET', '/api/admin/reviews/' + id).then(function (r) {
        if (r.data.code === 0) zhangtaoOpenForm(r.data.data);
        else zhangtaoUtil.showModal('提示', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
      });
    }
    else if (target.classList.contains('zhangtao_op_del')) zhangtaoOpenDelete(id, content);
  });

  // 搜索 / 重置 / 新建
  zhangtaoSearchBtn.addEventListener('click', function () {
    zhangtaoKeyword = zhangtaoSearchInput.value.trim();
    zhangtaoSentiment = zhangtaoSentimentSelect.value;
    zhangtaoPage = 1;
    zhangtaoLoad();
  });
  zhangtaoSearchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') zhangtaoSearchBtn.click();
  });
  zhangtaoSentimentSelect.addEventListener('change', function () {
    zhangtaoKeyword = zhangtaoSearchInput.value.trim();
    zhangtaoSentiment = zhangtaoSentimentSelect.value;
    zhangtaoPage = 1;
    zhangtaoLoad();
  });
  zhangtaoResetBtn.addEventListener('click', function () {
    zhangtaoSearchInput.value = '';
    zhangtaoSentimentSelect.value = '';
    zhangtaoKeyword = '';
    zhangtaoSentiment = '';
    zhangtaoPage = 1;
    zhangtaoLoad();
  });
  zhangtaoAddBtn.addEventListener('click', function () {
    zhangtaoOpenForm(null);
  });

  console.log('[zhangtao-admin-reviews] 评论管理模块已就绪（实体：MySQL 表 zhangtao_reviews）');
  zhangtaoLoad();
})();
