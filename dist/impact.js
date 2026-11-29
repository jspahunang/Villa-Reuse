import { getDynamicStatCards, getDynamicContributors, getDynamicChainStats, getPeriodLabel, CHAIN_ID } from "./data/impactData.js";
import { createStatCard } from "./components/statCard.js";
import { createContributorRow } from "./components/contributorList.js";
import { createQrPattern, renderChainStats } from "./components/chainStats.js";
import { syncNavigation } from "./components/navigation.js";
import { mountLogout } from "./components/auth.js";
import { requireAccess } from "./components/routeGuard.js";
function requireElement(id) {
    const el = document.getElementById(id);
    if (!el)
        throw new Error(`Missing element #${id}`);
    return el;
}
function bootstrap() {
    if (!requireAccess("authenticated"))
        return;
    const activeUser = syncNavigation();
    mountLogout();
    const statRow = requireElement("stat-row");
    const list = requireElement("contributor-list");
    const qr = requireElement("qr-code");
    const chainStats = requireElement("chain-stats");
    const periodBadge = document.querySelector(".period-badge");
    // Use dynamic data calculated from real application records
    statRow.append(...getDynamicStatCards().map(createStatCard));
    list.append(...getDynamicContributors(activeUser).map(createContributorRow));
    renderChainStats(chainStats, getDynamicChainStats());
    qr.style.backgroundImage = createQrPattern(CHAIN_ID);
    if (periodBadge)
        periodBadge.textContent = getPeriodLabel();
}
bootstrap();
