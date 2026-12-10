// Pure recommendation functions. Missing data stays unknown, never becomes a verified match.
const clamp = n => Math.max(0, Math.min(1, n));
export function profile(library, catalog, votes = []) {
  const byId = new Map(catalog.map(g => [g.id, g]));
  const totals = {}, evidence = {};
  for (const item of library) {
    const g = byId.get(item.id);
    if (!g) continue;
    const weight = 1 + Math.log1p(Math.max(0, item.hours || 0)) + (item.favorite ? 2 : 0);
    for (const tag of new Set(g.tags)) {
      totals[tag] = (totals[tag] || 0) + weight;
      evidence[tag] = (evidence[tag] || 0) + weight;
    }
  }
  const peak = Math.max(1, ...Object.values(totals));
  const result = Object.fromEntries(Object.entries(totals).map(([tag,value]) => [tag, 0.5 + 0.45 * value / peak]));
  // Only the latest vote per game counts; constraints are not taste signals.
  const latest = new Map(votes.map(v => [v.gameId, v]));
  for (const v of latest.values()) {
    if (!["yes","no"].includes(v.choice) || (v.choice === "no" && v.reason !== "taste")) continue;
    const g = byId.get(v.gameId);
    if (!g) continue;
    for (const tag of new Set(g.tags)) result[tag] = clamp((result[tag] ?? 0.5) + (v.choice === "yes" ? 0.07 : -0.07));
  }
  return result;
}
export function rankGames(catalog, members, {players = members.length, budget = Infinity, ownedOnly = false, tag = ""} = {}) {
  if (!members.length) return [];
  return catalog.flatMap(g => {
    if (!Number.isFinite(g.maxPlayers) || g.maxPlayers < players || (g.minPlayers ?? 1) > players) return [];
    if (tag && !g.tags.includes(tag)) return [];
    const missing = members.filter(m => !m.library.some(x => x.id === g.id));
    if (ownedOnly && missing.length) return [];
    if (missing.length && (!Number.isFinite(g.price) || g.price > budget)) return [];
    // Platform checks are edition-specific; crossplay groups must contain all selected platforms.
    const platforms = members.map(m => m.platform);
    if (platforms.some(p => p && !g.platforms?.includes(p))) return [];
    const known = platforms.every(Boolean) && Array.isArray(g.platforms);
    const unique = [...new Set(platforms.filter(Boolean))];
    let compatibility = known && unique.length === 1 ? "same platform" : "unverified";
    if (known && unique.length > 1 && g.crossplayGroups?.some(group => unique.every(p => group.includes(p)))) compatibility = "crossplay listed";
    else if (known && unique.length > 1 && g.crossplayGroups?.length && g.crossplayComplete) return [];
    const enjoyment = members.map(m => {
      const p = profile(m.library, catalog, m.votes);
      return g.tags.reduce((s,t) => s + (p[t] ?? 0.5),0) / Math.max(1,g.tags.length);
    });
    const average = enjoyment.reduce((s,n)=>s+n,0)/members.length;
    const ownership = 1 - missing.length/members.length;
    const score = Math.round(100*(0.50*average+0.30*Math.min(...enjoyment)+0.20*ownership));
    return [{...g, score, ownership, missing: missing.length, cost: missing.length ? missing.length*g.price : 0, compatibility}];
  }).sort((a,b)=>b.score-a.score || a.cost-b.cost || a.id-b.id);
}
