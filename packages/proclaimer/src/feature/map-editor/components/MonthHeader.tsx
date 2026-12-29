export function MonthHeader({
  label,
  paddingTop = 18,
  paddingX = 20,
  color = "primary",
}: {
  label: string;
  paddingTop?: number;
  paddingX?: number;
  color?: "primary" | "medium" | "danger";
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: `${paddingTop}px ${paddingX}px 6px`,
        color: `var(--ion-color-${color})`,
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
      }}
    >
      <span>{label}</span>
      <span
        style={{
          flex: 1,
          height: 1,
          background: `color-mix(in srgb, var(--ion-color-${color}) 35%, transparent)`,
        }}
      />
    </div>
  );
}
