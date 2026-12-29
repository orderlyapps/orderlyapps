import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { format } from "date-fns";
import type { EventGroup } from "../../utils/event-presentation.ts";
import { eventDateMeta, eventSubtitle, eventTitle } from "../../utils/event-presentation.ts";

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
    width: "30%",
    paddingRight: 8,
  },
  colEvent: {
    width: "45%",
    paddingRight: 8,
  },
  colLocation: {
    width: "25%",
  },
  eventTitle: {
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

interface EventsPdfProps {
  groups: EventGroup[];
  congregation_name?: string;
}

export function EventsPdf({ groups, congregation_name }: EventsPdfProps) {
  const title = congregation_name ? `${congregation_name} - Events` : "Events";
  const subtitle = `Generated ${format(new Date(), "dd MMM yyyy")}`;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        {groups.length === 0 ? (
          <Text style={styles.noData}>No upcoming events.</Text>
        ) : (
          groups.map((group) => (
            <View key={group.key}>
              <Text style={styles.monthLabel}>{group.label}</Text>
              {group.events.map((event) => {
                const subtitle_text = eventSubtitle(event);
                return (
                  <View key={event.id} style={styles.row} wrap={false}>
                    <View style={styles.colWhen}>
                      <Text>{eventDateMeta(event)}</Text>
                    </View>
                    <View style={styles.colEvent}>
                      <Text style={styles.eventTitle}>{eventTitle(event)}</Text>
                      {subtitle_text ? (
                        <Text style={styles.eventSubtitle}>{subtitle_text}</Text>
                      ) : null}
                    </View>
                    <View style={styles.colLocation}>
                      <Text>{event.address.trim() || "-"}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </Page>
    </Document>
  );
}
