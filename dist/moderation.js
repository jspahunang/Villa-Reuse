import { getReports, updateReportStatus, getItems, setItemHidden, } from "./data/systemStore.js";
import { addUserNotification } from "./data/profileData.js";
import { syncNavigation } from "./components/navigation.js";
import { mountLogout } from "./components/auth.js";
import { showToast, showConfirm } from "./components/toast.js";
import { openItemModal } from "./components/itemModal.js";
function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}
function getReasonBadge(reason) {
    if (reason.includes("Damaged") || reason.includes("unsafe") || reason.includes("Prohibited")) {
        return `<span class="badge--reason-danger">⚠️ ${escapeHtml(reason)}</span>`;
    }
    if (reason.includes("Inappropriate")) {
        return `<span class="badge--reason-warning">🚫 ${escapeHtml(reason)}</span>`;
    }
    if (reason.includes("Misleading")) {
        return `<span class="badge--reason-info">ℹ️ ${escapeHtml(reason)}</span>`;
    }
    return `<span class="badge--reason-muted">📋 ${escapeHtml(reason)}</span>`;
}
function getStatusBadge(status) {
    switch (status) {
        case "Pending":
            return `<span class="card__type-pill badge--rep-pending"><span style="width:6px;height:6px;border-radius:50%;background:#b45309;display:inline-block;"></span> Pending Review</span>`;
        case "Under Review":
            return `<span class="card__type-pill badge--rep-under-review"><span style="width:6px;height:6px;border-radius:50%;background:#4338ca;display:inline-block;"></span> Under Review</span>`;
        case "Resolved":
            return `<span class="card__type-pill badge--rep-resolved">✓ Resolved</span>`;
        case "Dismissed":
            return `<span class="card__type-pill badge--rep-dismissed">Dismissed</span>`;
        default:
            return `<span class="card__type-pill badge--rep-pending">${escapeHtml(status)}</span>`;
    }
}
function bootstrap() {
    const activeUser = syncNavigation();
    mountLogout();
    const mainContainer = document.querySelector(".content.page-shell-wide");
    if (!mainContainer)
        return;
    // ACCESS CONTROL: ONLY Community Moderator can access this page
    if (activeUser.role !== "Community Moderator") {
        mainContainer.innerHTML = `
      <div class="access-denied-wrapper">
        <div class="access-denied-card">
          <div class="access-denied-card__icon">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <span class="access-denied-card__badge">Access Restricted</span>
          <h1 class="access-denied-card__title">Community Moderator Portal</h1>
          <p class="access-denied-card__text">
            This page is strictly reserved for verified <strong>Community Moderators</strong>. Only moderators have permission to review reported listings, inspect user flags, and take enforcement actions.
          </p>
          <div class="access-denied-card__current">
            <span>Signed in as: <strong>${escapeHtml(activeUser.name)}</strong> (${escapeHtml(activeUser.role)})</span>
          </div>
          <div class="access-denied-card__actions">
            <a class="btn btn--solid" href="login.html">Sign In as Moderator</a>
            <a class="btn btn--ghost" href="index.html">Return to Home</a>
          </div>
        </div>
      </div>
    `;
        return;
    }
    // Active user IS a Community Moderator
    const statPending = document.getElementById("stat-pending-reports");
    const statUnderReview = document.getElementById("stat-under-review-reports");
    const statResolved = document.getElementById("stat-resolved-reports");
    const statDismissed = document.getElementById("stat-dismissed-reports");
    const badgePendingCount = document.getElementById("badge-pending-count");
    const tabPending = document.getElementById("tab-pending");
    const tabAll = document.getElementById("tab-all");
    const tabResolved = document.getElementById("tab-resolved");
    const tabDismissed = document.getElementById("tab-dismissed");
    const filterReasonSelect = document.getElementById("filter-reason");
    const tbody = document.getElementById("reports-tbody");
    let currentTab = "pending";
    let currentReasonFilter = "All";
    function render() {
        const reports = getReports();
        const allItems = getItems();
        // Compute stats
        const pendingCount = reports.filter((r) => r.status === "Pending").length;
        const underReviewCount = reports.filter((r) => r.status === "Under Review").length;
        const resolvedCount = reports.filter((r) => r.status === "Resolved").length;
        const dismissedCount = reports.filter((r) => r.status === "Dismissed").length;
        const activeQueueCount = pendingCount + underReviewCount;
        if (statPending)
            statPending.textContent = String(pendingCount);
        if (statUnderReview)
            statUnderReview.textContent = String(underReviewCount);
        if (statResolved)
            statResolved.textContent = String(resolvedCount);
        if (statDismissed)
            statDismissed.textContent = String(dismissedCount);
        if (badgePendingCount) {
            badgePendingCount.textContent = String(activeQueueCount);
            badgePendingCount.style.display = activeQueueCount > 0 ? "inline-flex" : "none";
        }
        if (!tbody)
            return;
        tbody.replaceChildren();
        // Filter reports according to tab & reason filter
        let filtered = reports;
        if (currentTab === "pending") {
            filtered = filtered.filter((r) => r.status === "Pending" || r.status === "Under Review");
        }
        else if (currentTab === "resolved") {
            filtered = filtered.filter((r) => r.status === "Resolved");
        }
        else if (currentTab === "dismissed") {
            filtered = filtered.filter((r) => r.status === "Dismissed");
        }
        if (currentReasonFilter !== "All") {
            filtered = filtered.filter((r) => r.reason === currentReasonFilter);
        }
        if (filtered.length === 0) {
            const tr = document.createElement("tr");
            tr.innerHTML = `
        <td colspan="6" style="text-align:center; padding: 48px 20px; color:var(--c-muted);">
          <div style="font-size:32px; margin-bottom:8px;">✅</div>
          <strong style="font-size:14px; color:var(--c-text); display:block; margin-bottom:4px;">
            ${currentTab === "pending" ? "Pending queue is clear!" : "No reports found for this filter."}
          </strong>
          <span style="font-size:12px;">All community listings in this view are verified and compliant.</span>
        </td>
      `;
            tbody.append(tr);
            return;
        }
        filtered.forEach((rep) => {
            const tr = document.createElement("tr");
            const item = allItems.find((i) => i.id === rep.itemId);
            const isUrgent = rep.status === "Pending" && (rep.reason.includes("unsafe") || rep.reason.includes("Damaged"));
            if (isUrgent) {
                tr.style.background = "#fffbf0";
            }
            const itemImg = item ? item.image : "assets/denim-jacket.png";
            const donorName = item ? item.donorName : "Community Donor";
            const itemHidden = item ? item.hidden : false;
            tr.innerHTML = `
        <td>
          <div class="report-item-cell">
            <img class="report-item-thumb" src="${escapeHtml(itemImg)}" alt="${escapeHtml(rep.itemTitle)}" title="Click to inspect full listing" data-action="inspect-img" data-item-id="${escapeHtml(rep.itemId)}" />
            <div class="report-item-meta">
              <strong style="color:var(--c-text);">${escapeHtml(rep.itemTitle)}</strong>
              <small style="color:var(--c-muted); font-size:11px;">
                by <strong>${escapeHtml(donorName)}</strong> · #${escapeHtml(rep.itemId)}
                ${itemHidden ? ' <span style="color:#b91c1c; font-weight:700;">(Hidden)</span>' : ""}
              </small>
              <button class="report-inspect-btn" type="button" data-action="inspect" data-item-id="${escapeHtml(rep.itemId)}">
                🔍 Inspect Item Card
              </button>
            </div>
          </div>
        </td>
        <td>
          <strong>${escapeHtml(rep.reporterName)}</strong><br/>
          <small style="color:var(--c-muted); font-size:11px;">${escapeHtml(rep.createdAt)}</small>
        </td>
        <td>
          ${getReasonBadge(rep.reason)}
        </td>
        <td style="max-width:260px; font-size:12px; line-height:1.4;">
          <p style="margin:0 0 4px; color:var(--c-text);">${escapeHtml(rep.details)}</p>
          ${rep.resolutionNote
                ? `<div style="background:#f8fafc; border-left:2px solid var(--c-green-700); padding:3px 8px; border-radius:2px; font-size:11px; color:var(--c-muted); margin-top:4px;">
                   <strong>Resolution:</strong> ${escapeHtml(rep.resolutionNote)}
                 </div>`
                : ""}
          ${rep.reviewedBy
                ? `<small style="color:var(--c-muted); display:block; font-size:10px; margin-top:2px;">
                   Reviewed by <strong>${escapeHtml(rep.reviewedBy)}</strong>${rep.reviewedAt ? ` · ${escapeHtml(rep.reviewedAt)}` : ""}
                 </small>`
                : ""}
        </td>
        <td>
          ${getStatusBadge(rep.status)}
          ${rep.resolutionAction ? `<small style="display:block; font-size:10.5px; color:var(--c-muted); margin-top:3px; font-weight:600;">${escapeHtml(rep.resolutionAction)}</small>` : ""}
        </td>
        <td style="text-align:right; white-space:nowrap;">
          <div style="display:inline-flex; flex-direction:column; align-items:flex-end; gap:6px;">
            ${rep.status === "Pending"
                ? `
              <div style="display:inline-flex; gap:4px;">
                <button class="btn--sm btn--primary" data-action="start-review" data-id="${rep.id}" title="Mark as being investigated" style="font-size:11px; padding:3px 8px; background:#e0e7ff; color:#3730a3; border:1px solid #c7d2fe;">Investigate</button>
                <button class="btn--sm btn--success" data-action="dismiss" data-id="${rep.id}" title="Mark report as invalid or safe" style="font-size:11px; padding:3px 8px;">Dismiss</button>
              </div>
              <div style="display:inline-flex; gap:4px;">
                <button class="btn--sm btn--danger" data-action="remove" data-id="${rep.id}" title="Hide listing from community feed" style="font-size:11px; padding:3px 8px;">Remove Listing</button>
                <button class="btn--sm btn--secondary" data-action="warn" data-id="${rep.id}" title="Issue guideline reminder" style="font-size:11px; padding:3px 8px;">Warn</button>
              </div>
            `
                : rep.status === "Under Review"
                    ? `
              <div style="display:inline-flex; gap:4px;">
                <button class="btn--sm btn--success" data-action="resolve-clean" data-id="${rep.id}" title="Mark resolved (listing remains active)" style="font-size:11px; padding:3px 8px;">Resolve (Safe)</button>
                <button class="btn--sm btn--secondary" data-action="dismiss" data-id="${rep.id}" style="font-size:11px; padding:3px 8px;">Dismiss</button>
              </div>
              <div style="display:inline-flex; gap:4px;">
                <button class="btn--sm btn--danger" data-action="remove" data-id="${rep.id}" style="font-size:11px; padding:3px 8px;">Remove Listing</button>
                <button class="btn--sm btn--secondary" data-action="warn" data-id="${rep.id}" style="font-size:11px; padding:3px 8px;">Warn</button>
              </div>
            `
                    : `
              <button class="btn--sm btn--outline" data-action="reopen" data-id="${rep.id}" style="font-size:11px; padding:3px 8px; color:var(--c-muted);">Reopen Review</button>
            `}
          </div>
        </td>
      `;
            // ── Bind row actions ──
            // Inspect Item card
            const handleInspect = () => {
                if (item) {
                    openItemModal(item, () => render());
                }
                else {
                    showToast(`Item #${rep.itemId} could not be loaded.`, { type: "warning" });
                }
            };
            tr.querySelector('[data-action="inspect"]')?.addEventListener("click", handleInspect);
            tr.querySelector('[data-action="inspect-img"]')?.addEventListener("click", handleInspect);
            // Start Review
            tr.querySelector('[data-action="start-review"]')?.addEventListener("click", () => {
                const res = updateReportStatus(rep.id, "Under Review", {
                    moderatorName: activeUser.name,
                    resolutionNote: `Moderator ${activeUser.name} started reviewing this report.`,
                });
                if (!res.success) {
                    showToast(res.error ?? "Failed to update report.", { type: "error" });
                    return;
                }
                showToast(`Report on "${rep.itemTitle}" marked Under Review.`, { type: "info" });
                render();
            });
            // Dismiss report
            tr.querySelector('[data-action="dismiss"]')?.addEventListener("click", () => {
                showConfirm(`Dismiss this report on "${rep.itemTitle}" as invalid or safe?`, () => {
                    const res = updateReportStatus(rep.id, "Dismissed", {
                        resolutionAction: "Dismissed",
                        resolutionNote: "Verified compliant with community standards; report dismissed.",
                        moderatorName: activeUser.name,
                    });
                    if (!res.success) {
                        showToast(res.error ?? "Failed to dismiss report.", { type: "error" });
                        return;
                    }
                    showToast(`Report on "${rep.itemTitle}" dismissed. Listing remains active.`, { type: "info" });
                    render();
                });
            });
            // Remove listing
            tr.querySelector('[data-action="remove"]')?.addEventListener("click", () => {
                showConfirm(`Remove listing "${rep.itemTitle}" from the community discover feed?`, () => {
                    const res = updateReportStatus(rep.id, "Resolved", {
                        resolutionAction: "Listing Removed",
                        resolutionNote: `Listing removed from feed due to: ${rep.reason}.`,
                        moderatorName: activeUser.name,
                    });
                    if (!res.success) {
                        showToast(res.error ?? "Failed to remove listing.", { type: "error" });
                        return;
                    }
                    if (item) {
                        setItemHidden(item.id, true);
                        addUserNotification(item.donorId, {
                            title: "Listing Removed by Moderator",
                            message: `Your listing "${rep.itemTitle}" has been removed following review (${rep.reason}).`,
                            tag: "Moderation",
                            type: "moderation",
                        });
                    }
                    showToast(`Listing "${rep.itemTitle}" removed and hidden from community search.`, {
                        type: "warning",
                    });
                    render();
                }, { confirmDanger: true });
            });
            // Warn provider
            tr.querySelector('[data-action="warn"]')?.addEventListener("click", () => {
                showConfirm(`Issue an official guideline reminder to ${donorName}?`, () => {
                    const res = updateReportStatus(rep.id, "Resolved", {
                        resolutionAction: "Warning Issued",
                        resolutionNote: `Warning sent to donor regarding: ${rep.reason}.`,
                        moderatorName: activeUser.name,
                    });
                    if (!res.success) {
                        showToast(res.error ?? "Failed to issue warning.", { type: "error" });
                        return;
                    }
                    if (item) {
                        addUserNotification(item.donorId, {
                            title: "Moderator Warning",
                            message: `A community moderator flagged your listing "${rep.itemTitle}" (${rep.reason}). Please ensure listings follow Villa-Reuse safety and accuracy standards.`,
                            tag: "Moderation",
                            type: "warning",
                        });
                    }
                    showToast(`Moderator warning issued to ${donorName} and recorded in audit log.`, {
                        type: "warning",
                    });
                    render();
                });
            });
            // Resolve Clean (Under Review -> Resolved without removal)
            tr.querySelector('[data-action="resolve-clean"]')?.addEventListener("click", () => {
                const res = updateReportStatus(rep.id, "Resolved", {
                    resolutionAction: "No Action Needed",
                    resolutionNote: "Listing inspected and verified compliant. No enforcement required.",
                    moderatorName: activeUser.name,
                });
                if (!res.success) {
                    showToast(res.error ?? "Failed to resolve report.", { type: "error" });
                    return;
                }
                showToast(`Report on "${rep.itemTitle}" marked Resolved (compliant).`, { type: "success" });
                render();
            });
            // Reopen review
            tr.querySelector('[data-action="reopen"]')?.addEventListener("click", () => {
                showConfirm(`Reopen report on "${rep.itemTitle}" for active review?`, () => {
                    const res = updateReportStatus(rep.id, "Under Review", {
                        resolutionNote: `Report reopened by moderator ${activeUser.name}.`,
                        moderatorName: activeUser.name,
                    });
                    if (!res.success) {
                        showToast(res.error ?? "Failed to reopen report.", { type: "error" });
                        return;
                    }
                    showToast(`Report on "${rep.itemTitle}" reopened under review.`, { type: "info" });
                    render();
                });
            });
            tbody.append(tr);
        });
    }
    // ── Tab Listeners ──
    const setupTab = (btn, tabKey) => {
        btn?.addEventListener("click", () => {
            currentTab = tabKey;
            [tabPending, tabAll, tabResolved, tabDismissed].forEach((b) => {
                if (!b)
                    return;
                const isActive = b === btn;
                b.classList.toggle("tab-btn--active", isActive);
                b.setAttribute("aria-selected", String(isActive));
            });
            render();
        });
    };
    setupTab(tabPending, "pending");
    setupTab(tabAll, "all");
    setupTab(tabResolved, "resolved");
    setupTab(tabDismissed, "dismissed");
    filterReasonSelect?.addEventListener("change", () => {
        currentReasonFilter = filterReasonSelect.value;
        render();
    });
    render();
}
bootstrap();
