import { Redirect, Route } from "react-router-dom";
import { IonTabs, IonTabBar, IonTabButton, IonLabel, IonRouterOutlet } from "@ionic/react";
import { CongregationGuard } from "@amodeo/proclaimer/feature/congregation";
import { PublisherSelectContent, PublisherSignIn } from "@amodeo/proclaimer/feature/settings";
import HomePage from "@proclaimer-routes/home/Home";
import HomeEventsPage from "@proclaimer-routes/home/events/Events";
import EditEventPage from "@proclaimer-routes/home/events/edit/EditEvent";
import AssignmentsPage from "@proclaimer-routes/home/assignments/Assignments";
import MinistryPage from "@proclaimer-routes/ministry/Ministry";
import DoorToDoorPage from "@proclaimer-routes/ministry/door-to-door/DoorToDoor";
import LetterWritingPage from "@proclaimer-routes/ministry/letter-writing/LetterWriting";
import MapsPage from "@proclaimer-routes/ministry/maps/Maps";
import MapDetailPage from "@proclaimer-routes/ministry/maps/map-detail/MapDetail";
import SchedulePage from "@proclaimer-routes/ministry/schedule/Schedule";
import SchedulesPage from "@proclaimer-routes/schedules/Schedules";
import MidweekMeetingPage from "@proclaimer-routes/schedules/midweek-meeting/MidweekMeeting";
import WeekendMeetingPage from "@proclaimer-routes/schedules/weekend-meeting/WeekendMeeting";
import AvAttendantsPage from "@proclaimer-routes/schedules/av-attendants/AvAttendants";
import EventsPage from "@proclaimer-routes/schedules/events/Events";
import CleaningPage from "@proclaimer-routes/schedules/cleaning/Cleaning";
import PublishersPage from "@proclaimer-routes/publishers/Publishers";
import AllPublishersPage from "@proclaimer-routes/publishers/all-publishers/AllPublishers";
import AllPublishersDetailsPage from "@proclaimer-routes/publishers/all-publishers/publisher-details/PublisherDetails";
import AllPublishersReportsPage from "@proclaimer-routes/publishers/all-publishers/publisher-reports/PublisherReports";
import AllPublishersAssignmentsPage from "@proclaimer-routes/publishers/all-publishers/publisher-assignments/PublisherAssignments";
import AllPublishersParticipationPage from "@proclaimer-routes/publishers/all-publishers/publisher-participation/PublisherParticipation";
import LocationsPage from "@proclaimer-routes/publishers/locations/Locations";
import EldersPage from "@proclaimer-routes/publishers/elders/Elders";
import MinisterialServantsPage from "@proclaimer-routes/publishers/ministerial-servants/MinisterialServants";
import RegularPioneersPage from "@proclaimer-routes/publishers/regular-pioneers/RegularPioneers";
import PublishersGroupsPage from "@proclaimer-routes/publishers/groups/Groups";
import SettingsPage from "@proclaimer-routes/settings/Settings";
import AppearancePage from "@proclaimer-routes/settings/appearance/Appearance";
import ProfilePage from "@proclaimer-routes/settings/profile/Profile";
import HomeCleaningPage from "@proclaimer-routes/home/cleaning/Cleaning";
import ReportsPage from "@proclaimer-routes/home/reports/Reports";
import SecretaryPage from "@proclaimer-routes/home/secretary/Secretary";
import SecretaryPublishersPage from "@proclaimer-routes/home/secretary/publishers/Publishers";
import PublisherDetailsPage from "@proclaimer-routes/home/secretary/publishers/publisher-details/PublisherDetails";
import SecretaryPublisherReportsPage from "@proclaimer-routes/home/secretary/publishers/publisher-reports/PublisherReports";
import PublisherAssignmentsPage from "@proclaimer-routes/home/secretary/publishers/publisher-assignments/PublisherAssignments";
import PublisherParticipationPage from "@proclaimer-routes/home/secretary/publishers/publisher-participation/PublisherParticipation";
import GroupsPage from "@proclaimer-routes/home/secretary/groups/Groups";
import GroupDetailsPage from "@proclaimer-routes/home/secretary/groups/group-details/GroupDetails";
import ReorganiseGroupsPage from "@proclaimer-routes/home/secretary/reorganise-groups/ReorganiseGroups";
import ReorganisedGroupDetailsPage from "@proclaimer-routes/home/secretary/reorganise-groups/reorganised-group-details/ReorganisedGroupDetails";
import SecretaryReportsPublisherRecordPage from "@proclaimer-routes/home/secretary/reports/missing-reports/publisher-record/PublisherRecord";
import BranchReportPage from "@proclaimer-routes/home/secretary/branch-report/BranchReport";
import CoVisitInfoPage from "@proclaimer-routes/home/secretary/co-visit-info/CoVisitInfo";
import MissingDetailsPage from "@proclaimer-routes/home/secretary/missing-details/MissingDetails";
import SecretaryReportsPage from "@proclaimer-routes/home/secretary/reports/Reports";
import SecretaryReportsMissingReportsPage from "@proclaimer-routes/home/secretary/reports/missing-reports/MissingReports";
import SecretaryReportsRecordsPage from "@proclaimer-routes/home/secretary/reports/records/Records";
import SecretaryReportsBranchReportPage from "@proclaimer-routes/home/secretary/reports/branch-report/BranchReport";
import ReactivatedPublishersPage from "@proclaimer-routes/home/secretary/reactivated-publishers/ReactivatedPublishers";
import SecretaryPioneersPage from "@proclaimer-routes/home/secretary/pioneers/Pioneers";
import SecretaryAuxiliaryPioneersPage from "@proclaimer-routes/home/secretary/auxiliary-pioneers/AuxiliaryPioneers";
import SecretaryAuxiliaryPioneerDetailsPage from "@proclaimer-routes/home/secretary/auxiliary-pioneers/publisher-details/PublisherDetails";
import CongregationAdminPage from "@proclaimer-routes/home/congregation-admin/CongregationAdmin";
import AuthUsersPage from "@proclaimer-routes/home/congregation-admin/auth-users/AuthUsers";
import SuperAdminPage from "@proclaimer-routes/home/super-admin/SuperAdmin";
import PermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/Permissions";
import CleaningPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/cleaning/Cleaning";
import ReportsPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/reports/Reports";
import SecretaryPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/secretary/Secretary";
import ElderPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/elder/Elder";
import MinisterialServantPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/ministerial-servant/MinisterialServant";
import MidweekMeetingOverseerPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/midweek-meeting-overseer/MidweekMeetingOverseer";
import ServiceOverseerPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/service-overseer/ServiceOverseer";
import CobePermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/cobe/Cobe";
import TerritoryServantPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/territory-servant/TerritoryServant";
import AvOverseerPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/av-overseer/AvOverseer";
import SpeakerPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/speaker/Speaker";
import WeekendPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/weekend/Weekend";
import RemindersPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/reminders/Reminders";
import EventsPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/events/Events";
import WatchtowerPermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/watchtower/Watchtower";
import MeetingAttendancePermissionsPage from "@proclaimer-routes/home/congregation-admin/permissions/meeting-attendance/MeetingAttendance";
import ElderPage from "@proclaimer-routes/home/elder/Elder";
import ContactsListPage from "@proclaimer-routes/home/elder/contacts-list/ContactsList";
import PdfsPage from "@proclaimer-routes/home/elder/pdfs/Pdfs";
import GroupsPdfPage from "@proclaimer-routes/home/elder/pdfs/groups/Groups";
import ElderSpeakerSchedulePage from "@proclaimer-routes/home/elder/pdfs/speaker-schedule/SpeakerSchedule";
import ElderReportsPage from "@proclaimer-routes/home/elder/reports/Reports";
import ElderPublishersPage from "@proclaimer-routes/home/elder/reports/publishers/Publishers";
import ElderPublisherDetailPage from "@proclaimer-routes/home/elder/reports/publishers/publisher-detail/PublisherDetail";
import AudioVideoPage from "@proclaimer-routes/home/elder/audio-video/AudioVideo";
import CleaningSchedulePage from "@proclaimer-routes/home/elder/cleaning-schedule/CleaningSchedule";
import ElderMidweekMeetingPage from "@proclaimer-routes/home/elder/midweek-meeting/MidweekMeeting";
import MidweekMeetingOverseerPage from "@proclaimer-routes/home/midweek-meeting-overseer/MidweekMeetingOverseer";
import MidweekMeetingChairmanPage from "@proclaimer-routes/home/midweek-meeting-chairman/MidweekMeetingChairman";
import ServiceOverseerPage from "@proclaimer-routes/home/service-overseer/ServiceOverseer";
import ServiceOverseerMapPage from "@proclaimer-routes/home/service-overseer/map/Map";
import MapLogPage from "@proclaimer-routes/home/service-overseer/map-log/MapLog";
import BulkEntryPage from "@proclaimer-routes/home/service-overseer/map-log/bulk-entry/BulkEntry";
import MapLogDetailPage from "@proclaimer-routes/home/service-overseer/map-log/map-log-detail/MapLogDetail";
import MapTagsPage from "@proclaimer-routes/home/service-overseer/map-tags/MapTags";
import MapTagDetailPage from "@proclaimer-routes/home/service-overseer/map-tags/map-tag-detail/MapTagDetail";
import MapCheckoutPage from "@proclaimer-routes/home/service-overseer/map-checkout/MapCheckout";
import MapCheckoutDetailPage from "@proclaimer-routes/home/service-overseer/map-checkout/map-checkout-detail/MapCheckoutDetail";
import ServiceOverseerPdfsPage from "@proclaimer-routes/home/service-overseer/pdfs/Pdfs";
import DoNotCallsPage from "@proclaimer-routes/home/service-overseer/do-not-calls/DoNotCalls";
import CobePage from "@proclaimer-routes/home/cobe/Cobe";
import TerritoryServantPage from "@proclaimer-routes/home/territory-servant/TerritoryServant";
import SpeakerPage from "@proclaimer-routes/home/speaker/Speaker";
import SpeakerSchedulePage from "@proclaimer-routes/home/speaker/schedule/Schedule";
import SpeakerEditTalkPage from "@proclaimer-routes/home/speaker/schedule/edit-talk/EditTalk";
import AddOutgoingSpeakerPage from "@proclaimer-routes/home/speaker/schedule/add-outgoing-speaker/AddOutgoingSpeaker";
import LocalSpeakersPage from "@proclaimer-routes/home/speaker/local-speakers/LocalSpeakers";
import LocalSpeakerDetailPage from "@proclaimer-routes/home/speaker/local-speakers/speaker-detail/SpeakerDetail";
import VisitingSpeakersPage from "@proclaimer-routes/home/speaker/visiting-speakers/VisitingSpeakers";
import VisitingSpeakerDetailPage from "@proclaimer-routes/home/speaker/visiting-speakers/speaker-detail/SpeakerDetail";
import SpeakerPdfPage from "@proclaimer-routes/home/speaker/pdf/Pdf";
import WeekendPage from "@proclaimer-routes/home/weekend/Weekend";
import WeekendSchedulePage from "@proclaimer-routes/home/weekend/schedule/Schedule";
import WeekendAssignmentDetailPage from "@proclaimer-routes/home/weekend/schedule/assignment-detail/WeekendAssignmentDetail";
import WeekendParticipationPage from "@proclaimer-routes/home/weekend/participation/Participation";
import WeekendParticipationTypePage from "@proclaimer-routes/home/weekend/participation/participation-type/ParticipationType";
import AvOverseerPage from "@proclaimer-routes/home/av-overseer/AvOverseer";
import ClamDataPage from "@proclaimer-routes/home/super-admin/clam-data/ClamData";
import OutlineManagementPage from "@proclaimer-routes/home/super-admin/outline-management/OutlineManagement";
import ParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/Participation";
import ChairmanParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/chairman/Chairman";
import PrayerParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/prayer/Prayer";
import TreasuresParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/treasures/Treasures";
import GemsParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/gems/Gems";
import BibleReadingParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/bible-reading/BibleReading";
import ApplyParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/apply/Apply";
import TalkParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/talk/Talk";
import AssistantParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/assistant/Assistant";
import CounselorParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/counselor/Counselor";
import LivingParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/living/Living";
import CbsConductorParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/cbs-conductor/CbsConductor";
import CbsReaderParticipationPage from "@proclaimer-routes/home/midweek-meeting-overseer/participation/cbs-reader/CbsReader";
import MidweekMeetingOverseerSchedulePage from "@proclaimer-routes/home/midweek-meeting-overseer/schedule/Schedule";
import EditMidweekAssignmentPage from "@proclaimer-routes/home/midweek-meeting-overseer/schedule/edit-assignment/EditMidweekAssignment";
import AvSchedulePage from "@proclaimer-routes/home/av-overseer/schedule/AvSchedule";
import EditAvAssignmentPage from "@proclaimer-routes/home/av-overseer/schedule/edit-assignment/EditAvAssignment";
import AvParticipationPage from "@proclaimer-routes/home/av-overseer/participation/Participation";
import AvParticipationTypePage from "@proclaimer-routes/home/av-overseer/participation/participation-type/AvParticipationType";
import ParticipantsPage from "@proclaimer-routes/home/av-overseer/participants/Participants";
import RemindersPage from "@proclaimer-routes/home/reminders/Reminders";
import RemindersAudioVideoPage from "@proclaimer-routes/home/reminders/audio-video/AudioVideo";
import RemindersWeekendMeetingPage from "@proclaimer-routes/home/reminders/weekend-meeting/WeekendMeeting";
import HomeMidweekMeetingPage from "@proclaimer-routes/home/reminders/midweek-meeting/MidweekMeeting";
import DataSharingPage from "@proclaimer-routes/home/data-sharing/DataSharing";
import MinistryTimePage from "@proclaimer-routes/home/ministry-time/MinistryTime";
import WatchtowerToolPage from "@proclaimer-routes/home/watchtower/Watchtower";
import MeetingAttendancePage from "@proclaimer-routes/home/meeting-attendance/MeetingAttendance";
import { Icon } from "@amodeo/proclaimer/ui/components/icons/Icon";
import { useOrientation } from "@amodeo/proclaimer/util/hooks/use-orientation";
// import { getPlatforms } from "@ionic/react";

