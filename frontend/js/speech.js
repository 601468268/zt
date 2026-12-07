/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：语音识别页逻辑
 *       - 使用浏览器原生 getUserMedia + Web Audio 录制 WAV（16bit PCM，无第三方库）
 *       - 上传到后端调用 SenseVoiceSmall 转写，可选 DeepSeek 大模型整理润色
 *       - 请求与响应数据全部输出到浏览器控制台
 */
(function () {
  'use strict';

  var zhangtaoRecordBtn = document.getElementById('zhangtaoSpeechRecordBtn');
  var zhangtaoRecordIcon = document.getElementById('zhangtaoSpeechRecordIcon');
  var zhangtaoStatus = document.getElementById('zhangtaoSpeechStatus');
  var zhangtaoTimer = document.getElementById('zhangtaoSpeechTimer');
  var zhangtaoProgress = document.getElementById('zhangtaoSpeechProgress');
  var zhangtaoPolish = document.getElementById('zhangtaoSpeechPolish');
  var zhangtaoFileInput = document.getElementById('zhangtaoSpeechFile');
  var zhangtaoPickBtn = document.getElementById('zhangtaoSpeechPickBtn');
  var zhangtaoResult = document.getElementById('zhangtaoSpeechResult');
  var zhangtaoHistory = document.getElementById('zhangtaoSpeechHistory');
  var zhangtaoCount = document.getElementById('zhangtaoSpeechCount');

  if (!zhangtaoRecordBtn) return;

  var zhangtaoAudioCtx = null;
  var zhangtaoProcessor = null;
  var zhangtaoStream = null;
  var zhangtaoChunks = [];       // Float32Array 片段集合
  var zhangtaoRecording = false;
  var zhangtaoTimerId = null;
  var zhangtaoSeconds = 0;
  var zhangtaoSampleRate = 48000;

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

  function zhangtaoUpdateTimer() {
    var m = Math.floor(zhangtaoSeconds / 60);
    var s = zhangtaoSeconds % 60;
    zhangtaoTimer.textContent = (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
  }

  /* ---------- 把录制的 Float32 采样编码为标准 WAV（16bit PCM 单声道） ---------- */
  function zhangtaoEncodeWav(sampleRate) {
    // 合并所有片段
    var totalLen = 0;
    zhangtaoChunks.forEach(function (c) { totalLen += c.length; });
    var merged = new Float32Array(totalLen);
    var offset = 0;
    zhangtaoChunks.forEach(function (c) {
      merged.set(c, offset);
      offset += c.length;
    });

    // 转 16bit PCM
    var pcm = new Int16Array(merged.length);
    for (var i = 0; i < merged.length; i++) {
      var s = Math.max(-1, Math.min(1, merged[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }

    var buffer = new ArrayBuffer(44 + pcm.length * 2);
    var view = new DataView(buffer);
    function writeStr(off, str) {
      for (var k = 0; k < str.length; k++) view.setUint8(off + k, str.charCodeAt(k));
    }
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + pcm.length * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);          // fmt 块大小
    view.setUint16(20, 1, true);           // PCM 编码
    view.setUint16(22, 1, true);           // 单声道
    view.setUint32(24, sampleRate, true);  // 采样率
    view.setUint32(28, sampleRate * 2, true); // 字节率
    view.setUint16(32, 2, true);           // 块对齐
    view.setUint16(34, 16, true);          // 位深
    writeStr(36, 'data');
    view.setUint32(40, pcm.length * 2, true);
    new Int16Array(buffer, 44).set(pcm);
    return new Blob([buffer], { type: 'audio/wav' });
  }

  /* ---------- 开始录音 ---------- */
  zhangtaoRecordBtn.addEventListener('click', function () {
    if (zhangtaoRecording) {
      zhangtaoStopRecording();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      console.error('[zhangtao-speech] 当前浏览器不支持录音（需 HTTPS 或 localhost 环境）');
      zhangtaoSetProgress('当前浏览器不支持录音，请使用 Edge / Chrome 访问', false);
      return;
    }
    zhangtaoStartRecording();
  });

  function zhangtaoStartRecording() {
    zhangtaoSetProgress('');
    zhangtaoStatus.textContent = '正在申请麦克风权限…';
    console.log('[zhangtao-speech] 请求麦克风权限');

    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(function (stream) {
        zhangtaoStream = stream;
        zhangtaoAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
        zhangtaoSampleRate = zhangtaoAudioCtx.sampleRate || 48000;
        var source = zhangtaoAudioCtx.createMediaStreamSource(stream);

        // ScriptProcessor 采集单声道 PCM（采样率与 AudioContext 一致）
        zhangtaoProcessor = zhangtaoAudioCtx.createScriptProcessor(4096, 1, 1);
        zhangtaoProcessor.onaudioprocess = function (e) {
          if (zhangtaoRecording) {
            zhangtaoChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
          }
        };
        source.connect(zhangtaoProcessor);
        zhangtaoProcessor.connect(zhangtaoAudioCtx.destination);

        zhangtaoChunks = [];
        zhangtaoRecording = true;
        zhangtaoSeconds = 0;
        zhangtaoUpdateTimer();
        zhangtaoTimerId = setInterval(function () {
          zhangtaoSeconds++;
          zhangtaoUpdateTimer();
        }, 1000);

        zhangtaoRecordBtn.classList.add('zhangtao_record_btn_active');
        zhangtaoRecordIcon.textContent = '⏹';
        zhangtaoStatus.textContent = '正在录音，再次点击按钮结束…（采样率 ' + zhangtaoSampleRate + 'Hz）';
        console.log('[zhangtao-speech] 录音已开始，采样率：', zhangtaoSampleRate);
      })
      .catch(function (err) {
        console.error('[zhangtao-speech] 麦克风授权失败：', err);
        zhangtaoStatus.textContent = '点击麦克风按钮开始录音';
        zhangtaoSetProgress('无法获取麦克风权限：' + (err.name || err.message), false);
      });
  }

  function zhangtaoStopRecording() {
    zhangtaoRecording = false;
    if (zhangtaoTimerId) {
      clearInterval(zhangtaoTimerId);
      zhangtaoTimerId = null;
    }
    if (zhangtaoProcessor) {
      try { zhangtaoProcessor.disconnect(); } catch (e) { }
      zhangtaoProcessor = null;
    }
    if (zhangtaoStream) {
      zhangtaoStream.getTracks().forEach(function (t) { t.stop(); });
      zhangtaoStream = null;
    }
    if (zhangtaoAudioCtx) {
      try { zhangtaoAudioCtx.close(); } catch (e) { }
      zhangtaoAudioCtx = null;
    }

    zhangtaoRecordBtn.classList.remove('zhangtao_record_btn_active');
    zhangtaoRecordIcon.textContent = '🎙️';
    zhangtaoStatus.textContent = '点击麦克风按钮开始录音';

    if (zhangtaoChunks.length === 0 || zhangtaoSeconds < 1) {
      zhangtaoSetProgress('录音时间太短，请重新录制', false);
      return;
    }

    var wavBlob = zhangtaoEncodeWav(zhangtaoSampleRate);
    var name = '录音_' + zhangtaoNowName() + '.wav';
    console.log('[zhangtao-speech] 录音结束：时长 ' + zhangtaoSeconds + ' 秒，WAV 大小 ' + (wavBlob.size / 1024).toFixed(1) + 'KB');
    zhangtaoUploadAudio(wavBlob, name, 'audio/wav');
  }

  function zhangtaoNowName() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  /* ---------- 上传音频文件（也可直接选择本地音频） ---------- */
  zhangtaoPickBtn.addEventListener('click', function () {
    zhangtaoFileInput.click();
  });

  zhangtaoFileInput.addEventListener('change', function () {
    if (zhangtaoFileInput.files && zhangtaoFileInput.files.length > 0) {
      var f = zhangtaoFileInput.files[0];
      console.log('[zhangtao-speech] 选中音频文件：', f.name, f.size + 'B', f.type);
      if (f.size > 15 * 1024 * 1024) {
        zhangtaoSetProgress('音频超过 15MB 限制', false);
      } else {
        zhangtaoUploadAudio(f, f.name, f.type || 'audio/wav');
      }
    }
    zhangtaoFileInput.value = '';
  });

  function zhangtaoUploadAudio(blob, name, mime) {
    zhangtaoSetProgress('正在上传并转写：' + name + '…');

    var fd = new FormData();
    fd.append('file', blob, name);
    if (zhangtaoPolish.checked) {
      fd.append('polish', '1');
    }

    console.log('[zhangtao-speech] 开始转写 → POST /api/speech/transcribe（AI 整理：' + zhangtaoPolish.checked + '）');
    fetch('/api/speech/transcribe', { method: 'POST', body: fd })
      .then(function (res) {
        console.log('[zhangtao-speech] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-speech] 转写返回数据：', result);
        if (result.code === 0) {
          console.log('[zhangtao-speech] 转写模型：', result.data.model);
          console.log('[zhangtao-speech] 数据来源：转写结果来自 FunAudioLLM/SenseVoiceSmall 语音大模型' + (result.data.polished ? '，整理润色来自 DeepSeek-V4-Flash' : '') + '；记录已写入 MySQL zhangtao_speech_records 表');
          zhangtaoSetProgress('转写完成！', true);
          zhangtaoRenderResult(result.data);
          zhangtaoRefreshHistory();
        } else {
          console.error('[zhangtao-speech] 转写失败：', result.msg);
          zhangtaoSetProgress('转写失败：' + result.msg, false);
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-speech] 转写请求异常：', err);
        zhangtaoSetProgress('网络错误：' + err.message, false);
      });
  }

  /* ---------- 渲染转写结果 ---------- */
  function zhangtaoRenderResult(data) {
    zhangtaoResult.innerHTML = '';

    var meta = document.createElement('p');
    meta.className = 'zhangtao_record_meta';
    meta.textContent = '音频：' + data.fileName + '  ·  转写模型：' + data.model;
    zhangtaoResult.appendChild(meta);

    var block = document.createElement('div');
    block.className = 'zhangtao_speech_text';
    var label = document.createElement('strong');
    label.textContent = '转写原文';
    block.appendChild(label);
    var p1 = document.createElement('p');
    p1.textContent = data.text || '（未识别到语音内容）';
    block.appendChild(p1);
    zhangtaoResult.appendChild(block);

    if (data.polished) {
      var block2 = document.createElement('div');
      block2.className = 'zhangtao_speech_text';
      var label2 = document.createElement('strong');
      label2.textContent = 'AI 智能整理';
      block2.appendChild(label2);
      var p2 = document.createElement('p');
      p2.textContent = data.polished;
      block2.appendChild(p2);
      zhangtaoResult.appendChild(block2);
    }
  }

  /* ---------- 历史记录 ---------- */
  function zhangtaoRefreshHistory() {
    console.log('[zhangtao-speech] 请求转写历史 → GET /api/speech/list');
    fetch('/api/speech/list')
      .then(function (r) { return r.json(); })
      .then(function (result) {
        console.log('[zhangtao-speech] 转写历史返回：', result);
        if (result.code !== 0) {
          console.error('[zhangtao-speech] 历史加载失败：', result.msg);
          zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + result.msg + '</p>';
          return;
        }
        var records = result.data.records || [];
        console.log('[zhangtao-speech] 数据来源：MySQL 数据库 zhangtao_project · zhangtao_speech_records 表');
        console.table(records.map(function (r) {
          return { 记录ID: r.id, 音频名: r.audioName, 转写时间: r.createdAt, 内容: (r.transcript || '').slice(0, 30) + '…' };
        }));
        zhangtaoCount.textContent = '共 ' + records.length + ' 条转写记录（最近 20 条）· 来源：MySQL zhangtao_speech_records 表';

        if (records.length === 0) {
          zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">还没有转写记录</p>';
          return;
        }

        zhangtaoHistory.innerHTML = '';
        records.forEach(function (r) {
          var item = document.createElement('div');
          item.className = 'zhangtao_record_item';

          var head = document.createElement('div');
          head.className = 'zhangtao_record_head';
          var name = document.createElement('h3');
          name.textContent = r.audioName;
          var time = document.createElement('span');
          time.className = 'zhangtao_record_time';
          time.textContent = zhangtaoFormatTime(r.createdAt);
          head.appendChild(name);
          head.appendChild(time);
          item.appendChild(head);

          var body = document.createElement('div');
          body.className = 'zhangtao_record_body';
          body.textContent = r.transcript || '（无内容）';
          item.appendChild(body);

          zhangtaoHistory.appendChild(item);
        });
      })
      .catch(function (err) {
        console.error('[zhangtao-speech] 历史请求异常：', err);
        zhangtaoHistory.innerHTML = '<p class="zhangtao_kb_empty">加载失败：' + err.message + '</p>';
      });
  }

  console.log('[zhangtao-speech] 语音识别页已加载');
  zhangtaoRefreshHistory();
})();
