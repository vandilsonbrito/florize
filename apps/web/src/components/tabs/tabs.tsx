'use client';

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { getNeighborIndex } from './get-neighbor-index';
import styles from './tabs.module.css';

export interface TabsProps {
  /** What the tabs are about, for screen readers. */
  label: string;
  /** The first one starts open. What someone types in a tab is lost when they leave it. */
  tabs: { id: string; label: string; content: ReactNode }[];
}

/** Parts of the same screen. Not for the steps of a purchase. */
export function Tabs({ label, tabs }: TabsProps) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState(0);
  const openTab = tabs[openIndex];
  const panelId = `${baseId}-panel`;
  const getTabId = (id: string) => `${baseId}-${id}`;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const neighbor = getNeighborIndex(openIndex, tabs.length, event.key);
    if (neighbor === null) return;
    setOpenIndex(neighbor);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[neighbor]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className={styles.list} onKeyDown={handleKeyDown}>
        {tabs.map((tab, index) => {
          const isOpen = index === openIndex;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={getTabId(tab.id)}
              aria-selected={isOpen}
              aria-controls={isOpen ? panelId : undefined}
              tabIndex={isOpen ? 0 : -1}
              className={styles.tab}
              onClick={() => setOpenIndex(index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {openTab && (
        // The key makes each tab start with its own state.
        <div
          key={openTab.id}
          role="tabpanel"
          id={panelId}
          aria-labelledby={getTabId(openTab.id)}
          tabIndex={0}
        >
          {openTab.content}
        </div>
      )}
    </div>
  );
}
