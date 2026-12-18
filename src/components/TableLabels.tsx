"use client";

import { useEffect } from "react";

/** On phones tables turn into cards (see admin.css), and each cell shows its column name above it.
    This copies every column heading onto its cells as data-label, and keeps doing so as pages change. */
export function TableLabels() {
  useEffect(() => {
    const label = () => {
      for (const table of document.querySelectorAll<HTMLTableElement>("main table.t")) {
        const heads = [...table.querySelectorAll("thead th")].map((th) => (th.querySelector(".visually-hidden") ? "" : (th.textContent ?? "").trim()));
        for (const row of table.querySelectorAll("tbody tr")) {
          let col = 0;
          for (const cell of row.children) {
            if (!cell.hasAttribute("data-label") || cell.hasAttribute("data-auto")) {
              cell.setAttribute("data-label", heads[col] ?? "");
              cell.setAttribute("data-auto", "");
            }
            col += (cell as HTMLTableCellElement).colSpan || 1;
          }
        }
      }
    };
    label();
    const main = document.querySelector("main");
    if (!main) return;
    // Only new or changed rows trigger this; setting attributes doesn't, so it can't loop.
    const watch = new MutationObserver(label);
    watch.observe(main, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return null;
}
