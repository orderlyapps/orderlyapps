import { IonItem, IonLabel, IonList, IonSkeletonText } from "@ionic/react";

export function MeetingProgramLoading() {
  return (
    <IonList inset>
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <IonItem key={row} lines={row === 5 ? "none" : "inset"}>
          <IonLabel>
            <IonSkeletonText animated style={{ width: "45%", height: 13 }} />
            <p>
              <IonSkeletonText animated style={{ width: "60%", height: 11 }} />
            </p>
          </IonLabel>
        </IonItem>
      ))}
    </IonList>
  );
}
