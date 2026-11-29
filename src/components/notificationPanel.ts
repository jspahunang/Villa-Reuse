/**
 * Villa-Reuse Notification Dropdown Panel
 * Opens from the bell icon in the header; shows recent notifications with
 * read/unread state, quick-dismiss, mark-as-read, and "View All" CTA.
 */
import type { UserNotification } from "../types.js";
import {
  getActiveUser,
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  saveUserNotifications,
} from "../data/profileData.js";
import { openActivityModal } from "./activityModal.js";
import { syncNavigation } from "./navigation.js";

// ── Type → icon/style map ──────────────────────────────────────
type NotifType =
  | "request"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "completed"
  | "coins"
  | "warning"
  | "system"
  | "moderation"
  | "item"
  | "general";

interface TypeMeta { icon: string; cls: string; }
const TYPE_META: Record<NotifType, TypeMeta> = {
  request:    { icon: "📩", cls: "request"    },
  accepted:   { icon: "✅", cls: "accepted"   },
  rejected:   { icon: "❌", cls: "rejected"   },
  cancelled:  { icon: "🚫", cls: "cancelled"  },
  completed:  { icon: "🎉", cls: "completed"  },
  coins:      { icon: "🪙", cls: "coins"      },
  warning:    { icon: "⚠️", cls: "warning"    },
  system:     { icon: "🔔", cls: "system"     },
  moderation: { icon: "🛡️", cls: "moderation" },
  item:       { icon: "📦", cls: "item"       },
  general:    { icon: "💬", cls: "system"     },
};

/** Derive a NotifType from tag + title heuristics */
function inferType(n: UserNotification): NotifType {
  if (n.type) return n.type as NotifType;
  const tag = (n.tag || "").toLowerCase();
  const title = n.title.toLowerCase();
  if (tag === "moderation" || tag === "policy" || tag === "resolved") return "moderation";
  if (tag === "audit" || tag === "system") return "system";
  if (tag === "coins" || tag === "wallet") return "coins";
  if (title.includes("cancelled") || tag === "cancelled") return "cancelled";
  if (title.includes("completed") || title.includes("handoff")) return "completed";
  if (title.includes("accepted") || title.includes("approved")) return "accepted";
  if (title.includes("declined") || title.includes("rejected")) return "rejected";
  if (title.includes("warning") || title.includes("flagged")) return "warning";
  if (tag === "request" || tag === "requests" || tag === "claim") return "request";
  if (tag === "item") return "item";
  if (tag === "exchange") return "completed";
  return "general";
}

/** Format a relative time string from an ISO timestamp or date string */
function relativeTime(dateStr: string): string {
  // Try ISO parse first, then localized date string
  let ms = Date.parse(dateStr);
  if (isNaN(ms)) {
    // e.g. "Nov 24, 2026, 4:15 PM"
    ms = new Date(dateStr).getTime();
  }
  if (isNaN(ms)) return dateStr;

  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return dateStr;
}

