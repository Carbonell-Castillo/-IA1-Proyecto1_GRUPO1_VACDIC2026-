"use client";

import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";

export function RetryPageButton() {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.refresh()}
      className="inline-flex items-center gap-2 rounded-full bg-[#BE123C] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9F1239]"
    >
      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
      <span>Reintentar</span>
    </button>
  );
}
