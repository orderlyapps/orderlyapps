import { PublisherDetailsContent } from "@amodeo/proclaimer/feature/secretary";

export function AllPublishersDetailsContent({
  publisher_id,
  reports_path,
  assignments_path,
  participation_path,
}: {
  publisher_id: string;
  reports_path?: string;
  assignments_path?: string;
  participation_path?: string;
}) {
  return (
    <PublisherDetailsContent
      publisher_id={publisher_id}
      reports_path={reports_path}
      assignments_path={assignments_path}
      participation_path={participation_path}
    />
  );
}
