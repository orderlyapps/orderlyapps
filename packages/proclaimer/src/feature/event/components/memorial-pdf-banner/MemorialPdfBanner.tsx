import { Text, View, StyleSheet } from "@react-pdf/renderer";
import type { EventRow } from "../../schemas/event.ts";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";

const styles = StyleSheet.create({
  banner: {
    border: "0.5pt solid #999",
    borderRadius: 3,
    padding: 6,
    marginVertical: 3,
    alignItems: "center",
  },
  title: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#333",
  },
  detail: {
    fontSize: 9,
    color: "#555",
  },
});

export function MemorialPdfBanner({ event }: { event: EventRow }) {
  const name = event.name.trim();
  const date_label = getTheocraticWeekLabel(event.start_date, {
    format: "event-date",
    end_date: event.end_date,
  });
  const time = event.start_time?.trim();
  const address = event.address.trim();

  return (
    <View style={styles.banner}>
      <Text style={styles.title}>{`Memorial${name ? ` — ${name}` : ""}`}</Text>
      <Text style={styles.detail}>
        {date_label}
        {time ? ` at ${time}` : ""}
      </Text>
      {address ? <Text style={styles.detail}>{address}</Text> : null}
    </View>
  );
}
