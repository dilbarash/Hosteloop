import { Bell, X } from "lucide-react";

export interface Toast {
  id: string;
  ticketId: string;
  title: string;
  message: string;
}

export function Toasts({
  toasts,
  onOpen,
  onDismiss,
}: {
  toasts: Toast[];
  onOpen: (toast: Toast) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-40 space-y-3 sm:left-auto sm:w-96"
    >
      {toasts.map((toast, i) => (
        <div
          key={toast.id}
          className={`hl-toast items-start gap-3 rounded-2xl bg-[#142B50] p-4 text-white shadow-[0_16px_40px_-12px_rgba(20,43,80,0.7)] ring-1 ring-white/20 ${
            i === toasts.length - 1 ? "flex" : "hidden sm:flex"
          }`}
        >
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onOpen(toast)}
            className="min-w-0 flex-1 rounded text-left focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="line-clamp-2 text-sm font-semibold break-words">{toast.title}</span>
            <span className="mt-0.5 line-clamp-2 text-sm break-words text-blue-100">{toast.message}</span>
            {toasts.length > 1 ? (
              <span className="mt-1 block text-xs text-blue-200 sm:hidden">
                and {toasts.length - 1} more
              </span>
            ) : null}
          </button>
          <button
            type="button"
            aria-label={`Dismiss update about ${toast.title}`}
            onClick={() => onDismiss(toast.id)}
            className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
