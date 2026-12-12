import type { ReactNode } from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";

type StatusBadgeProps = Omit<BadgeProps, "variant"> & {
  status: "pending" | "active" | "complete" | "error";
  children: ReactNode;
};

const STATUS_VARIANTS: Record<StatusBadgeProps["status"], NonNullable<BadgeProps["variant"]>> = {
  pending: "secondary",
  active: "default",
  complete: "success",
  error: "destructive",
};

export function StatusBadge({ status, ...props }: StatusBadgeProps) {
  return <Badge variant={STATUS_VARIANTS[status]} {...props} />;
}
