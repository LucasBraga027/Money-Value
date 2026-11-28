import { flag, S, t } from "./i18n";
import { escapeHtml } from "./tooltip";
import type { Country } from "./types";

/** Accessible combobox to search and pick a country. */
export function countryPicker(
  countries: Country[],
  exclude: Set<string>,
  disabled: boolean,
  onPick: (iso3: string) => void,
): HTMLElement {
  const lang = document.documentElement.lang.startsWith("pt") ? "pt" : "en";
  const root = document.createElement("div");
  root.className = "combo";
  const listId = `combo-${Math.random().toString(36).slice(2, 8)}`;
  root.innerHTML = `
    <input type="search" role="combobox" aria-expanded="false" aria-controls="${listId}" aria-autocomplete="list"
      placeholder="${disabled ? escapeHtml(t("limitReached", { n: 6 })) : escapeHtml(t("searchCountry"))}"
      aria-label="${escapeHtml(t("addCountry"))}" ${disabled ? "disabled" : ""} />
    <ul id="${listId}" role="listbox" hidden></ul>`;
  const input = root.querySelector("input")!;
  const list = root.querySelector("ul")!;
  let matches: Country[] = [];
  let active = 0;

  const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

  function render(): void {
    const term = normalize(input.value.trim());
    matches = countries
      .filter((c) => !exclude.has(c.iso3))
      .filter((c) => !term || normalize(c.name.pt).includes(term) || normalize(c.name.en).includes(term) || c.iso3.toLowerCase() === term)
      .sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang))
      .slice(0, 60);
    active = Math.min(active, Math.max(0, matches.length - 1));
    list.innerHTML = matches
      .map((c, i) => `<li role="option" id="${listId}-${i}" data-iso="${c.iso3}" aria-selected="${i === active}">
        <span>${flag(c.iso2)} ${escapeHtml(c.name[lang])}</span>${c.low_confidence ? `<small>${escapeHtml(S().lowConfShort)}</small>` : ""}</li>`)
      .join("");
    const open = document.activeElement === input && matches.length > 0;
    list.hidden = !open;
    input.setAttribute("aria-expanded", String(open));
    if (open) input.setAttribute("aria-activedescendant", `${listId}-${active}`);
  }

  function pick(iso3: string | undefined): void {
    if (!iso3) return;
    input.value = "";
    list.hidden = true;
    onPick(iso3);
  }

  input.addEventListener("input", () => { active = 0; render(); });
  input.addEventListener("focus", render);
  input.addEventListener("blur", () => setTimeout(() => { list.hidden = true; input.setAttribute("aria-expanded", "false"); }, 150));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { active = Math.min(active + 1, matches.length - 1); render(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { active = Math.max(active - 1, 0); render(); e.preventDefault(); }
    else if (e.key === "Enter") { pick(matches[active]?.iso3); e.preventDefault(); }
    else if (e.key === "Escape") { list.hidden = true; }
  });
  list.addEventListener("mousedown", (e) => {
    const li = (e.target as HTMLElement).closest("li");
    if (li) { e.preventDefault(); pick(li.dataset.iso); }
  });
  return root;
}
