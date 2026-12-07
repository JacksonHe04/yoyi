import { getEvalSet, getModel, getTeam } from "./data";
import type { Route } from "./router";

/**
 * 路由 → 页面名。面包屑最后一段、`document.title`、Rail 高亮都读它，
 * 放在这里是为了让「页面叫什么」只有一处定义。
 */
export function titleOf(route: Route): string {
  switch (route.name) {
    case "track":
      return "总览";
    case "models":
      return "模型";
    case "model":
      return getModel(route.id)?.name ?? "模型";
    case "teams":
      return "团队";
    case "team":
      return getTeam(route.id)?.name ?? "团队";
    case "careers":
      return "中国 AI 求职";
    case "readings":
      return "信息推荐";
    case "evals":
      return "评测集";
    case "eval":
      return getEvalSet(route.id)?.name ?? "评测集";
    case "about":
      return "更新日志";
  }
}

/**
 * 路由 → 所在区。侧栏分区、移动端底栏高亮、`document.title` 都读它。
 * 站点只剩两个区：追踪本身，和讲口径的「关于」。
 */
export function areaName(route: Route): string {
  return route.name === "about" ? "关于 YOYI" : "行业追踪";
}