function App() {
  const isPortrait = useOrientation();
  const layout = isPortrait ? "icon-top" : "icon-start";
  const className = isPortrait ? "" : "ion-padding-end";

  return (
    <IonTabs>
      <CongregationGuard
        renderPublisherSelect={(onPublisherSelected) => (
          <PublisherSelectContent onPublisherSelected={onPublisherSelected} />
        )}
        renderPublisherSignIn={(publisher) => <PublisherSignIn publisher={publisher} />}
      />
      <IonRouterOutlet>
        <Redirect exact path="/" to="/home" />
        <Route path="/home" component={HomePage} exact />
        <Route path="/home/events" component={HomeEventsPage} exact />
        <Route path="/home/events/edit/:event_id?" component={EditEventPage} exact />
        <Route path="/home/assignments" component={AssignmentsPage} exact />
        <Route path="/home/cleaning" component={HomeCleaningPage} exact />
        <Route path="/home/reports" component={ReportsPage} exact />
        <Route path="/home/secretary" component={SecretaryPage} exact />
        <Route path="/home/secretary/publishers" component={SecretaryPublishersPage} exact />
        <Route
          path="/home/secretary/publishers/:publisher_id"
          component={PublisherDetailsPage}
          exact
        />
        <Route
          path="/home/secretary/publishers/:publisher_id/reports"
          component={SecretaryPublisherReportsPage}
          exact
        />
        <Route
          path="/home/secretary/publishers/:publisher_id/assignments"
          component={PublisherAssignmentsPage}
          exact
        />
        <Route
          path="/home/secretary/publishers/:publisher_id/participation"
          component={PublisherParticipationPage}
          exact
        />
        <Route path="/home/secretary/pioneers" component={SecretaryPioneersPage} exact />
        <Route
          path="/home/secretary/auxiliary-pioneers"
          component={SecretaryAuxiliaryPioneersPage}
          exact
        />
        <Route
          path="/home/secretary/auxiliary-pioneers/:publisher_id"
          component={SecretaryAuxiliaryPioneerDetailsPage}
          exact
        />
        <Route path="/home/secretary/groups" component={GroupsPage} exact />
        <Route path="/home/secretary/groups/:group_id" component={GroupDetailsPage} exact />
        <Route path="/home/secretary/reorganise-groups" component={ReorganiseGroupsPage} exact />
        <Route
          path="/home/secretary/reorganise-groups/:group_id"
          component={ReorganisedGroupDetailsPage}
          exact
        />
        <Route path="/home/secretary/branch-report" component={BranchReportPage} exact />
        <Route path="/home/secretary/co-visit-info" component={CoVisitInfoPage} exact />
        <Route path="/home/secretary/missing-details" component={MissingDetailsPage} exact />
        <Route path="/home/secretary/reports" component={SecretaryReportsPage} exact />
        <Route
          path="/home/secretary/reports/missing-reports"
          component={SecretaryReportsMissingReportsPage}
          exact
        />
        <Route
          path="/home/secretary/reports/missing-reports/:publisher_id"
          component={SecretaryReportsPublisherRecordPage}
          exact
        />
        <Route
          path="/home/secretary/reports/records"
          component={SecretaryReportsRecordsPage}
          exact
        />
        <Route
          path="/home/secretary/reports/branch-report"
          component={SecretaryReportsBranchReportPage}
          exact
        />
        <Route
          path="/home/secretary/reactivated-publishers"
          component={ReactivatedPublishersPage}
          exact
        />
        <Route path="/home/congregation-admin" component={CongregationAdminPage} exact />
        <Route path="/home/congregation-admin/auth-users" component={AuthUsersPage} exact />
        <Route path="/home/congregation-admin/permissions" component={PermissionsPage} exact />
        <Route
          path="/home/congregation-admin/permissions/cleaning"
          component={CleaningPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/reports"
          component={ReportsPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/secretary"
          component={SecretaryPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/elder"
          component={ElderPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/ministerial-servant"
          component={MinisterialServantPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/midweek-meeting-overseer"
          component={MidweekMeetingOverseerPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/service-overseer"
          component={ServiceOverseerPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/cobe"
          component={CobePermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/territory-servant"
          component={TerritoryServantPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/av-overseer"
          component={AvOverseerPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/speaker"
          component={SpeakerPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/weekend"
          component={WeekendPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/reminders"
          component={RemindersPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/events"
          component={EventsPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/watchtower"
          component={WatchtowerPermissionsPage}
          exact
        />
        <Route
          path="/home/congregation-admin/permissions/meeting-attendance"
          component={MeetingAttendancePermissionsPage}
          exact
        />
        <Route path="/home/elder" component={ElderPage} exact />
        <Route path="/home/elder/contacts-list" component={ContactsListPage} exact />
        <Route path="/home/elder/pdfs" component={PdfsPage} exact />
        <Route path="/home/elder/pdfs/groups" component={GroupsPdfPage} exact />
        <Route
          path="/home/elder/pdfs/speaker-schedule"
          component={ElderSpeakerSchedulePage}
          exact
        />
        <Route path="/home/elder/cleaning-schedule" component={CleaningSchedulePage} exact />
        <Route path="/home/elder/audio-video" component={AudioVideoPage} exact />
        <Route path="/home/elder/reports" component={ElderReportsPage} exact />
        <Route path="/home/elder/reports/publishers" component={ElderPublishersPage} exact />
        <Route
          path="/home/elder/reports/publishers/:publisher_id"
          component={ElderPublisherDetailPage}
          exact
        />
        <Route path="/home/elder/midweek-meeting" component={ElderMidweekMeetingPage} exact />
        <Route path="/home/midweek-meeting-overseer" component={MidweekMeetingOverseerPage} exact />
        <Route
          path="/home/midweek-meeting-chairman/:week_id?"
          component={MidweekMeetingChairmanPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation"
          component={ParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/chairman"
          component={ChairmanParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/prayer"
          component={PrayerParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/treasures"
          component={TreasuresParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/gems"
          component={GemsParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/bible-reading"
          component={BibleReadingParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/apply"
          component={ApplyParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/talk"
          component={TalkParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/assistant"
          component={AssistantParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/counselor"
          component={CounselorParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/living"
          component={LivingParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/cbs-conductor"
          component={CbsConductorParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/participation/cbs-reader"
          component={CbsReaderParticipationPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/schedule/:week_id/assignment/:assignment_id"
          component={EditMidweekAssignmentPage}
          exact
        />
        <Route
          path="/home/midweek-meeting-overseer/schedule/:week_id?"
          component={MidweekMeetingOverseerSchedulePage}
          exact
        />
        <Route path="/home/service-overseer" component={ServiceOverseerPage} exact />
        <Route path="/home/service-overseer/map" component={ServiceOverseerMapPage} exact />
        <Route path="/home/service-overseer/map-log" component={MapLogPage} exact />
        <Route path="/home/service-overseer/map-log/:map_id" component={MapLogDetailPage} exact />
        <Route path="/home/service-overseer/map-log/bulk-entry" component={BulkEntryPage} exact />
        <Route path="/home/service-overseer/map-tags" component={MapTagsPage} exact />
        <Route path="/home/service-overseer/map-tags/:tag_id" component={MapTagDetailPage} exact />
        <Route path="/home/service-overseer/pdfs" component={ServiceOverseerPdfsPage} exact />
        <Route path="/home/service-overseer/do-not-calls" component={DoNotCallsPage} exact />
        <Route path="/home/service-overseer/map-checkout" component={MapCheckoutPage} exact />
        <Route
          path="/home/service-overseer/map-checkout/:publisher_id"
          component={MapCheckoutDetailPage}
          exact
        />
        <Route path="/home/cobe" component={CobePage} exact />
        <Route path="/home/territory-servant" component={TerritoryServantPage} exact />
        <Route path="/home/speaker" component={SpeakerPage} exact />
        <Route path="/home/speaker/schedule/:week_id?" component={SpeakerSchedulePage} exact />
        <Route path="/home/speaker/schedule/:week_id/edit" component={SpeakerEditTalkPage} exact />
        <Route
          path="/home/speaker/schedule/:week_id/add-outgoing-speaker/:host_congregation_id?"
          component={AddOutgoingSpeakerPage}
          exact
        />
        <Route path="/home/speaker/local-speakers" component={LocalSpeakersPage} exact />
        <Route
          path="/home/speaker/local-speakers/:speaker_id"
          component={LocalSpeakerDetailPage}
          exact
        />
        <Route path="/home/speaker/visiting-speakers" component={VisitingSpeakersPage} exact />
        <Route
          path="/home/speaker/visiting-speakers/:speaker_id"
          component={VisitingSpeakerDetailPage}
          exact
        />
        <Route path="/home/speaker/pdf" component={SpeakerPdfPage} exact />
        <Route path="/home/weekend" component={WeekendPage} exact />
        <Route
          path="/home/weekend/schedule/:week_id/assignment/:assignment_id"
          component={WeekendAssignmentDetailPage}
          exact
        />
        <Route path="/home/weekend/schedule/:week_id?" component={WeekendSchedulePage} exact />
        <Route path="/home/weekend/participation" component={WeekendParticipationPage} exact />
        <Route
          path="/home/weekend/participation/:participation_id"
          component={WeekendParticipationTypePage}
          exact
        />
        <Route path="/home/av-overseer" component={AvOverseerPage} exact />
        <Route
          path="/home/av-overseer/schedule/:week_id/assignment/:assignment_id"
          component={EditAvAssignmentPage}
          exact
        />
        <Route path="/home/av-overseer/schedule/:week_id?" component={AvSchedulePage} exact />
        <Route path="/home/av-overseer/participants" component={ParticipantsPage} exact />
        <Route path="/home/av-overseer/participation" component={AvParticipationPage} exact />
        <Route
          path="/home/av-overseer/participation/:participation_id"
          component={AvParticipationTypePage}
          exact
        />
        <Route path="/home/super-admin" component={SuperAdminPage} exact />
        <Route path="/home/super-admin/clam-data" component={ClamDataPage} exact />
        <Route path="/home/super-admin/outlines" component={OutlineManagementPage} exact />
        <Route path="/home/reminders" component={RemindersPage} exact />
        <Route
          path="/home/reminders/audio-video/:week_id?"
          component={RemindersAudioVideoPage}
          exact
        />
        <Route
          path="/home/reminders/weekend-meeting/:week_id?"
          component={RemindersWeekendMeetingPage}
          exact
        />
        <Route
          path="/home/reminders/midweek-meeting/:week_id?"
          component={HomeMidweekMeetingPage}
          exact
        />
        <Route path="/home/data-sharing" component={DataSharingPage} exact />
        <Route path="/home/ministry-time" component={MinistryTimePage} exact />
        <Route path="/home/meeting-attendance/:week_id?" component={MeetingAttendancePage} exact />
        <Route path="/home/watchtower" component={WatchtowerToolPage} exact />
        {/* MINISTRY */}
        <Route path="/ministry" component={MinistryPage} exact />
        <Route path="/ministry/door-to-door" component={DoorToDoorPage} exact />
        <Route path="/ministry/letter-writing" component={LetterWritingPage} exact />
        <Route path="/ministry/maps" component={MapsPage} exact />
        <Route path="/ministry/maps/detail/:map_id/:file_type" component={MapDetailPage} exact />
        <Route path="/ministry/schedule" component={SchedulePage} exact />
        {/* SCHEDULES */}
        <Route path="/schedules" component={SchedulesPage} exact />
        <Route path="/schedules/midweek-meeting/:week_id?" component={MidweekMeetingPage} exact />
        <Route
          path="/schedules/midweek-meeting/:week_id/assignment/:assignment_id?"
          component={EditMidweekAssignmentPage}
          exact
        />
        <Route
          path="/schedules/midweek-meeting/:week_id/av-assignment/:assignment_id"
          component={EditAvAssignmentPage}
          exact
        />
        <Route path="/schedules/weekend-meeting/:week_id?" component={WeekendMeetingPage} exact />
        <Route
          path="/schedules/weekend-meeting/:week_id/assignment/:assignment_id"
          component={WeekendAssignmentDetailPage}
          exact
        />
        <Route
          path="/schedules/weekend-meeting/:week_id/av-assignment/:assignment_id"
          component={EditAvAssignmentPage}
          exact
        />
        <Route
          path="/schedules/weekend-meeting/:week_id/public-talk"
          component={SpeakerEditTalkPage}
          exact
        />
        <Route
          path="/schedules/weekend-meeting/:week_id/add-outgoing-speaker/:host_congregation_id?"
          component={AddOutgoingSpeakerPage}
          exact
        />
        <Route path="/schedules/av-attendants/:week_id?" component={AvAttendantsPage} exact />
        <Route path="/schedules/events" component={EventsPage} exact />
        <Route path="/schedules/cleaning" component={CleaningPage} exact />
        {/* PUBLISHERS */}
        <Route path="/publishers" component={PublishersPage} exact />
        <Route path="/publishers/all" component={AllPublishersPage} exact />
        <Route path="/publishers/all/:publisher_id" component={AllPublishersDetailsPage} exact />
        <Route
          path="/publishers/all/:publisher_id/reports"
          component={AllPublishersReportsPage}
          exact
        />
        <Route
          path="/publishers/all/:publisher_id/assignments"
          component={AllPublishersAssignmentsPage}
          exact
        />
        <Route
          path="/publishers/all/:publisher_id/participation"
          component={AllPublishersParticipationPage}
          exact
        />
        <Route path="/publishers/locations" component={LocationsPage} exact />
        <Route path="/publishers/elders" component={EldersPage} exact />
        <Route path="/publishers/ministerial-servants" component={MinisterialServantsPage} exact />
        <Route path="/publishers/regular-pioneers" component={RegularPioneersPage} exact />
        <Route path="/publishers/groups" component={PublishersGroupsPage} exact />
        {/* SETTINGS */}
        <Route path="/settings" component={SettingsPage} exact />
        <Route path="/settings/appearance" component={AppearancePage} exact />
        <Route path="/settings/profile" component={ProfilePage} exact />
      </IonRouterOutlet>

      <IonTabBar slot="bottom">
        <IonTabButton tab="home" href="/home" layout={layout}>
          <Icon name="home" className={className} />
          <IonLabel>Home</IonLabel>
        </IonTabButton>

        <IonTabButton tab="ministry" href="/ministry" layout={layout}>
          <Icon name="ministry" className={className} />
          <IonLabel>Ministry</IonLabel>
        </IonTabButton>

        <IonTabButton tab="schedules" href="/schedules" layout={layout}>
          <Icon name="schedules" className={className} />
          <IonLabel>Schedules</IonLabel>
        </IonTabButton>

        <IonTabButton tab="publishers" href="/publishers" layout={layout}>
          <Icon name="publishers" className={className} />
          <IonLabel>Publishers</IonLabel>
        </IonTabButton>

        <IonTabButton tab="settings" href="/settings" layout={layout}>
          <Icon name="settings" className={className} />
          <IonLabel>Settings</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
}

export default App;
