import { MODELS, categoryMeta, getModel, getTeam, modelsOfCategory } from "../data";
import { EvidenceLine, Links, RankBadge, avgRankOf, buildRankTable, WeightsBadge } from "../components/atoms";
import CopyCitation from "../components/CopyCitation";
import NotFound from "../components/NotFound";
import { WINDOW } from "../types";
import { href } from "../router";
import { ExternalLink } from "lucide-react";
import { DETAIL_ARTICLE, DETAIL_META, DETAIL_HEAD, DETAIL_HEAD_MAIN, DETAIL_ORG, DETAIL_VERDICT, SECT, SECT_H2, SECT_P } from "./detailLayout";

export default function ModelPage({ id }: { id: string }) {
  const m = getModel(id);
  if (!m) return <NotFound />;
  const team = getTeam(m.teamId);
  const siblings = MODELS.filter((x) => x.teamId === m.teamId && x.id !== m.id);
  const peers = modelsOfCategory(m.category);
  const pos = peers.indexOf(m) + 1;
  /** 事实层有没有可写的东西：没有就明说，不留一个空章节（§8.3） */
  const hasFacts = Boolean(
    m.repo || m.license || m.api || (m.variants && m.variants > 1) || m.status === "retired"
  );

  return (
    <article className={DETAIL_ARTICLE}>
      <div className="xl:min-w-0">
      <p className={DETAIL_META}>
        <span>
          第 {pos} / {peers.length} 条
        </span>
      </p>

      <header className={DETAIL_HEAD}>
        <div className={DETAIL_HEAD_MAIN}>
          <div className="flex items-baseline justify-between flex-wrap gap-x-5 gap-y-[10px]">
            <h1 className="flex-[1_1_auto] text-[30px]">
              {m.name}
              {m.kind === "edit" && <span className="ml-2 px-[5px] py-px border border-line rounded-badge text-ink-3 text-[11.5px] font-sans font-normal align-[6px]">编辑</span>}
              {m.baseline && <span className="ml-2 px-[5px] py-px border border-line rounded-badge text-ink-3 text-[11.5px] font-sans font-normal align-[6px]">基线</span>}
            </h1>
            <CopyCitation model={m} />
          </div>
          {m.arch && m.arch.length > 0 && (
            <p className="flex flex-wrap gap-[6px] mt-3 mb-0 p-0 list-none">
              {m.arch.map((a) => (
                <span className="px-2 py-[2px] border border-line rounded-badge bg-surface text-ink-2 text-[11.5px] tracking-[0.01em]" key={a}>{a}</span>
              ))}
            </p>
          )}

          <p className={DETAIL_ORG}>
            {team ? (
              <a
                className="text-ink-2 underline underline-offset-[3px] [text-decoration-color:var(--color-line)] transition-colors duration-200 ease-paper hover:text-seal"
                href={href({ name: "team", id: team.id })}
              >
                {team.name}
              </a>
            ) : (
              m.org
            )}
            <span className="tabular-nums text-ink-3 text-[12px]">{m.date}</span>
          </p>
        </div>
        <RankBadge benchmarks={m.benchmarks} />
      </header>

      <p className="mt-[22px] mb-0 max-w-[var(--container-measure)] font-serif text-[20px] leading-[1.6]">{m.headline}</p>
      <p className={DETAIL_VERDICT}>{m.verdict}</p>

      <section className={SECT}>
        <h2 className={SECT_H2}>官方与出处</h2>
        <Links links={m.links} />
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px]">
          <EvidenceLine marks={m.evidence} />
        </p>
      </section>

      <section className={SECT}>
        <h2 className={SECT_H2}>可得性</h2>
        <dl className="m-0 border-t border-line">
          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
            <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">权重</dt>
            <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">
              <WeightsBadge a={m.availability ?? { weights: "unknown" }} />
              {m.license && <span className="ml-[10px] text-ink-3 text-[12.5px]">许可 {m.license}</span>}
            </dd>
          </div>
          {m.repo && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">仓库</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">
                <a
                  href={m.repo.startsWith("http") ? m.repo : `https://huggingface.co/${m.repo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-seal hover:underline hover:underline-offset-[3px]"
                >
                  {m.repo}
                  <ExternalLink className="w-3 h-3 flex-none [stroke-width:1.75]" aria-hidden />
                </a>
              </dd>
            </div>
          )}
          {typeof m.downloads === "number" && m.downloads > 0 && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">下载</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{m.downloads.toLocaleString()}</dd>
            </div>
          )}
          {(m.api || m.availability?.api) && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">API</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">
                {m.api ?? m.availability?.api}
                {typeof m.pricePerSecond === "number" && (
                  <span className="ml-[10px] text-ink-3 text-[12.5px]">${m.pricePerSecond}/秒</span>
                )}
              </dd>
            </div>
          )}
          {m.variants && m.variants > 1 && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">同族规格</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">
                共 {m.variants} 个
                {m.variantNames?.length ? `：${m.variantNames.join("、")}` : ""}
              </dd>
            </div>
          )}
          {m.status === "retired" && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">状态</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">已停服（{m.retiredAt}）{m.retiredNote ? `：${m.retiredNote}` : ""}</dd>
            </div>
          )}
          {m.availability?.note && (
            <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]">
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">备注</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">{m.availability.note}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className={SECT}>
        <h2 className={SECT_H2}>榜单表现</h2>
        {(() => {
          const ranks = (m.benchmarks ?? []).filter((b) => b.rank && b.total);
          const metrics = (m.benchmarks ?? []).filter((b) => !b.rank && b.metric);
          if (ranks.length === 0 && metrics.length === 0) {
            return (
              <p className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px]">
                没有可复核的榜单名次，也没有可引用的指标读数。这一条只有厂商口径或通稿，
                不给排名、也不给分数——宁可空着，也不填一个看起来对的数字。
              </p>
            );
          }
          return (
            <>
              {ranks.length > 0 && (
                <>
                  <p className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px] leading-[1.7]">
                    {(() => {
                      const info = avgRankOf(m.benchmarks);
                      if (!info) {
                        return (
                          <span className="text-ink-3">
                            下面这些读数不参与站内排序（Silent 独立参评池、子维度或合并行，与主榜不可比）。
                          </span>
                        );
                      }
                      const ordinal = buildRankTable(MODELS).get(m.id);
                      return (
                        <>
                          {ordinal ? <b>全站第 {ordinal} 位</b> : null}
                          <span>　平均百分位 </span>
                          <b>{(info.avgPct * 100).toFixed(1)}%</b>
                          <span className="text-ink-3">
                            （{info.boards} 个榜单，各榜参评数均值 {Math.round(info.avgField)}）
                          </span>
                        </>
                      );
                    })()}
                  </p>
                  <ul className="m-0 p-0 list-none border-t border-rule">
                    {ranks.map((b, i) => (
                      <li
                        className="flex flex-wrap items-baseline gap-x-[14px] gap-y-1 py-[10px] border-b border-line text-[13px]"
                        key={`${b.label}-${i}`}
                      >
                        <span className="flex-[1_1_180px] text-ink">{b.label}</span>
                        <span className="text-ink font-serif tabular-nums text-[15px]">{b.rank} / {b.total}</span>
                        {b.score && <span className="text-ink-2 tabular-nums">{b.score}</span>}
                        <span className="text-ink-3 text-[11.5px] tabular-nums">{b.date}</span>
                        {b.note && <span className="flex-[1_1_100%] text-ink-3 text-[11.5px]">{b.note}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {metrics.length > 0 && (
                <>
                  <p className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[14px] leading-[1.7]">
                    指标读数：{metrics.length} 项
                    <span className="text-ink-3">
                      （这些基准没有公开「第几名 / 共几家」，只有分数，所以不计入平均排名）
                    </span>
                  </p>
                  <ul className="m-0 p-0 list-none border-t border-rule">
                    {metrics.map((b, i) => (
                      <li
                        className="flex flex-wrap items-baseline gap-x-[14px] gap-y-1 py-[10px] border-b border-line text-[13px]"
                        key={`${b.metric}-${i}`}
                      >
                        <span className="flex-[1_1_180px] text-ink">{b.label}</span>
                        <span className="text-ink-2 tabular-nums">
                          {b.metric} {b.value}
                        </span>
                        <span className="text-ink-3 text-[11.5px] tabular-nums">{b.date}</span>
                        {b.note && <span className="flex-[1_1_100%] text-ink-3 text-[11.5px]">{b.note}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          );
        })()}
      </section>

      <section className={SECT}>
        <h2 className={SECT_H2}>规格与能力指标</h2>
        <dl className="m-0 border-t border-line">
          {m.specs.map((s) => (
            <div
              className="grid grid-cols-[96px_minmax(0,1fr)] gap-[18px] py-[9px] border-b border-line max-[760px]:grid-cols-1 max-[760px]:gap-[2px]"
              key={s.label}
            >
              <dt className="text-ink-3 text-[12.5px] tracking-[0.02em]">{s.label}</dt>
              <dd className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.65]">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {m.note && (
        <section className={SECT}>
          <h2 className={SECT_H2}>使用注意</h2>
          <p className="m-0 max-w-[var(--container-measure)] text-ink text-[14px]">{m.note}</p>
        </section>
      )}

      {siblings.length > 0 && (
        <section className={SECT}>
          <h2 className={SECT_H2}>同一团队的其他模型</h2>
          <ul className="m-0 p-0 list-none [&>li+li]:border-t [&>li+li]:border-line">
            {siblings.map((s) => (
              <li key={s.id}>
                <a
                  className="flex items-baseline flex-wrap gap-x-3 gap-y-1 py-[11px] text-ink text-[14px] transition-colors duration-200 ease-paper hover:text-seal"
                  href={href({ name: "model", id: s.id })}
                >
                  {s.name}
                  <span className="text-ink-3 text-[12.5px]">{s.headline}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>

      <aside className="hidden xl:block xl:sticky xl:top-10 xl:pl-5 xl:border-l xl:border-rule" aria-label="出处">
        <p className="m-0 mb-[10px] text-ink-3 text-[11.5px] tracking-[0.04em]">出处</p>
        <dl className="m-0 flex flex-col gap-[10px]">
          <div className="flex flex-col gap-[2px]">
            <dt className="text-ink-3 text-[11.5px]">证据</dt>
            <dd className="m-0 text-ink-2 text-[12.5px] leading-[1.5] break-words"><EvidenceLine marks={m.evidence} label={false} /></dd>
          </div>
          <div className="flex flex-col gap-[2px]">
            <dt className="text-ink-3 text-[11.5px]">读数</dt>
            <dd className="m-0 text-ink-2 text-[12.5px] leading-[1.5] break-words">{WINDOW.updated}</dd>
          </div>
          <div className="flex flex-col gap-[2px]">
            <dt className="text-ink-3 text-[11.5px]">团队</dt>
            <dd className="m-0 text-ink-2 text-[12.5px] leading-[1.5] break-words">
              {team ? (
              <a href={href({ name: "team", id: team.id })}>
                {team.name}
              </a>
            ) : (
              m.org
            )}
            </dd>
          </div>
          <div className="flex flex-col gap-[2px]">
            <dt className="text-ink-3 text-[11.5px]">方向</dt>
            <dd className="m-0 text-ink-2 text-[12.5px] leading-[1.5] break-words">
              <a href={href({ name: "models", tab: m.category })}>
                {categoryMeta(m.category).name}
              </a>
            </dd>
          </div>
        </dl>
        {(m.links?.length ?? 0) > 0 && (
          <>
            <p className="m-0 mb-[10px] text-ink-3 text-[11.5px] tracking-[0.04em]">原始链接</p>
            <ul className="m-0 p-0 list-none flex flex-col gap-[6px]">
              {m.links!.map((l) => (
                <li key={l.url}>
                  <a
                    className="inline-flex items-center gap-1 text-ink-2 text-[12.5px] underline underline-offset-[3px] [text-decoration-color:var(--color-line)] hover:text-seal"
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {l.label}
                    <ExternalLink className="w-3 h-3 flex-none [stroke-width:1.75]" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </article>
  );
}
