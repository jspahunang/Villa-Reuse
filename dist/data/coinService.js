/**
 * coinService.ts — ReUse Coin Reward & Ledger Engine
 *
 * Requirements:
 * 1. Award coins ONLY for eligible completed activities (verified completed handoffs).
 * 2. Prevent duplicate rewards for the same transaction (idempotency via referenceId).
 * 3. Keep a clear, persistent record of coin rewards with dates, categories, and reasons.
 * 4. Maintain and display accurate user balances across all resident accounts.
 * 5. Explain clearly why coins were awarded for every credit.
 * 6. Explicitly keep rewards non-monetary with zero cash value.
 */
import { getActiveUser, setActiveUser, DEMO_USERS, getRegisteredUsers, saveRegisteredUser, addUserTransaction, getUserTransactions, addUserNotification, } from "./profileData.js";
import { getUsers, addAuditLog, getItems } from "./systemStore.js";
export const REWARDED_REFS_KEY = "villa_reuse_rewarded_refs";
export const NON_MONETARY_DISCLOSURE = "ReUse Coins are non-monetary community appreciation tokens awarded solely for verified circular reuse. Coins hold zero cash/monetary value, cannot be redeemed for fiat currency or financial payout, and serve to recognize neighbors who keep goods in active circulation.";
/**
 * Returns all transaction IDs/request IDs that have already received completion rewards.
 */
export function getRewardedReferences() {
    try {
        const raw = localStorage.getItem(REWARDED_REFS_KEY);
        if (raw)
            return JSON.parse(raw);
    }
    catch (e) {
        console.warn("Failed to read rewarded references", e);
    }
    return [];
}
/**
 * Checks whether a given transaction reference ID has already been rewarded.
 */
export function isTransactionRewarded(referenceId) {
    if (!referenceId)
        return false;
    const list = getRewardedReferences();
    if (list.includes(referenceId))
        return true;
    // Also verify against existing transactions across all users for safety
    const allTxs = [
        ...Object.values(DEMO_USERS).flatMap((u) => getUserTransactions(u.id)),
        ...getRegisteredUsers().flatMap((r) => getUserTransactions(r.profile.id)),
    ];
    return allTxs.some((t) => t.referenceId === referenceId);
}
/**
 * Marks a reference ID as rewarded to permanently prevent duplicate credits.
 */
export function markTransactionRewarded(referenceId) {
    if (!referenceId)
        return;
    const list = getRewardedReferences();
    if (!list.includes(referenceId)) {
        list.push(referenceId);
        try {
            localStorage.setItem(REWARDED_REFS_KEY, JSON.stringify(list));
        }
        catch (e) {
            console.warn("Failed to save rewarded reference", e);
        }
    }
}
/**
 * Gets the current ReUse Coin balance for any resident.
 */
export function getUserCoinBalance(userId) {
    const active = getActiveUser();
    if (active && active.id === userId)
        return active.coins;
    for (const key of Object.keys(DEMO_USERS)) {
        if (DEMO_USERS[key].id === userId)
            return DEMO_USERS[key].coins;
    }
    const reg = getRegisteredUsers().find((r) => r.profile.id === userId);
    if (reg)
        return reg.profile.coins;
    const sys = getUsers().find((u) => u.id === userId);
    if (sys)
        return 100; // default seed if untracked
    return 0;
}
/**
 * Updates a resident's coin balance across all persistent and active storage locations.
 */
export function updateUserCoinBalance(userId, delta) {
    let newBalance = 0;
    // 1. Update in DEMO_USERS (in-memory)
    for (const key of Object.keys(DEMO_USERS)) {
        if (DEMO_USERS[key].id === userId) {
            DEMO_USERS[key].coins = Math.max(0, (DEMO_USERS[key].coins || 0) + delta);
            newBalance = DEMO_USERS[key].coins;
        }
    }
    // 2. Update in registered users registry
    const regList = getRegisteredUsers();
    const regUser = regList.find((r) => r.profile.id === userId);
    if (regUser) {
        regUser.profile.coins = Math.max(0, (regUser.profile.coins || 0) + delta);
        saveRegisteredUser(regUser.profile, regUser.password);
        newBalance = regUser.profile.coins;
    }
    // 3. Update active user if currently signed in
    const active = getActiveUser();
    if (active && active.id === userId) {
        active.coins = Math.max(0, (active.coins || 0) + delta);
        setActiveUser(active);
        newBalance = active.coins;
        // Refresh header coin display in DOM if present
        const balanceEl = document.getElementById("header-balance");
        if (balanceEl)
            balanceEl.textContent = String(active.coins);
        const coinVals = document.querySelectorAll(".coins__value");
        coinVals.forEach((el) => (el.textContent = String(active.coins)));
    }
    return newBalance;
}
/**
 * Awards ReUse Coins for eligible completed activities with strict duplicate prevention.
 */
