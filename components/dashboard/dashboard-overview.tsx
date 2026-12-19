import DashboardCustomizer from "@/components/dashboard/dashboard-customizer";

type DashboardMetrics = {
  students: number | null;
  activeStudents: number | null;
  terms: number | null;
  activeTerms: number | null;
  classes: number | null;
  upcomingSessions: number | null;
  activePrograms: number | null;
  exercises: number | null;
};

export default function DashboardOverview({ metrics }: { metrics: DashboardMetrics }) {
  return <DashboardCustomizer metrics={metrics} />;
}
