import { useEffect, useState } from "react";
import { IonButton, useIonActionSheet, useIonToast } from "@ionic/react";
import { pdf } from "@react-pdf/renderer";
import { format } from "date-fns";
import { Icon } from "@amodeo/proclaimer/ui/components/icons/Icon";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { CleaningSchedulePdfDocument } from "../cleaning-schedule-content/components/cleaning-schedule-pdf/CleaningSchedulePdfDocument.tsx";
import {
  useCleaningScheduleData,
  type CleaningWeekData,
} from "../../hooks/use-cleaning-schedule-data.ts";
import { getConsecutiveMonthRangeOptions, type MonthRange } from "../../utils/month-range.ts";

function scheduleFilename(range: MonthRange): string {
  const first = format(new Date(range.firstMonday), "MMM-d");
  const last = format(new Date(range.lastMonday), "MMM-d-yyyy");
  return `Cleaning-Schedule_${first}_${last}.pdf`;
}

async function downloadPdf(range: MonthRange, weeks: CleaningWeekData[]) {
  const blob = await pdf(
    <CleaningSchedulePdfDocument weeks={weeks} isLoading={false} dateRange={range} />,
  ).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = scheduleFilename(range);
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function CleaningSchedulePdfButton() {
  const [presentActionSheet] = useIonActionSheet();
  const [presentToast] = useIonToast();
  const [selected_range, set_selected_range] = useState<MonthRange | null>(null);
  const [is_generating, set_is_generating] = useState(false);
  const congregation = useStoredCongregation();
  const { weeks, isLoading } = useCleaningScheduleData(selected_range);

  useEffect(() => {
    if (!selected_range || isLoading || is_generating) {
      return;
    }
    set_is_generating(true);
    const range = selected_range;
    void (async () => {
      try {
        await downloadPdf(range, weeks);
      } catch {
        await presentToast({
          message: "Failed to generate PDF. Please try again.",
          duration: 3000,
          position: "bottom",
          color: "danger",
        });
      } finally {
        set_is_generating(false);
        set_selected_range(null);
      }
    })();
  }, [selected_range, isLoading, is_generating, weeks, presentToast]);

  function openActionSheet() {
    if (!congregation) {
      void presentToast({
        message: "No congregation selected",
        duration: 3000,
        position: "bottom",
      });
      return;
    }
    const buttons = getConsecutiveMonthRangeOptions().map((option) => ({
      text: option.label,
      handler: () =>
        set_selected_range({
          firstMonday: option.firstMonday,
          lastMonday: option.lastMonday,
        }),
    }));
    void presentActionSheet({
      header: "Cleaning Schedule",
      subHeader: "Select period to download",
      buttons: [...buttons, { text: "Cancel", role: "cancel" }],
    });
  }

  return (
    <IonButton
      aria-label="Download cleaning schedule PDF"
      disabled={is_generating || !congregation}
      onClick={openActionSheet}
    >
      <Icon slot="icon-only" name="pdf" />
    </IonButton>
  );
}
