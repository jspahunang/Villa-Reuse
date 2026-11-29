import { getRequests, updateRequestStatus, cancelRequest } from "./data/systemStore.js";
import { syncNavigation } from "./components/navigation.js";
import { mountLogout } from "./components/auth.js";
import { requireAccess } from "./components/routeGuard.js";
import { addUserNotification } from "./data/profileData.js";
import { showToast, showConfirm } from "./components/toast.js";
import { awardTransactionCoins } from "./data/coinService.js";
function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}
function bootstrap() {
    if (!requireAccess("authenticated"))
        return;
    const activeUser = syncNavigation();
    mountLogout();
    const tabIncoming = document.getElementById("tab-incoming");
    const tabSent = document.getElementById("tab-sent");
    const countIncoming = document.getElementById("count-incoming");
    const countSent = document.getElementById("count-sent");
    const listContainer = document.getElementById("requests-list");
    let currentTab = "incoming";
    function render() {
        const allRequests = getRequests();
        // User request filtering: Admin sees all; regular users see only their own incoming and sent requests
        const incoming = allRequests.filter((r) => {
            if (activeUser.role === "System Administrator")
                return true;
            return (r.donorId === activeUser.id ||
                r.donorName.toLowerCase() === activeUser.name.toLowerCase());
        });
        const sent = allRequests.filter((r) => {
            if (activeUser.role === "System Administrator")
                return true;
            return (r.requesterId === activeUser.id ||
                r.requesterName.toLowerCase() === activeUser.name.toLowerCase());
        });
        countIncoming.textContent = String(incoming.length);
        countSent.textContent = String(sent.length);
        listContainer.replaceChildren();
        const displayList = currentTab === "incoming" ? incoming : sent;
        if (displayList.length === 0) {
            const empty = document.createElement("div");
            empty.className = "grid__empty-container";
            empty.innerHTML = `
        <p class="grid__empty">No ${currentTab === "incoming" ? "incoming requests received" : "sent requests on record"}.</p>
        <small style="color:var(--c-muted); display:block; margin-top:6px;">
          ${currentTab === "incoming" ? "Post more items to receive donation claims or exchange proposals." : "Browse available items on the Home page and submit a request!"}
        </small>
      `;
            listContainer.append(empty);
            return;
        }
        displayList.forEach((req) => {
            const card = document.createElement("article");
            card.className = "request-card";
            const statusBadge = `<span class="card__type-pill badge--req-${req.status.toLowerCase()}">${req.status}</span>`;
            const isIncoming = currentTab === "incoming";
            card.innerHTML = `
        <div class="request-card__main">
          <div class="request-card__header">
            <h3 class="request-card__title">${escapeHtml(req.itemTitle)}</h3>
            <span class="card__type-pill ${req.type.includes("Exchange") ? "badge--exchange" : "badge--donation"}">${escapeHtml(req.type)}</span>
            ${statusBadge}
          </div>

          <p class="request-card__meta">
            ${isIncoming ? `Requested by <strong>${escapeHtml(req.requesterName)}</strong>` : `Requested from <strong>${escapeHtml(req.donorName)}</strong>`} · <small>${escapeHtml(req.createdAt)}</small>
          </p>

          ${req.exchangeOffer
                ? `
            <div class="request-card__proposal">
              <strong>Exchange Item Offered:</strong> ${escapeHtml(req.exchangeOffer)}
            </div>
          `
                : ""}

          <p class="request-card__note">"${escapeHtml(req.note)}"</p>
          <p class="request-card__pickup"><strong>Pickup window:</strong> ${escapeHtml(req.pickupTime)}</p>
        </div>

        <div class="request-card__actions">
          ${isIncoming
                ? `
            ${req.status === "Pending"
                    ? `
              <button class="btn--sm btn--success" data-action="accept" data-id="${req.id}">Accept Request</button>
              <button class="btn--sm btn--danger" data-action="reject" data-id="${req.id}">Decline</button>
            `
                    : ""}
            ${req.status === "Accepted" || req.status === "Reserved"
                    ? `
              <button class="btn--sm btn--success" data-action="complete" data-id="${req.id}">Mark Completed</button>
            `
                    : ""}
            ${req.status === "Completed"
                    ? `
              <span style="font-size:11px; color:var(--c-green-700); font-weight:700;">Handoff Complete</span>
            `
                    : ""}
            ${req.status === "Rejected"
                    ? `
              <span style="font-size:11px; color:#9b1c1c; font-weight:700;">Declined</span>
            `
                    : ""}
            ${req.status === "Cancelled"
                    ? `
              <span style="font-size:11px; color:#6b7280; font-weight:700;">Cancelled by Requester</span>
            `
                    : ""}
          `
                : `
            <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
              <span style="font-size:12px; color:var(--c-muted);">
                ${req.status === "Pending"
                    ? "Awaiting provider response"
                    : req.status === "Accepted" || req.status === "Reserved"
                        ? "<strong style='color:var(--c-green-700);'>Approved! Ready for pickup</strong>"
                        : req.status === "Completed"
                            ? "<strong style='color:var(--c-green-700);'>Exchange complete (+15 Coins)</strong>"
                            : req.status === "Cancelled"
                                ? "<span style='color:#6b7280;'>Request cancelled</span>"
                                : "<span style='color:#9b1c1c;'>Declined by provider</span>"}
              </span>
              ${req.status === "Pending" || req.status === "Accepted" || req.status === "Reserved"
                    ? `<button class="btn--sm btn--outline" data-action="cancel" data-id="${req.id}" style="color:#b91c1c; border-color:#fca5a5; font-size:11px; padding:3px 8px;">Cancel Request</button>`
                    : ""}
            </div>
          `}
        </div>
      `;
            // Bind actions for donor
            if (isIncoming) {
                const acceptBtn = card.querySelector('[data-action="accept"]');
                const rejectBtn = card.querySelector('[data-action="reject"]');
                const completeBtn = card.querySelector('[data-action="complete"]');
                if (acceptBtn) {
                    acceptBtn.addEventListener("click", () => {
                        const res = updateRequestStatus(req.id, "Accepted", activeUser.name);
                        if (!res.success) {
                            showToast(res.error ?? "Unable to accept request.", { type: "error" });
                            return;
                        }
                        const updated = res.request;
                        addUserNotification(updated.requesterId, {
                            title: "Request Approved!",
                            message: `${activeUser.name} accepted your request for "${updated.itemTitle}". Ready for pickup: ${updated.pickupTime}.`,
                            tag: "Claim",
                        });
                        showToast(`Request for "${req.itemTitle}" accepted! Item is now Reserved.`, { type: "success" });
                        render();
                    });
                }
                if (rejectBtn) {
                    rejectBtn.addEventListener("click", () => {
                        showConfirm(`Decline request from ${req.requesterName}?`, () => {
                            const res = updateRequestStatus(req.id, "Rejected", activeUser.name);
                            if (!res.success) {
                                showToast(res.error ?? "Unable to decline request.", { type: "error" });
                                return;
                            }
                            const updated = res.request;
                            addUserNotification(updated.requesterId, {
                                title: "Request Declined",
                                message: `${activeUser.name} declined the request for "${updated.itemTitle}".`,
                                tag: "Claim",
                            });
                            render();
                        }, { confirmDanger: true });
                    });
                }
                if (completeBtn) {
                    completeBtn.addEventListener("click", () => {
                        const res = updateRequestStatus(req.id, "Completed", activeUser.name);
                        if (!res.success) {
                            showToast(res.error ?? "Unable to complete request.", { type: "error" });
                            return;
                        }
                        const updated = res.request;
                        // Award coins via idempotent service (prevents duplicate rewards)
                        const coinRes = awardTransactionCoins({ request: updated, actorName: activeUser.name });
                        if (coinRes.alreadyRewarded) {
                            showToast(`Transfer for "${req.itemTitle}" completed! Coins were already credited for this handoff.`, { type: "info", duration: 5000 });
                        }
                        else if (coinRes.success) {
                            showToast(`Transfer for "${req.itemTitle}" completed! +${coinRes.donorReward} ReUse Coins credited. 🎉`, { type: "success", duration: 6000 });
                        }
                        else {
                            showToast(`Transfer for "${req.itemTitle}" marked as complete.`, { type: "success" });
                        }
                        syncNavigation(activeUser); // refresh coin counter in header
                        render();
                    });
                }
            }
            else {
                // Bind actions for requester (e.g. Cancel Request)
                const cancelBtn = card.querySelector('[data-action="cancel"]');
                if (cancelBtn) {
                    cancelBtn.addEventListener("click", () => {
                        showConfirm(`Cancel your request for "${req.itemTitle}"?`, () => {
                            const res = cancelRequest(req.id, activeUser.name);
                            if (!res.success) {
                                showToast(res.error ?? "Unable to cancel request.", { type: "error" });
                                return;
                            }
                            const updated = res.request;
                            addUserNotification(updated.donorId, {
                                title: "Request Cancelled",
                                message: `${activeUser.name} cancelled their request for "${updated.itemTitle}".`,
                                tag: "Requests",
                            });
                            showToast(`Your request for "${req.itemTitle}" has been cancelled.`, { type: "info" });
                            render();
                        }, { confirmDanger: true });
                    });
                }
            }
            listContainer.append(card);
        });
    }
    tabIncoming.addEventListener("click", () => {
        currentTab = "incoming";
        tabIncoming.classList.add("tab-btn--active");
        tabSent.classList.remove("tab-btn--active");
        tabIncoming.setAttribute("aria-selected", "true");
        tabSent.setAttribute("aria-selected", "false");
        render();
    });
    tabSent.addEventListener("click", () => {
        currentTab = "sent";
        tabSent.classList.add("tab-btn--active");
        tabIncoming.classList.remove("tab-btn--active");
        tabSent.setAttribute("aria-selected", "true");
        tabIncoming.setAttribute("aria-selected", "false");
        render();
    });
    render();
}
bootstrap();
