/**
 * Villa-Reuse Toast / Confirm System
 * Replaces browser alert() and confirm() with styled, non-blocking notifications.
 */

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastOptions {
  /** Display duration in ms. 0 = persistent until manually dismissed. Default: 4500 */
  duration?: number;
  type?: ToastType;
  /** Emoji/icon override */
  icon?: string;
}

let _container: HTMLElement | null = null;

function getContainer(): HTMLElement {
  if (!_container || !document.body.contains(_container)) {
    _container = document.createElement("div");
    _container.id = "vr-toast-container";
    _container.setAttribute("aria-live", "polite");
    _container.setAttribute("aria-atomic", "false");
    _container.setAttribute("role", "region");
    _container.setAttribute("aria-label", "Notifications");
    document.body.append(_container);
  }
  return _container;
}

const ICON_MAP: Record<ToastType, string> = {
  success: "✅",
  error: "❌",
  info: "💬",
  warning: "⚠️",
};

function createToastEl(type: ToastType, icon: string, messageHtml: string): HTMLElement {
  const toast = document.createElement("div");
  toast.className = `vr-toast vr-toast--${type}`;
  toast.setAttribute("role", "alert");
  toast.innerHTML = `
    <span class="vr-toast__icon" aria-hidden="true">${icon}</span>
    <span class="vr-toast__msg">${messageHtml}</span>
    <button class="vr-toast__close" type="button" aria-label="Dismiss notification">×</button>
  `;
  return toast;
}

function dismissToast(toast: HTMLElement): void {
  if (toast.classList.contains("vr-toast--out")) return;
  toast.classList.add("vr-toast--out");
  toast.addEventListener("animationend", () => toast.remove(), { once: true });
  // Fallback removal if animation doesn't fire
  setTimeout(() => toast.remove(), 400);
}

/**
 * Show a brief toast message. Replaces browser alert().
 */
export function showToast(message: string, options: ToastOptions = {}): void {
  const { duration = 4500, type = "info", icon } = options;
  const container = getContainer();

  const toast = createToastEl(type, icon ?? ICON_MAP[type], escapeHtml(message));
  toast.querySelector(".vr-toast__close")?.addEventListener("click", () => dismissToast(toast));

  container.append(toast);
  // Trigger enter animation on next frame
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("vr-toast--in")));

  if (duration > 0) {
    setTimeout(() => dismissToast(toast), duration);
  }
}

/**
 * Show an inline confirm dialog as a toast. Replaces browser confirm().
 * @param message  Question to ask the user.
 * @param onConfirm  Callback when user clicks "Confirm".
 * @param onCancel   Optional callback when user clicks "Cancel".
 * @param confirmLabel  Label for confirm button (default "Confirm").
 * @param confirmDanger  Style confirm button as danger (red). Default false.
 */
export function showConfirm(
  message: string,
  onConfirm: () => void,
  options: {
    onCancel?: () => void;
    confirmLabel?: string;
    confirmDanger?: boolean;
  } = {}
): void {
  const { onCancel, confirmLabel = "Confirm", confirmDanger = false } = options;
  const container = getContainer();

  const toast = document.createElement("div");
  toast.className = "vr-toast vr-toast--confirm";
  toast.setAttribute("role", "alertdialog");
  toast.setAttribute("aria-modal", "false");
  toast.innerHTML = `
    <span class="vr-toast__icon" aria-hidden="true">❓</span>
    <div class="vr-toast__confirm-body">
      <p class="vr-toast__msg">${escapeHtml(message)}</p>
      <div class="vr-toast__confirm-actions">
        <button class="vr-toast__btn ${confirmDanger ? "vr-toast__btn--danger" : "vr-toast__btn--ok"}" type="button">
          ${escapeHtml(confirmLabel)}
        </button>
        <button class="vr-toast__btn vr-toast__btn--cancel" type="button">Cancel</button>
      </div>
    </div>
  `;

  const dismiss = () => dismissToast(toast);

  toast.querySelector(".vr-toast__btn--ok, .vr-toast__btn--danger")?.addEventListener("click", () => {
    dismiss();
    onConfirm();
  });
  toast.querySelector(".vr-toast__btn--cancel")?.addEventListener("click", () => {
    dismiss();
    onCancel?.();
  });

  container.append(toast);
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("vr-toast--in")));
}

function escapeHtml(str: string): string {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}
