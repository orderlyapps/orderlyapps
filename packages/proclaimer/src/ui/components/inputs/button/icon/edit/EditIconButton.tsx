import { IonButton, IonIcon } from "@ionic/react";
import { create } from "ionicons/icons";
import type { IonicColor } from "../../../../../types/ionic-color.ts";

interface EditIconButtonProps {
  color?: IonicColor;
  fill?: "clear" | "outline" | "solid" | "default";
  size?: "small" | "default" | "large";
  disabled?: boolean;
  slot?: string;
  icon?: typeof create;
  on_click: () => void;
}

export function EditIconButton({
  color,
  fill = "clear",
  size = "default",
  disabled = false,
  slot,
  icon = create,
  on_click,
}: EditIconButtonProps) {
  return (
    <IonButton
      color={color}
      fill={fill}
      size={size}
      disabled={disabled}
      slot={slot}
      onClick={on_click}
    >
      <IonIcon slot="icon-only" icon={icon} />
    </IonButton>
  );
}
