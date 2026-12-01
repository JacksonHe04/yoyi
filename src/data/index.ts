import modelsJson from "./models-unified.json";
import recommendationsJson from "./recommendations.json";
import teamsJson from "./teams.json";
import evalSetsJson from "./eval-sets.json";
import sourcesJson from "./sources.json";
import {
  CATEGORIES,
  type CatalogEntry,
  type Recommendation,
  type SourceRef,
  type CategoryId,
  type EvalSet,
  type Model,
  type Team,
} from "../types";

export const MODELS = modelsJson as Model[];
export const TEAMS = teamsJson as Team[];
export const EVAL_SETS = evalSetsJson as EvalSet[];
export const SOURCES = sourcesJson as SourceRef[];

const modelIndex = new Map(MODELS.map((m) => [m.id, m]));
const teamIndex = new Map(TEAMS.map((t) => [t.id, t]));
const evalIndex = new Map(EVAL_SETS.map((e) => [e.id, e]));

export const getModel = (id: string) => modelIndex.get(id);
export const getTeam = (id: string) => teamIndex.get(id);
export const getEvalSet = (id: string) => evalIndex.get(id);

export const categoryMeta = (id: CategoryId) =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export const modelsOfCategory = (id: CategoryId) =>
  MODELS.filter((m) => m.category === id);

export const modelsOfTeam = (teamId: string) =>
  MODELS.filter((m) => m.teamId === teamId);


export const RECOMMENDATIONS = recommendationsJson as Recommendation[];

/** 团队的项目数 = 模型数 + 评测集数（避免只数模型时漏掉它维护的基准） */
export const projectCountOfTeam = (teamId: string) =>
  MODELS.filter((m) => m.teamId === teamId).length +
  EVAL_SETS.filter((e) => e.teamId === teamId).length;

/** 团队的入档构成：分别给出模型数与评测集数 */
export const footprintOfTeam = (teamId: string) => ({
  models: MODELS.filter((m) => m.teamId === teamId).length,
  evals: EVAL_SETS.filter((e) => e.teamId === teamId).length,
  get total() {
    return this.models + this.evals;
  },
});
