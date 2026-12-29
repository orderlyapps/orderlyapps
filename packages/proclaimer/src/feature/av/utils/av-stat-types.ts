import {
  midweekStatTypes,
  weekendStatTypes,
  type WeekendStatType,
} from "@amodeo/proclaimer/feature/weekend";

/** Stat types offered by the AV assignment editor: the shared weekend/AV set
 *  plus the midweek meeting assignment types, which only produce events for
 *  midweek AV slots. */
export const avStatTypes = [
  ...new Set<WeekendStatType>([...weekendStatTypes, ...midweekStatTypes]),
];
