export function getStudentLoginEmail(studentCode: string): string | null {
  const normalized = studentCode.trim().toLowerCase();
  if (!/^stu-[a-z0-9]{8}$/.test(normalized)) return null;
  return normalized + "@students.nova.invalid";
}
