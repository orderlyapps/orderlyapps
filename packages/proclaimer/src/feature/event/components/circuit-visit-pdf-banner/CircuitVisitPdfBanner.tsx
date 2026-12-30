import { Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  note: {
    borderLeft: "2pt solid #999",
    paddingLeft: 6,
    marginLeft: 8,
  },
  title: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#555",
  },
  detail: {
    fontSize: 9,
    color: "#555",
  },
});

export function CircuitVisitPdfBanner({
  overseer_name,
  theme,
}: {
  overseer_name?: string | null;
  theme?: string;
}) {
  return (
    <View style={styles.note}>
      <Text style={styles.title}>
        {`Circuit Overseer Visit${overseer_name ? ` — ${overseer_name}` : ""}`}
      </Text>
      {theme ? <Text style={styles.detail}>{theme}</Text> : null}
    </View>
  );
}
