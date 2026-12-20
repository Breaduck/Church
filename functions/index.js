// 홈(/) HTML에 최신 설교 제목·링크를 서버에서 미리 채워 넣는다.
// 검색엔진·AI 크롤러는 자바스크립트를 실행하지 않는 경우가 많아,
// 이렇게 해야 매주 바뀌는 설교 제목이 검색에 잡힌다.
// 실패하거나 느리면 원본 HTML을 그대로 돌려준다(화면은 기존 main.js가 채움).

const TIMEOUT_MS = 1500;

async function getEntries(context) {
  const apiUrl = new URL('/api/youtube', context.request.url).toString();
  const hit = await caches.default.match(new Request(apiUrl));
  const res = hit || await fetch(apiUrl);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.entries) ? data.entries.filter(e => e && e.videoId && e.title) : [];
}

export async function onRequestGet(context) {
  const res = await context.next();
  try {
    const type = res.headers.get('Content-Type') || '';
    if (res.status !== 200 || !type.includes('text/html')) return res;

    const entries = await Promise.race([
      getEntries(context),
      new Promise(resolve => setTimeout(() => resolve([]), TIMEOUT_MS)),
    ]);
    if (!entries.length) return res;

    const [first, ...rest] = entries;
    const watch = id => `https://www.youtube.com/watch?v=${id}`;
    let rowIdx = -1;

    return new HTMLRewriter()
      .on('#yt-link', { element(el) { el.setAttribute('href', watch(first.videoId)); } })
      .on('#yt-thumb-img', {
        element(el) {
          el.setAttribute('src', `https://img.youtube.com/vi/${first.videoId}/mqdefault.jpg`);
          el.setAttribute('alt', `정다운교회 설교 영상: ${first.title}`);
        },
      })
      .on('#yt-title', { element(el) { el.setInnerContent(first.title); } })
      .on('#yt-prev-list a.prev-row', {
        element(el) {
          rowIdx += 1;
          if (rest[rowIdx]) el.setAttribute('href', watch(rest[rowIdx].videoId));
        },
      })
      .on('#yt-prev-list .prev-title', {
        element(el) { if (rest[rowIdx]) el.setInnerContent(rest[rowIdx].title); },
      })
      .transform(res);
  } catch (_) {
    return res;
  }
}