function escapeHtml(str: string): string {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

// ── Panel state ────────────────────────────────────────────────
let panelEl: HTMLElement | null = null;
let backdropEl: HTMLElement | null = null;
let currentTab: "unread" | "all" = "unread";

export function closeNotifPanel(): void {
  panelEl?.remove();
  backdropEl?.remove();
  panelEl = null;
  backdropEl = null;
}

export function openNotifPanel(onUpdate?: () => void): void {
  // Toggle — if already open, close it
  if (panelEl) { closeNotifPanel(); return; }

  const user = getActiveUser();
  const notifs = getUserNotifications(user.id);
  const unread = notifs.filter((n) => !n.read);
  currentTab = unread.length > 0 ? "unread" : "all";

  // Backdrop (closes panel on outside click)
  backdropEl = document.createElement("div");
  backdropEl.className = "vr-notif-backdrop";
  backdropEl.addEventListener("click", closeNotifPanel);
  document.body.append(backdropEl);

  // Panel
  panelEl = document.createElement("div");
  panelEl.className = "vr-notif-panel";
  panelEl.setAttribute("role", "dialog");
  panelEl.setAttribute("aria-label", "Notifications");
  document.body.append(panelEl);

  renderPanel(user.id, onUpdate);
}

function renderPanel(userId: string, onUpdate?: () => void): void {
  if (!panelEl) return;
  const notifs = getUserNotifications(userId);
  const unread = notifs.filter((n) => !n.read);
  const displayList = currentTab === "unread" ? unread : notifs;

  panelEl.innerHTML = `
    <div class="vr-notif-panel__head">
      <h2 class="vr-notif-panel__title">
        Notifications
        ${unread.length > 0 ? `<span class="vr-notif-panel__count">${unread.length}</span>` : ""}
      </h2>
      <div class="vr-notif-panel__actions">
        ${unread.length > 0 ? `<button class="vr-notif-panel__mark-all" type="button" id="vr-mark-all">Mark all read</button>` : ""}
        <button class="vr-notif-panel__close-btn" type="button" aria-label="Close notifications" id="vr-panel-close">×</button>
      </div>
    </div>

    <div class="vr-notif-panel__tabs" role="tablist">
      <button class="vr-notif-panel__tab ${currentTab === "unread" ? "vr-notif-panel__tab--active" : ""}"
        type="button" role="tab" aria-selected="${currentTab === "unread"}" data-panel-tab="unread">
        Unread (${unread.length})
      </button>
      <button class="vr-notif-panel__tab ${currentTab === "all" ? "vr-notif-panel__tab--active" : ""}"
        type="button" role="tab" aria-selected="${currentTab === "all"}" data-panel-tab="all">
        All (${notifs.length})
      </button>
    </div>

    <div class="vr-notif-panel__list" id="vr-notif-list">
      ${displayList.length === 0
        ? buildEmptyState(currentTab)
        : displayList.slice(0, 20).map((n) => buildItemHtml(n)).join("")
      }
    </div>

    <div class="vr-notif-panel__footer">
      <button class="vr-notif-panel__view-all" type="button" id="vr-view-all">
        View full notification history ↗
      </button>
    </div>
  `;

  // ── Listeners ──
  panelEl.querySelector("#vr-panel-close")?.addEventListener("click", closeNotifPanel);

  panelEl.querySelector("#vr-mark-all")?.addEventListener("click", () => {
    markAllNotificationsRead(userId);
    renderPanel(userId, onUpdate);
    onUpdate?.();
    syncNavigation();
  });

  panelEl.querySelector("#vr-view-all")?.addEventListener("click", () => {
    closeNotifPanel();
    openActivityModal("notifications", () => {
      onUpdate?.();
      syncNavigation();
    });
  });

  // Tab switches
  panelEl.querySelectorAll<HTMLButtonElement>("[data-panel-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentTab = btn.dataset.panelTab as "unread" | "all";
      renderPanel(userId, onUpdate);
    });
  });

  // Per-item actions
  const list = panelEl.querySelector("#vr-notif-list");
  if (!list) return;

  list.querySelectorAll<HTMLButtonElement>("[data-dismiss]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.dismiss!;
      deleteNotification(userId, id);
      renderPanel(userId, onUpdate);
      onUpdate?.();
      syncNavigation();
    });
  });

  list.querySelectorAll<HTMLButtonElement>("[data-mark-read]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.markRead!;
      markNotificationRead(userId, id);
      renderPanel(userId, onUpdate);
      onUpdate?.();
      syncNavigation();
    });
  });

  // Click on item body → mark read
  list.querySelectorAll<HTMLElement>(".vr-notif-item__body").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.closest<HTMLElement>("[data-notif-id]")?.dataset.notifId;
      if (!id) return;
      const notifList = getUserNotifications(userId);
      const target = notifList.find((n) => n.id === id);
      if (target && !target.read) {
        markNotificationRead(userId, id);
        renderPanel(userId, onUpdate);
        onUpdate?.();
        syncNavigation();
      }
    });
  });
}

function buildEmptyState(tab: "unread" | "all"): string {
  return `
    <div class="vr-notif-panel__empty">
      <span class="vr-notif-panel__empty-icon">🔔</span>
      <p class="vr-notif-panel__empty-title">
        ${tab === "unread" ? "All caught up!" : "No notifications yet"}
      </p>
      <p class="vr-notif-panel__empty-text">
        ${tab === "unread"
          ? "You have no unread notifications. Switch to 'All' to view history."
          : "Notifications about requests, transactions, and community updates will appear here."}
      </p>
    </div>
  `;
}

function buildItemHtml(n: UserNotification): string {
  const t = inferType(n);
  const meta = TYPE_META[t];
  const time = relativeTime(n.timestamp ?? n.date);

  return `
    <div class="vr-notif-item ${!n.read ? "vr-notif-item--unread" : ""}" data-notif-id="${n.id}">
      <div class="vr-notif-item__icon-wrap vr-notif-item__icon-wrap--${meta.cls}">
        ${meta.icon}
      </div>
      <div class="vr-notif-item__body">
        <p class="vr-notif-item__title">
          ${!n.read ? `<span class="vr-notif-item__dot" title="Unread"></span>` : ""}
          ${escapeHtml(n.title)}
        </p>
        <p class="vr-notif-item__msg">${escapeHtml(n.message)}</p>
        <div class="vr-notif-item__meta">
          <span class="vr-notif-item__time">${escapeHtml(time)}</span>
          ${n.tag ? `<span class="vr-notif-item__tag">${escapeHtml(n.tag)}</span>` : ""}
        </div>
      </div>
      <div class="vr-notif-item__actions">
        <button class="vr-notif-item__dismiss" type="button" data-dismiss="${n.id}" aria-label="Dismiss">×</button>
        ${!n.read ? `<button class="vr-notif-item__read-btn" type="button" data-mark-read="${n.id}">Read</button>` : ""}
      </div>
    </div>
  `;
}

/**
 * Delete all notifications for a user (clear all).
 * Exported for use by other modules.
 */
export function clearAllNotifications(userId: string): void {
  saveUserNotifications(userId, []);
}
