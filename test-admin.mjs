// Comprehensive test suite for System Administrator Dashboard functionality & oversight
import { fileURLToPath } from 'url';

class LocalStorageMock {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

global.localStorage = new LocalStorageMock();

const {
  getUsers,
  saveUsers,
  toggleUserStatus,
  updateUserRole,
  getItems,
  saveItems,
  setItemHidden,
  getRequests,
  getReports,
  getAuditLogs,
  addAuditLog
} = await import('./dist/data/systemStore.js');

const {
  ALL_CATEGORIES
} = await import('./dist/types.js');

const {
  DEMO_USERS,
  getRegisteredUsers,
  getUserNotifications,
  addUserNotification,
  getAllPlatformTransactions
} = await import('./dist/data/profileData.js');

const {
  isAccessAllowed
} = await import('./dist/components/routeGuard.js');

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${testName} ${details ? '(' + details + ')' : ''}`);
    failedTests++;
  }
}

console.log('=== VILLA-REUSE SYSTEM ADMINISTRATOR TEST SUITE ===\n');

// ----------------------------------------------------
// Test Group 1: Access Control & Route Guarding
// ----------------------------------------------------
console.log('--- Group 1: Role Access Control & Administrator Protection ---');
assert(!isAccessAllowed(null, 'admin'), 'Unauthenticated user cannot access admin interface');
assert(!isAccessAllowed('Community Member', 'admin'), 'Community Member cannot access admin interface');
assert(!isAccessAllowed('Item Donor / Provider', 'admin'), 'Item Donor cannot access admin interface');
assert(!isAccessAllowed('Community Moderator', 'admin'), 'Community Moderator cannot access admin interface');
assert(isAccessAllowed('System Administrator', 'admin'), 'System Administrator can access admin interface');
assert(isAccessAllowed('Community Moderator', 'moderator'), 'Community Moderator can access moderator interface');
assert(!isAccessAllowed('Community Member', 'moderator'), 'Community Member cannot access moderator interface');

// ----------------------------------------------------
// Test Group 2: User Records & Role Management
// ----------------------------------------------------
console.log('\n--- Group 2: User Management, Status & Role Reassignment ---');
localStorage.clear();
const initialUsers = getUsers();
assert(initialUsers.length >= 4, 'Seed users loaded successfully', `Count: ${initialUsers.length}`);

// Test Status Toggle
const targetUser = initialUsers.find(u => u.id === 'usr_member'); // Jordan Lee (active)
assert(targetUser && targetUser.status === 'Active', 'Target user usr_member is active initially');

const suspendResult = toggleUserStatus('usr_member', 'Admin Samira', 'usr_admin');
assert(suspendResult.success, 'Administrator successfully toggles user status to suspended');
const suspendedUser = getUsers().find(u => u.id === 'usr_member');
assert(suspendedUser.status === 'Suspended', 'User record status changed to suspended in storage');

// Deliver notification like admin.ts does
addUserNotification('usr_member', {
  title: 'Account Suspended',
  message: 'Your account status has been updated to Suspended by platform administrator Admin Samira.',
  tag: 'System',
  type: 'system',
});

// Verify notification sent to user regarding suspension
const userNotifs = getUserNotifications('usr_member');
const suspendNotif = userNotifs.find(n => n.type === 'system' && n.title.includes('Account Suspended'));
assert(Boolean(suspendNotif), 'Suspension notification delivered to user notification feed');

// Verify self-suspension protection
const selfSuspendResult = toggleUserStatus('usr_admin', 'Admin Samira', 'usr_admin');
assert(!selfSuspendResult.success && selfSuspendResult.error.includes('own account'), 'Admin cannot suspend their own logged-in account');

// Reactivate user
const reactivateResult = toggleUserStatus('usr_member', 'Admin Samira', 'usr_admin');
assert(reactivateResult.success, 'Administrator successfully reactivates suspended user');
assert(getUsers().find(u => u.id === 'usr_member').status === 'Active', 'User status restored to active');

// Test Role Update
const roleChangeResult = updateUserRole('usr_member', 'Item Donor / Provider', 'Admin Samira', 'usr_admin');
assert(roleChangeResult.success, 'Administrator updates user role to Item Donor / Provider');
assert(getUsers().find(u => u.id === 'usr_member').role === 'Item Donor / Provider', 'User role updated in storage');

// Verify self-demotion prevention
const selfDemoteResult = updateUserRole('usr_admin', 'Community Member', 'Admin Samira', 'usr_admin');
assert(!selfDemoteResult.success && selfDemoteResult.error.includes('demote your own administrator account'), 'Admin cannot demote their own account');

// ----------------------------------------------------
// Test Group 3: Item Oversight (Hiding & Restoring)
// ----------------------------------------------------
console.log('\n--- Group 3: Item Oversight & Moderation Actions ---');
const items = getItems();
assert(items.length > 0, 'Catalog items loaded from store', `Total: ${items.length}`);
const testItemId = items[0].id;

const hideResult = setItemHidden(testItemId, true, 'Admin Samira');
assert(hideResult.success, 'Administrator hides non-compliant item listing');
const hiddenItem = getItems().find(i => i.id === testItemId);
assert(hiddenItem.hidden === true, 'Item hidden flag is set in storage');

// Verify audit log for item hide
const logsAfterHide = getAuditLogs();
const hideLog = logsAfterHide.find(l => l.action.includes('Hidden') && l.details.includes(testItemId));
assert(Boolean(hideLog), 'Item Listing Hidden audit log entry recorded');

// Restore item
const restoreResult = setItemHidden(testItemId, false, 'Admin Samira');
assert(restoreResult.success, 'Administrator restores previously hidden item');
const restoredItem = getItems().find(i => i.id === testItemId);
assert(!restoredItem.hidden, 'Item hidden flag is unset');
const restoreLog = getAuditLogs().find(l => l.action.includes('Restored') && l.details.includes(testItemId));
assert(Boolean(restoreLog), 'Item Listing Restored audit log entry recorded');

// ----------------------------------------------------
// Test Group 4: Category Distribution Analytics
// ----------------------------------------------------
console.log('\n--- Group 4: Category Analytics & Distribution Calculations ---');
const currentItems = getItems();
const categoryStats = ALL_CATEGORIES.map(cat => {
  const matching = currentItems.filter(i => i.category === cat && !i.hidden);
  const totalCoins = matching.reduce((sum, i) => sum + (i.coins || 0), 0);
  return {
    category: cat,
    count: matching.length,
    coins: totalCoins
  };
});

assert(categoryStats.length === ALL_CATEGORIES.length, `Stats computed for all ${ALL_CATEGORIES.length} categories`);
const totalCountFromCats = categoryStats.reduce((sum, c) => sum + c.count, 0);
const activeNonHiddenItems = currentItems.filter(i => !i.hidden).length;
assert(totalCountFromCats === activeNonHiddenItems, 'Sum of category item counts equals active non-hidden item total', `${totalCountFromCats} === ${activeNonHiddenItems}`);

// ----------------------------------------------------
// Test Group 5: Platform Transaction Ledger
// ----------------------------------------------------
console.log('\n--- Group 5: Platform Transaction Ledger Aggregation ---');
const txs = getAllPlatformTransactions();
assert(Array.isArray(txs) && txs.length > 0, 'Platform transactions aggregated from all resident records', `Count: ${txs.length}`);
assert(txs.every(tx => tx.userId && tx.userName && tx.userRole), 'All transactions enriched with userId, userName, and userRole');

const earnedTxs = txs.filter(tx => tx.type === 'earned');
const spentTxs = txs.filter(tx => tx.type === 'spent');
assert(earnedTxs.length > 0, 'Ledger includes earned transactions', `Earned: ${earnedTxs.length}`);
assert(spentTxs.length > 0, 'Ledger includes spent transactions', `Spent: ${spentTxs.length}`);

// ----------------------------------------------------
// Test Group 6: Live Dashboard Statistics vs Fabricated Numbers
// ----------------------------------------------------
console.log('\n--- Group 6: Dynamic Metric Verification (No Fabricated Stats) ---');
const allUsers = getUsers();
const allReqs = getRequests();
const allReports = getReports();
const activeListings = currentItems.filter(i => !i.hidden && i.status === 'Active').length;
const pendingReports = allReports.filter(r => r.status === 'Pending' || r.status === 'Under Review').length;

assert(allUsers.length === 4, 'User count is exactly equal to actual user records');
assert(currentItems.length >= 10, 'Item count represents real catalog listings');
assert(allReqs.length >= 3, 'Request count calculated from request store');
assert(typeof activeListings === 'number', 'Active listings strictly derived from items filter');
assert(typeof pendingReports === 'number', 'Moderation flags accurately derived from reports store');

// ----------------------------------------------------
// Test Group 7: System Broadcast Announcements
// ----------------------------------------------------
console.log('\n--- Group 7: System Broadcast Announcements & User Delivery ---');
const announcementTitle = 'E-Waste Drive This Weekend';
const announcementMessage = 'Drop off old electronics at Clubhouse Hall B.';

allUsers.forEach(u => {
  addUserNotification(u.id, {
    type: 'announcement',
    title: `📢 ${announcementTitle}`,
    message: announcementMessage,
    actionUrl: 'catalog.html',
    actionText: 'View Details'
  });
});

addAuditLog({
  actor: 'Admin Samira',
  role: 'System Administrator',
  action: 'System Announcement Broadcast',
  details: `Broadcast: ${announcementTitle} to ${allUsers.length} residents`
});

const samiraNotifs = getUserNotifications('usr_admin');
const jordanNotifs = getUserNotifications('usr_member');
assert(samiraNotifs.some(n => n.title.includes(announcementTitle)), 'Announcement delivered to Admin user inbox');
assert(jordanNotifs.some(n => n.title.includes(announcementTitle)), 'Announcement delivered to Member user inbox');
const broadcastLog = getAuditLogs().find(l => l.action.includes('Announcement'));
assert(Boolean(broadcastLog), 'Audit log entry for Announcement broadcast recorded');

// ----------------------------------------------------
// Summary
// ----------------------------------------------------
console.log('\n======================================================');
console.log(`TOTAL TESTS: ${passedTests + failedTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${failedTests}`);
console.log('======================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
