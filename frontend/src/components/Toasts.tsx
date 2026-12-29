import * as Toast from "@radix-ui/react-toast";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error";
  action?: { label: string; onClick: () => void };
}

type Push = (text: string, options?: { tone?: "success" | "error"; action?: ToastMessage["action"] }) => void;

const ToastContext = createContext<Push>(() => {});

export const useToast = () => useContext(ToastContext);

let nextId = 1;

/** Short messages after saving. Failures stay until dismissed (spec 3.6). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const remove = (id: number) => setToasts((all) => all.filter((t) => t.id !== id));
  const push = useCallback<Push>((text, options = {}) => {
    setToasts((all) => [...all.slice(-3), { id: nextId++, text, tone: options.tone ?? "success", action: options.action }]);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      <Toast.Provider swipeDirection="right" label="Notifications">
        {children}
        {toasts.map((t) => (
          <Toast.Root
            key={t.id}
            className={`toast toast-${t.tone}`}
            duration={t.tone === "error" ? Infinity : t.action ? 7000 : 4000}
            type={t.tone === "error" ? "foreground" : "background"}
            onOpenChange={(open) => !open && remove(t.id)}
          >
            {t.tone === "error" ? (
              <CircleAlert size={18} className="ic toast-icon" aria-hidden />
            ) : (
              <CircleCheck size={18} className="ic toast-icon" aria-hidden />
            )}
            <Toast.Description className="toast-text">{t.text}</Toast.Description>
            {t.action && (
              <Toast.Action asChild altText={t.action.label}>
                <button
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    t.action?.onClick();
                    remove(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              </Toast.Action>
            )}
            <Toast.Close className="icon-btn" aria-label="Dismiss">
              <X size={16} aria-hidden />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className="toast-viewport" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}
