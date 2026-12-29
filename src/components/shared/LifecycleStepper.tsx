import { Check, RotateCcw, XCircle } from "lucide-react";
import { LIFECYCLE_STEPS, STATUS_LABELS } from "@/lib/constants";
import type { ComplaintStatus } from "@/types/hostelloop";

interface LifecycleStepperProps {
  status: ComplaintStatus;
}

export function LifecycleStepper({ status }: LifecycleStepperProps) {
  if (status === "REJECTED") {
    return (
      <div className="flex items-center gap-2 rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3.5 py-2.5 text-xs font-medium text-[#722C2C]">
        <XCircle className="h-4 w-4 shrink-0" />
        <span>Ticket rejected and closed out of the active queue.</span>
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
        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E5CEC3] bg-[#F8EFEA] px-2.5 py-1 text-[11px] font-medium text-[#833E1E]">
          <RotateCcw className="h-3 w-3 shrink-0" />
          Reopened — awaiting follow-up repair
        </div>
      )}

      <div className="overflow-x-auto pb-0.5">
        <ol className="flex min-w-[520px] items-start">
          {LIFECYCLE_STEPS.map((step, index) => {
            const isCompleted = index < effectiveIndex || status === "CLOSED";
            const isCurrent = index === effectiveIndex && status !== "CLOSED";
            const isLast = index === LIFECYCLE_STEPS.length - 1;

            return (
              <li
                key={step}
                className={`flex items-start ${isLast ? "" : "flex-1"}`}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-mono font-medium transition-colors ${
                      isCompleted
                        ? "border-[#1C4946] bg-[#1C4946] text-white"
                        : isCurrent
                          ? "border-[#1C4946] bg-[#EBF1F0] text-[#1C4946]"
                          : "border-[#DAD8D0] bg-[#F6F5F1] text-[#85848A]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.25]" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-tight whitespace-nowrap ${
                      isCurrent
                        ? "font-semibold text-[#161618]"
                        : isCompleted
                          ? "font-medium text-[#1C4946]"
                          : "text-[#85848A]"
                    }`}
                  >
                    {STATUS_LABELS[step]}
                  </span>
                </div>

                {!isLast && (
                  <div
                    className={`mx-2 mt-3 h-px flex-1 ${
                      index < effectiveIndex ? "bg-[#1C4946]" : "bg-[#E2E0DA]"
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
