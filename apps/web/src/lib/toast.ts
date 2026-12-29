import type { ComponentType } from "react";
import { toastManager } from "@/components/ui/toast";

export type ToastIcon = ComponentType<{ className?: string }>;

type ToastVariant = "success" | "error" | "info" | "warning";

type ToastAction = {
  label: string;
  onClick?: () => void;
};

type ToastOptions = {
  description?: string;
  icon?: ToastIcon;
  action?: ToastAction;
  cancel?: ToastAction;
  /** Shows a `success` or `message` toast, which is dropped otherwise. */
  important?: boolean;
};

let repeat = 0;

function addToast(
  title: string,
  variant?: ToastVariant,
  options?: ToastOptions,
) {
  const id = `${variant ?? "message"}:${title}:${options?.description ?? ""}`;
  const action = options?.action ?? options?.cancel;
  repeat += 1;

  return toastManager.add({
    id,
    title,
    data: { repeat, icon: options?.icon },
    description: options?.description,
    type: variant,
    actionProps: action
      ? {
          children: action.label,
          onClick: () => {
            action.onClick?.();
            toastManager.close(id);
          },
        }
      : undefined,
  });
}

type ToastFn = (title: string, options?: ToastOptions) => string;
type ToastId = string;

// People see the result of what they just did, so plain confirmations are not
// shown. Mark a toast `important` when it says something the screen does not,
// such as a copied link, a sent email, or the outcome of an import.
const success: ToastFn = (title, options) =>
  options?.important ? addToast(title, "success", options) : "";
const error: ToastFn = (title, options) => addToast(title, "error", options);
const info: ToastFn = (title, options) => addToast(title, "info", options);
const warning: ToastFn = (title, options) =>
  addToast(title, "warning", options);
const message: ToastFn = (title, options) =>
  options?.important ? addToast(title, undefined, options) : "";
const loading: ToastFn = (title, options) =>
  toastManager.add({
    title,
    description: options?.description,
    type: "loading",
  });
const dismiss = (id?: ToastId) => {
  if (!id) return;
  toastManager.close(id);
};

const toast = Object.assign(message, {
  success,
  error,
  info,
  warning,
  message,
  loading,
  dismiss,
});
export { toast };
