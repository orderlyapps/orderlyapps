import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { format, parseISO } from "date-fns";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import {
  eventDateMeta,
  eventSubtitle,
  eventTitle,
  type EventGroup,
  type EventRow,
} from "@amodeo/proclaimer/feature/event";
import type { AssignmentPdfEntry } from "../../hooks/use-assignment-pdf-data.ts";

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontSize: 10,
  },
  title: {
    fontSize: 18,
    marginBottom: 4,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 9,
    marginBottom: 16,
    textAlign: "center",
    color: "#666",
  },
  monthLabel: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#000",
    paddingBottom: 2,
  },
  row: {
    flexDirection: "row",
    paddingVertical: 3,
  },
  colWhen: {
    width: "34%",
    paddingRight: 8,
  },
  colItem: {
    width: "46%",
    paddingRight: 8,
  },
  colItemWide: {
    width: "66%",
    paddingRight: 8,
  },
  colPublisher: {
    width: "20%",
  },
  itemLabel: {
    fontSize: 10,
    fontWeight: "bold",
  },
  eventSubtitle: {
    fontSize: 8,
    color: "#666",
    marginTop: 1,
  },
  noData: {
    textAlign: "center",
    fontSize: 12,
    marginTop: 40,
  },
});

type PdfItem =
  | { kind: "assignment"; sort_key: string; entry: AssignmentPdfEntry }
  | { kind: "event"; sort_key: string; event: EventRow };

type MonthGroup = {
  label: string;
  items: PdfItem[];
};

function monthLabelFor(key: string): string {
  const date = parseISO(`${key}-01`);
  const pattern = date.getFullYear() === new Date().getFullYear() ? "MMMM" : "MMMM yyyy";
  return format(date, pattern);
}

type AssignmentsPdfProps = {
  readonly title: string;
  readonly subtitle?: string;
  readonly entries: AssignmentPdfEntry[];
  readonly event_groups: EventGroup[];
  readonly show_publisher?: boolean;
};

export function AssignmentsPdf({
  title,
  subtitle,
  entries,
  event_groups,
  show_publisher = false,
}: AssignmentsPdfProps) {
  const generated = `Generated ${format(new Date(), "dd MMM yyyy")}`;
  const col_item_width = show_publisher ? styles.colItem : styles.colItemWide;

  const months = new Map<string, MonthGroup>();
  const month_group = (key: string): MonthGroup => {
    let group = months.get(key);
    if (!group) {
      group = { label: monthLabelFor(key), items: [] };
      months.set(key, group);
    }
    return group;
  };

  for (const entry of entries) {
    const key = entry.week_id.slice(0, 7);
    month_group(key).items.push({ kind: "assignment", sort_key: entry.week_id, entry });
  }

  for (const event_group of event_groups) {
    for (const event of event_group.events) {
      month_group(event_group.key).items.push({
        kind: "event",
        sort_key: `${event.start_date} ${event.start_time ?? ""}`,
        event,
      });
    }
  }

  const sorted_months = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, group]) => ({
      ...group,
      items: group.items.sort((a, b) => a.sort_key.localeCompare(b.sort_key)),
    }));

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{[subtitle, generated].filter(Boolean).join(" · ")}</Text>

        {sorted_months.length === 0 ? (
          <Text style={styles.noData}>No upcoming assignments or events.</Text>
        ) : (
          sorted_months.map((group) => (
            <View key={group.label}>
              <Text style={styles.monthLabel}>{group.label}</Text>
              {group.items.map((item) =>
                item.kind === "assignment" ? (
                  <View key={item.entry.id} style={styles.row} wrap={false}>
                    <View style={styles.colWhen}>
                      <Text>
                        {getTheocraticWeekLabel(item.entry.week_id, {
                          format: "week-range-capital-case",
                        })}
                      </Text>
                    </View>
                    <View style={col_item_width}>
                      <Text style={styles.itemLabel}>{item.entry.label}</Text>
                    </View>
                    {show_publisher ? (
                      <View style={styles.colPublisher}>
                        <Text>{item.entry.publisher_name}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View key={item.event.id} style={styles.row} wrap={false}>
                    <View style={styles.colWhen}>
                      <Text>{eventDateMeta(item.event)}</Text>
                    </View>
                    <View style={col_item_width}>
                      <Text style={styles.itemLabel}>{eventTitle(item.event)}</Text>
                      {eventSubtitle(item.event) ? (
                        <Text style={styles.eventSubtitle}>{eventSubtitle(item.event)}</Text>
                      ) : null}
                    </View>
                  </View>
                ),
              )}
            </View>
          ))
        )}
      </Page>
    </Document>
  );
}
