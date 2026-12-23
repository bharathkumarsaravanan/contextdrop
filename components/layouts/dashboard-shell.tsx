import { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

export function DashboardShell({ children }: Props) {
  return <div className="w-full">{children}</div>;
}
