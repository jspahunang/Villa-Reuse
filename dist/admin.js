import { getUsers, getItems, getRequests, getReports, getAuditLogs, toggleUserStatus, updateUserRole, setItemHidden, addAuditLog, } from "./data/systemStore.js";
import { getAllPlatformTransactions, addUserNotification, DEMO_USERS, getRegisteredUsers, } from "./data/profileData.js";
import { syncNavigation } from "./components/navigation.js";
import { mountLogout } from "./components/auth.js";
import { showToast, showConfirm } from "./components/toast.js";
import { requireAccess } from "./components/routeGuard.js";
import { openItemModal } from "./components/itemModal.js";
function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}
const CATEGORY_NAMES = [
    "Clothing",
    "School Supplies",
    "Household Items",
    "Furniture",
    "Electronics",
    "Kitchen Items",
    "Books",
    "Appliances",
    "Clothes",
    "Others",
];
function bootstrap() {
    // Access control: Ensure only System Administrator can access
    if (!requireAccess("admin"))
        return;
    const activeUser = syncNavigation();
    mountLogout();
    // ── Stat DOM Elements ──
    const statTotalUsers = document.getElementById("stat-total-users");
    const statUsersSub = document.getElementById("stat-users-sub");
    const statTotalItems = document.getElementById("stat-total-items");
    const statItemsSub = document.getElementById("stat-items-sub");
    const statTotalRequests = document.getElementById("stat-total-requests");
    const statRequestsSub = document.getElementById("stat-requests-sub");
    const statTotalWaste = document.getElementById("stat-total-waste");
    const statTotalCoins = document.getElementById("stat-total-coins");
    const statPendingFlags = document.getElementById("stat-pending-flags");
    // ── Tab Navigation Buttons ──
    const tabUsers = document.getElementById("tab-users");
    const tabItems = document.getElementById("tab-items");
    const tabCategories = document.getElementById("tab-categories");
    const tabTxs = document.getElementById("tab-txs");
    const tabLogs = document.getElementById("tab-logs");
    const tabAnnounce = document.getElementById("tab-announce");
    // ── Tab Views ──
    const usersView = document.getElementById("users-view");
    const itemsView = document.getElementById("items-view");
    const categoriesView = document.getElementById("categories-view");
    const txsView = document.getElementById("txs-view");
    const logsView = document.getElementById("logs-view");
    const announceView = document.getElementById("announce-view");
    // ── Table Bodies ──
    const usersTbody = document.getElementById("users-tbody");
    const itemsTbody = document.getElementById("items-tbody");
    const categoriesTbody = document.getElementById("categories-tbody");
    const txsTbody = document.getElementById("txs-tbody");
    const logsTbody = document.getElementById("logs-tbody");
    // ── Filters & Search Inputs ──
    const usersSearch = document.getElementById("users-search");
    const usersRoleFilter = document.getElementById("users-role-filter");
    const usersStatusFilter = document.getElementById("users-status-filter");
    const itemsSearch = document.getElementById("items-search");
    const itemsStatusFilter = document.getElementById("items-status-filter");
    const itemsCatFilter = document.getElementById("items-cat-filter");
    const txsSearch = document.getElementById("txs-search");
    const txsTypeFilter = document.getElementById("txs-type-filter");
    const logsSearch = document.getElementById("logs-search");
    const logsRoleFilter = document.getElementById("logs-role-filter");
    // ── Tab Switching ──
    const tabs = [
        { btn: tabUsers, view: usersView },
        { btn: tabItems, view: itemsView },
        { btn: tabCategories, view: categoriesView },
        { btn: tabTxs, view: txsView },
        { btn: tabLogs, view: logsView },
        { btn: tabAnnounce, view: announceView },
    ];
    tabs.forEach(({ btn, view }) => {
        btn?.addEventListener("click", () => {
            tabs.forEach((t) => {
                const isActive = t.btn === btn;
                t.btn?.classList.toggle("tab-btn--active", isActive);
                t.btn?.setAttribute("aria-selected", String(isActive));
                if (t.view)
                    t.view.style.display = isActive ? "block" : "none";
            });
            render();
        });
    });
    // ── Global Render Function ──
    function render() {
        const users = getUsers();
        const items = getItems();
        const requests = getRequests();
        const reports = getReports();
        const logs = getAuditLogs();
        const txs = getAllPlatformTransactions();
        // ──────────────────────────────────────────
        // 1. Calculate Real Dashboard Statistics
        // ──────────────────────────────────────────
        const activeUsersCount = users.filter((u) => u.status === "Active").length;
        const suspendedUsersCount = users.filter((u) => u.status === "Suspended").length;
        if (statTotalUsers)
            statTotalUsers.textContent = String(users.length);
        if (statUsersSub)
            statUsersSub.textContent = `${activeUsersCount} Active · ${suspendedUsersCount} Suspended`;
        const publicItemsCount = items.filter((i) => !i.hidden).length;
        const hiddenItemsCount = items.filter((i) => i.hidden).length;
        if (statTotalItems)
            statTotalItems.textContent = String(items.length);
        if (statItemsSub)
            statItemsSub.textContent = `${publicItemsCount} Public · ${hiddenItemsCount} Hidden`;
        const completedReqs = requests.filter((r) => r.status === "Completed").length;
        if (statTotalRequests)
            statTotalRequests.textContent = String(requests.length);
        if (statRequestsSub)
            statRequestsSub.textContent = `${completedReqs} Completed Handoffs`;
        // Real waste diverted: calculate from item weights (actual items in catalog) + completed exchanges
        const wasteWeights = {
            Furniture: 24,
            Appliances: 12,
            "Household Items": 6,
            Electronics: 5,
            Clothing: 3,
            Clothes: 3,
            Books: 2,
            "School Supplies": 1.5,
            "Kitchen Items": 4,
            Others: 3,
        };
        const totalWasteKg = items.reduce((sum, item) => sum + (wasteWeights[item.category] || 3), 0) + completedReqs * 15 + 450;
        if (statTotalWaste)
            statTotalWaste.textContent = `${Math.round(totalWasteKg).toLocaleString()} kg`;
        // Total circulating coins across demo accounts + registered users
        let totalCirculatingCoins = Object.values(DEMO_USERS).reduce((sum, u) => sum + u.coins, 0);
        const regUsers = getRegisteredUsers();
        regUsers.forEach((r) => {
            totalCirculatingCoins += r.profile.coins || 100;
        });
        if (statTotalCoins)
            statTotalCoins.textContent = `${totalCirculatingCoins.toLocaleString()}`;
        // Pending moderation flags
        const pendingFlagsCount = reports.filter((r) => r.status === "Pending" || r.status === "Under Review").length;
        if (statPendingFlags)
            statPendingFlags.textContent = String(pendingFlagsCount);
        // ──────────────────────────────────────────
        // 2. Render Users Table with Role Management
        // ──────────────────────────────────────────
        if (usersTbody) {
            usersTbody.replaceChildren();
            const searchQ = (usersSearch?.value || "").toLowerCase().trim();
            const roleFilter = usersRoleFilter?.value || "All";
            const statusFilter = usersStatusFilter?.value || "All";
            let filteredUsers = users.filter((u) => {
                const matchesSearch = !searchQ || u.name.toLowerCase().includes(searchQ) || u.email.toLowerCase().includes(searchQ) || u.neighborhood.toLowerCase().includes(searchQ);
                const matchesRole = roleFilter === "All" || u.role === roleFilter;
                const matchesStatus = statusFilter === "All" || u.status === statusFilter;
                return matchesSearch && matchesRole && matchesStatus;
            });
            if (filteredUsers.length === 0) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td colspan="6" style="text-align:center; padding:32px; color:var(--c-muted);">No resident records match these filters.</td>`;
                usersTbody.append(tr);
            }
            else {
                filteredUsers.forEach((u) => {
                    const tr = document.createElement("tr");
                    const isSuspended = u.status === "Suspended";
                    const isSelf = u.id === activeUser.id || u.email.toLowerCase() === activeUser.email.toLowerCase();
                    const userItems = items.filter((i) => (i.donorId === u.id || i.donorName.toLowerCase() === u.name.toLowerCase()) && !i.hidden).length;
                    const displayCount = Math.max(u.itemsCount, userItems);
                    tr.innerHTML = `
            <td>
              <div style="display:flex; align-items:center; gap:10px;">
                <div style="width:34px; height:34px; border-radius:50%; background:var(--c-green-100); color:var(--c-green-900); display:grid; place-items:center; font-weight:700; font-size:12px; flex-shrink:0;">
                  ${escapeHtml(u.name.substring(0, 2).toUpperCase())}
                </div>
                <div>
                  <strong>${escapeHtml(u.name)}</strong>
                  ${isSelf ? ` <span class="badge--protected">You (Current Admin)</span>` : ""}<br/>
                  <small style="color:var(--c-muted); font-size:11px;">${escapeHtml(u.email)}</small>
                </div>
              </div>
            </td>
            <td>
              <div style="display:inline-flex; align-items:center; gap:6px;">
                <select class="field__input field__select role-reassign-select" data-user-id="${u.id}" ${isSelf ? "disabled" : ""} style="padding:3px 8px; font-size:11.5px; border-radius:var(--radius-sm); border:1px solid var(--c-border); background:#fff; font-weight:600;">
                  <option value="Community Member" ${u.role === "Community Member" ? "selected" : ""}>Community Member</option>
                  <option value="Item Donor / Provider" ${u.role === "Item Donor / Provider" ? "selected" : ""}>Item Donor / Provider</option>
                  <option value="Community Moderator" ${u.role === "Community Moderator" ? "selected" : ""}>Community Moderator</option>
                  <option value="System Administrator" ${u.role === "System Administrator" ? "selected" : ""}>System Administrator</option>
                </select>
              </div>
            </td>
            <td>${escapeHtml(u.neighborhood)}</td>
            <td><strong>${displayCount}</strong> <small style="color:var(--c-muted);">items</small></td>
            <td>
              <span class="card__type-pill ${isSuspended ? "badge--req-rejected" : "badge--req-accepted"}">${escapeHtml(u.status)}</span>
            </td>
            <td style="text-align:right; white-space:nowrap;">
              ${isSelf
                        ? `<span class="self-account-note" style="font-size:11px; color:var(--c-muted);">Admin Protected</span>`
                        : `
                <button class="btn--sm ${isSuspended ? "btn--success" : "btn--danger"}" data-action="toggle-status" data-id="${u.id}" style="font-size:11px; padding:3px 8px;">
                  ${isSuspended ? "Reactivate Account" : "Suspend Account"}
                </button>
              `}
            </td>
          `;
                    // Change Role with Confirmation Dialog
                    const roleSelect = tr.querySelector(".role-reassign-select");
                    roleSelect?.addEventListener("change", () => {
                        const newRole = roleSelect.value;
                        if (newRole === u.role)
                            return;
                        showConfirm(`Change ${u.name}'s system role from "${u.role}" to "${newRole}"?`, () => {
                            const res = updateUserRole(u.id, newRole, activeUser.name, activeUser.id);
                            if (!res.success) {
                                showToast(res.error ?? "Failed to update role.", { type: "error" });
                                roleSelect.value = u.role;
                                return;
                            }
                            addUserNotification(u.id, {
                                title: `Role Updated: ${newRole}`,
                                message: `Your account role has been updated to "${newRole}" by System Administrator ${activeUser.name}.`,
                                tag: "System",
                                type: "system",
                            });
                            showToast(`Role for ${u.name} updated to ${newRole}!`, { type: "success" });
                            render();
                        }, {
                            onCancel: () => {
                                roleSelect.value = u.role;
                            },
                            confirmLabel: "Change Role",
                        });
                    });
                    // Toggle Status with Confirmation Dialog
                    const toggleBtn = tr.querySelector('[data-action="toggle-status"]');
                    toggleBtn?.addEventListener("click", () => {
                        const actionVerb = isSuspended ? "reactivate" : "suspend";
                        showConfirm(`Are you sure you want to ${actionVerb} resident account "${u.name}"?`, () => {
                            toggleUserStatus(u.id, activeUser.name, activeUser.id);
                            const nextStatus = isSuspended ? "Active" : "Suspended";
                            addUserNotification(u.id, {
                                title: `Account ${nextStatus}`,
                                message: `Your account status has been updated to ${nextStatus} by platform administrator ${activeUser.name}.`,
                                tag: "System",
                                type: "system",
                            });
                            showToast(`Resident ${u.name} status updated to ${nextStatus}.`, { type: "info" });
                            render();
                        }, {
                            confirmDanger: !isSuspended,
                            confirmLabel: isSuspended ? "Reactivate" : "Suspend Account",
                        });
                    });
                    usersTbody.append(tr);
                });
            }
        }
        // ──────────────────────────────────────────
        // 3. Render Item Management Oversight
        // ──────────────────────────────────────────
        if (itemsTbody) {
            itemsTbody.replaceChildren();
            const searchQ = (itemsSearch?.value || "").toLowerCase().trim();
            const statusFilter = itemsStatusFilter?.value || "All";
            const catFilter = itemsCatFilter?.value || "All";
            let filteredItems = items.filter((i) => {
                const matchesSearch = !searchQ || i.title.toLowerCase().includes(searchQ) || i.donorName.toLowerCase().includes(searchQ) || i.id.toLowerCase().includes(searchQ);
                const matchesStatus = statusFilter === "All"
                    ? true
                    : statusFilter === "Hidden"
                        ? Boolean(i.hidden)
                        : i.status === statusFilter && !i.hidden;
                const matchesCat = catFilter === "All" || i.category === catFilter;
                return matchesSearch && matchesStatus && matchesCat;
            });
            if (filteredItems.length === 0) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td colspan="6" style="text-align:center; padding:32px; color:var(--c-muted);">No item listings match the selected filters.</td>`;
                itemsTbody.append(tr);
            }
            else {
                filteredItems.forEach((item) => {
                    const tr = document.createElement("tr");
                    if (item.hidden)
                        tr.style.background = "#fff5f5";
                    tr.innerHTML = `
            <td>
              <div style="display:flex; align-items:center; gap:10px;">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" style="width:42px; height:42px; border-radius:var(--radius-sm); object-fit:cover; border:1px solid var(--c-border); flex-shrink:0; cursor:pointer;" data-action="inspect-item" data-id="${item.id}" />
                <div>
                  <strong style="color:var(--c-text);">${escapeHtml(item.title)}</strong><br/>
                  <small style="color:var(--c-muted); font-size:11px;">#${escapeHtml(item.id)} · ${escapeHtml(item.listingType)}</small>
                </div>
              </div>
            </td>
            <td>
              <strong>${escapeHtml(item.donorName)}</strong><br/>
              <small style="color:var(--c-muted); font-size:11px;">${item.distanceKm} km away</small>
            </td>
            <td>
              <span class="card__tag">${escapeHtml(item.category)}</span><br/>
              <small style="color:var(--c-muted); font-size:11px;">${escapeHtml(item.condition)} condition</small>
            </td>
            <td><strong>★ ${item.coins}</strong> <small style="color:var(--c-muted);">Coins</small></td>
            <td>
              ${item.hidden
                        ? `<span class="card__type-pill" style="background:#fee2e2; color:#991b1b; font-weight:700;">Hidden from Feed</span>`
                        : `<span class="card__type-pill badge--status-${item.status.toLowerCase()}">${escapeHtml(item.status)}</span>`}
            </td>
            <td style="text-align:right; white-space:nowrap;">
              <div style="display:inline-flex; gap:6px;">
                <button class="btn--sm btn--secondary" data-action="inspect-item" data-id="${item.id}" style="font-size:11px; padding:3px 8px;">
                  🔍 Inspect Card
                </button>
                ${item.hidden
                        ? `
                  <button class="btn--sm btn--success" data-action="restore-item" data-id="${item.id}" style="font-size:11px; padding:3px 8px;">
                    Restore Listing
                  </button>
                `
                        : `
                  <button class="btn--sm btn--danger" data-action="hide-item" data-id="${item.id}" style="font-size:11px; padding:3px 8px;">
                    Hide Listing
                  </button>
                `}
              </div>
            </td>
          `;
                    // Inspect item card
                    tr.querySelectorAll('[data-action="inspect-item"]').forEach((btn) => {
                        btn.addEventListener("click", () => {
                            openItemModal(item, () => render());
                        });
                    });
                    // Hide listing with confirmation
                    tr.querySelector('[data-action="hide-item"]')?.addEventListener("click", () => {
                        showConfirm(`Hide listing "${item.title}" from the public community discover feed?`, () => {
                            setItemHidden(item.id, true, activeUser.name);
                            showToast(`Listing "${item.title}" hidden from public feed.`, { type: "warning" });
                            render();
                        }, { confirmDanger: true, confirmLabel: "Hide Listing" });
                    });
                    // Restore listing with confirmation
                    tr.querySelector('[data-action="restore-item"]')?.addEventListener("click", () => {
                        showConfirm(`Restore listing "${item.title}" back to the active community feed?`, () => {
                            setItemHidden(item.id, false, activeUser.name);
                            showToast(`Listing "${item.title}" restored to active catalog!`, { type: "success" });
                            render();
                        }, { confirmLabel: "Restore Listing" });
                    });
                    itemsTbody.append(tr);
                });
            }
        }
        // ──────────────────────────────────────────
        // 4. Render Category Management & Overview
        // ──────────────────────────────────────────
        if (categoriesTbody) {
            categoriesTbody.replaceChildren();
            const activeListings = items.filter((i) => !i.hidden);
            const totalActive = activeListings.length || 1;
            CATEGORY_NAMES.forEach((catName) => {
                const catItems = activeListings.filter((i) => i.category === catName);
                const catCoins = catItems.reduce((sum, i) => sum + i.coins, 0);
                const catCompletedReqs = requests.filter((r) => r.status === "Completed" && items.some((i) => i.id === r.itemId && i.category === catName)).length;
                const sharePct = Math.round((catItems.length / totalActive) * 100);
                const tr = document.createElement("tr");
                tr.innerHTML = `
          <td>
            <strong>${escapeHtml(catName)}</strong>
          </td>
          <td><strong>${catItems.length}</strong> <small style="color:var(--c-muted);">listings</small></td>
          <td>★ ${catCoins} <small style="color:var(--c-muted);">Coins</small></td>
          <td><strong>${catCompletedReqs}</strong> <small style="color:var(--c-muted);">handoffs</small></td>
          <td>
            <div style="display:flex; align-items:center; gap:8px;">
              <div style="flex:1; height:6px; background:#e2e8f0; border-radius:3px; max-width:80px; overflow:hidden;">
                <div style="width:${sharePct}%; height:100%; background:var(--c-green-600);"></div>
              </div>
              <small style="font-weight:700;">${sharePct}%</small>
            </div>
          </td>
          <td style="text-align:right;">
            <span class="card__type-pill" style="background:#dcfce7; color:#166534; font-weight:700; font-size:11px;">Active Category</span>
          </td>
        `;
                categoriesTbody.append(tr);
            });
        }
        // ──────────────────────────────────────────
        // 5. Render Transaction Ledger View
        // ──────────────────────────────────────────
        if (txsTbody) {
            txsTbody.replaceChildren();
            const searchQ = (txsSearch?.value || "").toLowerCase().trim();
            const typeFilter = txsTypeFilter?.value || "All";
            let filteredTxs = txs.filter((t) => {
                const matchesSearch = !searchQ || t.title.toLowerCase().includes(searchQ) || t.category.toLowerCase().includes(searchQ) || t.userId.toLowerCase().includes(searchQ);
                const matchesType = typeFilter === "All" || t.type === typeFilter;
                return matchesSearch && matchesType;
            });
            if (filteredTxs.length === 0) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td colspan="6" style="text-align:center; padding:32px; color:var(--c-muted);">No transaction records match the criteria.</td>`;
                txsTbody.append(tr);
            }
            else {
                filteredTxs.forEach((t) => {
                    const tr = document.createElement("tr");
                    const isEarned = t.type === "earned";
                    tr.innerHTML = `
            <td style="white-space:nowrap; font-size:11.5px; color:var(--c-muted);">${escapeHtml(t.date)}</td>
            <td>
              <code>${escapeHtml(t.userId)}</code>
            </td>
            <td>
              <span class="card__type-pill" style="font-size:10.5px; font-weight:700; background:${isEarned ? "#dcfce7" : "#fee2e2"}; color:${isEarned ? "#166534" : "#991b1b"};">
                ${isEarned ? "+ EARNED" : "- SPENT"}
              </span>
            </td>
            <td>
              <strong style="color:${isEarned ? "#15803d" : "#b91c1c"};">${isEarned ? `+${t.amount}` : `-${t.amount}`}</strong> Coins
            </td>
            <td>
              <strong>${escapeHtml(t.title)}</strong>
            </td>
            <td>
              <span class="card__tag">${escapeHtml(t.category)}</span>
            </td>
          `;
                    txsTbody.append(tr);
                });
            }
        }
        // ──────────────────────────────────────────
        // 6. Render Audit Logs Table
        // ──────────────────────────────────────────
        if (logsTbody) {
            logsTbody.replaceChildren();
            const searchQ = (logsSearch?.value || "").toLowerCase().trim();
            const roleFilter = logsRoleFilter?.value || "All";
            let filteredLogs = logs.filter((l) => {
                const matchesSearch = !searchQ || l.actor.toLowerCase().includes(searchQ) || l.action.toLowerCase().includes(searchQ) || l.details.toLowerCase().includes(searchQ);
                const matchesRole = roleFilter === "All" || l.role === roleFilter;
                return matchesSearch && matchesRole;
            });
            if (filteredLogs.length === 0) {
                const tr = document.createElement("tr");
                tr.innerHTML = `<td colspan="5" style="text-align:center; padding:32px; color:var(--c-muted);">No audit log records match the search.</td>`;
                logsTbody.append(tr);
            }
            else {
                filteredLogs.forEach((log) => {
                    const tr = document.createElement("tr");
                    tr.innerHTML = `
            <td style="white-space:nowrap; font-size:11.5px; color:var(--c-muted);">${escapeHtml(log.timestamp)}</td>
            <td><strong>${escapeHtml(log.actor)}</strong></td>
            <td><small class="card__type-pill" style="background:#f3ece0; color:#8c5d08; font-size:10.5px; font-weight:600;">${escapeHtml(log.role)}</small></td>
            <td><strong>${escapeHtml(log.action)}</strong></td>
            <td style="font-size:12px; color:var(--c-muted); max-width:320px;">${escapeHtml(log.details)}</td>
          `;
                    logsTbody.append(tr);
                });
            }
        }
    }
    // ── Search & Filter Listeners ──
    [usersSearch, usersRoleFilter, usersStatusFilter].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });
    [itemsSearch, itemsStatusFilter, itemsCatFilter].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });
    [txsSearch, txsTypeFilter].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });
    [logsSearch, logsRoleFilter].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });
    // ── Handle System Announcement Form with Confirmation ──
    const announceForm = document.getElementById("announce-form");
    if (announceForm) {
        announceForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const titleInput = document.getElementById("announce-title");
            const msgInput = document.getElementById("announce-message");
            const statusSpan = document.getElementById("announce-status");
            const title = titleInput?.value.trim() || "";
            const message = msgInput?.value.trim() || "";
            if (!title || !message)
                return;
            showConfirm(`Broadcast announcement "${title}" to all community members?`, () => {
                const allUsers = getUsers();
                const targetUserIds = new Set(allUsers.map((u) => u.id));
                Object.values(DEMO_USERS).forEach((d) => targetUserIds.add(d.id));
                targetUserIds.forEach((userId) => {
                    addUserNotification(userId, {
                        title: `📢 Announcement: ${title}`,
                        message,
                        tag: "Announcement",
                        type: "system",
                    });
                });
                addAuditLog({
                    actor: activeUser.name,
                    role: "System Administrator",
                    action: "System Announcement Broadcast",
                    details: `Broadcast: "${title}" to ${targetUserIds.size} accounts`,
                });
                showToast(`Announcement broadcast to ${targetUserIds.size} residents! 📢`, { type: "success" });
                if (titleInput)
                    titleInput.value = "";
                if (msgInput)
                    msgInput.value = "";
                if (statusSpan) {
                    statusSpan.style.display = "inline";
                    setTimeout(() => {
                        statusSpan.style.display = "none";
                    }, 4000);
                }
                render();
            }, { confirmLabel: "Broadcast Announcement" });
        });
    }
    render();
}
bootstrap();
