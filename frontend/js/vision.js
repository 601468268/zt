/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：图片识别页逻辑（请求与响应数据全部输出到浏览器控制台）
 */
(function () {
  'use strict';

  var zhangtaoBox = document.getElementById('zhangtaoVisionUploadBox');
  var zhangtaoFileInput = document.getElementById('zhangtaoVisionFile');
  var zhangtaoPickBtn = document.getElementById('zhangtaoVisionPickBtn');
  var zhangtaoProgress = document.getElementById('zhangtaoVisionProgress');
  var zhangtaoQuestionWrap = document.getElementById('zhangtaoVisionQuestionWrap');
  var zhangtaoQuestion = document.getElementById('zhangtaoVisionQuestion');
  var zhangtaoAnalyzeBtn = document.getElementById('zhangtaoVisionAnalyzeBtn');
  var zhangtaoPreviewWrap = document.getElementById('zhangtaoVisionPreviewWrap');
  var zhangtaoPreview = document.getElementById('zhangtaoVisionPreview');
  var zhangtaoResult = document.getElementById('zhangtaoVisionResult');
  var zhangtaoHistory = document.getElementById('zhangtaoVisionHistory');
  var zhangtaoCount = document.getElementById('zhangtaoVisionCount');

  var zhangtaoPendingFile = null; // 等待识别的文件

  if (!zhangtaoBox) return;

  function zhangtaoFormatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  function zhangtaoFormatTime(str) {
    try {
      var d = new Date(str);
      return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    } catch (e) { return str; }
  }

  function zhangtaoSetProgress(msg, ok) {
    zhangtaoProgress.textContent = msg || '';
    zhangtaoProgress.className = 'zhangtao_upload_progress' +
      (ok === false ? ' zhangtao_upload_progress_err' : ok ? ' zhangtao_upload_progress_ok' : '');
  }

  /* ---------- 选择图片 ---------- */
  zhangtaoPickBtn.addEventListener('click', function () {
    zhangtaoFileInput.click();
  });

  zhangtaoFileInput.addEventListener('change', function () {
    if (zhangtaoFileInput.files && zhangtaoFileInput.files.length > 0) {
      zhangtaoSelectImage(zhangtaoFileInput.files[0]);
    }
    zhangtaoFileInput.value = '';
  });

  /* ---------- 拖拽 ---------- */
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
      zhangtaoSelectImage(files[0]);
    }
  });

  /* ---------- 选择后的本地校验与预览 ---------- */
  function zhangtaoSelectImage(file) {
    console.log('[zhangtao-vision] 选中图片：', {
      文件名: file.name,
      大小: zhangtaoFormatSize(file.size),
      类型: file.type || '(未知)'
    });

    if (file.type.indexOf('image/') !== 0) {
      console.error('[zhangtao-vision] 文件不是图片：', file.name);
      zhangtaoSetProgress('请选择图片文件（JPG / PNG / GIF / WebP / BMP）', false);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      console.error('[zhangtao-vision] 图片超限：', file.size, 'bytes');
      zhangtaoSetProgress('图片超过 5MB 限制', false);
      return;
    }

    zhangtaoPendingFile = file;
    var reader = new FileReader();
    reader.onload = function (e) {
      zhangtaoPreview.src = e.target.result;
      zhangtaoPreviewWrap.style.display = 'block';
    };
    reader.readAsDataURL(file);

    zhangtaoQuestionWrap.style.display = 'block';
    zhangtaoSetProgress('已选择：' + file.name + '（' + zhangtaoFormatSize(file.size) + '），点击"开始识别"', true);
  }

  /* ---------- 识别 ---------- */
  zhangtaoAnalyzeBtn.addEventListener('click', function () {
    if (!zhangtaoPendingFile) {
      zhangtaoSetProgress('请先选择一张图片', false);
      return;
    }
    var fd = new FormData();
    fd.append('file', zhangtaoPendingFile);
    var q = zhangtaoQuestion.value.trim();
    if (q) {
      fd.append('question', q);
      console.log('[zhangtao-vision] 自定义问题：', q);
    }

    zhangtaoSetProgress('正在识别图片…（调用 Qwen3-VL 视觉大模型，请稍候）');
    zhangtaoAnalyzeBtn.disabled = true;

    console.log('[zhangtao-vision] 开始识别 → POST /api/vision/analyze');
    fetch('/api/vision/analyze', { method: 'POST', body: fd })
      .then(function (res) {
        console.log('[zhangtao-vision] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        zhangtaoAnalyzeBtn.disabled = false;
        console.log('[zhangtao-vision] 识别返回数据：', result);
        if (result.code === 0) {
          console.log('[zhangtao-vision] 识别模型：', result.data.model);
          console.log('[zhangtao-vision] 数据来源：识别结果来自 Qwen/Qwen3-VL-8B-Instruct 视觉大模型；记录已写入 MySQL zhangtao_vision_records 表');
          zhangtaoSetProgress('识别完成！', true);
          zhangtaoRenderResult(result.data);
          zhangtaoRefreshHistory();
        } else {
          console.error('[zhangtao-vision] 识别失败：', result.msg);
          zhangtaoSetProgress('识别失败：' + result.msg, false);
        }
      })
      .catch(function (err) {
        zhangtaoAnalyzeBtn.disabled = false;
        console.error('[zhangtao-vision] 识别请求异常：', err);
        zhangtaoSetProgress('网络错误：' + err.message, false);
      });
  });

  /* ---------- 渲染识别结果 ---------- */
  function zhangtaoRenderResult(data) {
    zhangtaoResult.innerHTML = '';

    var meta = document.createElement('p');
    meta.className = 'zhangtao_record_meta';
    meta.textContent = '图片：' + data.fileName + '  ·  识别模型：' + data.model;
    zhangtaoResult.appendChild(meta);

    var desc = document.createElement('div');
    desc.className = 'zhangtao_vision_desc';
    data.description.split('\n').forEach(function (line) {
      var p = document.createElement('p');
      p.textContent = line;
      desc.appendChild(p);
    });
    zhangtaoResult.appendChild(desc);
  }

  /* ---------- 历史记录 ---------- */
  function zhangtaoRefreshHistory() {
    console.log('[zhangtao-vision] 请求识别历史 → GET /api/vision/list');
    fetch('/api/vision/list')
      .then(function (r) { return r.json(); })
      .then(function (result) {
        console.log('[zhangtao-vision] 识别历史返回：', result);
        if (result.code !== 0) {
          console.error('[zhangtao-vision] 历史加载失败：', result.msg);
          zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + result.msg + '</p>';
          return;
        }
        var records = result.data.records || [];
        console.log('[zhangtao-vision] 数据来源：MySQL 数据库 zhangtao_project · zhangtao_vision_records 表');
        console.table(records.map(function (r) {
          return { 记录ID: r.id, 图片名: r.imageName, 识别时间: r.createdAt, 结果摘要: (r.description || '').slice(0, 30) + '…' };
        }));
        zhangtaoCount.textContent = '共 ' + records.length + ' 条识别记录（最近 20 条）· 来源：MySQL zhangtao_vision_records 表';

        if (records.length === 0) {
          zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">还没有识别记录</p>';
          return;
        }

        zhangtaoHistory.innerHTML = '';
        records.forEach(function (r) {
          var item = document.createElement('div');
          item.className = 'zhangtao_record_item';

          var head = document.createElement('div');
          head.className = 'zhangtao_record_head';
          var name = document.createElement('h3');
          name.textContent = r.imageName;
          var time = document.createElement('span');
          time.className = 'zhangtao_record_time';
          time.textContent = zhangtaoFormatTime(r.createdAt);
          head.appendChild(name);
          head.appendChild(time);
          item.appendChild(head);

          var body = document.createElement('div');
          body.className = 'zhangtao_record_body';
          body.textContent = r.description || '';
          item.appendChild(body);

          zhangtaoHistory.appendChild(item);
        });
      })
      .catch(function (err) {
        console.error('[zhangtao-vision] 历史请求异常：', err);
        zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + err.message + '</p>';
      });
  }

  console.log('[zhangtao-vision] 图片识别页已加载');
  zhangtaoRefreshHistory();
})();
