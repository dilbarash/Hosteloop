import { Check, RotateCcw, XCircle } from "lucide-react";
import { LIFECYCLE_STEPS, STATUS_LABELS } from "@/lib/constants";
import type { ComplaintStatus } from "@/types/hostelloop";

interface LifecycleStepperProps {
  status: ComplaintStatus;
}

export function LifecycleStepper({ status }: LifecycleStepperProps) {
  if (status === "REJECTED") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
        <span className="font-medium">
          This complaint was rejected and removed from the active maintenance lifecycle.
        </span>
      </div>
    );
  }

  const effectiveIndex =
    status === "REOPENED"
      ? LIFECYCLE_STEPS.indexOf("ASSIGNED")
      : LIFECYCLE_STEPS.indexOf(status);

  return (
    <div className="w-full space-y-2.5">
      {status === "REOPENED" && (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-medium text-orange-800">
          <RotateCcw className="h-3.5 w-3.5" />
          Reopened by reporting hosteller — pending re-resolution
        </div>
      )}

      <div className="overflow-x-auto pb-1">
        <ol className="flex min-w-[560px] items-center">
          {LIFECYCLE_STEPS.map((step, index) => {
            const isCompleted = index < effectiveIndex || status === "CLOSED";
            const isCurrent = index === effectiveIndex && status !== "CLOSED";
            const isLast = index === LIFECYCLE_STEPS.length - 1;

            return (
              <li
                key={step}
                className={`flex items-center ${isLast ? "" : "flex-1"}`}
              >
                <div className="flex flex-col items-center gap-1.5 text-center">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors ${
                      isCompleted
                        ? "border-[#142B50] bg-[#142B50] text-white"
                        : isCurrent
                          ? "border-[#1D4E89] bg-[#E8EEF8] text-[#142B50]"
                          : "border-[#D0DBE9] bg-white text-[#7C8CA3]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-tight whitespace-nowrap ${
                      isCurrent
                        ? "font-semibold text-[#142B50]"
                        : isCompleted
                          ? "font-medium text-[#1D4E89]"
                          : "text-[#6D7E96]"
                    }`}
                  >
                    {STATUS_LABELS[step]}
                  </span>
                </div>

                {!isLast && (
                  <div
                    className={`mx-2 mb-5 h-0.5 flex-1 rounded-full ${
                      index < effectiveIndex ? "bg-[#142B50]" : "bg-[#D5DFEC]"
                    }`}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
