/**
 * impactData.ts — Community Impact Dashboard Data
 *
 * All statistics are calculated directly from real application records
 * (items, requests, registered users). No fabricated waste-weight, carbon,
 * or tree-equivalent figures are included. The only estimates displayed are
 * clearly labelled as such with an explicit methodology note.
 */

import { getItems, getRequests, getUsers } from "./systemStore.js";
import { getRegisteredUsers } from "./profileData.js";

// ─── Interfaces ─────────────────────────────────────────────────────────────

export interface StatCardData {
  id: string;
  label: string;
  value: number;
  unit: string;
  note: string;
  progress: number;
  variant: "primary" | "default";
  icon: "leaf" | "co2" | "chart" | "gift" | "exchange" | "users" | "coin" | "check";
  trees?: boolean;
}

export interface Contributor {
  id: number;
  name: string;
  initials: string;
  itemsReused: number;
  coins: number;
  isSelf?: boolean;
}

export interface ChainStat {
  value: string;
  label: string;
}

// ─── Period Label ─────────────────────────────────────────────────────────────

export function getPeriodLabel(): string {
  return new Date().toLocaleString("en-US", { month: "long", year: "numeric" });
}

export const PERIOD_LABEL = getPeriodLabel();
export const CHAIN_ID = "7821";

// ─── Dynamic Metric Helpers ───────────────────────────────────────────────────

function computeMetrics() {
  const items = getItems();
  const requests = getRequests();
  const sysUsers = getUsers();
  const regUsers = getRegisteredUsers();

  const completedRequests = requests.filter((r) => r.status === "Completed");
  const completedDonations = completedRequests.filter(
    (r) => !r.type?.toLowerCase().includes("exchange") && !r.exchangeOffer,
  );
  const completedExchanges = completedRequests.filter(
    (r) => r.type?.toLowerCase().includes("exchange") || Boolean(r.exchangeOffer),
  );

  // Active listings: not hidden, status = Available
  const activeListings = items.filter(
    (i) => !i.hidden && i.status === "Available",
  );

  // Items posted as donations (by listing type)
  const donationItems = items.filter((i) => i.listingType === "Donation");

  // Unique member IDs: union of system users + registered users + item donor IDs + request participant IDs
  const memberIds = new Set<string>();
  sysUsers.forEach((u) => memberIds.add(u.id));
  regUsers.forEach((r) => memberIds.add(r.profile.id));
  items.forEach((i) => { if (i.donorId) memberIds.add(i.donorId); });
  requests.forEach((r) => {
    if (r.donorId) memberIds.add(r.donorId);
    if (r.requesterId) memberIds.add(r.requesterId);
  });

  // Total circulating coins across registered users only (SystemUser has no coins field)
  let totalCoins = 0;
  regUsers.forEach((r) => { totalCoins += r.profile.coins || 0; });

  return {
    totalSuccessful: completedRequests.length,
    totalDonations: completedDonations.length,
    totalExchanges: completedExchanges.length,
    totalActiveListings: activeListings.length,
    totalDonationItems: donationItems.length,
    totalMembers: memberIds.size,
    totalCoins,
    allItems: items,
    allRequests: requests,
    regUsers,
    sysUsers,
  };
}

// ─── Dynamic Stat Cards ───────────────────────────────────────────────────────

export function getDynamicStatCards(): StatCardData[] {
  const m = computeMetrics();

  // Progress values: capped at 100, scaled relative to reasonable community targets
  const txProgress = Math.min(100, Math.round((m.totalSuccessful / 50) * 100));
  const listingProgress = Math.min(100, Math.round((m.totalActiveListings / 30) * 100));
  const memberProgress = Math.min(100, Math.round((m.totalMembers / 20) * 100));
  const coinProgress = Math.min(100, Math.round((m.totalCoins / 5000) * 100));

  return [
    {
      id: "transactions",
      label: "Successful transactions",
      value: m.totalSuccessful,
      unit: m.totalSuccessful === 1 ? "handoff" : "handoffs",
      note: `${m.totalDonations} donation${m.totalDonations !== 1 ? "s" : ""} · ${m.totalExchanges} exchange${m.totalExchanges !== 1 ? "s" : ""}`,
      progress: txProgress,
      variant: "primary",
      icon: "check",
    },
    {
      id: "listings",
      label: "Active listings",
      value: m.totalActiveListings,
      unit: m.totalActiveListings === 1 ? "item" : "items",
      note: `${m.totalDonationItems} total donation item${m.totalDonationItems !== 1 ? "s" : ""} posted`,
      progress: listingProgress,
      variant: "default",
      icon: "gift",
    },
    {
      id: "members",
      label: "Participating members",
      value: m.totalMembers,
      unit: m.totalMembers === 1 ? "neighbour" : "neighbours",
      note: "Unique residents active on Villa-Reuse",
      progress: memberProgress,
      variant: "default",
      icon: "users",
    },
    {
      id: "coins",
      label: "ReUse Coins in circulation",
      value: m.totalCoins,
      unit: "coins",
      note: "Non-monetary community appreciation tokens",
      progress: coinProgress,
      variant: "default",
      icon: "coin",
    },
  ];
}

