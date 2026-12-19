import type { Json } from "@/lib/api/types";

export function stringList(value: Json | undefined | null): string[] {
  if (Array.isArray(value))
    return value.filter((v): v is string => typeof v === "string");
  if (typeof value === "string") {
    try {
      return stringList(JSON.parse(value) as Json);
    } catch {
      return [];
    }
  }
  return [];
}
