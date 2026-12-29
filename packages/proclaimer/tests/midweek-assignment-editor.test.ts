import { expect, test } from "vite-plus/test";
import type { Publisher } from "../src/feature/publisher/schemas/publisher.ts";
import type { MidweekMeetingAssignment } from "../src/feature/midweek-meeting/schemas/midweek-meeting-assignment.ts";
import type { ParticipationType } from "../src/feature/midweek-meeting/components/schedule/midweek-assignment-editor/components/midweek-publisher-selector/utils/participation-type-map.ts";
import {
  computeStats,
  type PublisherStats,
} from "../src/feature/midweek-meeting/components/schedule/midweek-assignment-editor/components/midweek-publisher-selector/hooks/use-publisher-stats/compute-stats.ts";
import { eligiblePublishers } from "../src/feature/midweek-meeting/components/schedule/midweek-assignment-editor/components/publisher-list/utils/eligible-publishers.ts";
import { sortPublishers } from "../src/feature/midweek-meeting/components/schedule/midweek-assignment-editor/components/publisher-list/utils/sort-publishers.ts";
import { partnerAssignmentIdFor } from "../src/feature/midweek-meeting/utils/partner-assignment.ts";

const congregation_id = "congregation-1";

function assignment(
  assignment_id: MidweekMeetingAssignment["assignment_id"],
  participant_id: string,
  week_id: string,
): MidweekMeetingAssignment {
  return {
    assignment_id,
    participant_id,
    congregation_id,
    week_id,
  };
}

function publisher(id: string, overrides: Partial<Publisher> = {}): Publisher {
  return {
    id,
    first_name: id,
    last_name: "Publisher",
    congregation_id,
    standing: "publisher",
    type: "publisher",
    gender: "male",
    ...overrides,
  };
}

test("computeStats tracks Any and This weeks away independently", () => {
  const stats = computeStats(
    [
      assignment("treasures", "pub-1", "2025-10-20"),
      assignment("living_1", "pub-1", "2025-10-27"),
      assignment("treasures", "pub-2", "2025-09-22"),
      assignment("living_1", "pub-2", "2025-10-27"),
    ],
    "treasures",
    "2025-11-03",
    ["treasures", "living"],
  );

  expect(stats.get("pub-1")).toMatchObject({
    weeks_away_closest: 1,
    weeks_away_same_type: 2,
  });
  expect(stats.get("pub-2")).toMatchObject({
    weeks_away_closest: 1,
    weeks_away_same_type: 6,
  });
});

test("computeStats keeps same-type stats when the type is excluded from Any", () => {
  const stats = computeStats(
    [assignment("treasures", "pub-1", "2025-10-27")],
    "treasures",
    "2025-11-03",
    ["living"],
  );

  expect(stats.get("pub-1")).toMatchObject({
    weeks_away_closest: null,
    weeks_away_same_type: 1,
  });
});

test("eligiblePublishers match filter keeps same gender or family as the reference", () => {
  const reference = publisher("ref", { gender: "male", family_id: "fam-1" });
  const roster = [
    reference,
    publisher("same-gender", { gender: "male", family_id: "fam-2" }),
    publisher("same-family", { gender: "female", family_id: "fam-1" }),
    publisher("other", { gender: "female", family_id: "fam-3" }),
  ];
  const participation_types = new Map<string, Set<ParticipationType>>(
    ["same-gender", "same-family", "other"].map((id) => [
      id,
      new Set<ParticipationType>(["assistant"]),
    ]),
  );

  expect(
    eligiblePublishers(roster, participation_types, "assistant", "match", reference).map(
      (p) => p.id,
    ),
  ).toEqual(["same-gender", "same-family"]);
  expect(
    eligiblePublishers(roster, participation_types, "assistant", "match", null).map((p) => p.id),
  ).toEqual(["same-gender", "same-family", "other"]);
});

test("sortPublishers orders by the selected stat", () => {
  const publishers = [
    publisher("p1", { first_name: "Aaron", last_name: "Able" }),
    publisher("p2", { first_name: "Zoe", last_name: "Zed" }),
    publisher("p3", { first_name: "Amy", last_name: "Adams" }),
  ];
  const stats = new Map<string, PublisherStats>([
    ["p1", { publisher_id: "p1", weeks_away_closest: 5, weeks_away_same_type: 2 }],
    ["p2", { publisher_id: "p2", weeks_away_closest: 1, weeks_away_same_type: 6 }],
  ]);

  expect(sortPublishers(publishers, stats, "any").map((p) => p.id)).toEqual(["p3", "p1", "p2"]);
  expect(sortPublishers(publishers, stats, "same_type").map((p) => p.id)).toEqual([
    "p3",
    "p2",
    "p1",
  ]);
});

test("partnerAssignmentIdFor resolves assistant and partner slots", () => {
  expect(partnerAssignmentIdFor("school_2_apply_3")).toEqual({
    assignment_id: "school_2_assistant_3",
    preposition: "with",
  });
  expect(partnerAssignmentIdFor("school_2_assistant_3")).toEqual({
    assignment_id: "school_2_apply_3",
    preposition: "for",
  });
  expect(partnerAssignmentIdFor("cbs_conductor")).toEqual({
    assignment_id: "cbs_reader",
    preposition: "with",
  });
  expect(partnerAssignmentIdFor("cbs_reader")).toEqual({
    assignment_id: "cbs_conductor",
    preposition: "for",
  });
});
