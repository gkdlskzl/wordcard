/* WordCard 웹페이지 — 공유 코어(Core/Render/Translate)를 붙이는 표면 레이어 */
(function () {
  'use strict';

  /* ---------- i18n (UI 텍스트) ---------- */
  var I18N = {
    en: {
      subtitle: 'Type an English word to see its pronunciation, meaning, and examples.',
      placeholder: 'Enter an English word (e.g. example)',
      searchBtn: 'Search',
      recentTitle: 'Recent',
      recentClear: 'Clear',
      loading: 'Searching…',
      downloadTitle: 'Use it elsewhere',
      extTitle: '🧩 Browser extension',
      extDesc: 'Drag a word on any page to see its meaning instantly.',
      extSoon: 'Install guide coming soon',
      deskTitle: '🖥️ Desktop app',
      deskDesc: 'Look up a copied word anywhere with a global shortcut.',
      deskSoon: 'Coming soon',
      enColLabel: '🇬🇧 English',
      koColLabel: '🇰🇷 Korean summary',
      translating: 'Translating…',
      htmlTitle: 'WordCard — English Dictionary'
    },
    ko: {
      subtitle: '영어 단어를 입력하면 발음·뜻·예문을 카드로 보여줘요.',
      placeholder: '영어 단어를 입력하세요 (예: example)',
      searchBtn: '조회',
      recentTitle: '최근 검색',
      recentClear: '지우기',
      loading: '조회 중…',
      downloadTitle: '다른 곳에서도 쓰기',
      extTitle: '🧩 브라우저 확장',
      extDesc: '웹페이지에서 단어를 드래그하면 바로 뜻이 떠요.',
      extSoon: '설치 안내 준비 중',
      deskTitle: '🖥️ 데스크톱 앱',
      deskDesc: '전역 단축키로 어디서든 복사한 단어를 바로 조회.',
      deskSoon: '배포 예정',
      enColLabel: '🇬🇧 English',
      koColLabel: '🇰🇷 한국어 요약',
      translating: '번역 중…',
      htmlTitle: 'WordCard — 영어 단어 사전'
    }
  };

  /* ---------- DOM ---------- */
  var form = document.getElementById('search-form');
  var input = document.getElementById('word-input');
  var btn = document.getElementById('search-btn');
  var result = document.getElementById('result');
  var recentSection = document.getElementById('recent-section');
  var recentList = document.getElementById('recent-list');
  var recentClear = document.getElementById('recent-clear');
  var langButtons = document.querySelectorAll('.lang-btn');

  var RECENT_KEY = 'wordcard.recent';
  var LANG_KEY = 'wordcard.lang';
  var RECENT_MAX = 10;
  var KO_MAX_ITEMS = 3;       // 한국어 요약으로 번역할 품사 개수 상한

  var lang = 'en';            // 현재 언어 (기본 English)
  var currentResult = null;   // 마지막 성공 조회 결과 (언어 전환 시 재렌더용)
  var renderSeq = 0;          // 비동기(번역) 경쟁 방지

  function t(key) { return (I18N[lang] || I18N.en)[key]; }

  /* ---------- 언어 적용 ---------- */

  function applyLang(next) {
    lang = (next === 'ko') ? 'ko' : 'en';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}

    document.documentElement.lang = lang;
    document.title = t('htmlTitle');

    // data-i18n 텍스트
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (I18N[lang][key] != null) nodes[i].textContent = I18N[lang][key];
    }
    // placeholder
    var ph = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < ph.length; j++) {
      var pk = ph[j].getAttribute('data-i18n-ph');
      if (I18N[lang][pk] != null) ph[j].setAttribute('placeholder', I18N[lang][pk]);
    }
    // 토글 활성 상태
    for (var k = 0; k < langButtons.length; k++) {
      langButtons[k].classList.toggle('is-active', langButtons[k].getAttribute('data-lang') === lang);
    }

    // 결과가 떠 있으면 현재 언어로 다시 렌더
    if (currentResult) renderResult(currentResult);
  }

  /* ---------- 최근 검색 (localStorage) ---------- */

  function loadRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveRecent(arr) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(arr)); } catch (e) {}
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
      var e = WordCardRender.escapeHtml(w);
      return '<li class="recent-item" data-word="' + e + '">' + e + '</li>';
    }).join('');
  }

  /* ---------- 결과 렌더 ---------- */

  function renderResult(res) {
    var seq = ++renderSeq;

    // 에러
    if (!res || res.error) {
      result.innerHTML =
        '<div class="result-grid single">' + WordCardRender.renderCard(res, { lang: lang }) + '</div>';
      return;
    }

    if (lang === 'en') {
      // English: 단일 카드
      result.innerHTML =
        '<div class="result-grid single">' + WordCardRender.renderCard(res, { lang: 'en' }) + '</div>';
      return;
    }

    // Korean: 2열 (영어 원본 + 한국어 요약)
    var enCard = WordCardRender.renderCard(res, { lang: 'en', label: I18N.ko.enColLabel });
    result.innerHTML =
      '<div class="result-grid">' +
        '<div class="result-col">' + enCard + '</div>' +
        '<div class="result-col" id="ko-col">' +
          '<div class="wc-translating"><span class="wc-spinner"></span>' +
          WordCardRender.escapeHtml(I18N.ko.translating) + '</div>' +
        '</div>' +
      '</div>';

    fillKoColumn(res, seq);
  }

  async function fillKoColumn(res, seq) {
    // 각 품사의 첫 번째 뜻만 골라 짧게 요약 번역
    var meanings = (res.meanings || []).slice(0, KO_MAX_ITEMS);
    var texts = meanings.map(function (m) {
      return (m.definitions && m.definitions[0] && m.definitions[0].definition) || '';
    });

    var translations = await WordCardTranslate.translateManyToKo(texts, KO_MAX_ITEMS);
    if (seq !== renderSeq) return;          // 그사이 재조회/언어전환됨

    var col = document.getElementById('ko-col');
    if (!col) return;

    var anyOk = translations.some(function (x) { return !!x; });
    if (!anyOk) {
      // 번역 전부 실패 → 폴백 안내
      col.innerHTML = WordCardRender.renderError('translate_fail', 'ko');
      return;
    }

    // 번역 결과로 한국어 요약용 정규화 객체 구성 (발음/오디오는 영어 카드에만)
    var koResult = {
      word: res.word,
      phonetic: null,
      audio: null,
      meanings: meanings.map(function (m, idx) {
        var def = translations[idx] || (I18N.ko ? '(번역 없음)' : '');
        return {
          partOfSpeech: m.partOfSpeech,
          definitions: [{ definition: def, example: null }]
        };
      })
    };

    col.innerHTML = WordCardRender.renderCard(koResult, {
      lang: 'ko',
      label: I18N.ko.koColLabel,
      showPhonetic: false,
      showAudio: false
    });
  }

  /* ---------- 조회 ---------- */

  function showLoading() {
    result.innerHTML =
      '<div class="wc-loading"><span class="wc-spinner"></span>' +
      WordCardRender.escapeHtml(t('loading')) + '</div>';
  }
  function setBusy(busy) {
    btn.disabled = busy;
    input.disabled = busy;
  }

  async function search(word) {
    var term = (word || '').trim();
    if (!term) {
      currentResult = null;
      result.innerHTML =
        '<div class="result-grid single">' + WordCardRender.renderError('empty', lang) + '</div>';
      input.focus();
      return;
    }

    showLoading();
    setBusy(true);

    var res = await WordCardCore.lookupWord(term);

    setBusy(false);
    currentResult = res;
    renderResult(res);

    if (res && !res.error) addRecent(res.word || term);
    input.focus();
  }

  /* ---------- 이벤트 ---------- */

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    search(input.value);
  });

  // 오디오 버튼 (이벤트 위임)
  result.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.wc-audio') : null;
    if (el) WordCardRender.playAudio(el.getAttribute('data-audio'));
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

  // 언어 토글
  for (var i = 0; i < langButtons.length; i++) {
    langButtons[i].addEventListener('click', function () {
      applyLang(this.getAttribute('data-lang'));
    });
  }

  /* ---------- 시작 ---------- */
  var saved = 'en';
  try { saved = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) {}
  applyLang(saved);
  renderRecent();
  input.focus();
})();
