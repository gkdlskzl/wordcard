/*
 * WordCard 확장 — content script
 * 웹페이지에서 단어/문장을 드래그(선택)하면 선택 지점 근처에 작은 팝업으로 뜻을 보여준다.
 * 공유 코어(WordCardCore / WordCardRender)를 그대로 재사용한다.
 */
(function () {
  'use strict';

  var MAX_WORDS = 4;      // 너무 긴 문장은 조회하지 않음 (단어 위주)
  var popupEl = null;     // 떠 있는 팝업 DOM
  var reqSeq = 0;         // 비동기 경쟁 방지용 시퀀스

  /* ---------- 팝업 DOM ---------- */

  function removePopup() {
    if (popupEl && popupEl.parentNode) {
      popupEl.parentNode.removeChild(popupEl);
    }
    popupEl = null;
  }

  function createPopup(x, y) {
    removePopup();
    var el = document.createElement('div');
    el.className = 'wc-ext-popup';
    // 클릭이 바깥 닫기 핸들러로 번지지 않게
    el.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    el.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.wc-audio') : null;
      if (btn) {
        e.stopPropagation();
        WordCardRender.playAudio(btn.getAttribute('data-audio'));
      }
    });
    document.body.appendChild(el);
    positionPopup(el, x, y);
    popupEl = el;
    return el;
  }

  function positionPopup(el, x, y) {
    var margin = 8;
    var maxW = 340;
    el.style.position = 'absolute';
    el.style.maxWidth = maxW + 'px';
    el.style.zIndex = '2147483647';
    // 우선 선택 지점 아래에 배치
    var left = x + window.scrollX;
    var top = y + window.scrollY + 14;
    // 오른쪽 넘침 방지
    var vw = document.documentElement.clientWidth;
    if (left + maxW + margin > window.scrollX + vw) {
      left = window.scrollX + vw - maxW - margin;
    }
    if (left < window.scrollX + margin) left = window.scrollX + margin;
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  /* ---------- 조회 ---------- */

  function looksLikeWords(text) {
    if (!text) return false;
    // 영문 알파벳이 포함되어 있고, 단어 수가 적당한지
    if (!/[a-zA-Z]/.test(text)) return false;
    var words = text.split(/\s+/).filter(Boolean);
    return words.length >= 1 && words.length <= MAX_WORDS;
  }

  async function lookupAndShow(text, x, y) {
    var term = text.trim();
    if (!looksLikeWords(term)) return;

    var seq = ++reqSeq;
    var el = createPopup(x, y);
    el.innerHTML = '<div class="wc-ext-loading">조회 중…</div>';

    var res = await WordCardCore.lookupWord(term);
    if (seq !== reqSeq || !popupEl) return;   // 그사이 다른 조회/닫힘
    popupEl.innerHTML = WordCardRender.renderCard(res);
  }

  /* ---------- 이벤트 ---------- */

  document.addEventListener('mouseup', function (e) {
    // 팝업 내부에서의 마우스업은 무시
    if (popupEl && popupEl.contains(e.target)) return;

    // 선택이 확정되도록 다음 틱에 읽음
    setTimeout(function () {
      var sel = window.getSelection ? window.getSelection() : null;
      var text = sel ? String(sel).trim() : '';
      if (!text) {
        removePopup();
        return;
      }
      if (looksLikeWords(text)) {
        lookupAndShow(text, e.clientX, e.clientY);
      }
    }, 0);
  });

  // 바깥 클릭 / 선택 해제 시 닫기
  document.addEventListener('mousedown', function (e) {
    if (popupEl && !popupEl.contains(e.target)) {
      removePopup();
    }
  });

  // 스크롤/ESC 시 닫기
  document.addEventListener('scroll', removePopup, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') removePopup();
  });
})();
