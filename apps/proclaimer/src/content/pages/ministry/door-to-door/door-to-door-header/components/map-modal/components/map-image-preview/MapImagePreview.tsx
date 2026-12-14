import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IonButton, IonIcon } from "@ionic/react";
import { close } from "ionicons/icons";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { useMapImage } from "@amodeo/proclaimer/feature/territory";

interface Props {
  url: string;
  on_dismiss: () => void;
}

export function MapImagePreview({ url, on_dismiss }: Props) {
  const { src, error } = useMapImage(url);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const imageError = error || (src !== null && failedSource === src);

  useEffect(() => {
    setFailedSource(null);
  }, [src]);

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.4)",
          backdropFilter: "blur(6px)",
        }}
        onClick={on_dismiss}
      />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100vw",
          height: "100vh",
          background: "var(--ion-background-color)",
          borderRadius: "12px",
          overflow: "hidden",
        }}
      >
        <IonButton
          fill="clear"
          style={{ position: "absolute", top: 4, right: 4, zIndex: 2 }}
          onClick={on_dismiss}
        >
          <Space size="2xl" />
          <IonIcon slot="icon-only" icon={close} size="large" />
        </IonButton>
        <TransformWrapper>
          <TransformComponent
            wrapperStyle={{ height: "100%", width: "100%" }}
            contentStyle={{ height: "100%", width: "100%" }}
          >
            {src && !imageError ? (
              <img
                src={src}
                alt=""
                onError={() => setFailedSource(src)}
                style={{ height: "100%", width: "100%", objectFit: "contain" }}
              />
            ) : (
              <p role={imageError ? "alert" : "status"}>
                {imageError
                  ? "Unable to load map image. Close and reopen to retry."
                  : "Loading map image…"}
              </p>
            )}
          </TransformComponent>
        </TransformWrapper>
      </div>
    </div>,
    document.body,
  );
}