// Keep legacy export for any code that still references STAT_CARDS
export const STAT_CARDS: StatCardData[] = getDynamicStatCards();

// ─── Dynamic Contributors ─────────────────────────────────────────────────────

export function getDynamicContributors(activeUser?: { id?: string; name: string; initials: string; coins: number }): Contributor[] {
  const items = getItems();
  const requests = getRequests();
  const regUsers = getRegisteredUsers();

  // Build a map of userId → { name, initials, count, coins }
  const stats: Record<string, { name: string; initials: string; count: number; coins: number }> = {};

  function ensureUser(id: string, name: string) {
    if (!id) return;
    if (!stats[id]) {
      const initials = name
        .split(" ")
        .map((w) => w[0] || "")
        .join("")
        .toUpperCase()
        .slice(0, 2);
      stats[id] = { name, initials, count: 0, coins: 0 };
    }
  }

  // Count items posted
  items.forEach((i) => {
    if (i.donorId && i.donorName) {
      ensureUser(i.donorId, i.donorName);
      stats[i.donorId].count++;
    }
  });

  // Count completed request participants
  requests
    .filter((r) => r.status === "Completed")
    .forEach((r) => {
      if (r.donorId && r.donorName) {
        ensureUser(r.donorId, r.donorName);
        stats[r.donorId].count++;
      }
      if (r.requesterId && r.requesterName) {
        ensureUser(r.requesterId, r.requesterName);
        stats[r.requesterId].count++;
      }
    });

  // Assign coin balances from known sources (SystemUser has no coins field — use registered users only)
  regUsers.forEach((r) => {
    const id = r.profile.id;
    const coins = r.profile.coins || 0;
    ensureUser(id, r.profile.name);
    if (stats[id]) stats[id].coins = coins;
  });

  // Sort by count desc, then coins desc
  const sorted = Object.entries(stats)
    .sort(([, a], [, b]) => b.count - a.count || b.coins - a.coins)
    .slice(0, 5);

  const contributors: Contributor[] = sorted.map(([id, s], idx) => ({
    id: idx + 1,
    name: activeUser?.id && id === activeUser.id ? `${s.name} (You)` : s.name,
    initials: s.initials,
    itemsReused: s.count,
    coins: s.coins,
    isSelf: Boolean(activeUser?.id && id === activeUser.id),
  }));

  // If the active user isn't in the top 5, append them at the end
  if (activeUser?.id && !contributors.some((c) => c.isSelf)) {
    const userStat = stats[activeUser.id];
    contributors.push({
      id: contributors.length + 1,
      name: `${activeUser.name} (You)`,
      initials: activeUser.initials,
      itemsReused: userStat?.count || 0,
      coins: activeUser.coins,
      isSelf: true,
    });
  }

  return contributors;
}

// Legacy alias
export function getCommunityContributors(activeUser?: { name: string; initials: string; itemsShared: number; wasteSavedKg: number; coins: number }): Contributor[] {
  return getDynamicContributors(activeUser ? { name: activeUser.name, initials: activeUser.initials, coins: activeUser.coins } : undefined);
}

// Keep static export for backwards compatibility (will be overridden at runtime by getDynamicContributors)
export const CONTRIBUTORS: Contributor[] = [];

// ─── Dynamic Chain Stats ─────────────────────────────────────────────────────

export function getDynamicChainStats(): ChainStat[] {
  const m = computeMetrics();
  const totalReqs = m.allRequests.length;
  const completionRate = totalReqs > 0
    ? Math.round((m.totalSuccessful / totalReqs) * 100)
    : 0;

  // Longest reuse chain: items that appear in the most completed requests
  const reqsByItem: Record<string, number> = {};
  m.allRequests
    .filter((r) => r.status === "Completed")
    .forEach((r) => {
      if (r.itemId) reqsByItem[r.itemId] = (reqsByItem[r.itemId] || 0) + 1;
    });
  const values = Object.values(reqsByItem);
  const longestChain = values.length > 0 ? Math.max(0, ...values) : 0;

  return [
    { value: String(m.totalMembers), label: "members participating" },
    { value: longestChain > 0 ? String(longestChain) : "—", label: "times one item reused" },
    { value: `${completionRate}%`, label: "request completion rate" },
  ];
}

// Legacy alias
export const CHAIN_STATS: ChainStat[] = getDynamicChainStats();
