import { lazy, Suspense, useEffect, useState } from "react";
import { BRAND_NAME } from "./types";
import Overview from "./pages/Overview";
import Models from "./pages/Models";
import ModelPage from "./pages/ModelPage";
// 关于页带着完整提交历史（几百条），首屏不该为它付下载成本
const About = lazy(() => import("./pages/About"));
import { Teams, TeamPage } from "./pages/Teams";
import Careers from "./pages/Careers";
import { Evals, EvalPage } from "./pages/Evals";
import Readings from "./pages/Readings";
import { ModelsHeader, TeamsHeader, EvalsHeader, ReadingsHeader } from "./pages/pageHeaders";
import TrackRail from "./pages/trackRail";
import { useRoute } from "./router";
import { areaName, titleOf } from "./crumbs";
import { loadPrefs, savePrefs } from "./prefs";
import Rail from "./components/Rail";
import BottomNav from "./components/BottomNav";
import { CrumbProvider } from "./components/Breadcrumbs";
import TopBar from "./components/TopBar";

export default function App() {
  const route = useRoute();
  // 页面名只有 crumbs.ts 一处定义：面包屑、document.title、Rail 高亮都读它
  const pageTitle = titleOf(route);

  // 侧栏收起状态存在本机浏览器，进站即恢复
  const [railCollapsed, setRailCollapsed] = useState(loadPrefs().railCollapsed);

  const toggleRail = () => {
    const next = !railCollapsed;
    setRailCollapsed(next);
    savePrefs({ railCollapsed: next });
  };

  // 详情页（模型 / 团队 / 评测集）自带出处卡，右栏那条「追踪概览」是多余的。
  // 详情页不渲染右栏，列模板收成单列，否则右侧固定空 240px + gap。
  const detailPage =
    route.name === "model" || route.name === "team" || route.name === "eval";
  const showTrackAside = !detailPage && route.name !== "about" && route.name !== "careers";

  // 标题一律「品牌 · 区域 · 页面」：品牌在最前，标签页挤到只剩十个字时
  // 先被截掉的是页面名，而不是「这是 YOYI」这件事。区域名与侧栏、底栏同一套中文。
  useEffect(() => {
    const area = areaName(route);
    const areaHome = route.name === "track";
    document.title =
      areaHome || pageTitle === area
        ? `${BRAND_NAME} · ${area}`
        : `${BRAND_NAME} · ${area} · ${pageTitle}`;
  }, [pageTitle, route]);

  const key =
    route.name === "track"
      ? "track"
      : route.name === "models"
        ? `models-${route.tab ?? "default"}`
        : route.name + ("id" in route ? `-${route.id}` : "");

  return (
    <CrumbProvider>
      <div
        className="grid min-h-screen grid-cols-[var(--spacing-rail)_minmax(0,1fr)] min-[761px]:max-[1080px]:grid-cols-[min(var(--spacing-rail),200px)_minmax(0,1fr)] max-[760px]:grid-cols-1 transition-[grid-template-columns] duration-200 ease-paper"
        style={
          railCollapsed
            ? ({ "--spacing-rail": "64px" } as React.CSSProperties)
            : undefined
        }
      >
        <Rail route={route} collapsed={railCollapsed} onToggle={toggleRail} />

        {/* 全局顶栏只有一条：面包屑固定在左，页面动作经 TopBarSlot 塞到右槽。 */}
        <div className="min-w-0">
          <TopBar>
            <div
              className={
                showTrackAside
                  ? "block xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(200px,240px)] xl:gap-x-10 xl:content-start xl:[align-items:start]"
                  : "block xl:grid xl:grid-cols-[minmax(0,1fr)] xl:gap-x-0 xl:content-start xl:[align-items:start]"
              }
            >
              <main className="max-w-none pt-5 px-8 pb-12 min-[761px]:max-[1080px]:pb-10 max-[760px]:px-[18px] max-[760px]:pt-4 max-[760px]:pb-[calc(84px+env(safe-area-inset-bottom))]">
                {route.name === "track" && <Overview />}
                {route.name === "models" && <Models tab={route.tab} />}
                {route.name === "model" && <ModelPage id={route.id} />}
                {route.name === "teams" && <Teams />}
                {route.name === "team" && <TeamPage id={route.id} />}
                {route.name === "careers" && <Careers />}
                {route.name === "evals" && <Evals />}
                {route.name === "readings" && <Readings />}
                {route.name === "eval" && <EvalPage id={route.id} />}
                {route.name === "about" && (
                  <Suspense fallback={<p className="text-ink-3 text-[12.5px] py-3.5">正在载入…</p>}>
                    <About />
                  </Suspense>
                )}
              </main>

              {/* 追踪子页面的标题区放在右栏，替掉原来的「追踪概览」；首页仍用概览。 */}
              {showTrackAside && (
                <aside
                  className="hidden xl:block xl:sticky xl:top-[var(--spacing-topbar)] xl:pt-5 xl:pr-8 [&_h1]:text-[24px] [&_h1]:leading-[1.2]"
                  aria-label={route.name === "track" ? "追踪概览" : "页面说明"}
                >
                  {route.name === "models" ? (
                    <ModelsHeader tab={route.tab} />
                  ) : route.name === "teams" ? (
                    <TeamsHeader />
                  ) : route.name === "evals" ? (
                    <EvalsHeader />
                  ) : route.name === "readings" ? (
                    <ReadingsHeader />
                  ) : (
                    <TrackRail />
                  )}
                </aside>
              )}
            </div>
          </TopBar>
        </div>
      </div>
      <BottomNav route={route} />
    </CrumbProvider>
  );
}
