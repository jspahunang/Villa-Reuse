// Comprehensive test suite for Community Moderator functionality & reporting workflow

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
  getReports,
  saveReports,
  submitReport,
  updateReportStatus,
  resolveReport,
  hasUserReportedItem,
  getItems,
  getAuditLogs,
  DEFAULT_REPORTS
} = await import('./dist/data/systemStore.js');

const {
  addUserNotification,
  getUserNotifications
} = await import('./dist/data/profileData.js');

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

console.log('=== VILLA-REUSE COMMUNITY MODERATOR TEST SUITE ===\n');

// ----------------------------------------------------
// Test Group 1: Seed Reports & Status Normalization
// ----------------------------------------------------
console.log('--- Group 1: Seed Data & Status Normalization ---');
localStorage.clear();

const initialReports = getReports();
assert(Array.isArray(initialReports) && initialReports.length >= 2, 'Default seed reports load properly');

const pendingSeed = initialReports.find(r => r.id === 'rep_1');
assert(pendingSeed && pendingSeed.status === 'Pending', 'Seed report rep_1 has normalized "Pending" status');

const dismissedSeed = initialReports.find(r => r.id === 'rep_2');
assert(dismissedSeed && dismissedSeed.status === 'Dismissed', 'Seed report rep_2 has "Dismissed" status');

// Test legacy normalization
localStorage.setItem('villa_reuse_reports_v3', JSON.stringify([
  { id: 'rep_legacy_1', itemId: 'item_1', itemTitle: 'Denim Jacket', reporterName: 'Legacy User', reason: 'Spam', details: 'test', status: 'Open', createdAt: '2026-01-01' },
  { id: 'rep_legacy_2', itemId: 'item_2', itemTitle: 'Kettle', reporterName: 'Legacy User 2', reason: 'Broken', details: 'test', status: 'Listing Removed', createdAt: '2026-01-01' }
]));

const normalizedReports = getReports();
const norm1 = normalizedReports.find(r => r.id === 'rep_legacy_1');
const norm2 = normalizedReports.find(r => r.id === 'rep_legacy_2');
assert(norm1 && norm1.status === 'Pending', 'Legacy "Open" status normalized to "Pending"');
assert(norm2 && norm2.status === 'Resolved' && norm2.resolutionAction === 'Listing Removed', 'Legacy "Listing Removed" status normalized to "Resolved"');

// Reset to clean state for workflow tests
localStorage.clear();

// ----------------------------------------------------
// Test Group 2: Report Submission & Duplicate Prevention
// ----------------------------------------------------
console.log('\n--- Group 2: Report Submission & Duplicate Handling ---');

const testReporterId = 'usr_member';
const testReporterName = 'Jordan Lee';
const testItemId = 'item_2'; // Electric Kettle

assert(!hasUserReportedItem(testReporterId, testItemId), 'hasUserReportedItem returns false before report submitted');

const newReport = {
  id: `rep_${Date.now()}`,
  itemId: testItemId,
  itemTitle: 'Electric Kettle',
  reporterId: testReporterId,
  reporterName: testReporterName,
  reason: 'Damaged or unsafe item',
  details: 'Plug appears to have exposed cord wiring. Possible electrical hazard.',
  status: 'Pending',
  createdAt: 'Just now'
};

const submitRes1 = submitReport(newReport);
assert(submitRes1.success === true, 'submitReport succeeds on first report submission');
assert(hasUserReportedItem(testReporterId, testItemId), 'hasUserReportedItem returns true after report submitted');

// Check audit log for submission
const auditLogsAfterSubmit = getAuditLogs();
const submitAudit = auditLogsAfterSubmit.find(l => l.action === 'Listing Reported' && l.details.includes('Electric Kettle'));
assert(Boolean(submitAudit), 'Audit log entry recorded for Listing Reported');
assert(submitAudit && submitAudit.actor === testReporterName, 'Audit log records reporter as actor');

// Attempt duplicate report submission from same user for same item
const dupReport = {
  id: `rep_dup_${Date.now()}`,
  itemId: testItemId,
  itemTitle: 'Electric Kettle',
  reporterId: testReporterId,
  reporterName: testReporterName,
  reason: 'Inappropriate content',
  details: 'Second report attempting duplicate creation.',
  status: 'Pending',
  createdAt: 'Just now'
};

const submitRes2 = submitReport(dupReport);
assert(submitRes2.success === false, 'Duplicate report submission is rejected');
assert(submitRes2.error && submitRes2.error.includes('already have an active report'), 'Duplicate error message is clear and descriptive');

// ----------------------------------------------------
// Test Group 3: Investigation (Status: Under Review)
// ----------------------------------------------------
console.log('\n--- Group 3: Investigation (Status: Under Review) ---');

const modName = 'Alex Chen';
const reviewRes = updateReportStatus(newReport.id, 'Under Review', {
  moderatorName: modName,
  resolutionNote: 'Investigating electrical cord report with donor.'
});

assert(reviewRes.success === true, 'updateReportStatus to "Under Review" succeeds');
assert(reviewRes.report && reviewRes.report.status === 'Under Review', 'Report status updated to "Under Review"');
assert(reviewRes.report && reviewRes.report.reviewedBy === modName, 'Moderator name recorded as reviewer');
assert(hasUserReportedItem(testReporterId, testItemId), 'Item still considered reported while Under Review');

