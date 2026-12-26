'use client';

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { getNeighborIndex } from './get-neighbor-index';
import styles from './tabs.module.css';

export interface TabsProps {
  /** What the tabs are about, for screen readers. */
  label: string;
  /** The first one starts open. What someone types in a tab is lost when they leave it. */
  tabs: { id: string; label: string; content: ReactNode }[];
  /** Give it, with `onOpen`, when the screen also opens a tab, as from a link inside one. */
  openId?: string;
  onOpen?(id: string): void;
}

/** Parts of the same screen. Not for the steps of a purchase. */
export function Tabs({ label, tabs, openId, onOpen }: TabsProps) {
  const baseId = useId();
  const [ownIndex, setOwnIndex] = useState(0);
  const openIndex =
    openId === undefined
      ? ownIndex
      : Math.max(
          0,
          tabs.findIndex(({ id }) => id === openId),
        );
  const openTab = tabs[openIndex];
  const panelId = `${baseId}-panel`;
  const getTabId = (id: string) => `${baseId}-${id}`;

  function open(index: number) {
    setOwnIndex(index);
    const id = tabs[index]?.id;
    if (id !== undefined) onOpen?.(id);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const neighbor = getNeighborIndex(openIndex, tabs.length, event.key);
    if (neighbor === null) return;
    open(neighbor);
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
              onClick={() => open(index)}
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
