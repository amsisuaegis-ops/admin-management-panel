import AdminShell from "@/components/layout/admin-shell";
import DashboardOverview from "@/components/dashboard/dashboard-overview";

export default function HomePage() {
  return <AdminShell activeSection="داشبورد"><DashboardOverview /></AdminShell>;
}
