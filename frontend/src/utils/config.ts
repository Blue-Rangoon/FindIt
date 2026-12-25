/** Approved university email domain used for registration and admin sign-in. */
export const UNIVERSITY_DOMAIN: string =
  (import.meta.env.VITE_UNIVERSITY_DOMAIN as string | undefined) ?? "university.edu";
