# WordCard

영어 단어를 입력(또는 드래그)하면 **발음기호 · 발음 오디오 · 품사별 뜻 · 예문**을 카드로 보여주는 사전 도구.
**웹페이지 + 브라우저 확장**이 하나의 공유 코어를 재사용한다. (데스크톱 앱은 추후 단계)

- 사용 API:
  - [Free Dictionary API](https://dictionaryapi.dev/) — 영어 뜻 조회 (무료, 키/가입 불필요, CORS 허용)
  - [MyMemory Translation API](https://mymemory.translated.net/) — 한국어 요약용 번역 (무료, 키 불필요, CORS 허용, 익명 하루 사용량 제한). **Kor 모드에서만** 호출.
- 학습 목표: **API 요청 → JSON 분석 → 화면 출력** 흐름 구현
- 서버/백엔드 없음 (순수 클라이언트)
- **언어 전환(Eng/Kor):** 기본 English. Kor 선택 시 UI가 한국어로 바뀌고, 검색 결과가 **영어 원본 + 한국어 요약** 2열로 표시됨.

---

## 디렉토리 구조

```
wordcard/
  core/                 # 공유 코어 (세 표면이 재사용)
    dictionary.js       #   lookupWord(word) → 정규화 결과 (순수 로직, DOM 없음)
    render.js           #   정규화 결과 → 카드 HTML 문자열 (en/ko, + playAudio)
    translate.js        #   en→ko 번역 (MyMemory). 현재는 웹 Kor 모드에서만 사용
    card.css            #   카드(.wc-*) 공통 스타일
  web/                  # 웹페이지
    index.html
    style.css
    app.js
  extension/            # 브라우저 확장 (Manifest V3)
    manifest.json
    content.js          #   드래그 선택 → 팝업 조회
    content.css
    popup.html / popup.js / popup.css   # 툴바 아이콘 팝업
    core/               #   ★ core/ 파일의 복사본 (번들 포함용, 아래 '코어 동기화' 참고)
  README.md
```

> **공유 원칙:** 조회/정규화/렌더 로직은 `core/`에만 있다. 웹은 `../core/`를 직접 참조하고,
> 확장은 번들에 포함해야 하므로 `extension/core/`에 **복사본**을 둔다. (CDN import 금지)

---

## 실행 방법

### 1) 웹페이지

`fetch`와 상대경로(`../core/*.js`) 때문에 **로컬 서버로 열어야 한다** (파일을 더블클릭한 `file://`에서는 동작하지 않을 수 있음).

```bash
# wordcard/ 폴더에서
python -m http.server 8731
# 브라우저에서 접속:
#   http://localhost:8731/web/index.html
```

Node 환경이면 `npx serve` 등 어떤 정적 서버든 무방하다.

**기능**
- 단어 입력 + [조회] 버튼, **Enter** 로도 조회
- 결과 카드: 단어 / 발음기호 / 🔊 발음 재생(오디오 없으면 버튼 숨김) / 품사별 뜻 / 예문
- 로딩 표시, 에러 처리(빈 입력 / 없는 단어 / 네트워크)
- **최근 검색** 최대 10개 (localStorage, 클릭 시 재조회, 성공한 조회만 저장)
- **언어 토글(Eng/Kor)**: 기본 English, 선택값 localStorage 저장
  - Kor 모드: 결과를 **2열**(영어 원본 + 한국어 요약)로 표시. 요약은 각 품사의 첫 뜻만 짧게 번역(API 호출 최소화, 상위 3개). 번역 실패 시 "번역을 불러오지 못했어요" 폴백.
- **다운로드 섹션**: 접이식(기본 접힘) 카드 — 클릭해서 펼침
- 반응형(모바일 대응)

### 2) 브라우저 확장 (Chrome / Edge, Manifest V3)

1. Chrome 주소창에 `chrome://extensions` 입력 (Edge는 `edge://extensions`)
2. 오른쪽 위 **개발자 모드** 켜기
3. **압축해제된 확장 프로그램을 로드** 클릭 → `wordcard/extension/` 폴더 선택
4. 사용:
   - **드래그 조회:** 아무 웹페이지에서 영어 단어/짧은 구절을 드래그하면 선택 지점 근처에 팝업으로 뜻 표시. 바깥 클릭 · 스크롤 · ESC 로 닫힘.
   - **툴바 팝업:** 확장 아이콘 클릭 → 입력창에서 직접 조회.

> 확장은 `api.dictionaryapi.dev` 에만 접근 권한(`host_permissions`)을 갖는다.

---

## 코어 동기화 (중요)

`core/`의 `dictionary.js` · `render.js` · `card.css` 를 수정하면,
확장 번들의 복사본도 갱신해야 한다:

```bash
# wordcard/ 폴더에서
cp core/dictionary.js core/render.js core/card.css extension/core/
```

> `translate.js`는 현재 웹 Kor 모드 전용이라 확장 번들에는 복사하지 않는다.
> (확장에 한국어 요약을 넣게 되면 그때 함께 복사)

---

## 데이터 흐름 (모든 표면 공통)

입력/선택 단어 확보 → `lookupWord()`가 URL 조립 후 `fetch` → `response.ok` 확인 →
`response.json()` → 필요한 필드만 정규화 → `renderCard()`로 카드 HTML 생성 → 화면 출력 →
실패 시 `{ error }` 반환해 표면에서 안내.

정규화 형태:

```js
{
  word: "example",
  phonetic: "/ɪɡˈzɑːmpl/",            // 없으면 null
  audio: "https://.../example.mp3",    // 없으면 null
  meanings: [
    { partOfSpeech: "noun",
      definitions: [ { definition: "...", example: "..." /* 없으면 null */ } ] }
  ]
}
// 실패 시: { error: "empty" | "not_found" | "network" | "bad_response" }
```

---

## 에러 처리 규칙

| 상황 | 처리 |
|---|---|
| 빈 입력 | 요청 보내지 않고 "단어를 입력해 주세요." |
| 404(없는 단어) | "해당 단어를 찾을 수 없어요." |
| 네트워크 오류 | "인터넷 연결을 확인하세요." |
| 오디오 URL 없음 | 🔊 버튼 숨김 |
| 응답 구조 이상 | 앱이 죽지 않고 "표시할 정보가 없어요." 폴백 |

---

## 범위 / TODO

**이번 구현 범위:** 공유 코어(Phase 0) · 웹페이지(Phase 1) · 브라우저 확장(Phase 2).

**아직 안 한 것 (추후 별도 작업):**
- [ ] **데스크톱 앱 (Phase 3):** Electron + 전역 단축키(`Ctrl+Shift+D`) + 클립보드 자동 조회 + 트레이 상주. 웹 UI(`web/`)를 그대로 재사용 예정.
- [ ] **배포 (Phase 4):** 웹 = Vercel/GitHub Pages, 확장 = 압축본/스토어, 데스크톱 = 설치 파일 릴리스. 웹페이지 다운로드 섹션에 링크 연결.
- [ ] **Anki 내보내기:** 조회 단어를 Anki 카드로. (계획상 별도 작업 — 이번 범위 아님)

**하지 않는 것:** 백엔드/DB, 로그인, 유료·키 필요 API.

> 참고: 한국어 요약을 위해 무료·키 불필요 번역 API(MyMemory)를 추가했다. 원 계획의
> "Free Dictionary API만" 범위에서는 벗어나지만, 키·결제가 없고 사용자 요청으로 추가한 기능이다.
