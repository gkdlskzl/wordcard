/* WordCard 웹페이지 — 공유 코어(WordCardCore / WordCardRender)를 붙이는 얇은 표면 */
(function () {
  'use strict';

  var form = document.getElementById('search-form');
  var input = document.getElementById('word-input');
  var btn = document.getElementById('search-btn');
  var result = document.getElementById('result');
  var recentSection = document.getElementById('recent-section');
  var recentList = document.getElementById('recent-list');
  var recentClear = document.getElementById('recent-clear');

  var RECENT_KEY = 'wordcard.recent';
  var RECENT_MAX = 10;

  /* ---------- 최근 검색 (localStorage) ---------- */

  function loadRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveRecent(arr) {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(arr));
    } catch (e) { /* 저장 실패는 무시 */ }
  }

  function addRecent(word) {
    var arr = loadRecent().filter(function (w) {
      return w.toLowerCase() !== word.toLowerCase();
    });
    arr.unshift(word);
    if (arr.length > RECENT_MAX) arr = arr.slice(0, RECENT_MAX);
    saveRecent(arr);
    renderRecent();
  }

  function renderRecent() {
    var arr = loadRecent();
    if (arr.length === 0) {
      recentSection.hidden = true;
      recentList.innerHTML = '';
      return;
    }
    recentSection.hidden = false;
    recentList.innerHTML = arr.map(function (w) {
      return '<li class="recent-item" data-word="' +
        WordCardRender.escapeHtml(w) + '">' + WordCardRender.escapeHtml(w) + '</li>';
    }).join('');
  }

  /* ---------- 화면 상태 ---------- */

  function showLoading() {
    result.innerHTML =
      '<div class="wc-loading"><span class="wc-spinner"></span>조회 중…</div>';
  }

  function setBusy(busy) {
    btn.disabled = busy;
    input.disabled = busy;
  }

  /* ---------- 조회 ---------- */

  async function search(word) {
    var term = (word || '').trim();
    if (!term) {
      result.innerHTML = WordCardRender.renderError('empty');
      input.focus();
      return;
    }

    showLoading();
    setBusy(true);

    var res = await WordCardCore.lookupWord(term);

    setBusy(false);
    result.innerHTML = WordCardRender.renderCard(res);

    // 성공한 조회만 최근 검색에 저장
    if (res && !res.error) {
      addRecent(res.word || term);
    }
    input.focus();
  }

  /* ---------- 이벤트 ---------- */

  form.addEventListener('submit', function (e) {
    e.preventDefault();          // Enter / 버튼 모두 여기로
    search(input.value);
  });

  // 오디오 버튼 (이벤트 위임: 결과가 매번 새로 그려지므로)
  result.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.wc-audio') : null;
    if (el) {
      WordCardRender.playAudio(el.getAttribute('data-audio'));
    }
  });

  // 최근 검색 클릭 → 재조회
  recentList.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.recent-item') : null;
    if (el) {
      var w = el.getAttribute('data-word');
      input.value = w;
      search(w);
    }
  });

  recentClear.addEventListener('click', function () {
    saveRecent([]);
    renderRecent();
  });

  /* ---------- 시작 ---------- */
  renderRecent();
  input.focus();
})();
