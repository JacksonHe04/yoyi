// 从 AA MMMU-Pro 图表里读出「模型名 + 分数」，按 x 位置配对后输出 JSON。
// 用法：~/.local/bin/ego-browser nodejs < scripts/aa_mmmu_rows.mjs > /tmp/yoyi-mmmu.json
// 页面没有表格：模型名在 <title> 里，分数是 <text>，两者按横坐标配对（同一根柱子），
// 从左到右即分数从高到低。分母只是 AA 实测的模型数（当期 27），不是它跟踪的 302 个。
const task = await taskSpace("WEG");
const page = await task.newPage();
try {
  await page.goto("https://artificialanalysis.ai/evaluations/mmmu-pro", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(8000);
  const r = await page.evaluate(`(() => {
    const svgs = [...document.querySelectorAll('svg')];
    const big = svgs.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    const bars = [...big.querySelectorAll('title')].map(t => {
      const rect = t.parentElement.getBoundingClientRect();
      const name = (t.textContent || '').trim();
      return name ? { name, x: Math.round(rect.x + rect.width / 2) } : null;
    }).filter(Boolean).sort((a, b) => a.x - b.x);
    const labels = [...big.querySelectorAll('text')].map(t => {
      const rect = t.getBoundingClientRect();
      const s = (t.textContent || '').trim();
      return /^\\d+%$/.test(s) ? { score: s, x: Math.round(rect.x + rect.width / 2) } : null;
    }).filter(Boolean).sort((a, b) => a.x - b.x);
    return JSON.stringify(bars.map((b, i) => ({ rank: i + 1, name: b.name, score: labels[i] ? labels[i].score : null })));
  })()`);
  console.log(r);
} catch (e) {
  console.log("ERROR " + e.message);
} finally {
  await page.close();
}
