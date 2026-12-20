import type { IonicColor } from "../../../../../../../ui/types/ionic-color.ts";

// jw_* colors are defined by the app theme; fall back to medium so the view
// still renders if a consumer doesn't define them.
export const SECTION_COLOR_VARS: Record<string, string> = {
  medium: "var(--ion-color-medium)",
  jw_slate: "var(--ion-color-jw_slate, var(--ion-color-medium))",
  jw_brown: "var(--ion-color-jw_brown, var(--ion-color-medium))",
  jw_red: "var(--ion-color-jw_red, var(--ion-color-medium))",
};

export function SectionHeader({ title, color }: { title: string; color: IonicColor }) {
  const colorVar = SECTION_COLOR_VARS[color] ?? SECTION_COLOR_VARS.medium;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        maxWidth: "var(--content-max-width, 720px)",
        margin: "0 auto",
        padding: "18px 20px 6px",
        color: colorVar,
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
      }}
    >
      <span>{title}</span>
      <span
        style={{
          flex: 1,
          height: 1,
          background: `color-mix(in srgb, ${colorVar} 35%, transparent)`,
        }}
      />
    </div>
  );
}
