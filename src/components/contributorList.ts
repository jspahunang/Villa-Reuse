import type { Contributor } from "../data/impactData.js";

export function createContributorRow(person: Contributor, index: number): HTMLElement {
  const li = document.createElement("li");
  li.className = `contributor${person.isSelf ? " contributor--self" : ""}`;
  li.innerHTML = `
    <span class="contributor__rank">${String(index + 1).padStart(2, "0")}</span>
    <span class="contributor__avatar">${person.initials}</span>
    <span>
      <span class="contributor__name">${person.name}</span>
      <p class="contributor__items">${person.itemsReused} item${person.itemsReused !== 1 ? "s" : ""} shared / completed</p>
    </span>
    <span class="contributor__figures">
      <span class="contributor__figure">${person.coins}<span>coins</span></span>
    </span>
  `;
  return li;
}
