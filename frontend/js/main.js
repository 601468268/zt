/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-16 | 大模型：DeepSeek-V4-Pro
 * 说明：Canvas 粒子背景动画（原生 Canvas，无第三方库）
 *       所有页面共享：寻找 #zhangtao_bg_canvas 元素并启动动画
 */
(function () {
  'use strict';

  var zhangtaoCanvas = document.getElementById('zhangtao_bg_canvas');
  if (!zhangtaoCanvas) return;

  var zhangtaoCtx = zhangtaoCanvas.getContext('2d');
  var zhangtaoParticles = [];
  var zhangtaoW = 0;
  var zhangtaoH = 0;
  var zhangtaoRafId = null;

  function zhangtaoResize() {
    zhangtaoW = zhangtaoCanvas.width = window.innerWidth;
    zhangtaoH = zhangtaoCanvas.height = window.innerHeight;
  }

  function zhangtaoInitParticles() {
    zhangtaoParticles = [];
    var zhangtaoCount = Math.min(90, Math.floor(zhangtaoW * zhangtaoH / 16000));
    for (var i = 0; i < zhangtaoCount; i++) {
      zhangtaoParticles.push({
        x: Math.random() * zhangtaoW,
        y: Math.random() * zhangtaoH,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: Math.random() * 1.8 + 0.6
      });
    }
  }

  function zhangtaoDraw() {
    zhangtaoCtx.clearRect(0, 0, zhangtaoW, zhangtaoH);

    // 连线
    for (var i = 0; i < zhangtaoParticles.length; i++) {
      for (var j = i + 1; j < zhangtaoParticles.length; j++) {
        var a = zhangtaoParticles[i];
        var b = zhangtaoParticles[j];
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var dist = dx * dx + dy * dy;
        if (dist < 150 * 150) {
          var alpha = (1 - Math.sqrt(dist) / 150) * 0.35;
          zhangtaoCtx.strokeStyle = 'rgba(126, 162, 255, ' + alpha + ')';
          zhangtaoCtx.lineWidth = 0.7;
          zhangtaoCtx.beginPath();
          zhangtaoCtx.moveTo(a.x, a.y);
          zhangtaoCtx.lineTo(b.x, b.y);
          zhangtaoCtx.stroke();
        }
      }
    }

    // 粒子
    for (var k = 0; k < zhangtaoParticles.length; k++) {
      var p = zhangtaoParticles[k];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > zhangtaoW) p.vx *= -1;
      if (p.y < 0 || p.y > zhangtaoH) p.vy *= -1;
      zhangtaoCtx.fillStyle = 'rgba(190, 205, 255, 0.8)';
      zhangtaoCtx.beginPath();
      zhangtaoCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      zhangtaoCtx.fill();
    }

    zhangtaoRafId = requestAnimationFrame(zhangtaoDraw);
  }

  zhangtaoResize();
  zhangtaoInitParticles();
  zhangtaoDraw();

  window.addEventListener('resize', function () {
    zhangtaoResize();
    zhangtaoInitParticles();
  });

  // 页面隐藏时暂停动画省资源
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (zhangtaoRafId) cancelAnimationFrame(zhangtaoRafId);
    } else {
      zhangtaoDraw();
    }
  });
})();
