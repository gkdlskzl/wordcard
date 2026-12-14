/* WordCard 확장 — 툴바 팝업 (공유 코어 재사용) */
(function () {
  'use strict';

  var form = document.getElementById('search-form');
  var input = document.getElementById('word-input');
  var btn = document.getElementById('search-btn');
  var result = document.getElementById('result');

  function setBusy(busy) {
    btn.disabled = busy;
    input.disabled = busy;
  }

  async function search(word) {
    var term = (word || '').trim();
    if (!term) {
      result.innerHTML = WordCardRender.renderError('empty');
      input.focus();
      return;
    }
    result.innerHTML = '<div class="wc-popup-loading">조회 중…</div>';
    setBusy(true);

    var res = await WordCardCore.lookupWord(term);

    setBusy(false);
    result.innerHTML = WordCardRender.renderCard(res);
    input.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    search(input.value);
  });

  // 오디오 버튼 (이벤트 위임)
  result.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.wc-audio') : null;
    if (el) {
      WordCardRender.playAudio(el.getAttribute('data-audio'));
    }
  });

  input.focus();
})();
