import { z } from "zod";

const coordinateSchema = z.tuple([z.number(), z.number()]);

export const mapBlockSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["face", "block", "walkway"]),
  color: z.string().nullish(),
  coordinates: z.array(coordinateSchema),
});

export type MapBlock = z.infer<typeof mapBlockSchema>;

export const mapSchema = z.object({
  id: z.uuid().optional(),
  congregation_id: z.uuid(),
  name: z.string(),
  details: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  boundary: z.array(coordinateSchema).nullish(),
  blocks: z.array(mapBlockSchema).nullish(),
});

export type MapRow = z.infer<typeof mapSchema>;
