/**
 * 姓名：张涛 | 学号：24001010104 | 时间：2026-11-19 | 大模型：DeepSeek-V4-Pro
 * 说明：后台 · 用户管理模块
 *       - 实体：MySQL 表 zhangtao_users
 *       - 列表（分页 + 用户名/昵称搜索）+ 新建 + 编辑 + 详情（含会话数）+ 删除（级联删除会话）
 *       - 所有请求/响应输出到浏览器控制台，并标注数据来源
 */
(function () {
  'use strict';

  var zhangtaoUtil = window.zhangtaoAdminUtil;
  var zhangtaoTbody = document.getElementById('zhangtaoUserTbody');
  if (!zhangtaoUtil || !zhangtaoTbody) return;

  var zhangtaoPage = 1;
  var zhangtaoPageSize = 10;
  var zhangtaoKeyword = '';

  var zhangtaoSearchInput = document.getElementById('zhangtaoUserSearch');
  var zhangtaoSearchBtn = document.getElementById('zhangtaoUserSearchBtn');
  var zhangtaoResetBtn = document.getElementById('zhangtaoUserResetBtn');
  var zhangtaoAddBtn = document.getElementById('zhangtaoUserAddBtn');
  var zhangtaoPager = document.getElementById('zhangtaoUserPager');

  var ZHANGTAO_ROLE_CLS = { admin: 'zhangtao_sent_pos', merchant: 'zhangtao_sent_neu', user: '' };

  function zhangtaoRenderRow(u) {
    return '<tr>' +
      '<td>' + u.zhangtao_id + '</td>' +
      '<td><b>' + zhangtaoUtil.esc(u.zhangtao_username) + '</b></td>' +
      '<td>' + zhangtaoUtil.esc(u.zhangtao_nickname) + '</td>' +
      '<td><span class="zhangtao_tag ' + (ZHANGTAO_ROLE_CLS[u.zhangtao_role] || '') + '">' +
      zhangtaoUtil.roleText(u.zhangtao_role) + '</span></td>' +
      '<td>' + zhangtaoUtil.esc(u.zhangtao_created_at) + '</td>' +
      '<td>' + zhangtaoUtil.esc(u.zhangtao_last_login_at || '从未登录') + '</td>' +
      '<td class="zhangtao_table_ops">' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_detail" data-id="' + u.zhangtao_id + '">详情</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_edit" data-id="' + u.zhangtao_id + '">编辑</a>' +
      '<a href="javascript:void(0)" class="zhangtao_op_btn zhangtao_op_del" data-id="' + u.zhangtao_id + '">删除</a>' +
      '</td>' +
      '</tr>';
  }

  function zhangtaoLoad() {
    console.log('[zhangtao-admin-users] 加载用户列表：page=' + zhangtaoPage + '，keyword=' + (zhangtaoKeyword || '(无)'));
    zhangtaoUtil.api('GET',
      '/api/admin/users?page=' + zhangtaoPage + '&pageSize=' + zhangtaoPageSize +
      '&keyword=' + encodeURIComponent(zhangtaoKeyword)
    ).then(function (r) {
      if (r.data.code !== 0) {
        console.error('[zhangtao-admin-users] 列表加载失败：', r.data.msg);
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(7, r.data.msg);
        zhangtaoPager.innerHTML = '';
        return;
      }
      var res = r.data.data;
      console.log('[zhangtao-admin-users] 列表数据来源：MySQL 表 zhangtao_users（共 ' + res.total + ' 条）');
      if (!res.list.length) {
        zhangtaoTbody.innerHTML = zhangtaoUtil.emptyRow(7, '没有匹配的用户');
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
    console.log('[zhangtao-admin-users] 查看用户详情 id=' + id);
    zhangtaoUtil.api('GET', '/api/admin/users/' + id).then(function (r) {
      if (r.data.code !== 0) {
        zhangtaoUtil.showModal('用户详情', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
        return;
      }
      var d = r.data.data;
      console.log('[zhangtao-admin-users] 详情数据来源：MySQL 表 zhangtao_users + zhangtao_login_sessions');
      var overlay = zhangtaoUtil.showModal('用户详情 #' + d.user.zhangtao_id,
        '<div class="zhangtao_modal_err zhangtao_msg_hidden"></div>' +
        '<div class="zhangtao_detail_list">' +
        '<div class="zhangtao_detail_row"><span>用户名</span><b>' + zhangtaoUtil.esc(d.user.zhangtao_username) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>昵称</span><b>' + zhangtaoUtil.esc(d.user.zhangtao_nickname) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>角色</span><b>' + zhangtaoUtil.roleText(d.user.zhangtao_role) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>注册时间</span><b>' + zhangtaoUtil.esc(d.user.zhangtao_created_at) + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>最后登录</span><b>' + zhangtaoUtil.esc(d.user.zhangtao_last_login_at || '从未登录') + '</b></div>' +
        '<div class="zhangtao_detail_row"><span>在线会话数</span><b>' + d.sessionCount + ' 个</b></div>' +
        '</div>'
      );
      console.log('[zhangtao-admin-users] 用户详情数据：', overlay);
    });
  }

  // 新建 / 编辑 表单
  function zhangtaoOpenForm(user) {
    var isEdit = !!user;
    console.log('[zhangtao-admin-users] ' + (isEdit ? '编辑用户 id=' + user.zhangtao_id : '新建用户'));
    var roleOptions = '';
    var roles = [['user', '普通用户'], ['merchant', '商家'], ['admin', '管理员']];
    for (var i = 0; i < roles.length; i++) {
      roleOptions += '<option value="' + roles[i][0] + '"' +
        (isEdit && user.zhangtao_role === roles[i][0] ? ' selected' : '') + '>' + roles[i][1] + '</option>';
    }
    var overlay = zhangtaoUtil.showModal(isEdit ? '编辑用户 #' + user.zhangtao_id : '新建用户',
      '<div class="zhangtao_modal_err zhangtao_msg_hidden"></div>' +
      '<div class="zhangtao_form_row"><label>用户名</label>' +
      '<input id="zhangtaoUserFUsername" class="zhangtao_input" maxlength="20" placeholder="3-20 位字母、数字或下划线" value="' +
      zhangtaoUtil.esc(isEdit ? user.zhangtao_username : '') + '"' + (isEdit ? ' disabled' : '') + '></div>' +
      '<div class="zhangtao_form_row"><label>昵称</label>' +
      '<input id="zhangtaoUserFNickname" class="zhangtao_input" maxlength="20" placeholder="昵称（可留空）" value="' +
      zhangtaoUtil.esc(isEdit ? user.zhangtao_nickname : '') + '"></div>' +
      '<div class="zhangtao_form_row"><label>角色</label>' +
      '<select id="zhangtaoUserFRole" class="zhangtao_input">' + roleOptions + '</select></div>' +
      '<div class="zhangtao_form_row"><label>' + (isEdit ? '重置密码' : '密码') + '</label>' +
      '<input id="zhangtaoUserFPassword" type="password" class="zhangtao_input" maxlength="32" placeholder="' +
      (isEdit ? '留空则不修改密码' : '6-32 位') + '"></div>' +
      '<div class="zhangtao_modal_foot">' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_ghost" data-act="cancel">取消</button>' +
      '<button type="button" class="zhangtao_btn zhangtao_btn_primary" data-act="save">保存</button>' +
      '</div>'
    );

    overlay.querySelector('[data-act="cancel"]').addEventListener('click', function () {
      overlay._zhangtaoClose();
    });
    overlay.querySelector('[data-act="save"]').addEventListener('click', function () {
      var username = document.getElementById('zhangtaoUserFUsername').value.trim();
      var nickname = document.getElementById('zhangtaoUserFNickname').value.trim();
      var role = document.getElementById('zhangtaoUserFRole').value;
      var password = document.getElementById('zhangtaoUserFPassword').value;

      if (!isEdit && !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        zhangtaoUtil.showModalErr(overlay, '用户名需为 3-20 位字母、数字或下划线');
        return;
      }
      if (!isEdit && (password.length < 6 || password.length > 32)) {
        zhangtaoUtil.showModalErr(overlay, '密码长度需为 6-32 位');
        return;
      }
      if (isEdit && password && (password.length < 6 || password.length > 32)) {
        zhangtaoUtil.showModalErr(overlay, '密码长度需为 6-32 位');
        return;
      }

      var body = { nickname: nickname, role: role, password: password };
      if (!isEdit) body.username = username;

      var method = isEdit ? 'PUT' : 'POST';
      var url = isEdit ? '/api/admin/users/' + user.zhangtao_id : '/api/admin/users';
      zhangtaoUtil.api(method, url, body).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-users] ' + (isEdit ? '修改' : '创建') + '成功，数据已写入 MySQL 表 zhangtao_users');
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
  function zhangtaoOpenDelete(id, name) {
    zhangtaoUtil.confirmBox('删除用户', '确定删除用户「' + name + '」（id=' + id + '）吗？其登录会话将一并删除，操作不可恢复。', function () {
      console.log('[zhangtao-admin-users] 发起删除用户 id=' + id);
      zhangtaoUtil.api('DELETE', '/api/admin/users/' + id).then(function (r) {
        if (r.data.code === 0) {
          console.log('[zhangtao-admin-users] 删除成功：MySQL 表 zhangtao_users（并级联删除 zhangtao_login_sessions）');
          zhangtaoLoad();
        } else {
          console.error('[zhangtao-admin-users] 删除失败：', r.data.msg);
          var overlay = zhangtaoUtil.showModal('删除失败', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
          console.log('[zhangtao-admin-users] 删除失败提示：', overlay);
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
    var nameCell = row ? row.querySelector('td:nth-child(2)') : null;
    var name = nameCell ? nameCell.textContent : '';
    if (target.classList.contains('zhangtao_op_detail')) zhangtaoOpenDetail(id);
    else if (target.classList.contains('zhangtao_op_edit')) {
      console.log('[zhangtao-admin-users] 准备编辑用户 id=' + id);
      zhangtaoUtil.api('GET', '/api/admin/users/' + id).then(function (r) {
        if (r.data.code === 0) zhangtaoOpenForm(r.data.data.user);
        else zhangtaoUtil.showModal('提示', '<p class="zhangtao_modal_text">' + zhangtaoUtil.esc(r.data.msg) + '</p>');
      });
    }
    else if (target.classList.contains('zhangtao_op_del')) zhangtaoOpenDelete(id, name);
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

  console.log('[zhangtao-admin-users] 用户管理模块已就绪（实体：MySQL 表 zhangtao_users）');
  zhangtaoLoad();
})();
