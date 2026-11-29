import { createRequest, submitReport, deleteItem, hasUserRequestedItem, hasUserReportedItem } from "../data/systemStore.js";
import { getActiveUser, addUserNotification } from "../data/profileData.js";
import { openEditPhotoModal } from "./editPhotoModal.js";
import { openEditItemModal } from "./editItemModal.js";
import { showToast, showConfirm } from "./toast.js";
function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
}
export function openItemModal(item, onUpdate) {
    const activeUser = getActiveUser();
    const isDonor = activeUser.name === item.donorName;
    const isExchange = item.listingType === "Exchange";
    const hasActiveRequest = hasUserRequestedItem(activeUser.id, item.id);
    let modalOverlay = document.getElementById("item-modal-overlay");
    if (!modalOverlay) {
        modalOverlay = document.createElement("div");
        modalOverlay.id = "item-modal-overlay";
        modalOverlay.className = "modal-overlay";
        modalOverlay.style.zIndex = "150";
        document.body.append(modalOverlay);
    }
    else {
        modalOverlay.style.zIndex = "150";
    }
    modalOverlay.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-item-title">
      <button class="modal-close" type="button" aria-label="Close dialog">&times;</button>
      
      <div class="modal-body">
        <div class="modal-media">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" />
          <div class="modal-badges">
            <span class="card__status badge--status-${(item.status || "available").toLowerCase()}">${escapeHtml(item.status)}</span>
            <span class="card__type-pill ${isExchange ? "badge--exchange" : "badge--donation"}">${isExchange ? "Exchange Item" : "Free Donation"}</span>
          </div>
        </div>

        <div class="modal-info">
          <div class="modal-header">
            <span class="card__tag">${escapeHtml(item.category)}</span>
            <span class="modal-condition">Condition: <strong>${escapeHtml(item.condition)}</strong></span>
            <span class="modal-distance">${item.distanceKm} km away</span>
          </div>

          <h2 class="modal-title" id="modal-item-title">${escapeHtml(item.title)}</h2>
          <p class="modal-donor">Shared by <strong>${escapeHtml(item.donorName)}</strong> · <small>${escapeHtml(item.postedAgo)}</small></p>

          <p class="modal-description">${escapeHtml(item.description || item.details || "No extra description provided.")}</p>

          ${isExchange && item.exchangeFor
        ? `
            <div class="exchange-box">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 16V4m0 0L3 8m4-4 4 4m6 4v12m0 0 4-4m-4 4-4-4"/></svg>
              <div>
                <strong>Donor's Exchange Wishlist:</strong>
                <p>${escapeHtml(item.exchangeFor)}</p>
              </div>
            </div>
          `
        : ""}

          <div class="modal-coin-row">
            <span class="modal-coin-value">ReUse Coin Value: <strong>${item.coins} Coins</strong></span>
            <small style="color:var(--c-muted);">No payment needed. Free community transfer.</small>
          </div>

          <!-- Request Section -->
          ${isDonor
        ? `
            <div class="modal-notice">
              <p>You posted this item as <strong>${escapeHtml(item.donorName)}</strong>. Manage incoming claims in <a href="requests.html">Request Management</a>.</p>
            </div>
            <div style="display:flex; gap:8px; margin-bottom:20px; flex-wrap:wrap;">
              <button class="btn btn--solid btn--sm" id="item-modal-edit-details-btn" type="button" style="display:inline-flex; align-items:center; gap:6px;">✏️ Edit Details</button>
              <button class="btn btn--outline btn--sm" id="item-modal-edit-photo-btn" type="button" style="display:inline-flex; align-items:center; gap:6px;">📷 Change Picture</button>
              <button class="btn btn--danger-outline btn--sm" id="item-modal-delete-btn" type="button" style="display:inline-flex; align-items:center; gap:6px;">🗑️ Delete Listing</button>
            </div>
          `
        : hasActiveRequest
            ? `
            <div class="modal-notice modal-notice--info" style="border-left: 3px solid #0284c7; background: #f0f9ff; padding: 12px; border-radius: var(--radius-sm); margin-bottom: 16px;">
              <p style="margin: 0; color: #0369a1; font-size: 13px;">
                <strong>Request Already Active:</strong> You have an active request submitted for this item. Track its progress in <a href="requests.html" style="font-weight: 700; color: #0284c7; text-decoration: underline;">Request Management</a>.
              </p>
            </div>
          `
            : item.status !== "Available" && item.status !== "Requested"
                ? `
            <div class="modal-notice modal-notice--warning">
              <p>This item is currently <strong>${escapeHtml(item.status)}</strong> and not accepting new requests.</p>
            </div>
          `
                : `
            <form class="request-form" id="item-request-form">
              <h3 class="form-heading">Request this item</h3>
              
              ${isExchange
                    ? `
                <div class="field">
                  <label class="field__label" for="exchange-offer">What will you offer in exchange? <span class="req">*</span></label>
                  <input class="field__input" id="exchange-offer" required placeholder="e.g. Desk lamp, set of art pens, etc." />
                </div>
              `
                    : ""}

              <div class="field">
                <label class="field__label" for="request-note">Message to Donor / Provider</label>
                <textarea class="field__input field__textarea" id="request-note" rows="2" placeholder="Hi! I'd love to give this item a new home..."></textarea>
              </div>

              <div class="field">
                <label class="field__label" for="request-pickup">Preferred Pickup / Meetup Window <span class="req">*</span></label>
                <input class="field__input" id="request-pickup" required placeholder="e.g. Tomorrow afternoon, weekend morning" value="This weekend at community center" />
              </div>

              <button class="btn btn--solid modal-submit-btn" type="submit">
                ${isExchange ? "Submit Exchange Proposal" : "Send Donation Request"}
              </button>
            </form>
          `}

          <!-- Report Listing Section -->
          <details class="report-details">
            <summary class="report-summary">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              Report listing to Community Moderator
            </summary>
            
            <form class="report-form" id="report-form">
              <div class="field">
                <label class="field__label" for="report-reason">Reason for report</label>
                <select class="field__input field__select" id="report-reason">
                  <option value="Misleading description">Misleading description</option>
                  <option value="Inappropriate content">Inappropriate content</option>
                  <option value="Damaged or unsafe item">Damaged or unsafe item</option>
                  <option value="Duplicate / spam">Duplicate / spam</option>
                </select>
              </div>

              <div class="field">
                <label class="field__label" for="report-details">Details</label>
                <textarea class="field__input" id="report-details" rows="2" placeholder="Explain the issue to help our moderators review..."></textarea>
              </div>

              <button class="btn btn--ghost" type="submit" style="font-size:12px; padding:8px 14px;">
                Submit Flag to Moderator
              </button>
            </form>
          </details>
        </div>
      </div>
    </div>
  `;
    modalOverlay.classList.add("modal-overlay--open");
    document.body.style.overflow = "hidden";
    function closeModal() {
        modalOverlay?.classList.remove("modal-overlay--open");
        document.body.style.overflow = "";
        document.removeEventListener("keydown", handleItemModalEsc);
    }
    function handleItemModalEsc(e) {
        if (e.key === "Escape") {
            // If edit photo modal is open on top, let it close first
            const editPhotoModal = document.getElementById("edit-photo-modal-overlay");
            if (editPhotoModal && editPhotoModal.classList.contains("modal-overlay--open")) {
                return;
            }
            e.stopPropagation();
            closeModal();
        }
    }
    document.addEventListener("keydown", handleItemModalEsc);
    modalOverlay.querySelector(".modal-close")?.addEventListener("click", closeModal);
    modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay)
            closeModal();
    });
    // Edit details button for donor
    const editDetailsBtn = modalOverlay.querySelector("#item-modal-edit-details-btn");
    if (editDetailsBtn) {
        editDetailsBtn.addEventListener("click", () => {
            closeModal();
            openEditItemModal(item, (updated) => {
                if (onUpdate)
                    onUpdate();
                openItemModal(updated, onUpdate);
            }, () => {
                if (onUpdate)
                    onUpdate();
            });
        });
    }
    // Delete listing button for donor
    const deleteListingBtn = modalOverlay.querySelector("#item-modal-delete-btn");
    if (deleteListingBtn) {
        deleteListingBtn.addEventListener("click", () => {
            showConfirm(`Permanently delete "${item.title}"? This cannot be undone.`, () => {
                deleteItem(item.id, activeUser.name);
                addUserNotification(activeUser.id, {
                    title: "Listing Removed",
                    message: `Your listing "${item.title}" has been deleted.`,
                    tag: "Item",
                });
                closeModal();
                if (onUpdate)
                    onUpdate();
            }, { confirmDanger: true });
        });
    }
    // Edit photo button for donor
    const editPhotoBtn = modalOverlay.querySelector("#item-modal-edit-photo-btn");
    if (editPhotoBtn) {
        editPhotoBtn.addEventListener("click", () => {
            openEditPhotoModal(item, (newUrl) => {
                item.image = newUrl;
                const imgEl = modalOverlay?.querySelector(".modal-media img");
                if (imgEl)
                    imgEl.src = newUrl;
                if (onUpdate)
                    onUpdate();
            });
        });
    }
    // Handle Request Submission
    const requestForm = modalOverlay.querySelector("#item-request-form");
    if (requestForm) {
        requestForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const offerInput = modalOverlay?.querySelector("#exchange-offer");
            const noteInput = modalOverlay?.querySelector("#request-note");
            const pickupInput = modalOverlay?.querySelector("#request-pickup");
            if (isExchange && offerInput && !offerInput.value.trim()) {
                showToast("Please describe what item you offer in exchange.", { type: "warning" });
                offerInput.focus();
                return;
            }
            const newReq = {
                id: `req_${Date.now()}`,
                itemId: item.id,
                itemTitle: item.title,
                requesterId: activeUser.id || "usr_member",
                requesterName: activeUser.name,
                donorId: item.donorId,
                donorName: item.donorName,
                type: isExchange ? "Exchange Proposal" : "Donation Request",
                exchangeOffer: offerInput?.value.trim() || undefined,
                note: noteInput?.value.trim() || "Interested in this item.",
                pickupTime: pickupInput?.value.trim() || "To be arranged",
                status: "Pending",
                createdAt: "Just now",
            };
            const result = createRequest(newReq);
            if (!result.success) {
                showToast(result.error ?? "Unable to submit request.", { type: "error" });
                return;
            }
            // Notify the item donor
            addUserNotification(item.donorId, {
                title: `Incoming ${newReq.type}`,
                message: `${activeUser.name} submitted a ${newReq.type.toLowerCase()} for "${item.title}". Check your Requests.`,
                tag: "Requests",
            });
            // Notify the requester
            addUserNotification(activeUser.id, {
                title: `${newReq.type} Sent`,
                message: `Your ${newReq.type.toLowerCase()} for "${item.title}" was submitted to ${item.donorName}.`,
                tag: "Claim",
            });
            showToast(`Request sent to ${item.donorName}! Track it in Request Management.`, { type: "success" });
            closeModal();
            if (onUpdate)
                onUpdate();
        });
    }
    // Handle Report Submission
    const reportForm = modalOverlay.querySelector("#report-form");
    if (reportForm) {
        reportForm.addEventListener("submit", (e) => {
            e.preventDefault();
            if (isDonor) {
                showToast("You cannot report your own listing.", { type: "warning" });
                return;
            }
            if (hasUserReportedItem(activeUser.id, item.id)) {
                showToast("You already have an active report under review for this item.", { type: "info" });
                return;
            }
            const reasonSelect = modalOverlay?.querySelector("#report-reason");
            const detailsInput = modalOverlay?.querySelector("#report-details");
            const newReport = {
                id: `rep_${Date.now()}`,
                itemId: item.id,
                itemTitle: item.title,
                reporterId: activeUser.id,
                reporterName: activeUser.name,
                reason: reasonSelect?.value || "Misleading description",
                details: detailsInput?.value.trim() || "Reported for community review.",
                status: "Pending",
                createdAt: "Just now",
            };
            const res = submitReport(newReport);
            if (!res.success) {
                showToast(res.error ?? "Unable to submit report.", { type: "error" });
                return;
            }
            // Notify community moderators of new report
            addUserNotification("usr_moderator", {
                title: "New Listing Flagged",
                message: `Listing "${item.title}" was flagged for "${newReport.reason}" by ${activeUser.name}.`,
                tag: "Moderation",
                type: "moderation",
            });
            showToast(`Thank you! Report submitted. Our community moderators will review "${item.title}".`, { type: "info" });
            closeModal();
        });
    }
}
