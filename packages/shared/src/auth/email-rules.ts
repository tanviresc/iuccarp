export const STUDENT_EMAIL_REGEX = /^\d{4}-\d-\d{2}-\d{3}@std\.ewubd\.edu$/i;
export const UNIVERSITY_ID_REGEX = /^\d{4}-\d-\d{2}-\d{3}$/;

export function extractEmailDomain(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return '';
  return trimmed.slice(atIndex + 1);
}

export function isValidStudentEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return extractEmailDomain(trimmed) === 'std.ewubd.edu' && STUDENT_EMAIL_REGEX.test(trimmed);
}

export function extractUniversityId(studentEmail: string): string {
  const trimmed = studentEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  return atIndex > 0 ? trimmed.slice(0, atIndex) : '';
}

export function isValidFacultyEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return false;
  return extractEmailDomain(trimmed) === 'ewubd.edu';
}

export function isPersonalEmail(email: string): boolean {
  const domain = extractEmailDomain(email);
  return domain.length > 0 && domain !== 'std.ewubd.edu' && domain !== 'ewubd.edu';
}
