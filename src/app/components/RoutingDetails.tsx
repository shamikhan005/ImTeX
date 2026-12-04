"use client";

import type { ReactNode } from "react";
import { Icon } from "./Icon";
import styles from "./ConversionFlow.module.css";

export function RoutingDetails({ children }: { children: ReactNode }) {
  return (
    <details className={styles.details} onToggle={({ currentTarget }) => {
      if (currentTarget.open) currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
    }}>
      <summary>How formatting is routed <Icon name="down" size={14} /></summary>
      {children}
    </details>
  );
}
