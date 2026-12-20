export function BlockLabel({ label }: { label: string }) {
  return (
    <div
      style={{
        maxWidth: "var(--content-max-width, 720px)",
        margin: "0 auto",
        padding: "10px 20px 2px",
        fontSize: 12,
        fontWeight: 600,
        color: "var(--ion-color-medium)",
        textTransform: "uppercase",
        letterSpacing: "0.05em",
      }}
    >
      {label}
    </div>
  );
}
