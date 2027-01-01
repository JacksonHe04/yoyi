// 抓 AA 两张图像主榜，整页 innerText 落到 /tmp（不打印全文，避免撑爆上下文）。
// 用法：~/.local/bin/ego-browser nodejs < scripts/aa_image_boards.mjs
// 注意：ego-browser 不转发环境变量，URL 必须写死在这里；/image/arena 是投票页，没有表格。
const task = await taskSpace("WEG");
const fs = await import("node:fs/promises");

const BOARDS = [
  ["t2i", "https://artificialanalysis.ai/image/leaderboard/text-to-image"],
  ["edit", "https://artificialanalysis.ai/image/leaderboard/editing"],
];

for (const [name, url] of BOARDS) {
  const page = await task.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    // 首屏只渲染 15 行，默认折叠为「Show all N models」，必须展开并滚动补齐
    await page.waitForTimeout(8000);
    const clicked = await page.evaluate(() => {
      const bs = [...document.querySelectorAll("button")].filter(x => (x.innerText || "").includes("Show all"));
      bs.forEach(b => b.click());
      return bs.length;
    });
    await page.waitForTimeout(4000);
    for (let k = 0; k < 4; k++) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1000);
    }
    const txt = await page.evaluate("document.body.innerText");
    await fs.writeFile(`/tmp/yoyi-aa-image-${name}.txt`, txt);
    console.log(`${name} LEN ${txt.length} SHOW_ALL ${clicked}`);
  } catch (e) {
    console.log(`${name} ERROR ${e.message}`);
  } finally {
    await page.close();
  }
}
