/*
 * WordCard 공유 코어 — 영어 → 한국어 번역 (MyMemory API)
 *   https://api.mymemory.translated.net/get?q={text}&langpair=en|ko
 * 무료 / 키 불필요 / CORS 허용. 익명 사용은 하루 사용량 제한이 있으므로
 * 호출 수를 적게 유지한다(요약 = 상위 뜻 몇 개만 번역).
 *
 * 실패는 예외로 던지지 않고 null 을 반환한다. (표면에서 폴백 처리)
 */
(function (global) {
  'use strict';

  var ENDPOINT = 'https://api.mymemory.translated.net/get';

  /**
   * 영어 문자열 하나를 한국어로 번역. 실패 시 null.
   * @param {string} text
   * @returns {Promise<string|null>}
   */
  async function translateToKo(text) {
    var q = (text || '').trim();
    if (!q) return null;

    // 익명 호출(이메일 파라미터 de 없음). de 는 유효한 이메일만 허용하므로 생략한다.
    var url = ENDPOINT + '?q=' + encodeURIComponent(q) + '&langpair=en|ko';

    var res;
    try {
      res = await fetch(url);
    } catch (e) {
      return null;
    }
    if (!res.ok) return null;

    var data;
    try {
      data = await res.json();
    } catch (e) {
      return null;
    }

    if (data && String(data.responseStatus) === '200' &&
        data.responseData && data.responseData.translatedText) {
      var t = String(data.responseData.translatedText).trim();
      // 사용량 초과 등일 때 경고 문구가 대문자로 오는 경우 방어
      if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(t)) return null;
      return t;
    }
    return null;
  }

  /**
   * 여러 문자열을 병렬 번역. 실패한 항목은 null.
   * 호출 수를 제한하기 위해 최대 maxItems 개만 처리한다.
   * @param {string[]} texts
   * @param {number} [maxItems=4]
   * @returns {Promise<(string|null)[]>}
   */
  async function translateManyToKo(texts, maxItems) {
    var limit = typeof maxItems === 'number' ? maxItems : 4;
    var slice = (texts || []).slice(0, limit);
    return Promise.all(slice.map(function (t) { return translateToKo(t); }));
  }

  var api = { translateToKo: translateToKo, translateManyToKo: translateManyToKo };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.WordCardTranslate = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);
