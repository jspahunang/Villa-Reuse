import { DEMO_USERS, setActiveUser, addUserTransaction, addUserNotification, saveRegisteredUser, getRegisteredUsers, } from "./data/profileData.js";
import { addUser } from "./data/systemStore.js";
import { syncNavigation } from "./components/navigation.js";
import { isLoggedIn } from "./components/routeGuard.js";
const DEMO_EMAILS = new Set([
    "member@villareuse.org",
    "donor@villareuse.org",
    "moderator@villareuse.org",
    "admin@villareuse.org",
]);
const ROLE_REDIRECT = {
    member: "index.html",
    donor: "requests.html",
    moderator: "moderation.html",
    admin: "admin.html",
};
function computeInitials(name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0])
        return "U";
    if (parts.length === 1)
        return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
function bootstrap() {
    syncNavigation();
    // If already logged in, redirect to home
    if (isLoggedIn()) {
        // Don't redirect from signup — user may want to create another account
        // But show a notice instead
    }
    // 1-Click Demo Login
    const demoButtons = document.querySelectorAll("[data-demo-role]");
    demoButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const roleKey = btn.dataset.demoRole;
            if (!roleKey)
                return;
            const account = DEMO_USERS[roleKey];
            if (!account)
                return;
            btn.disabled = true;
            btn.textContent = `Signing in as ${account.name}...`;
            setActiveUser(account);
            const target = ROLE_REDIRECT[roleKey] || "index.html";
            window.location.href = target;
        });
    });
    // Custom User Registration
    const form = document.getElementById("signup-form");
    const alertBox = document.getElementById("signup-alert");
    function showAlert(message, isError = false) {
        if (!alertBox)
            return;
        alertBox.textContent = message;
        alertBox.className = `signup-alert ${isError ? "signup-alert--error" : "signup-alert--success"}`;
        alertBox.style.display = "block";
        alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function hideAlert() {
        if (alertBox)
            alertBox.style.display = "none";
    }
    if (form) {
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            hideAlert();
            const nameInput = document.getElementById("signup-name");
            const emailInput = document.getElementById("signup-email");
            const passwordInput = document.getElementById("signup-password");
            const confirmPasswordInput = document.getElementById("signup-confirm-password");
            const neighborhoodSelect = document.getElementById("signup-neighborhood");
            const roleSelect = document.getElementById("signup-role");
            const submitBtn = document.getElementById("signup-submit-btn");
            const name = nameInput?.value.trim() || "";
            const email = emailInput?.value.trim().toLowerCase() || "";
            const password = passwordInput?.value.trim() || "";
            const confirmPassword = confirmPasswordInput?.value.trim() || "";
            const neighborhood = neighborhoodSelect?.value || "Downtown Villa";
            const role = roleSelect?.value || "Community Member";
            // --- Validation ---
            if (!name || name.length < 2) {
                showAlert("Please enter your full name (at least 2 characters).", true);
                nameInput?.focus();
                return;
            }
            if (name.length > 60) {
                showAlert("Name is too long. Please use a shorter name.", true);
                nameInput?.focus();
                return;
            }
            if (!email || !isValidEmail(email)) {
                showAlert("Please enter a valid email address (e.g. yourname@example.com).", true);
                emailInput?.focus();
                return;
            }
            // Block demo email addresses
            if (DEMO_EMAILS.has(email)) {
                showAlert("This email is reserved for a demo account. Use a different email or sign in directly below.", true);
                emailInput?.focus();
                return;
            }
            // Check for duplicate email in registered users
            const existingUsers = getRegisteredUsers();
            const duplicate = existingUsers.find((u) => u.profile.email.toLowerCase() === email);
            if (duplicate) {
                showAlert(`An account with this email already exists (${duplicate.profile.name}). Please sign in instead.`, true);
                emailInput?.focus();
                return;
            }
            if (!password || password.length < 6) {
                showAlert("Please choose a password with at least 6 characters.", true);
                passwordInput?.focus();
                return;
            }
            if (password.length > 72) {
                showAlert("Password is too long. Please use a shorter password.", true);
                passwordInput?.focus();
                return;
            }
            if (confirmPasswordInput && confirmPassword !== password) {
                showAlert("Passwords do not match. Please re-enter your password.", true);
                confirmPasswordInput?.focus();
                return;
            }
            if (!neighborhood) {
                showAlert("Please select your neighborhood or district.", true);
                neighborhoodSelect?.focus();
                return;
            }
            const newUserId = `usr_${Date.now()}`;
            const initials = computeInitials(name);
            const newProfile = {
                id: newUserId,
                name,
                email,
                initials,
                neighborhood,
                memberSince: new Date().getFullYear(),
                coins: 100, // Welcome gift
                itemsShared: 0,
                wasteSavedKg: 0,
                role,
                roleScope: role === "Item Donor / Provider"
                    ? "Provide items for donation or exchange and update item availability."
                    : "Post items, browse listings, request exchanges/donations, and manage your posts.",
            };
            // Add a welcome transaction to localStorage
            const now = new Date();
            const dateStr = `${now.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}`;
            const welcomeTx = {
                id: `tx_${Date.now()}`,
                userId: newUserId,
                type: "earned",
                amount: 100,
                title: "Welcome grant: joined Villa-Reuse community",
                category: "Welcome Grant",
                date: dateStr,
            };
            addUserTransaction(newUserId, welcomeTx);
            // Add a welcome notification
            addUserNotification(newUserId, {
                title: "Welcome to Villa-Reuse!",
                message: "Your account is active with 100 free ReUse Coins. Start browsing or post an item today!",
                tag: "Welcome",
            });
            // Add user to system store so they appear in Admin User Management
            addUser({
                id: newUserId,
                name,
                email,
                role,
                neighborhood,
                status: "Active",
                itemsCount: 0,
                joinedYear: new Date().getFullYear(),
            });
            // Save to registered users registry for subsequent logins
            saveRegisteredUser(newProfile, password);
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "Setting up account...";
            }
            setActiveUser(newProfile);
            showAlert(`Welcome, ${name}! Your account has been created with 100 free ReUse Coins. Redirecting...`);
            window.setTimeout(() => {
                window.location.href = "index.html";
            }, 700);
        });
    }
}
bootstrap();
