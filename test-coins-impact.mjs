/**
 * test-coins-impact.mjs
 *
 * Automated test suite for:
 *   1. awardTransactionCoins — idempotency, eligibility, correct rewards, reasons, non-monetary flag
 *   2. Impact Dashboard calculations — real data only, no fabricated numbers
 */

import { createRequire } from "module";
const require = createRequire(import.meta.url);

// ── Minimal localStorage shim ───────────────────────────────────────────────
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
  clear: () => { for (const k in store) delete store[k]; },
};

// ── Minimal document shim (coinService calls document.getElementById) ───────
globalThis.document = {
  getElementById: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ textContent: "", innerHTML: "" }),
};

// ── Import modules under test ────────────────────────────────────────────────
const { getItems, saveItems, getRequests, saveRequests, getUsers, DEFAULT_ITEMS, DEFAULT_REQUESTS } =
  await import("./dist/data/systemStore.js");

const { getRegisteredUsers, addUserTransaction, getUserTransactions } =
  await import("./dist/data/profileData.js");

const {
  awardTransactionCoins,
  isTransactionRewarded,
  markTransactionRewarded,
  getRewardedReferences,
  NON_MONETARY_DISCLOSURE,
  updateUserCoinBalance,
  getUserCoinBalance,
  REWARDED_REFS_KEY,
} = await import("./dist/data/coinService.js");

const {
  getDynamicStatCards,
  getDynamicContributors,
  getDynamicChainStats,
} = await import("./dist/data/impactData.js");

// ── Test Harness ─────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message ?? "Assertion failed");
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label ?? "Value"}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// ── Seed data helpers ─────────────────────────────────────────────────────────

function makeRequest(overrides = {}) {
  return {
    id: `req_test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    itemId: "item_1",
    itemTitle: "Test Item",
    type: "Donation",
    status: "Completed",
    donorId: "usr_donor",
    donorName: "Maria Santos",
    requesterId: "usr_resident",
    requesterName: "Alex Reyes",
    exchangeOffer: null,
    ...overrides,
  };
}

function resetRewardedRefs() {
  localStorage.removeItem(REWARDED_REFS_KEY);
}

// ── Suite 1: awardTransactionCoins ───────────────────────────────────────────
console.log("\n━━━ Suite 1: awardTransactionCoins ━━━");

test("Rejects request with status Pending", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_pending_${Date.now()}`, status: "Pending" });
  const res = awardTransactionCoins({ request: req });
  assert(!res.success, "should not succeed");
  assert(!res.alreadyRewarded, "should not be alreadyRewarded");
  assert(res.error?.includes("Pending"), `error should mention status, got: ${res.error}`);
});

test("Rejects request with status Accepted", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_accepted_${Date.now()}`, status: "Accepted" });
  const res = awardTransactionCoins({ request: req });
  assert(!res.success);
  assert(res.error?.includes("Accepted"), `error mentions status, got: ${res.error}`);
});

test("Rejects request with status Rejected", () => {
  const req = makeRequest({ id: `req_rejected_${Date.now()}`, status: "Rejected" });
  const res = awardTransactionCoins({ request: req });
  assert(!res.success);
});

test("Rejects request with status Cancelled", () => {
  const req = makeRequest({ id: `req_cancelled_${Date.now()}`, status: "Cancelled" });
  const res = awardTransactionCoins({ request: req });
  assert(!res.success);
});

test("Succeeds on Completed donation — returns success + rewards", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_don_${Date.now()}` });
  const res = awardTransactionCoins({ request: req, actorName: "System" });
  assert(res.success, `expected success, got error: ${res.error}`);
  assert(typeof res.donorReward === "number" && res.donorReward >= 20, `donorReward >= 20, got ${res.donorReward}`);
  assertEqual(res.requesterReward, 10, "requesterReward");
});

