/* HEXFRONT 暗阵 官网脚本：版本信息、截图占位。无外部依赖。 */
(function () {
  'use strict';
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }
  function fmtDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
    return m ? m[1] + ' 年 ' + Number(m[2]) + ' 月 ' + Number(m[3]) + ' 日' : String(d || '');
  }
  function valid(r) {
    return r && typeof r.version === 'string' && typeof r.date === 'string' && Array.isArray(r.notes);
  }
  // 按版本号从新到旧排序（"1.10.0" > "1.9.2"）
  function cmpVer(a, b) {
    var x = a.split('.'), y = b.split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (parseInt(y[i], 10) || 0) - (parseInt(x[i], 10) || 0);
      if (d) return d;
    }
    return 0;
  }
  function renderRelease(r, headTag) {
    var box = el('article', 'release');
    var h = el(headTag || 'h2');
    h.appendChild(el('span', 'ver', 'v' + r.version));
    h.appendChild(document.createTextNode(r.title || ''));
    var t = el('time', null, fmtDate(r.date));
    t.setAttribute('datetime', r.date);
    h.appendChild(t);
    box.id = 'v' + r.version.replace(/[^0-9a-zA-Z]+/g, '-');
    box.appendChild(h);
    var ul = el('ul');
    r.notes.forEach(function (n) { ul.appendChild(el('li', null, n)); });
    box.appendChild(ul);
    return box;
  }

  var latest = document.getElementById('latest-release');
  var list = document.getElementById('release-list');
  if (latest || list) {
    fetch('releases.json', { cache: 'no-cache' })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (data) {
        var rs = (Array.isArray(data) ? data : (data && data.releases) || []).filter(valid);
        rs.sort(function (a, b) { return cmpVer(a.version, b.version); });
        if (!rs.length) throw new Error('empty');
        if (latest) {
          var r = rs[0];
          latest.textContent = '';
          latest.appendChild(el('h3', null, '最新版本 v' + r.version + (r.title ? ' · ' + r.title : '')));
          latest.appendChild(el('p', 'release-meta', '发布日期：' + fmtDate(r.date)));
          var ul = el('ul', 'ticks');
          r.notes.slice(0, 5).forEach(function (n) { ul.appendChild(el('li', null, n)); });
          latest.appendChild(ul);
          var a = el('a', 'btn', '查看完整更新日志');
          a.href = 'changelog.html';
          latest.appendChild(a);
        }
        if (list) {
          list.textContent = '';
          rs.forEach(function (r) { list.appendChild(renderRelease(r, 'h2')); });
          if (location.hash) {
            var target = document.getElementById(location.hash.slice(1));
            if (target) target.scrollIntoView();
          }
        }
      })
      .catch(function () {
        var msg = '暂时无法读取版本信息，请稍后刷新重试。';
        if (latest) { var p = latest.querySelector('[data-status]'); if (p) p.textContent = msg; }
        if (list) { var q = list.querySelector('[data-status]'); if (q) q.textContent = msg; }
      });
  }

  // 截图缺失时显示占位，而不是破图标
  function markMissing(img) {
    var fig = img.closest('.shot');
    if (fig) fig.classList.add('missing');
  }
  Array.prototype.forEach.call(document.querySelectorAll('.shot img'), function (img) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) markMissing(img);
    img.addEventListener('error', function () { markMissing(img); });
  });

  var y = document.getElementById('year');
  if (y) y.textContent = String(new Date().getFullYear());
})();
