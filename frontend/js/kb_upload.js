/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库上传页逻辑（请求与响应数据全部输出到浏览器控制台）
 */
(function () {
  'use strict';

  var zhangtaoBox = document.getElementById('zhangtaoKbUploadBox');
  var zhangtaoFileInput = document.getElementById('zhangtaoKbFile');
  var zhangtaoPickBtn = document.getElementById('zhangtaoKbPickBtn');
  var zhangtaoProgress = document.getElementById('zhangtaoKbProgress');
  var zhangtaoList = document.getElementById('zhangtaoKbList');
  var zhangtaoCount = document.getElementById('zhangtaoKbFileCount');

  if (!zhangtaoBox) return;

  function zhangtaoFormatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  function zhangtaoFormatTime(isoStr) {
    try {
      var d = new Date(isoStr);
      return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    } catch (e) { return isoStr; }
  }

  function zhangtaoSetProgress(msg, ok) {
    zhangtaoProgress.textContent = msg || '';
    zhangtaoProgress.className = 'zhangtao_upload_progress' +
      (ok === false ? ' zhangtao_upload_progress_err' : ok ? ' zhangtao_upload_progress_ok' : '');
  }

  /* ---------- 文件选择 ---------- */
  zhangtaoPickBtn.addEventListener('click', function () {
    zhangtaoFileInput.click();
  });

  zhangtaoFileInput.addEventListener('change', function () {
    if (zhangtaoFileInput.files && zhangtaoFileInput.files.length > 0) {
      zhangtaoUploadFile(zhangtaoFileInput.files[0]);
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
      zhangtaoUploadFile(files[0]);
    }
  });

  /* ---------- 上传 ---------- */
  function zhangtaoUploadFile(file) {
    var name = file.name.toLowerCase();
    console.log('[zhangtao-kb] 选中文件：', {
      文件名: file.name,
      大小: zhangtaoFormatSize(file.size),
      类型: file.type || '(未知)'
    });

    if (!name.endsWith('.txt') && !name.endsWith('.pdf')) {
      console.error('[zhangtao-kb] 扩展名不支持：', file.name);
      zhangtaoSetProgress('仅支持 .txt / .pdf 文件', false);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      console.error('[zhangtao-kb] 文件超限：', file.size, 'bytes');
      zhangtaoSetProgress('文件超过 5MB 限制', false);
      return;
    }

    zhangtaoSetProgress('正在上传并解析：' + file.name + '…');
    zhangtaoBox.classList.add('zhangtao_upload_box_active');

    var fd = new FormData();
    fd.append('file', file);

    console.log('[zhangtao-kb] 开始上传 → POST /api/kb/upload');
    fetch('/api/kb/upload', { method: 'POST', body: fd })
      .then(function (res) {
        console.log('[zhangtao-kb] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-kb] 上传返回数据：', result);
        zhangtaoBox.classList.remove('zhangtao_upload_box_active');
        if (result.code === 0) {
          var d = result.data;
          console.log('[zhangtao-kb] 解析结果 → 文件名：' + d.originalName +
            '，片段数：' + d.chunkCount + '，字数：' + d.totalChars + '，大小：' + d.size);
          zhangtaoSetProgress(
            '上传成功！' + d.originalName +
            '  解析为 ' + d.chunkCount + ' 个片段，共 ' + d.totalChars + ' 字',
            true);
          zhangtaoRefreshList();
        } else {
          console.error('[zhangtao-kb] 上传失败：', result.msg);
          zhangtaoSetProgress('上传失败：' + result.msg, false);
        }
      })
      .catch(function (err) {
        zhangtaoBox.classList.remove('zhangtao_upload_box_active');
        console.error('[zhangtao-kb] 上传异常：', err);
        zhangtaoSetProgress('网络错误：' + err.message, false);
      });
  }

  /* ---------- 列表 ---------- */
  function zhangtaoRefreshList() {
    console.log('[zhangtao-kb] 请求知识库列表 → GET /api/kb/list');
    fetch('/api/kb/list')
      .then(function (r) { return r.json(); })
      .then(function (result) {
        console.log('[zhangtao-kb] 知识库列表返回：', result);
        if (result.code !== 0) {
          console.error('[zhangtao-kb] 列表加载失败：', result.msg);
          zhangtaoList.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + result.msg + '</p>';
          return;
        }
        var files = result.data.files || [];
        console.log('[zhangtao-kb] 数据来源：本地知识库索引 backend/data/zhangtao_kb_store.json（JSON 文件存储，非 MySQL）');
        console.table(files.map(function (f) {
          return {
            文件ID: f.id,
            文件名: f.originalName,
            大小: zhangtaoFormatSize(f.size),
            片段数: f.chunkCount,
            字数: f.totalChars,
            上传时间: f.uploadTime
          };
        }));
        console.log('[zhangtao-kb] 共 ' + files.length + ' 个知识库文件');

        zhangtaoCount.textContent = '共 ' + files.length + ' 个文件 · 来源：本地索引 zhangtao_kb_store.json';

        if (files.length === 0) {
          zhangtaoList.innerHTML = '<p class="zhangtao_kb_empty">还没有上传任何知识库文件，快去上面上传吧！</p>';
          return;
        }

        zhangtaoList.innerHTML = '';
        files.forEach(function (f) {
          var item = document.createElement('div');
          item.className = 'zhangtao_kb_item';

          var head = document.createElement('div');
          head.className = 'zhangtao_kb_item_head';

          var icon = document.createElement('span');
          icon.className = 'zhangtao_kb_icon';
          icon.title = f.ext;
          icon.textContent = f.ext === '.pdf' ? 'PDF' : 'TXT';
          icon.style.cssText = 'font-size:11px;color:#9db9ff;border:1px solid rgba(126,162,255,.4);border-radius:6px;padding:2px 7px;';

          var title = document.createElement('h3');
          title.className = 'zhangtao_kb_item_name';
          title.textContent = f.originalName;

          var del = document.createElement('button');
          del.className = 'zhangtao_kb_del_btn';
          del.type = 'button';
          del.setAttribute('data-id', f.id);
          del.textContent = '删除';

          head.appendChild(icon);
          head.appendChild(title);
          head.appendChild(del);
          item.appendChild(head);

          var info = document.createElement('div');
          info.className = 'zhangtao_kb_item_info';
          info.textContent =
            '大小 ' + zhangtaoFormatSize(f.size) +
            '  ·  ' + f.chunkCount + ' 个片段' +
            '  ·  ' + f.totalChars + ' 字' +
            '  ·  上传 ' + zhangtaoFormatTime(f.uploadTime);
          item.appendChild(info);

          zhangtaoList.appendChild(item);
        });

        // 绑定删除按钮
        zhangtaoList.querySelectorAll('.zhangtao_kb_del_btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-id');
            var name = btn.closest('.zhangtao_kb_item').querySelector('.zhangtao_kb_item_name').textContent;
            if (!confirm('确定删除"' + name + '"？删除后无法恢复。')) return;
            zhangtaoDeleteFile(id);
          });
        });
      })
      .catch(function (err) {
        console.error('[zhangtao-kb] 列表请求异常：', err);
        zhangtaoList.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + err.message + '</p>';
      });
  }

  function zhangtaoDeleteFile(id) {
    console.log('[zhangtao-kb] 删除文件 → DELETE /api/kb/' + id);
    fetch('/api/kb/' + id, { method: 'DELETE' })
      .then(function (r) { return r.json(); })
      .then(function (result) {
        console.log('[zhangtao-kb] 删除返回：', result);
        if (result.code === 0) {
          zhangtaoSetProgress('删除成功', true);
          zhangtaoRefreshList();
        } else {
          console.error('[zhangtao-kb] 删除失败：', result.msg);
          zhangtaoSetProgress('删除失败：' + result.msg, false);
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-kb] 删除请求异常：', err);
        zhangtaoSetProgress('网络错误：' + err.message, false);
      });
  }

  // 初始加载
  console.log('[zhangtao-kb] 知识库上传页已加载');
  fetch('/api/kb/meta')
    .then(function (r) { return r.json(); })
    .then(function (meta) {
      console.log('[zhangtao-kb] 知识库元信息：', meta);
    })
    .catch(function (err) {
      console.error('[zhangtao-kb] 元信息请求异常：', err);
    });
  zhangtaoRefreshList();
})();
