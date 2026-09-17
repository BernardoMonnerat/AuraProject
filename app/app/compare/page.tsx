import { Suspense } from "react";
import CompareView from "@/components/app/CompareView";

export const metadata = { title: "Compare AI Models — Aura" };

export default function ComparePage() {
  return (
    <Suspense>
      <CompareView />
    </Suspense>
  );
}
