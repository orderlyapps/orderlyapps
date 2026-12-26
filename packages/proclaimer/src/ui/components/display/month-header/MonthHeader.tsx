interface MonthHeaderProps {
  label: string;
  padding_top?: number;
  padding_x?: number;
  color?: "primary" | "medium" | "danger";
}

export function MonthHeader({
  label,
  padding_top = 18,
  padding_x = 20,
  color = "primary",
}: MonthHeaderProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        maxWidth: "var(--content-max-width, 720px)",
        margin: "0 auto",
        padding: `${padding_top}px ${padding_x}px 6px`,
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
