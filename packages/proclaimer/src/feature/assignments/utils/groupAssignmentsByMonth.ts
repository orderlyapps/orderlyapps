import { format, parseISO } from "date-fns";
import type { Assignment } from "../hooks/useAssignments.ts";

export type AssignmentMonthGroup<T extends Assignment = Assignment> = {
  label: string;
  assignments: T[];
};

export const groupAssignmentsByMonth = <T extends Assignment>(
  assignments: T[],
): AssignmentMonthGroup<T>[] => {
  const currentYear = new Date().getFullYear();
  const groups: Map<string, T[]> = new Map();

  for (const assignment of assignments) {
    const date = parseISO(assignment.week_id);
    const pattern = date.getFullYear() === currentYear ? "MMMM" : "MMMM yyyy";
    const key = format(date, pattern);
    const existing = groups.get(key);
    if (existing) {
      existing.push(assignment);
    } else {
      groups.set(key, [assignment]);
    }
  }

  return Array.from(groups, ([label, assignments]) => ({ label, assignments }));
};
