import { useState } from "react";
import { useLiveQuery, eq } from "@tanstack/react-db";
import { pdf } from "@react-pdf/renderer";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { useStoredPublisher } from "@amodeo/proclaimer/feature/publisher";
import { PDFIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/pdf/PDFIconButton";
import { eventCollection } from "../../collections/event.ts";
import { groupUpcomingEvents, isEventVisibleToPublisher } from "../../utils/event-presentation.ts";
import { EventsPdf } from "../events-pdf/EventsPdf.tsx";

export function EventsPdfDownloadButton() {
  const [is_generating, set_is_generating] = useState(false);
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;
  const publisher = useStoredPublisher();

  const { data: events } = useLiveQuery(
    (q) =>
      congregation_id
        ? q
            .from({ e: eventCollection })
            .where(({ e }) => eq(e.congregation_id, congregation_id))
            .orderBy(({ e }) => e.start_date)
        : undefined,
    [congregation_id],
  );

  const groups = groupUpcomingEvents(
    (events ?? []).filter((event) => isEventVisibleToPublisher(event, publisher)),
  );

  if (!groups.length) {
    return null;
  }

  const handle_download = async () => {
    set_is_generating(true);
    try {
      const file_name = congregation?.name
        ? `${congregation.name.replace(/\s+/g, "_")}_Events.pdf`
        : "Events.pdf";

      const blob = await pdf(
        <EventsPdf groups={groups} congregation_name={congregation?.name} />,
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file_name;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (err) {
      console.error("Failed to generate PDF:", err);
    } finally {
      set_is_generating(false);
    }
  };

  return <PDFIconButton disabled={is_generating} on_click={handle_download} />;
}