export function awardTransactionCoins({ request, actorName = "Community System", }) {
    // 1. ELIGIBILITY CHECK: Must be an eligible, completed activity
    if (request.status !== "Completed") {
        return {
            success: false,
            error: `Coins cannot be awarded: Request #${request.id} is currently "${request.status}". Only verified Completed handoffs are eligible for rewards.`,
        };
    }
    // 2. DUPLICATE PREVENTION: Check if this transaction was already rewarded
    if (isTransactionRewarded(request.id)) {
        return {
            success: false,
            alreadyRewarded: true,
            error: `Duplicate reward prevented: ReUse Coins have already been credited for Request #${request.id}.`,
        };
    }
    // Determine item context
    const items = getItems();
    const item = items.find((i) => i.id === request.itemId);
    const isExchange = request.type.toLowerCase().includes("exchange") ||
        Boolean(request.exchangeOffer);
    // 3. REWARD CALCULATION
    // Non-monetary appreciation formula:
    // - Verified Donation: Donor receives item coin valuation (min 20 coins); Requester receives 10 pickup/repurpose coins.
    // - Verified Exchange: Both neighbors receive 15 coins for completing a circular swap.
    const baseItemCoins = item?.coins || 20;
    const donorReward = isExchange ? 15 : Math.max(20, baseItemCoins);
    const requesterReward = isExchange ? 15 : 10;
    const now = new Date();
    const dateStr = now.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
    const donorReason = isExchange
        ? `Mutual Exchange Completion: Completed circular swap of "${request.itemTitle}" with neighbor ${request.requesterName}. Non-monetary appreciation tokens.`
        : `Verified Community Contribution: Successfully donated "${request.itemTitle}" to neighbor ${request.requesterName}. Non-monetary appreciation tokens.`;
    const requesterReason = isExchange
        ? `Mutual Exchange Completion: Completed circular swap of "${request.itemTitle}" with neighbor ${request.donorName}. Non-monetary appreciation tokens.`
        : `Verified Circular Reuse: Collected and repurposed donated "${request.itemTitle}" from neighbor ${request.donorName}. Non-monetary appreciation tokens.`;
    // 4. PERSIST COIN TRANSACTIONS IN LEDGER (with clear explanations & non-monetary flag)
    const donorTxId = `tx_${Date.now()}_don_${request.id}`;
    const requesterTxId = `tx_${Date.now()}_req_${request.id}`;
    addUserTransaction(request.donorId, {
        id: donorTxId,
        userId: request.donorId,
        userName: request.donorName,
        type: "earned",
        amount: donorReward,
        title: isExchange
            ? `Completed exchange: ${request.itemTitle}`
            : `Completed donation: ${request.itemTitle}`,
        category: isExchange ? "Exchange Bonus" : "Donation Reward",
        date: dateStr,
        referenceId: request.id,
        reason: donorReason,
        isNonMonetary: true,
    });
    addUserTransaction(request.requesterId, {
        id: requesterTxId,
        userId: request.requesterId,
        userName: request.requesterName,
        type: "earned",
        amount: requesterReward,
        title: isExchange
            ? `Completed exchange: ${request.itemTitle}`
            : `Received donation: ${request.itemTitle}`,
        category: isExchange ? "Exchange Bonus" : "Pickup Reward",
        date: dateStr,
        referenceId: request.id,
        reason: requesterReason,
        isNonMonetary: true,
    });
    // 5. UPDATE USER BALANCES
    const donorNewBalance = updateUserCoinBalance(request.donorId, donorReward);
    const requesterNewBalance = updateUserCoinBalance(request.requesterId, requesterReward);
    // 6. PERMANENTLY RECORD AS REWARDED
    markTransactionRewarded(request.id);
    // 7. RECORD AUDIT LOG ENTRY
    addAuditLog({
        actor: actorName,
        role: "System Token Engine",
        action: "Coins Rewarded",
        details: `Awarded +${donorReward} coins to ${request.donorName} and +${requesterReward} coins to ${request.requesterName} for completed request #${request.id} (${request.itemTitle})`,
    });
    // 8. SEND USER NOTIFICATIONS EXPLAINING THE REWARD
    addUserNotification(request.donorId, {
        type: "coins",
        title: `+${donorReward} ReUse Coins Earned!`,
        message: donorReason,
        tag: "Coins",
    });
    addUserNotification(request.requesterId, {
        type: "coins",
        title: `+${requesterReward} ReUse Coins Earned!`,
        message: requesterReason,
        tag: "Coins",
    });
    return {
        success: true,
        donorReward,
        requesterReward,
        donorNewBalance,
        requesterNewBalance,
    };
}
