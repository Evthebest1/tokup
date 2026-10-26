"use client";

import { useTransition } from "react";
import { deleteBudget } from "./actions";

// Deleting a budget also drops its alert history, so it asks first.
export function DeleteBudgetButton({ id, label, confirmText }: { id: string; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => window.confirm(confirmText) && start(() => deleteBudget(id))}
      className="text-xs font-semibold text-ink-faint hover:text-ink disabled:opacity-50"
    >
      {label}
    </button>
  );
}
