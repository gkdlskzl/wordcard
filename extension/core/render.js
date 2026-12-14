/*
 * WordCard 공유 코어 — 정규화 결과 → 카드 HTML 문자열 (웹/확장 공용)
 * DOM에 직접 붙이지 않고 HTML 문자열만 반환한다.
 *
 * renderCard(result, opts)
 *   opts.lang        'en'(기본) | 'ko'  — 품사 라벨/에러 문구 언어
 *   opts.label       카드 상단 작은 라벨 (예: "🇬🇧 English")
 *   opts.showPhonetic  기본 true
 *   opts.showAudio     기본 true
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
    en: {
      empty: 'Please enter a word.',
      not_found: 'No definition found for that word.',
      network: 'Please check your internet connection.',
      bad_response: 'Nothing to show.',
      translate_fail: 'Translation unavailable.'
    },
    ko: {
      empty: '단어를 입력해 주세요.',
      not_found: '해당 단어를 찾을 수 없어요.',
      network: '인터넷 연결을 확인하세요.',
      bad_response: '표시할 정보가 없어요.',
      translate_fail: '번역을 불러오지 못했어요.'
    }
  };

  // 품사 영→한 매핑 (Kor 요약 카드용)
  var POS_KO = {
    'noun': '명사',
    'proper noun': '고유명사',
    'verb': '동사',
    'adjective': '형용사',
    'adverb': '부사',
    'pronoun': '대명사',
    'preposition': '전치사',
    'conjunction': '접속사',
    'interjection': '감탄사',
    'exclamation': '감탄사',
    'determiner': '한정사',
    'article': '관사',
    'numeral': '수사',
    'prefix': '접두사',
    'suffix': '접미사',
    'abbreviation': '약어',
    'phrase': '구'
  };

  function posLabel(pos, lang) {
    if (!pos) return '';
    if (lang === 'ko') return POS_KO[String(pos).toLowerCase()] || pos;
    return pos;
  }

  function msg(code, lang) {
    var set = MESSAGES[lang] || MESSAGES.en;
    return set[code] || set.bad_response;
  }

  function renderError(code, lang) {
    return '<div class="wc-error">' + escapeHtml(msg(code, lang)) + '</div>';
  }

  function renderCard(result, opts) {
    opts = opts || {};
    var lang = opts.lang || 'en';

    if (!result || result.error) {
      return renderError(result ? result.error : 'bad_response', lang);
    }

    var showPhonetic = opts.showPhonetic !== false;
    var showAudio = opts.showAudio !== false;
    var audioAria = lang === 'ko' ? '발음 듣기' : 'Play pronunciation';

    var labelHtml = opts.label
      ? '<div class="wc-card-label">' + escapeHtml(opts.label) + '</div>'
      : '';

    var phonHtml = (showPhonetic && result.phonetic)
      ? '<span class="wc-phonetic">' + escapeHtml(result.phonetic) + '</span>'
      : '';

    var audioHtml = (showAudio && result.audio)
      ? '<button class="wc-audio" type="button" data-audio="' + escapeHtml(result.audio) +
        '" aria-label="' + escapeHtml(audioAria) + '" title="' + escapeHtml(audioAria) + '">🔊</button>'
      : '';

    var meaningsHtml = (result.meanings || []).map(function (m) {
      var defsHtml = (m.definitions || []).map(function (d) {
        var ex = d.example
          ? '<p class="wc-example">“' + escapeHtml(d.example) + '”</p>'
          : '';
        return '<li><span class="wc-def">' + escapeHtml(d.definition) + '</span>' + ex + '</li>';
      }).join('');

      var pos = m.partOfSpeech
        ? '<span class="wc-pos">' + escapeHtml(posLabel(m.partOfSpeech, lang)) + '</span>'
        : '';

      return '<section class="wc-meaning">' + pos +
        '<ol class="wc-defs">' + defsHtml + '</ol></section>';
    }).join('');

    return '<article class="wc-card">' + labelHtml +
      '<header class="wc-head">' +
        '<h2 class="wc-word">' + escapeHtml(result.word) + '</h2>' +
        phonHtml + audioHtml +
      '</header>' +
      meaningsHtml +
      '</article>';
  }

  function playAudio(url) {
    if (!url) return;
    try {
      var a = new Audio(url);
      a.play().catch(function () {});
    } catch (e) {}
  }

  var api = {
    renderCard: renderCard,
    renderError: renderError,
    escapeHtml: escapeHtml,
    playAudio: playAudio,
    posLabel: posLabel,
    msg: msg,
    MESSAGES: MESSAGES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.WordCardRender = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);
