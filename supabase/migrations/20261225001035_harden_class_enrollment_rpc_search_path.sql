-- Use an empty search_path in the SECURITY DEFINER enrollment RPC; all objects are schema-qualified.
alter function public.enroll_student_in_class(uuid, uuid) set search_path = '';
