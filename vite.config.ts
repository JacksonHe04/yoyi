import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** 版本号只有 package.json 一份事实源；每次带数据改动把补丁位 +1（`npm version patch --no-git-tag-version`） */
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

/**
 * 「行业追踪」数据的最后更新时刻，侧栏用它算「多久前更新」。
 *
 * 取这几份数据文件最后一次提交的时间：每日 02:00 的更新任务先写数据、再提交、再发布，
 * 所以提交时间就是数据刷新的时间。取不到 git（离线拷贝的目录）就退回文件 mtime。
 */
const TRACK_DATA_FILES = [
  "src/data/models-unified.json",
  "src/data/teams.json",
  "src/data/eval-sets.json",
  "src/data/recommendations.json",
  "src/data/sources.json",
];

function trackUpdatedAt(): string {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const times: number[] = [];
  for (const file of TRACK_DATA_FILES) {
    try {
      const iso = execFileSync("git", ["log", "-1", "--format=%cI", "--", file], {
        cwd: root,
        encoding: "utf8",
      }).trim();
      if (iso) times.push(Date.parse(iso));
    } catch {
      // 没有 git 时统一走下面的 mtime 兜底
      times.length = 0;
      break;
    }
  }
  if (!times.length) {
    for (const file of TRACK_DATA_FILES) {
      try {
        times.push(statSync(join(root, file)).mtimeMs);
      } catch {
        // 文件缺失就跳过
      }
    }
  }
  return new Date(times.length ? Math.max(...times) : Date.now()).toISOString();
}

/** 「关于 YOYI」页的一条提交记录（构建时注入，见 __GIT_COMMITS__） */
interface GitCommitRecord {
  hash: string;
  /** ISO 时间 */
  date: string;
  /** 作者 + Co-Authored-By（模型写在 trailer 里），按出现顺序去重 */
  authors: string[];
  subject: string;
  /** 提交信息里的 `- ` 行，正文按无序列表展示 */
  bullets: string[];
}

/**
 * 站点自己的全部提交：cwd 就是仓库根，不带 merge。
 * 不截断——「更新日志」页要的是 yoyi 的完整历史，分页交给页面不分就是不分。
 * 贡献者把 Co-Authored-By 一起算进来——模型署名就在那一行，人和模型一眼都能看到。
 */
function gitCommits(): GitCommitRecord[] {
  const root = fileURLToPath(new URL(".", import.meta.url));
  let raw = "";
  try {
    raw = execFileSync(
      "git",
      ["log", "--no-merges", "--format=%h%x1f%aI%x1f%an%x1f%B%x1e", "--", "."],
      { cwd: root, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
    );
  } catch {
    return [];
  }
  /** 平台侧展示口径：提交里带「Qoder」（含 Qoder CN）时只留模型名；没有模型的直接去掉品牌名 */
  const clean = (text: string) =>
    text
      .replace(/Qoder(?:\s*CN)?\s*[（(]\s*([^）)]+?)\s*[）)]/gi, "$1")
      .replace(/Qoder(?:\s*CN)?/gi, "")
      .replace(/[（(]\s*[）)]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();

  const commits: GitCommitRecord[] = [];
  for (const record of raw.split("\x1e")) {
    const text = record.trim();
    if (!text) continue;
    const [hash, date, author, body = ""] = text.split("\x1f");
    const coAuthors: string[] = [];
    const message: string[] = [];
    for (const line of body.split("\n").map((l) => l.trim())) {
      const co = /^Co-authored-by:\s*(.+)$/i.exec(line);
      if (co) {
        const name = clean(co[1].replace(/\s*<[^>]*>\s*$/, ""));
        if (name) coAuthors.push(name);
        continue;
      }
      if (line) message.push(clean(line));
    }
    const [subject = "", ...rest] = message;
    commits.push({
      hash,
      date,
      authors: [...new Set([clean(author), ...coAuthors].filter(Boolean))],
      subject,
      bullets: rest.filter((l) => /^[-*]\s+/.test(l)).map((l) => l.replace(/^[-*]\s+/, "")),
    });
  }
  return commits;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __TRACK_UPDATED_AT__: JSON.stringify(trackUpdatedAt()),
    __GIT_COMMITS__: JSON.stringify(gitCommits()),
  },
  build: {
    // 数据（JSON）单独成块：内容变动频率低于代码，便于浏览器缓存复用
    rollupOptions: {
      output: {
        manualChunks(id) {
          // xlsx 单独成块：它只被 `await import("xlsx")` 用到，独立成块才能真的按需加载。
          // 归到 vendor 就会被打进入口静态链，每个打开页面的人都白下 400KB。
          if (id.includes("node_modules/xlsx")) return "xlsx";
          // echarts 同理：只有观测台用，独立成块后进别的页面不会下载它
          if (id.includes("node_modules/echarts") || id.includes("node_modules/zrender")) return "echarts";
          if (id.includes("/src/data/")) return "data";
          if (id.includes("node_modules")) return "vendor";
        },
      },
    },
  },
});
