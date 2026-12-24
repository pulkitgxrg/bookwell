import { AdminShell } from "@/components/admin/shell";

export default function DashboardLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
