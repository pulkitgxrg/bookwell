import "server-only";
import { cache } from "react";
import { API_URL } from "./api-url";
import type { Clinic } from "./types";

export const getClinics = cache(async (): Promise<Clinic[]> => {
  const response = await fetch(`${API_URL}/api/clinics`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Loading clinics failed with status ${response.status}`);
  return response.json();
});

export async function getClinic(slug: string): Promise<Clinic | undefined> {
  const clinics = await getClinics();
  return clinics.find((clinic) => clinic.slug === slug);
}
