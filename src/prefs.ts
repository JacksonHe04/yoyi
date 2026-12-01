/**
 * 个人偏好。站点是纯静态的公开站，没有后端也没有账号，
 * 设置只存在浏览器本地一个键。
 *
 * 目前只有一项：侧栏是否收起成图标栏。
 */
export interface Prefs {
  railCollapsed: boolean;
}

const DEFAULT: Prefs = { railCollapsed: false };
const KEY = "yoyi.track.prefs.v1";

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      railCollapsed:
        typeof parsed.railCollapsed === "boolean" ? parsed.railCollapsed : DEFAULT.railCollapsed,
    };
  } catch {
    // 隐私模式、存储被禁、旧值损坏：一律回默认，不因此挂掉整页
    return DEFAULT;
  }
}

/** 只覆盖传进来的键，不清空其它值 */
export function savePrefs(patch: Partial<Prefs>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadPrefs(), ...patch }));
  } catch {
    // 存不进去就只影响下次进站，当前会话照常
  }
}
