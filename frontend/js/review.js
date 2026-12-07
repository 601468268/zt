/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：商业评论情感分析页逻辑
 *       - 上传 Excel → POST /api/review/upload
 *       - 原生 Canvas 绘制饼状图（好评/中评/差评）
 *       - 展示有价值的精选评论（featured）
 *       - 历史批次下拉切换；所有数据输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoBox = document.getElementById('zhangtaoReviewUploadBox');
  var zhangtaoFileInput = document.getElementById('zhangtaoReviewFile');
  var zhangtaoPickBtn = document.getElementById('zhangtaoReviewPickBtn');
  var zhangtaoProgress = document.getElementById('zhangtaoReviewProgress');
  var zhangtaoResult = document.getElementById('zhangtaoReviewResult');
  var zhangtaoBatchSelect = document.getElementById('zhangtaoReviewBatchSelect');

  if (!zhangtaoBox) return;

  var zhangtaoBatches = [];
  var zhangtaoCurrentBatch = null;
  var zhangtaoFilter = 'all'; // all / positive / neutral / negative / featured

  var zhangtaoSentimentText = { positive: '好评', neutral: '中评', negative: '差评' };
  var zhangtaoSentimentColors = {
    positive: '#2ecc71',
    neutral: '#f39c12',
    negative: '#e74c3c'
  };

  console.log('[zhangtao-review] 商业评论情感分析页已加载');

  function zhangtaoSetProgress(msg, ok) {
    zhangtaoProgress.textContent = msg || '';
    zhangtaoProgress.className = 'zhangtao_upload_progress' +
      (ok === false ? ' zhangtao_upload_progress_err' : ok ? ' zhangtao_upload_progress_ok' : '');
  }

  function zhangtaoFormatTime(isoStr) {
    try {
      var d = new Date(isoStr);
      return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    } catch (e) { return isoStr; }
  }

  /* ---------- 文件选择与上传 ---------- */
  zhangtaoPickBtn.addEventListener('click', function () {
    zhangtaoFileInput.click();
  });

  zhangtaoFileInput.addEventListener('change', function () {
    if (zhangtaoFileInput.files && zhangtaoFileInput.files.length > 0) {
      zhangtaoUploadFile(zhangtaoFileInput.files[0]);
    }
    zhangtaoFileInput.value = '';
  });

  zhangtaoBox.addEventListener('dragover', function (e) {
    e.preventDefault();
    zhangtaoBox.classList.add('zhangtao_upload_box_active');
  });
  zhangtaoBox.addEventListener('dragleave', function () {
    zhangtaoBox.classList.remove('zhangtao_upload_box_active');
  });
  zhangtaoBox.addEventListener('drop', function (e) {
    e.preventDefault();
    zhangtaoBox.classList.remove('zhangtao_upload_box_active');
    var files = e.dataTransfer.files;
    if (files && files.length > 0) {
      zhangtaoUploadFile(files[0]);
    }
  });

  function zhangtaoUploadFile(file) {
    var name = file.name.toLowerCase();
    console.log('[zhangtao-review] 选中文件：', {
      文件名: file.name,
      大小: file.size + ' bytes',
      类型: file.type || '(未知)'
    });

    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      console.error('[zhangtao-review] 扩展名不支持：', file.name);
      zhangtaoSetProgress('仅支持 .xlsx / .xls 格式的 Excel 文件', false);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      console.error('[zhangtao-review] 文件超限：', file.size, 'bytes');
      zhangtaoSetProgress('文件超过 10MB 限制', false);
      return;
    }

    zhangtaoSetProgress('正在上传并分析：' + file.name + '…（LLM 逐条判定中，请稍候）');
    zhangtaoBox.classList.add('zhangtao_upload_box_active');

    var fd = new FormData();
    fd.append('file', file);

    console.log('[zhangtao-review] 开始上传 → POST /api/review/upload');
    fetch('/api/review/upload', { method: 'POST', body: fd })
      .then(function (res) {
        console.log('[zhangtao-review] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-review] 分析返回数据：', result);
        zhangtaoBox.classList.remove('zhangtao_upload_box_active');
        if (result.code === 0) {
          zhangtaoSetProgress('分析完成！共 ' + result.data.stats.total + ' 条评论（LLM 调用 ' +
            result.data.llmCallCount + ' 次）', true);
          zhangtaoLoadBatches();
        } else {
          console.error('[zhangtao-review] 分析失败：', result.msg);
          zhangtaoSetProgress('分析失败：' + result.msg, false);
        }
      })
      .catch(function (err) {
        zhangtaoBox.classList.remove('zhangtao_upload_box_active');
        console.error('[zhangtao-review] 上传异常：', err);
        zhangtaoSetProgress('网络错误：' + err.message, false);
      });
  }

  /* ---------- 批次加载 ---------- */
  function zhangtaoLoadBatches() {
    console.log('[zhangtao-review] 请求批次列表 → GET /api/review/list');
    fetch('/api/review/list')
      .then(function (r) { return r.json(); })
      .then(function (result) {
        console.log('[zhangtao-review] 批次列表返回：', result);
        if (result.code !== 0) {
          console.error('[zhangtao-review] 批次列表加载失败：', result.msg);
          return;
        }
        zhangtaoBatches = result.data.batches || [];
        console.log('[zhangtao-review] 数据来源：MySQL 数据库 zhangtao_project · zhangtao_review_batches 表（批次）+ zhangtao_reviews 表（评论详情）');
        console.log('[zhangtao-review] 共 ' + zhangtaoBatches.length + ' 个历史批次');

        zhangtaoBatchSelect.innerHTML = '';
        zhangtaoBatches.forEach(function (b, i) {
          var opt = document.createElement('option');
          opt.value = String(i);
          opt.textContent = b.fileName + '（' + b.stats.total + ' 条 · ' + zhangtaoFormatTime(b.createdAt) + '）';
          zhangtaoBatchSelect.appendChild(opt);
        });

        if (zhangtaoBatches.length > 0) {
          zhangtaoBatchSelect.value = '0';
          zhangtaoRenderBatch(zhangtaoBatches[0]);
        } else {
          zhangtaoResult.innerHTML = '<p class="zhangtao_kb_empty">暂无分析结果，请先上传 Excel 评论文件</p>';
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-review] 批次列表请求异常：', err);
      });
  }

  zhangtaoBatchSelect.addEventListener('change', function () {
    var idx = Number(zhangtaoBatchSelect.value);
    if (!isNaN(idx) && zhangtaoBatches[idx]) {
      zhangtaoFilter = 'all';
      zhangtaoRenderBatch(zhangtaoBatches[idx]);
    }
  });

  /* ---------- 渲染 ---------- */
  function zhangtaoRenderBatch(batch) {
    zhangtaoCurrentBatch = batch;
    console.log('[zhangtao-review] 渲染批次：', {
      批次号: batch.batchNo,
      文件名: batch.fileName,
      统计: batch.stats,
      评论数: batch.reviews.length
    });

    zhangtaoResult.innerHTML = '';

    // 统计卡片
    var statsWrap = document.createElement('div');
    statsWrap.className = 'zhangtao_review_stats';
    statsWrap.appendChild(zhangtaoMakeStatCard('评论总数', batch.stats.total, ''));
    statsWrap.appendChild(zhangtaoMakeStatCard('好评', batch.stats.positive, 'zhangtao_stat_positive'));
    statsWrap.appendChild(zhangtaoMakeStatCard('中评', batch.stats.neutral, 'zhangtao_stat_neutral'));
    statsWrap.appendChild(zhangtaoMakeStatCard('差评', batch.stats.negative, 'zhangtao_stat_negative'));
    statsWrap.appendChild(zhangtaoMakeStatCard('精选评论', batch.stats.featured, 'zhangtao_stat_featured'));
    zhangtaoResult.appendChild(statsWrap);

    // 饼状图 + 图例
    var pieWrap = document.createElement('div');
    pieWrap.className = 'zhangtao_pie_wrap';
    var pieCanvas = document.createElement('canvas');
    pieCanvas.width = 220;
    pieCanvas.height = 220;
    pieCanvas.style.cssText = 'max-width:220px;';
    var legend = document.createElement('div');
    legend.className = 'zhangtao_pie_legend';
    ['positive', 'neutral', 'negative'].forEach(function (key) {
      var item = document.createElement('div');
      item.className = 'zhangtao_pie_legend_item';
      var dot = document.createElement('span');
      dot.className = 'zhangtao_pie_dot';
      dot.style.background = zhangtaoSentimentColors[key];
      var pct = batch.stats.total > 0 ? (batch.stats[key] / batch.stats.total * 100).toFixed(1) : '0.0';
      item.appendChild(dot);
      item.appendChild(document.createTextNode(zhangtaoSentimentText[key] + '：' + batch.stats[key] + ' 条（' + pct + '%）'));
      legend.appendChild(item);
    });
    pieWrap.appendChild(pieCanvas);
    pieWrap.appendChild(legend);
    zhangtaoResult.appendChild(pieWrap);
    zhangtaoDrawPie(pieCanvas, batch.stats);

    // 筛选按钮
    var filterRow = document.createElement('div');
    filterRow.className = 'zhangtao_filter_row';
    [
      ['all', '全部'],
      ['positive', '好评'],
      ['neutral', '中评'],
      ['negative', '差评'],
      ['featured', '精选评论']
    ].forEach(function (pair) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zhangtao_filter_btn' + (zhangtaoFilter === pair[0] ? ' zhangtao_filter_btn_active' : '');
      btn.textContent = pair[1];
      btn.setAttribute('data-filter', pair[0]);
      btn.addEventListener('click', function () {
        zhangtaoFilter = pair[0];
        zhangtaoRenderBatch(zhangtaoCurrentBatch);
      });
      filterRow.appendChild(btn);
    });
    zhangtaoResult.appendChild(filterRow);

    // 评论列表
    var list = document.createElement('div');
    list.className = 'zhangtao_review_list';
    var shown = batch.reviews.filter(function (r) {
      if (zhangtaoFilter === 'all') return true;
      if (zhangtaoFilter === 'featured') return r.featured;
      return r.sentiment === zhangtaoFilter;
    });

    console.log('[zhangtao-review] 当前筛选：' + zhangtaoFilter + '，显示 ' + shown.length + ' 条');
    console.table(shown.map(function (r) {
      return {
        评论内容: r.content.slice(0, 30) + (r.content.length > 30 ? '…' : ''),
        情感: zhangtaoSentimentText[r.sentiment],
        置信度: r.confidence,
        维度: r.aspects.join('/'),
        精选: r.featured ? '是' : '否'
      };
    }));

    if (shown.length === 0) {
      list.innerHTML = '<p class="zhangtao_kb_empty">该筛选条件下暂无评论</p>';
    } else {
      shown.forEach(function (r) {
        list.appendChild(zhangtaoMakeReviewItem(r));
      });
    }
    zhangtaoResult.appendChild(list);
  }

  function zhangtaoMakeStatCard(label, value, extraClass) {
    var card = document.createElement('div');
    card.className = 'zhangtao_stat_card' + (extraClass ? ' ' + extraClass : '');
    var b = document.createElement('b');
    b.textContent = value;
    var span = document.createElement('span');
    span.textContent = label;
    card.appendChild(b);
    card.appendChild(span);
    return card;
  }

  function zhangtaoMakeReviewItem(r) {
    var item = document.createElement('div');
    item.className = 'zhangtao_review_item';

    var top = document.createElement('div');
    top.className = 'zhangtao_review_item_top';

    var badge = document.createElement('span');
    badge.className = 'zhangtao_badge zhangtao_badge_' + r.sentiment;
    badge.textContent = zhangtaoSentimentText[r.sentiment];

    top.appendChild(badge);

    if (r.featured) {
      var featured = document.createElement('span');
      featured.className = 'zhangtao_badge zhangtao_badge_featured';
      featured.textContent = '精选';
      top.appendChild(featured);
    }

    (r.aspects || []).forEach(function (a) {
      var aspect = document.createElement('span');
      aspect.className = 'zhangtao_badge zhangtao_badge_aspect';
      aspect.textContent = a;
      top.appendChild(aspect);
    });

    var conf = document.createElement('span');
    conf.style.cssText = 'margin-left:auto;font-size:12px;color:#6f80a8;';
    conf.textContent = '置信度 ' + (r.confidence != null ? r.confidence.toFixed(2) : '-');
    top.appendChild(conf);

    var content = document.createElement('p');
    content.textContent = r.content;

    item.appendChild(top);
    item.appendChild(content);

    if (r.summary) {
      var summary = document.createElement('div');
      summary.className = 'zhangtao_review_summary';
      summary.textContent = '摘要：' + r.summary;
      item.appendChild(summary);
    }
    return item;
  }

  /* ---------- 原生 Canvas 饼状图 ---------- */
  function zhangtaoDrawPie(canvas, stats) {
    var ctx = canvas.getContext('2d');
    var cx = canvas.width / 2;
    var cy = canvas.height / 2;
    var radius = Math.min(cx, cy) - 14;
    var total = stats.total || 0;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (total === 0) {
      ctx.fillStyle = '#6f80a8';
      ctx.font = '14px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      ctx.fillText('暂无数据', cx, cy);
      return;
    }

    var startAngle = -Math.PI / 2;
    var keys = ['positive', 'neutral', 'negative'];
    var hasVisible = false;

    keys.forEach(function (key) {
      var count = stats[key] || 0;
      if (count <= 0) return;
      var sliceAngle = (count / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = zhangtaoSentimentColors[key];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      startAngle += sliceAngle;
      hasVisible = true;
    });

    if (hasVisible) {
      // 中心挖空做成环形 + 中心总数
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#141828';
      ctx.fill();
      ctx.fillStyle = '#e8ecf8';
      ctx.font = 'bold 22px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(total), cx, cy - 10);
      ctx.fillStyle = '#93a2c4';
      ctx.font = '12px "Microsoft YaHei"';
      ctx.fillText('条评论', cx, cy + 14);
    }
  }

  // 初始加载
  zhangtaoLoadBatches();
})();