// Check audit log
const auditLogsAfterReview = getAuditLogs();
const reviewAudit = auditLogsAfterReview.find(l => l.action === 'Report Under Review');
assert(Boolean(reviewAudit), 'Audit log entry recorded for Report Under Review');

// ----------------------------------------------------
// Test Group 4: Resolve Report: Issue Warning
// ----------------------------------------------------
console.log('\n--- Group 4: Resolve Report: Issue Warning ---');

const warnRes = updateReportStatus(newReport.id, 'Resolved', {
  resolutionAction: 'Warning Issued',
  resolutionNote: 'Donor contacted; advised to tape and test safety before re-posting.',
  moderatorName: modName
});

assert(warnRes.success === true, 'updateReportStatus to "Resolved" with "Warning Issued" succeeds');
assert(warnRes.report && warnRes.report.status === 'Resolved', 'Report status updated to "Resolved"');
assert(warnRes.report && warnRes.report.resolutionAction === 'Warning Issued', 'Resolution action recorded as "Warning Issued"');

// Verify duplicate prevention allows new report after resolution
assert(!hasUserReportedItem(testReporterId, testItemId), 'hasUserReportedItem returns false after report is Resolved');

// ----------------------------------------------------
// Test Group 5: Resolve Report: Remove Listing
// ----------------------------------------------------
console.log('\n--- Group 5: Resolve Report: Remove Listing ---');

const unsafeReport = {
  id: `rep_unsafe_${Date.now()}`,
  itemId: 'item_4',
  itemTitle: 'Ceramic Table Set',
  reporterId: 'usr_donor',
  reporterName: 'Maria Santos',
  reason: 'Damaged or unsafe item',
  details: 'Plate has sharp cracked rim that could cut someone.',
  status: 'Pending',
  createdAt: 'Just now'
};

submitReport(unsafeReport);

const removeRes = updateReportStatus(unsafeReport.id, 'Resolved', {
  resolutionAction: 'Listing Removed',
  resolutionNote: 'Dangerous ceramic shard hazard verified. Listing removed.',
  moderatorName: modName
});

assert(removeRes.success === true, 'updateReportStatus to "Resolved" with "Listing Removed" succeeds');

// Verify item was hidden from public feed
const allItems = getItems();
const targetItem = allItems.find(i => i.id === 'item_4');
assert(targetItem && targetItem.hidden === true, 'Target item marked hidden (removed from public feed)');

// Check audit log for listing removal
const auditLogsAfterRemove = getAuditLogs();
const removeAudit = auditLogsAfterRemove.find(l => l.details.includes('Listing Removed'));
assert(Boolean(removeAudit), 'Audit log records Listing Removed resolution');

// ----------------------------------------------------
// Test Group 6: Dismiss Invalid Report
// ----------------------------------------------------
console.log('\n--- Group 6: Dismiss Invalid Report ---');

const invalidReport = {
  id: `rep_invalid_${Date.now()}`,
  itemId: 'item_1',
  itemTitle: 'Denim Jacket',
  reporterId: 'usr_donor',
  reporterName: 'Maria Santos',
  reason: 'Duplicate / spam',
  details: 'I think someone else posted a jacket too.',
  status: 'Pending',
  createdAt: 'Just now'
};

submitReport(invalidReport);

const dismissRes = updateReportStatus(invalidReport.id, 'Dismissed', {
  resolutionAction: 'Dismissed',
  resolutionNote: 'Not a duplicate listing; valid unique post.',
  moderatorName: modName
});

assert(dismissRes.success === true, 'Dismissing report succeeds');
assert(dismissRes.report && dismissRes.report.status === 'Dismissed', 'Report status marked "Dismissed"');
assert(dismissRes.report && dismissRes.report.resolutionAction === 'Dismissed', 'Resolution action set to "Dismissed"');

// Item 1 should NOT be hidden
const jacketItem = getItems().find(i => i.id === 'item_1');
assert(jacketItem && !jacketItem.hidden, 'Dismissed report item remains public (not hidden)');

// ----------------------------------------------------
// Test Group 7: Conflicting Resolution Prevention & Reopen
// ----------------------------------------------------
console.log('\n--- Group 7: Inconsistent Handling Prevention & Reopen ---');

// Attempting to resolve an already-dismissed report should be rejected
const conflictRes = updateReportStatus(invalidReport.id, 'Resolved', {
  resolutionAction: 'Listing Removed',
  moderatorName: modName
});

assert(conflictRes.success === false, 'Cannot directly overwrite already-dismissed report with Resolved');
assert(conflictRes.error && conflictRes.error.includes('already marked as Dismissed'), 'Error returned prevents conflicting double-resolution');

// Reopen report back to Under Review
const reopenRes = updateReportStatus(invalidReport.id, 'Under Review', {
  resolutionNote: 'Reopened by moderator to check additional photos.',
  moderatorName: modName
});

assert(reopenRes.success === true, 'Report can be transitioned back to "Under Review" for re-investigation');
assert(reopenRes.report && reopenRes.report.status === 'Under Review', 'Report status updated to "Under Review"');

// ----------------------------------------------------
// Summary
// ----------------------------------------------------
console.log('\n====================================================');
console.log(`TOTAL TESTS: ${passedTests + failedTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
if (failedTests === 0) {
  console.log('🎉 ALL COMMUNITY MODERATOR WORKFLOW TESTS PASSED!');
} else {
  process.exit(1);
}
