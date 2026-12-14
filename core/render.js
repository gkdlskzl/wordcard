/*
 * WordCard 공유 코어 — 정규화 결과 → 카드 HTML 문자열 생성 (웹/확장 공용)
 * DOM에 직접 붙이지 않고 HTML 문자열만 반환한다. 표면이 받아서 삽입한다.
 */
(function (global) {
  'use strict';

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var MESSAGES = {
    empty: '단어를 입력해 주세요.',
    not_found: '해당 단어를 찾을 수 없어요.',
    network: '인터넷 연결을 확인하세요.',
    bad_response: '표시할 정보가 없어요.'
  };

  /**
   * 에러 코드 → 안내 메시지 HTML
   */
  function renderError(code) {
    var msg = MESSAGES[code] || MESSAGES.bad_response;
    return '<div class="wc-error">' + escapeHtml(msg) + '</div>';
  }

  /**
   * 정규화 결과(lookupWord 반환값) → 카드 HTML 문자열
   * result.error 가 있으면 에러 HTML을 돌려준다.
   *
   * 오디오 버튼은 data-audio 속성에 URL을 담아두므로,
   * 각 표면이 .wc-audio 클릭 시 new Audio(data-audio).play() 로 재생하면 된다.
   */
  function renderCard(result) {
    if (!result || result.error) {
      return renderError(result ? result.error : 'bad_response');
    }

    var word = result.word;
    var phonetic = result.phonetic;
    var audio = result.audio;
    var meanings = result.meanings || [];

    var phonHtml = phonetic
      ? '<span class="wc-phonetic">' + escapeHtml(phonetic) + '</span>'
      : '';

    // 오디오 없으면 버튼 숨김(아예 렌더하지 않음)
    var audioHtml = audio
      ? '<button class="wc-audio" type="button" data-audio="' + escapeHtml(audio) +
        '" aria-label="발음 듣기" title="발음 듣기">🔊</button>'
      : '';

    var meaningsHtml = meanings.map(function (m) {
      var defsHtml = (m.definitions || []).map(function (d) {
        var ex = d.example
          ? '<p class="wc-example">“' + escapeHtml(d.example) + '”</p>'
          : '';
        return '<li><span class="wc-def">' + escapeHtml(d.definition) + '</span>' + ex + '</li>';
      }).join('');

      var pos = m.partOfSpeech
        ? '<span class="wc-pos">' + escapeHtml(m.partOfSpeech) + '</span>'
        : '';

      return '<section class="wc-meaning">' + pos +
        '<ol class="wc-defs">' + defsHtml + '</ol></section>';
    }).join('');

    return '<article class="wc-card">' +
      '<header class="wc-head">' +
        '<h2 class="wc-word">' + escapeHtml(word) + '</h2>' +
        phonHtml + audioHtml +
      '</header>' +
      meaningsHtml +
      '</article>';
  }

  /**
   * 오디오 재생 헬퍼 — 표면에서 .wc-audio 클릭 핸들러로 재사용.
   */
  function playAudio(url) {
    if (!url) return;
    try {
      var a = new Audio(url);
      a.play().catch(function () { /* 사용자 제스처/재생 실패는 조용히 무시 */ });
    } catch (e) { /* 무시 */ }
  }

  var api = {
    renderCard: renderCard,
    renderError: renderError,
    escapeHtml: escapeHtml,
    playAudio: playAudio,
    MESSAGES: MESSAGES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.WordCardRender = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);