test("Succeeds on Completed exchange — both parties get 15 coins", () => {
  resetRewardedRefs();
  const req = makeRequest({
    id: `req_exch_${Date.now()}`,
    type: "Exchange",
    exchangeOffer: "My bike",
  });
  const res = awardTransactionCoins({ request: req });
  assert(res.success);
  assertEqual(res.donorReward, 15, "donorReward on exchange");
  assertEqual(res.requesterReward, 15, "requesterReward on exchange");
});

test("Prevents duplicate reward — second call returns alreadyRewarded", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_dup_${Date.now()}` });
  const first = awardTransactionCoins({ request: req });
  assert(first.success, "first call should succeed");
  const second = awardTransactionCoins({ request: req });
  assert(!second.success, "second call should not succeed");
  assert(second.alreadyRewarded === true, "second call should set alreadyRewarded");
});

test("isTransactionRewarded returns true after markTransactionRewarded", () => {
  const refId = `ref_manual_${Date.now()}`;
  assert(!isTransactionRewarded(refId), "should not be rewarded before marking");
  markTransactionRewarded(refId);
  assert(isTransactionRewarded(refId), "should be rewarded after marking");
});

test("Rewarded refs persist in localStorage", () => {
  resetRewardedRefs();
  const refId = `ref_persist_${Date.now()}`;
  markTransactionRewarded(refId);
  const refs = getRewardedReferences();
  assert(refs.includes(refId), "rewarded ref should appear in list");
});

test("Coin transactions have reason and isNonMonetary flag", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_reason_${Date.now()}` });
  awardTransactionCoins({ request: req });
  const donorTxs = getUserTransactions("usr_donor");
  const withRef = donorTxs.filter((t) => t.referenceId === req.id);
  assert(withRef.length > 0, "donor should have a transaction with matching referenceId");
  const tx = withRef[0];
  assert(typeof tx.reason === "string" && tx.reason.length > 0, "tx.reason should be a non-empty string");
  assert(tx.isNonMonetary === true, "tx.isNonMonetary should be true");
});

test("NON_MONETARY_DISCLOSURE is a non-empty policy string", () => {
  assert(typeof NON_MONETARY_DISCLOSURE === "string" && NON_MONETARY_DISCLOSURE.length > 50,
    "NON_MONETARY_DISCLOSURE should be a substantial policy string");
});

test("awardTransactionCoins sets correct type=earned on ledger entry", () => {
  resetRewardedRefs();
  const req = makeRequest({ id: `req_type_${Date.now()}` });
  awardTransactionCoins({ request: req });
  const donorTxs = getUserTransactions("usr_donor");
  const withRef = donorTxs.filter((t) => t.referenceId === req.id);
  assert(withRef.length > 0, "should have a matching transaction");
  assertEqual(withRef[0].type, "earned", "transaction type");
});

// ── Suite 2: Impact Dashboard Calculations ───────────────────────────────────
console.log("\n━━━ Suite 2: Impact Dashboard Calculations ━━━");

test("getDynamicStatCards returns an array of StatCardData", () => {
  const cards = getDynamicStatCards();
  assert(Array.isArray(cards) && cards.length > 0, "should return a non-empty array");
  for (const card of cards) {
    assert(typeof card.id === "string", "card.id must be string");
    assert(typeof card.value === "number", `card '${card.id}' value must be a number`);
    assert(typeof card.label === "string", "card.label must be string");
    assert(typeof card.unit === "string", "card.unit must be string");
    assert(typeof card.note === "string", "card.note must be string");
    assert(card.progress >= 0 && card.progress <= 100, `card '${card.id}' progress must be 0-100`);
  }
});

