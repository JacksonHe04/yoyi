// LMArena 视觉镜像：先判「最新期是不是残缺快照」，再决定要不要刷新读数（SKILL.md §4）。
// 用法：~/.local/bin/ego-browser nodejs < scripts/lmarena_check.mjs > /tmp/yoyi-lmarena.json 2>&1
// 官方 arena.ai 被 Cloudflare 按 IP 拦，只有镜像可读；各期是独立 URL，option value 即路径。
// 只回一行摘要：期次、行数、零票行数、前 3 行（含价格/上下文是否为空）。零票行 > 0 就当期不可用。
const task = await taskSpace("WEG");
const page = await task.newPage();
try {
  await page.goto("https://aitntnews.com/arena/vision/", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(9000);
  const r = await page.evaluate(`(() => {
    const sel = document.querySelector('select#date-select');
    const opt = sel ? sel.options[sel.selectedIndex] : null;
    const rows = [...document.querySelectorAll('table tbody tr')];
    const cells = (tr) => [...tr.querySelectorAll('td')].map((td) => (td.innerText || '').replace(/\\s+/g, ' ').trim());
    const body = rows.map(cells).filter((c) => c.length >= 5);
    const votes = (c) => parseInt((c[4] || '').replace(/[^0-9]/g, ''), 10);
    const zero = body.filter((c) => !(votes(c) > 0)).length;
    const noPrice = body.filter((c) => !/[$¥0-9]/.test(c[7] || '')).length;
    const head = body.slice(0, 3).map((c) => c.slice(0, 9).map((x) => x.slice(0, 26)).join(' | '));
    return JSON.stringify({
      period: opt ? opt.text.trim() : null,
      href: opt ? opt.value : null,
      rows: body.length,
      cols: body[0] ? body[0].length : 0,
      zeroVoteRows: zero,
      emptyPriceRows: noPrice,
      top: head,
    });
  })()`);
  console.log(r);
} catch (e) {
  console.log("ERROR " + e.message);
} finally {
  await page.close();
}
