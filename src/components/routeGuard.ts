/**
 * routeGuard.ts — Frontend Route Protection for Villa-Reuse
 *
 * ⚠️ SECURITY NOTICE (Local Demo Only):
 * These access restrictions are purely frontend/client-side checks using
 * localStorage. They are designed for the local development demonstration
 * and are NOT production-grade security. In a real deployment, role
 * enforcement MUST be implemented server-side with authenticated sessions.
 */

import { getActiveUser, STORAGE_KEY } from "../data/profileData.js";
import type { UserRole } from "../data/profileData.js";

export type PageAccess =
  | "public"            // No login required (login.html, signup.html)
  | "authenticated"     // Any logged-in user
  | "moderator"         // Community Moderator only
  | "admin"             // System Administrator only
  | "moderator-or-admin"; // Either Moderator or Admin

/**
 * Returns true if a session (active user in localStorage) is present.
 */
export function isLoggedIn(): boolean {
  try {
    return !!localStorage.getItem(STORAGE_KEY);
  } catch {
    return false;
  }
}

/**
 * Checks whether a role satisfies a given access requirement.
 */
export function isAccessAllowed(role: string | null | undefined, access: PageAccess): boolean {
  if (access === "public") return true;
  if (!role) return false;
  switch (access) {
    case "moderator":
      return role === "Community Moderator";
    case "admin":
      return role === "System Administrator";
    case "moderator-or-admin":
      return role === "Community Moderator" || role === "System Administrator";
    case "authenticated":
      return true;
    default:
      return true;
  }
}

/**
 * Enforces page access based on required role.
 * - If not logged in → redirects to login.html
 * - If role is insufficient → renders an access-denied panel in the main container
 *
 * Returns the active user Profile, or null if redirect was triggered.
 */
export function requireAccess(access: PageAccess): ReturnType<typeof getActiveUser> | null {
  if (access === "public") return null;

  if (!isLoggedIn()) {
    window.location.href = "login.html";
    return null;
  }

  const user = getActiveUser();

  if (access === "authenticated") return user;

  const role = user.role as UserRole;
  const allowed = isAccessAllowed(role, access);

  if (!allowed) {
    renderAccessDenied(user.name, user.role, access);
    return null;
  }

  return user;
}

function renderAccessDenied(name: string, role: string, required: PageAccess): void {
  const container =
    document.querySelector<HTMLElement>(".content.page-shell-wide") ||
    document.querySelector<HTMLElement>(".content") ||
    document.body;

  if (!container) return;

  const requiredLabel = (() => {
    switch (required) {
      case "moderator": return "Community Moderator";
      case "admin": return "System Administrator";
      case "moderator-or-admin": return "Community Moderator or System Administrator";
      default: return "Authorized User";
    }
  })();

  const loginHref = "login.html?switch=1";

  container.innerHTML = `
    <div class="access-denied-wrapper">
      <div class="access-denied-card">
        <div class="access-denied-card__icon">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>
        <span class="access-denied-card__badge">Access Restricted</span>
        <h1 class="access-denied-card__title">Restricted Area</h1>
        <p class="access-denied-card__text">
          This page requires <strong>${escapeHtml(requiredLabel)}</strong> privileges.
          Your current account does not have permission to access this section.
        </p>
        <div class="access-denied-card__current">
          <span>Signed in as: <strong>${escapeHtml(name)}</strong> (${escapeHtml(role)})</span>
        </div>
        <div class="access-denied-card__actions">
          <a class="btn btn--solid" href="${loginHref}">Switch Account</a>
          <a class="btn btn--ghost" href="index.html">Return to Home</a>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}
