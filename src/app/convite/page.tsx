import { Suspense } from "react";
import ConviteClient from "./ConviteClient";
import styles from "./page.module.css";

export default function ConvitePage() {
  return (
    <Suspense fallback={<div className={styles.container} />}>
      <ConviteClient />
    </Suspense>
  );
}
