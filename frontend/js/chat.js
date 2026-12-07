/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：AI 聊天页逻辑（多轮会话；请求与响应数据输出到控制台）
 */
(function () {
  'use strict';

  var zhangtaoChatArea = document.getElementById('zhangtaoChatArea');
  var zhangtaoInput = document.getElementById('zhangtaoChatInput');
  var zhangtaoSendBtn = document.getElementById('zhangtaoChatSendBtn');
  var zhangtaoResetBtn = document.getElementById('zhangtaoChatResetBtn');
  var zhangtaoStatus = document.getElementById('zhangtaoChatStatus');

  if (!zhangtaoChatArea) return;

  var zhangtaoSessionId = '';
  var zhangtaoBusy = false;

  console.log('[zhangtao-chat] AI 聊天页已加载');

  function zhangtaoAddBubble(text, role) {
    var bubble = document.createElement('div');
    bubble.className = 'zhangtao_chat_bubble ' + (role === 'user' ? 'zhangtao_chat_user' : 'zhangtao_chat_bot');
    bubble.textContent = text;
    zhangtaoChatArea.appendChild(bubble);
    zhangtaoChatArea.scrollTop = zhangtaoChatArea.scrollHeight;
  }

  function zhangtaoSetStatus(text) {
    zhangtaoStatus.textContent = text || '';
  }

  function zhangtaoSend() {
    var zhangtaoText = zhangtaoInput.value.trim();
    if (!zhangtaoText || zhangtaoBusy) return;
    if (zhangtaoText.length > 4000) {
      zhangtaoSetStatus('消息过长（最多 4000 字）');
      return;
    }

    zhangtaoBusy = true;
    zhangtaoSendBtn.disabled = true;
    zhangtaoSetStatus('正在思考…');
    zhangtaoAddBubble(zhangtaoText, 'user');
    zhangtaoInput.value = '';

    var zhangtaoPayload = { message: zhangtaoText, sessionId: zhangtaoSessionId };
    console.log('[zhangtao-chat] 请求参数：', zhangtaoPayload);
    console.log('[zhangtao-chat] 发起请求 → POST /api/ai/chat');

    fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zhangtaoPayload)
    })
      .then(function (res) {
        console.log('[zhangtao-chat] 响应状态：', res.status, res.statusText);
        return res.json();
      })
      .then(function (result) {
        console.log('[zhangtao-chat] 服务器返回数据：', result);
        zhangtaoBusy = false;
        zhangtaoSendBtn.disabled = false;

        if (result.code === 0) {
          console.log('[zhangtao-chat] 数据来源：大模型 API DeepSeek-V4-Flash（硅基流动），会话历史保存在后端内存会话池（未入库）');
          zhangtaoSessionId = result.data.sessionId;
          zhangtaoAddBubble(result.data.reply, 'bot');
          zhangtaoSetStatus('会话 ' + zhangtaoSessionId + ' · 历史 ' + result.data.historyCount + ' 条 · tokens ' +
            ((result.data.usage && result.data.usage.total_tokens) || '-'));
        } else {
          console.error('[zhangtao-chat] 请求失败：', result.msg);
          zhangtaoAddBubble('【出错了】' + result.msg, 'bot');
          zhangtaoSetStatus('');
        }
      })
      .catch(function (err) {
        console.error('[zhangtao-chat] 请求异常：', err);
        zhangtaoBusy = false;
        zhangtaoSendBtn.disabled = false;
        zhangtaoAddBubble('【网络错误】' + err.message, 'bot');
        zhangtaoSetStatus('');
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
    console.log('[zhangtao-chat] 重置会话 → POST /api/ai/chat/reset');
    fetch('/api/ai/chat/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: zhangtaoSessionId })
    })
      .then(function (res) { return res.json(); })
      .then(function (result) {
        console.log('[zhangtao-chat] 重置返回：', result);
        zhangtaoSessionId = (result.data && result.data.sessionId) || '';
        zhangtaoChatArea.innerHTML = '';
        zhangtaoAddBubble('会话已重置，有什么可以帮你的吗？', 'bot');
        zhangtaoSetStatus('');
      })
      .catch(function (err) {
        console.error('[zhangtao-chat] 重置异常：', err);
      });
  });
})();
