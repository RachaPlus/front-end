import { Suspense } from "react";
import ConviteClient from "./ConviteClient";

export default function ConvitePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            backgroundColor: "#0b0d0b",
            color: "#9ca3af",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.95rem",
          }}
        >
          Carregando convite...
        </div>
      }
    >
      <ConviteClient />
    </Suspense>
  );
}
