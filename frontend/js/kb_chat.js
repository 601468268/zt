/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：知识库客服页逻辑（含检索来源标注；数据输出到控制台）
 */
(function () {
  'use strict';

  var zhangtaoChatArea = document.getElementById('zhangtaoKbChatArea');
  var zhangtaoInput = document.getElementById('zhangtaoKbChatInput');
  var zhangtaoSendBtn = document.getElementById('zhangtaoKbChatSendBtn');
  var zhangtaoResetBtn = document.getElementById('zhangtaoKbChatResetBtn');
  var zhangtaoStatus = document.getElementById('zhangtaoKbChatStatus');

  if (!zhangtaoChatArea) return;

  var zhangtaoSessionId = '';
  var zhangtaoBusy = false;

  console.log('[zhangtao-kb-chat] 知识库客服页已加载');

  function zhangtaoAddBubble(text, role, extra) {
    var bubble = document.createElement('div');
    bubble.className = 'zhangtao_chat_bubble ' + (role === 'user' ? 'zhangtao_chat_user' : 'zhangtao_chat_bot');
    bubble.textContent = text;
    if (extra && extra.length) {
      var src = document.createElement('div');
      src.style.cssText = 'margin-top:8px;font-size:11px;color:#9db9ff;';
      src.textContent = '检索来源：' + extra.join(' / ');
      bubble.appendChild(src);
    }
    zhangtaoChatArea.appendChild(bubble);
    zhangtaoChatArea.scrollTop = zhangtaoChatArea.scrollHeight;
  }

  function zhangtaoSend() {
    var zhangtaoText = zhangtaoInput.value.trim();
    if (!zhangtaoText || zhangtaoBusy) return;

    zhangtaoBusy = true;
    zhangtaoSendBtn.disabled = true;
    zhangtaoStatus.textContent = '正在检索知识库…';
    zhangtaoAddBubble(zhangtaoText, 'user');
    zhangtaoInput.value = '';

    var zhangtaoPayload = { message: zhangtaoText, sessionId: zhangtaoSessionId };
    console.log('[zhangtao-kb-chat] 请求参数：', zhangtaoPayload);
    console.log('[zhangtao-kb-chat] 发起请求 → POST /api/kb-chat');

    fetch('/api/kb-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zhangtaoPayload)
    })
      .then(function (res) {
        console.log('[zhangtao-kb-chat] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-kb-chat] 服务器返回数据：', result);
        zhangtaoBusy = false;
        zhangtaoSendBtn.disabled = false;

        if (result.code === 0) {
          var d = result.data;
          console.log('[zhangtao-kb-chat] 数据来源：知识库本地索引 backend/data/zhangtao_kb_store.json（检索片段）+ 大模型 API DeepSeek-V4-Flash（生成回答）');
          zhangtaoSessionId = d.sessionId;
          var sources = (d.retrieved || []).map(function (r) {
            return r.sourceFile + '（相关度 ' + r.score + '）';
          });
          zhangtaoAddBubble(d.reply, 'bot', sources);
          zhangtaoStatus.textContent = '检索 ' + (d.retrieved || []).length + ' 个片段 · 历史 ' + d.historyCount + ' 条';
        } else {
          console.error('[zhangtao-kb-chat] 请求失败：', result.msg);
          zhangtaoAddBubble('【出错了】' + result.msg, 'bot');
          zhangtaoStatus.textContent = '';
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-kb-chat] 请求异常：', err);
        zhangtaoBusy = false;
        zhangtaoSendBtn.disabled = false;
        zhangtaoAddBubble('【网络错误】' + err.message, 'bot');
        zhangtaoStatus.textContent = '';
      });
  }

  zhangtaoSendBtn.addEventListener('click', zhangtaoSend);

  zhangtaoInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      zhangtaoSend();
    }
  });

  zhangtaoResetBtn.addEventListener('click', function () {
    console.log('[zhangtao-kb-chat] 重置会话 → POST /api/kb-chat/reset');
    fetch('/api/kb-chat/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: zhangtaoSessionId })
    })
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-kb-chat] 重置返回：', result);
        zhangtaoSessionId = (result.data && result.data.sessionId) || '';
        zhangtaoChatArea.innerHTML = '';
        zhangtaoAddBubble('会话已重置，请继续提问。', 'bot');
        zhangtaoStatus.textContent = '';
      })
      .catch(function (err) {
        console.error('[zhangtao-kb-chat] 重置异常：', err);
      });
  });
})();
