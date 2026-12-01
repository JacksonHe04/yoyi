// 抓 AA 三张音频视频榜，整页 innerText 输出到 stdout。
// 用法：~/.local/bin/ego-browser nodejs < scripts/aa_boards.mjs > /tmp/yoyi-aa.txt
// 注意：ego-browser 不转发环境变量，URL 必须写死在这里。
const task = await taskSpace("WEG");

const BOARDS = [
  ["t2v", "https://artificialanalysis.ai/video/leaderboard/text-to-video"],
  ["i2v", "https://artificialanalysis.ai/video/leaderboard/image-to-video"],
  ["edit", "https://artificialanalysis.ai/video/leaderboard/video-editing"],
];

for (const [name, url] of BOARDS) {
  let page;
  try {
    page = await task.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    // 首屏只渲染 21 行，必须等懒加载补齐
    await page.waitForTimeout(7000);
    const txt = await page.evaluate("document.body.innerText");
    console.log("=== " + name + " ===");
    console.log(txt);
  } catch (e) {
    console.log("=== " + name + " ===");
    console.log("ERROR " + e.message);
  } finally {
    if (page) await page.close();
  }
}
