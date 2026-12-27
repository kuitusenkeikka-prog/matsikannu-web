import type { ReactNode } from "react";

export function Dialog({ children }: { open?: boolean; onOpenChange?: (open: boolean) => void; children: ReactNode }) {
  return <>{children}</>;
}
export function DialogContent({ children }: { className?: string; children: ReactNode }) {
  return <div>{children}</div>;
}
export function DialogDescription({ children }: { className?: string; children: ReactNode }) {
  return <p>{children}</p>;
}
export function DialogTitle({ children }: { className?: string; children: ReactNode }) {
  return <h2>{children}</h2>;
}
