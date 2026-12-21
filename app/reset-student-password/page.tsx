import ResetStudentPasswordForm from "@/components/auth/reset-student-password-form";

export const dynamic = "force-dynamic";

export default async function ResetStudentPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return <ResetStudentPasswordForm token={token}/>;
}
