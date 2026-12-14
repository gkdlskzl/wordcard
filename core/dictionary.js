/*
 * WordCard 공유 코어 — 조회 + 정규화 로직 (DOM 접근 없음, 순수 로직)
 * 세 표면(웹 / 확장 / 데스크톱)이 이 파일 하나를 재사용한다.
 *
 * 사용 API: Free Dictionary API (키 불필요, CORS 허용)
 *   https://api.dictionaryapi.dev/api/v2/entries/en/{word}
 */
(function (global) {
  'use strict';

  var API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

  /**
   * 단어를 조회해 정규화된 결과 객체를 반환한다.
   * 예외를 던지지 않고, 실패 시 { error: ... } 형태로 돌려준다.
   *
   * @param {string} word
   * @returns {Promise<Object>} 성공: { word, phonetic, audio, meanings }
   *                            실패: { error: 'empty'|'not_found'|'network'|'bad_response' }
   */
  async function lookupWord(word) {
    var normalized = (word || '').trim();
    if (!normalized) {
      return { error: 'empty' };
    }

    var res;
    try {
      res = await fetch(API_BASE + encodeURIComponent(normalized));
    } catch (e) {
      // fetch 자체 실패 = 네트워크 오류
      return { error: 'network' };
    }

    if (res.status === 404) {
      return { error: 'not_found' };
    }
    if (!res.ok) {
      return { error: 'network' };
    }

    var data;
    try {
      data = await res.json();
    } catch (e) {
      return { error: 'bad_response' };
    }

    return normalize(normalized, data);
  }

  /**
   * Free Dictionary API 응답(JSON 배열)에서 필요한 필드만 추려 정규화한다.
   * 응답 구조가 예상과 다르면 { error: 'not_found' | 'bad_response' } 반환.
   */
  function normalize(word, data) {
    if (!Array.isArray(data) || data.length === 0) {
      return { error: 'not_found' };
    }

    var entry = data[0] || {};

    // 발음기호: phonetic 우선, 없으면 phonetics[].text 중 첫 값
    var phonetic = entry.phonetic || null;
    if (!phonetic) {
      for (var i = 0; i < data.length && !phonetic; i++) {
        var ps = data[i] && data[i].phonetics;
        if (Array.isArray(ps)) {
          var hit = ps.find(function (p) { return p && p.text; });
          if (hit) phonetic = hit.text;
        }
      }
    }

    // 발음 오디오: 모든 엔트리의 phonetics[].audio 중 비어있지 않은 첫 URL
    var audio = null;
    for (var j = 0; j < data.length && !audio; j++) {
      var pj = data[j] && data[j].phonetics;
      if (Array.isArray(pj)) {
        var ah = pj.find(function (p) { return p && p.audio; });
        if (ah) audio = ah.audio;
      }
    }

    // 뜻: 모든 엔트리의 meanings 합침
    var meanings = [];
    for (var k = 0; k < data.length; k++) {
      var ms = data[k] && data[k].meanings;
      if (!Array.isArray(ms)) continue;
      for (var m = 0; m < ms.length; m++) {
        var mean = ms[m] || {};
        var rawDefs = Array.isArray(mean.definitions) ? mean.definitions : [];
        var definitions = rawDefs.map(function (d) {
          return {
            definition: (d && d.definition) || '',
            example: (d && d.example) || null
          };
        }).filter(function (d) { return d.definition; });

        if (definitions.length > 0) {
          meanings.push({
            partOfSpeech: mean.partOfSpeech || '',
            definitions: definitions
          });
        }
      }
    }

    if (meanings.length === 0) {
      return { error: 'bad_response' };
    }

    return {
      word: entry.word || word,
      phonetic: phonetic,
      audio: audio,
      meanings: meanings
    };
  }

  var api = { lookupWord: lookupWord, normalize: normalize };

  // CommonJS (Node 테스트 등)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  // 브라우저 전역: 웹/확장/데스크톱 공용
  global.WordCardCore = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);
