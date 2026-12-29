import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  width?: number;
  role?: "dialog" | "alertdialog";
}

/** A dialog over the current page. Focus moves in, and returns to the opener on close. */
export function Dialog({ open, onOpenChange, title, description, children, width = 520, role }: Props) {
  // Remember what had focus when the dialog opened, to give it back on close.
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== "undefined") {
    opener.current = document.activeElement as HTMLElement | null;
  }
  wasOpen.current = open;

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay" />
        <RadixDialog.Content
          className="dialog"
          style={{ width }}
          role={role ?? "dialog"}
          onOpenAutoFocus={(event) => {
            // Focus the first field rather than the close button (spec 3.6).
            const field = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
              ".dialog-body input:not([type=radio]), .dialog-body select, .dialog-body textarea, .dialog-body input[type=radio]:checked",
            );
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (opener.current && document.contains(opener.current)) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div className="dialog-head">
            <RadixDialog.Title className="dialog-title">{title}</RadixDialog.Title>
            <RadixDialog.Close className="icon-btn" aria-label="Close">
              <X size={18} aria-hidden />
            </RadixDialog.Close>
          </div>
          {description && <RadixDialog.Description className="dialog-desc">{description}</RadixDialog.Description>}
          <div className="dialog-body">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
