import { z } from "zod";

export const mapStreetLabelSchema = z.object({
  id: z.string(),
  map_id: z.string(),
  congregation_id: z.string(),
  position: z.number().int(),
  text: z.string(),
  path: z.array(z.tuple([z.number(), z.number()])),
});

export type MapStreetLabelRow = z.infer<typeof mapStreetLabelSchema>;
