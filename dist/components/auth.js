import { logoutUser } from "../data/profileData.js";
import { showConfirm } from "./toast.js";
export function mountLogout() {
    const handleLogout = () => {
        showConfirm("Are you sure you want to log out of Villa-Reuse?", () => {
            logoutUser();
            window.location.href = "login.html";
        }, { confirmLabel: "Log Out", confirmDanger: true });
    };
    document.querySelectorAll('[data-logout]').forEach((button) => {
        button.addEventListener("click", handleLogout);
    });
}
