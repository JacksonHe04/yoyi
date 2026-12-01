/** 构建时由 vite.config.ts 从 package.json 注入 */
declare const __APP_VERSION__: string;

/** 构建时由 vite.config.ts 从数据文件的最后提交时间注入（ISO 字符串） */
declare const __TRACK_UPDATED_AT__: string;

/** 构建时由 vite.config.ts 从 git log 注入的平台最近提交 */
interface GitCommitRecord {
  hash: string;
  date: string;
  authors: string[];
  subject: string;
  bullets: string[];
}
declare const __GIT_COMMITS__: GitCommitRecord[];
