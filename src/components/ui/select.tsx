import type { ReactNode } from "react";

export function Select({ children }: { value?: string; onValueChange?: (v: string) => void; children: ReactNode }) {
  return <div>{children}</div>;
}
export function SelectTrigger({ children }: { className?: string; children: ReactNode }) {
  return <button type="button">{children}</button>;
}
export function SelectValue({ placeholder }: { placeholder?: string }) {
  return <span>{placeholder ?? ""}</span>;
}
export function SelectContent({ children }: { className?: string; children: ReactNode }) {
  return <div>{children}</div>;
}
export function SelectItem({ children }: { value: string; children: ReactNode }) {
  return <div>{children}</div>;
}
