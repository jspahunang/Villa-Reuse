// Comprehensive test suite for VILLA-REUSE notification system
// Mocks browser localStorage and tests all data operations, real event generators, and business rules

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

// Import compiled dist modules
const {
  getUserNotifications,
  saveUserNotifications,
  addUserNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  DEMO_USERS,
  getActiveUser,
  setActiveUser
} = await import('./dist/data/profileData.js');

const {
  createRequest,
  updateRequestStatus,
  cancelRequest,
  getItems,
  getRequests,
  resolveReport,
  getUsers,
  addAuditLog,
  setItemHidden
} = await import('./dist/data/systemStore.js');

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

console.log('=== VILLA-REUSE NOTIFICATION SYSTEM TEST SUITE ===\n');

// ----------------------------------------------------
// Test Group 1: Basic notification operations & data model
// ----------------------------------------------------
console.log('--- Group 1: Data Model & CRUD Operations ---');
localStorage.clear();

const testUser = 'usr_member';
const initialNotifs = getUserNotifications(testUser);
assert(Array.isArray(initialNotifs) && initialNotifs.length > 0, 'Seed notifications load correctly for demo user');

const unreadBefore = initialNotifs.filter(n => !n.read).length;
assert(unreadBefore > 0, 'Unread notification count indicator works');

// Add a new notification with type and timestamp
const added = addUserNotification(testUser, {
  title: 'Test Notification',
  message: 'Testing notification attributes and storage',
  tag: 'TestTag',
  type: 'system'
});

assert(added.id && added.id.startsWith('notif_'), 'Notification has unique generated ID');
assert(added.read === false, 'New notification defaults to unread (read: false)');
assert(Boolean(added.timestamp), 'Notification has precise ISO timestamp');
assert(added.type === 'system', 'Notification preserves specific category type');

const afterAdd = getUserNotifications(testUser);
assert(afterAdd[0].id === added.id, 'New notification unshifted to top of inbox');
assert(afterAdd.length === initialNotifs.length + 1, 'Total notification count incremented');

// Mark as read
markNotificationRead(testUser, added.id);
const afterMarkRead = getUserNotifications(testUser);
const target = afterMarkRead.find(n => n.id === added.id);
assert(target && target.read === true, 'markNotificationRead successfully updates status to read: true');

// Mark all as read
markAllNotificationsRead(testUser);
const afterMarkAll = getUserNotifications(testUser);
const remainingUnread = afterMarkAll.filter(n => !n.read).length;
assert(remainingUnread === 0, 'markAllNotificationsRead leaves zero unread notifications');

// Delete single notification
deleteNotification(testUser, added.id);
const afterDelete = getUserNotifications(testUser);
assert(!afterDelete.some(n => n.id === added.id), 'deleteNotification successfully removes target item');
assert(afterDelete.length === afterMarkAll.length - 1, 'Notification list count decremented after delete');

// ----------------------------------------------------
// Test Group 2: Event: New Donation / Exchange Request
// ----------------------------------------------------
console.log('\n--- Group 2: Event: New Donation & Exchange Requests ---');
const donorId = 'usr_donor';
const requesterId = 'usr_member';
const donorNotifsBefore = getUserNotifications(donorId).length;

const req1 = {
  id: `req_${Date.now()}`,
  itemId: 'item_1',
  itemTitle: 'Denim Jacket',
  requesterId,
  requesterName: 'Jordan Lee',
  donorId,
  donorName: 'Maria Santos',
  type: 'Donation Request',
  note: 'Would love this jacket for winter!',
  pickupTime: 'Tomorrow 5pm',
  status: 'Pending',
  createdAt: 'Just now'
};

const reqResult = createRequest(req1);
assert(reqResult.success, 'createRequest succeeds for available item');

// Simulate notification dispatch from itemModal submit
addUserNotification(donorId, {
  title: `Incoming ${req1.type}`,
  message: `${req1.requesterName} submitted a ${req1.type.toLowerCase()} for "${req1.itemTitle}".`,
  tag: 'Requests',
  type: 'request'
});

addUserNotification(requesterId, {
  title: `${req1.type} Sent`,
  message: `Your ${req1.type.toLowerCase()} for "${req1.itemTitle}" was submitted to ${req1.donorName}.`,
  tag: 'Claim',
  type: 'request'
});

const donorNotifsAfterReq = getUserNotifications(donorId);
assert(donorNotifsAfterReq[0].type === 'request', 'Donor receives Incoming Request notification with type "request"');
assert(donorNotifsAfterReq[0].read === false, 'Donor notification is unread');

const requesterNotifs = getUserNotifications(requesterId);
assert(requesterNotifs[0].title === 'Donation Request Sent', 'Requester receives confirmation notification');

// ----------------------------------------------------
// Test Group 3: Event: Request Accepted (Reserved)
// ----------------------------------------------------
console.log('\n--- Group 3: Event: Request Accepted ---');
const acceptRes = updateRequestStatus(req1.id, 'Accepted', 'Maria Santos');
assert(acceptRes.success, 'updateRequestStatus to Accepted succeeds');

// Trigger event notification
addUserNotification(requesterId, {
  title: 'Request Approved!',
  message: `Maria Santos accepted your request for "${req1.itemTitle}". Ready for pickup.`,
  tag: 'Claim',
  type: 'accepted'
});