test("No stat card uses fabricated 'kg', 'trees', or 'emissions' labels", () => {
  const cards = getDynamicStatCards();
  const forbidden = ["kg", "trees", "emissions", "co2", "carbon", "waste saved"];
  for (const card of cards) {
    for (const word of forbidden) {
      assert(
        !card.label.toLowerCase().includes(word),
        `Fabricated metric found in stat card label: "${card.label}" contains "${word}"`,
      );
      assert(
        !card.unit.toLowerCase().includes(word) || word === "kg", // kg is allowed in unit only if actually from real data
        `Fabricated unit in card '${card.id}': "${card.unit}"`,
      );
    }
  }
  // Specifically assert the three banned cards are gone
  const ids = cards.map((c) => c.id);
  assert(!ids.includes("waste"), "stat card 'waste' (1200 kg fabricated) must be removed");
  assert(!ids.includes("emissions"), "stat card 'emissions' (840 kg fabricated) must be removed");
  assert(!ids.includes("trees"), "stat card 'trees' (42 trees fabricated) must be removed");
});

test("Stat cards include transactions, listings, members, coins", () => {
  const cards = getDynamicStatCards();
  const ids = cards.map((c) => c.id);
  assert(ids.includes("transactions"), "must include 'transactions' card");
  assert(ids.includes("listings"), "must include 'listings' card");
  assert(ids.includes("members"), "must include 'members' card");
  assert(ids.includes("coins"), "must include 'coins' card");
});

test("Stat card 'transactions' value matches actual completed requests count", () => {
  const requests = getRequests();
  const completed = requests.filter((r) => r.status === "Completed").length;
  const cards = getDynamicStatCards();
  const txCard = cards.find((c) => c.id === "transactions");
  assert(txCard, "transactions card must exist");
  assertEqual(txCard.value, completed, "transactions card value");
});

test("Stat card 'listings' value matches active available items", () => {
  const items = getItems();
  const active = items.filter((i) => !i.hidden && i.status === "Available").length;
  const cards = getDynamicStatCards();
  const listCard = cards.find((c) => c.id === "listings");
  assert(listCard, "listings card must exist");
  assertEqual(listCard.value, active, "listings card value");
});

test("Stat card values update when new completed request is added", () => {
  const before = getDynamicStatCards().find((c) => c.id === "transactions").value;

  // Add a new completed request
  const reqs = getRequests();
  const newReq = makeRequest({ id: `req_impact_${Date.now()}`, status: "Completed" });
  saveRequests([...reqs, newReq]);

  const after = getDynamicStatCards().find((c) => c.id === "transactions").value;
  assertEqual(after, before + 1, "transactions count should increase by 1 after adding completed request");

  // Restore
  saveRequests(reqs);
});

test("getDynamicContributors returns an array", () => {
  const contribs = getDynamicContributors();
  assert(Array.isArray(contribs), "should return an array");
  for (const c of contribs) {
    assert(typeof c.name === "string", "contributor name must be string");
    assert(typeof c.coins === "number", "contributor coins must be number");
    assert(typeof c.itemsReused === "number", "contributor itemsReused must be number");
    // Critically: no kgSaved property with fake numbers
    assert(!("kgSaved" in c), `contributor must not have kgSaved (fabricated), got: ${JSON.stringify(c)}`);
  }
});

test("Contributors are not Maya K. or Omar T. (fabricated dummy users)", () => {
  const contribs = getDynamicContributors();
  const names = contribs.map((c) => c.name);
  assert(!names.includes("Maya K."), "Maya K. is a fabricated dummy — should not appear");
  assert(!names.includes("Omar T."), "Omar T. is a fabricated dummy — should not appear");
});

test("getDynamicChainStats returns 3 real stats", () => {
  const stats = getDynamicChainStats();
  assert(Array.isArray(stats) && stats.length === 3, "should return 3 chain stats");
  for (const s of stats) {
    assert(typeof s.value === "string", "stat value must be string");
    assert(typeof s.label === "string", "stat label must be string");
    // No hardcoded fake values
    assert(s.value !== "18 kg", `Chain stat must not use fabricated '18 kg', got "${s.value}"`);
  }
});

// ── Results ───────────────────────────────────────────────────────────────────
console.log(`\n━━━ Results ━━━`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Total:  ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
}
