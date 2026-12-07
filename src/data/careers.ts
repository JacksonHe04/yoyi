import { TEAMS } from "./index";
import profilesJson from "./careers.json";
import type { CareerProfile } from "../types";

const profiles = profilesJson as Partial<Record<string, CareerProfile>>;

export const CAREER_TEAMS = TEAMS.flatMap((team) => {
  const profile = profiles[team.id];
  if (!profile || team.region !== "国内" || team.aggregate) return [];

  return [{
    team,
    profile,
    kind: profile.listing ? "上市 AI 公司" : team.kind,
  }];
});