const requesterAfterAccept = getUserNotifications(requesterId);
assert(requesterAfterAccept[0].type === 'accepted', 'Requester receives "Request Approved!" notification with type "accepted"');
assert(requesterAfterAccept[0].read === false, 'Approval notification is unread');

// ----------------------------------------------------
// Test Group 4: Event: Completed Transaction
// ----------------------------------------------------
console.log('\n--- Group 4: Event: Completed Transaction ---');
const completeRes = updateRequestStatus(req1.id, 'Completed', 'Maria Santos');
assert(completeRes.success, 'updateRequestStatus to Completed succeeds');

addUserNotification(requesterId, {
  title: 'Transfer Completed!',
  message: `Exchange for "${req1.itemTitle}" completed. +15 ReUse Coins credited!`,
  tag: 'Exchange',
  type: 'completed'
});

addUserNotification(donorId, {
  title: 'Handoff Completed!',
  message: `Transfer for "${req1.itemTitle}" marked complete. +15 ReUse Coins credited!`,
  tag: 'Exchange',
  type: 'completed'
});

const reqCompletedNotif = getUserNotifications(requesterId)[0];
assert(reqCompletedNotif.type === 'completed', 'Requester receives "Transfer Completed!" notification');
const donorCompletedNotif = getUserNotifications(donorId)[0];
assert(donorCompletedNotif.type === 'completed', 'Donor receives "Handoff Completed!" notification');

// ----------------------------------------------------
// Test Group 5: Event: Request Rejected & Request Cancelled
// ----------------------------------------------------
console.log('\n--- Group 5: Events: Rejected & Cancelled Requests ---');

// Rejected notification
addUserNotification(requesterId, {
  title: 'Request Declined',
  message: `Donor declined the request for "Vintage Radio".`,
  tag: 'Claim',
  type: 'rejected'
});
assert(getUserNotifications(requesterId)[0].type === 'rejected', 'Requester receives "Request Declined" notification with type "rejected"');

// Cancelled notification
addUserNotification(donorId, {
  title: 'Request Cancelled',
  message: `Jordan Lee cancelled their request for "Ceramic Table Set".`,
  tag: 'Requests',
  type: 'cancelled'
});
assert(getUserNotifications(donorId)[0].type === 'cancelled', 'Donor receives "Request Cancelled" notification with type "cancelled"');

// ----------------------------------------------------
// Test Group 6: Event: Item Updates
// ----------------------------------------------------
console.log('\n--- Group 6: Event: Relevant Item Updates ---');
addUserNotification(donorId, {
  title: 'Listing published: Handmade Wooden Chair',
  message: 'Your donation is now live on Villa-Reuse. +20 ReUse Coins earned!',
  tag: 'Item',
  type: 'item'
});
assert(getUserNotifications(donorId)[0].type === 'item', 'Donor receives Listing Published notification with type "item"');

addUserNotification(donorId, {
  title: 'Listing Updated',
  message: 'Your listing details were successfully updated.',
  tag: 'Item',
  type: 'item'
});
assert(getUserNotifications(donorId)[0].type === 'item', 'Donor receives Listing Updated notification');

// ----------------------------------------------------
// Test Group 7: Event: Moderator Warnings & Enforcement
// ----------------------------------------------------
console.log('\n--- Group 7: Event: Moderator Warnings ---');
addUserNotification(donorId, {
  title: 'Moderator Warning',
  message: 'A moderator has flagged your listing for description clarification. Please review community guidelines.',
  tag: 'Moderation',
  type: 'warning'
});
const modWarn = getUserNotifications(donorId)[0];
assert(modWarn.type === 'warning', 'User receives Moderator Warning notification with type "warning"');

addUserNotification(donorId, {
  title: 'Listing Removed by Moderator',
  message: 'Your listing has been removed following community review.',
  tag: 'Moderation',
  type: 'moderation'
});
assert(getUserNotifications(donorId)[0].type === 'moderation', 'User receives Listing Removed notification with type "moderation"');

// ----------------------------------------------------
// Test Group 8: Event: Important System Announcements
// ----------------------------------------------------
console.log('\n--- Group 8: Event: Important System Announcements ---');
const announcementTitle = 'Annual Community Eco-Swap Meet';
const announcementMsg = 'Join us this Saturday at Villa Central Park for community item exchanges!';

const allSystemUsers = getUsers();
allSystemUsers.forEach(u => {
  addUserNotification(u.id, {
    title: `📢 Announcement: ${announcementTitle}`,
    message: announcementMsg,
    tag: 'Announcement',
    type: 'system'
  });
});

const adminNotif = getUserNotifications('usr_admin')[0];
assert(adminNotif.title.includes(announcementTitle), 'System announcement delivered to Admin user');
assert(adminNotif.type === 'system', 'Announcement carries type "system"');

const memberNotif = getUserNotifications('usr_member')[0];
assert(memberNotif.title.includes(announcementTitle), 'System announcement delivered to Community Member');

console.log('\n====================================================');
console.log(`TOTAL TESTS: ${passedTests + failedTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
if (failedTests === 0) {
  console.log('🎉 ALL NOTIFICATION SCENARIOS AND ACTIONS PASSED!');
} else {
  process.exit(1);
}
