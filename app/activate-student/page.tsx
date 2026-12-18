import ActivateStudentForm from "@/components/auth/activate-student-form";

export default async function ActivateStudentPage({
  searchParams
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ActivateStudentForm token={token ?? ""} />;
}
