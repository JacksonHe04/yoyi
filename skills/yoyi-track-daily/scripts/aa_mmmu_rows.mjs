// 从 AA MMMU-Pro 图表里读出「模型名 + 分数」，输出 JSON（rank / name / score）。
// 用法：~/.local/bin/ego-browser nodejs < scripts/aa_mmmu_rows.mjs > /tmp/yoyi-mmmu.json 2>&1
//
// 页面没有表格，读数在柱状图里。两条路径，先粗后细：
//   1) SVG：模型名在 <title>、分数是 <text>，按横坐标配对。**必须挑 title 最多的那个 svg**——
//      26-12-07 实测页面有 258 个 svg，按面积取最大的那个 title 数为 0（旧写法因此静默返回 []，
//      看起来像「今天榜面没数据」，其实是抓法失效）。
//   2) innerText 兜底：图后会按顺序打印「N of M models」→ N 行模型名 → N 个百分数，
//      按这个块切分即可，不依赖 svg 结构。
// 分母只是 AA 实测的模型数（当期 27），不是它跟踪的 316 个；引用时别把它说成全量视觉模型榜。
//
// **必须先滚一遍**：这页是懒加载，不滚就只有 146 个 svg、title 全为 0、百分数也取不到
// （26-12-07 实测：滚完变 258 个 svg、目标图 28 个 title）。老写法直接取整页文本，
// 于是「页面没渲染」被读成「榜面没数据」。
const task = await taskSpace("WEG");
const page = await task.newPage();
try {
  await page.goto("https://artificialanalysis.ai/evaluations/mmmu-pro", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(8000);
  for (let s = 1; s <= 10; s++) {
    await page.evaluate("window.scrollTo(0, " + (s * 600) + ")");
    await page.waitForTimeout(1200);
  }
  await page.waitForTimeout(4000);
  let rows = null;
  let mode = "svg";
  for (let attempt = 0; attempt < 2 && !rows; attempt++) {
    const r = await page.evaluate(`(() => {
      const svgs = [...document.querySelectorAll('svg')];
      let best = null, bestN = 0;
      for (const s of svgs) {
        const n = s.querySelectorAll('title').length;
        if (n > bestN) { bestN = n; best = s; }
      }
      const out = { svgTotal: svgs.length, svgTitles: bestN };
      if (best && bestN >= 10) {
        const bars = [...best.querySelectorAll('title')].map(t => {
          const rect = t.parentElement.getBoundingClientRect();
          const name = (t.textContent || '').trim();
          return name ? { name, x: Math.round(rect.x + rect.width / 2) } : null;
        }).filter(Boolean).sort((a, b) => a.x - b.x);
        const labels = [...best.querySelectorAll('text')].map(t => {
          const rect = t.getBoundingClientRect();
          const s = (t.textContent || '').trim();
          return new RegExp('^\\\\d+(\\\\.\\\\d+)?%$').test(s) ? { score: s, x: Math.round(rect.x + rect.width / 2) } : null;
        }).filter(Boolean).sort((a, b) => a.x - b.x);
        if (bars.length >= 10 && labels.length === bars.length) {
          out.mode = 'svg';
          out.rows = bars.map((b, i) => ({ rank: i + 1, name: b.name, score: labels[i].score }));
          return JSON.stringify(out);
        }
      }
      // 兜底：按 innerText 的「N of M models → N 个名字 → N 个百分数」块切
      const lines = (document.body.innerText || '').split('\\n').map((s) => s.trim()).filter(Boolean);
      let start = -1, want = 0;
      for (let i = 0; i < lines.length; i++) {
        const m = new RegExp('^(\\\\d+)\\\\s+of\\\\s+(\\\\d+)\\\\s+models$').exec(lines[i]);
        if (m) { start = i + 1; want = parseInt(m[1], 10); break; }
      }
      out.header = want;
      if (start < 0 || !want) return JSON.stringify(out);
      const names = [];
      let i = start;
      while (i < lines.length && names.length < want && !/[%]$/.test(lines[i])) { names.push(lines[i]); i++; }
      const scores = [];
      while (i < lines.length && scores.length < names.length) {
        if (/[%]$/.test(lines[i])) scores.push(lines[i]);
        i++;
      }
      if (names.length === want && scores.length === want) {
        out.mode = 'text';
        out.rows = names.map((n, k) => ({ rank: k + 1, name: n, score: scores[k] }));
      }
      out.names = names.length;
      out.scores = scores.length;
      return JSON.stringify(out);
    })()`);
    const info = JSON.parse(r);
    if (info.rows && info.rows.length) {
      rows = info.rows;
      mode = info.mode;
      console.log("OK mode=" + mode + " rows=" + rows.length + " svgTitles=" + info.svgTitles + " header=" + info.header);
    } else {
      console.log("MISS attempt=" + attempt + " svgTotal=" + info.svgTotal + " svgTitles=" + info.svgTitles +
        " header=" + info.header + " names=" + info.names + " scores=" + info.scores);
      await page.waitForTimeout(6000);
    }
  }
  if (rows) {
    console.log(JSON.stringify(rows));
  } else {
    console.log("ERROR mmmu-pro 两条路径都没取到读数（页面结构可能又变了，别再当「榜面为空」）");
  }
} catch (e) {
  console.log("ERROR " + e.message);
} finally {
  await page.close();
}
