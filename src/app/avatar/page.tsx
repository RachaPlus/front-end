import { Suspense } from "react";
import AvatarStudioClient from "./AvatarStudioClient";

export default function CriarAvatarPage() {
  return (
    <Suspense fallback={null}>
      <AvatarStudioClient />
    </Suspense>
  );
}
