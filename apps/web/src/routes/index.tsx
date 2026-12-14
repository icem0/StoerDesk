import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'

import { App } from '../App'
import { ApiKeysPage } from '../admin/api-keys-page'
import { ApiKeyCreatePage } from '../admin/api-key-create-page'
import { LogsPage } from '../admin/logs-page'
import { ChannelsPage } from '../admin/channels-page'
import { ChannelPage } from '../admin/channel-page'
import { CustomersSettingsPage } from '../admin/customers-settings-page'
import { EmailPage } from '../admin/email-page'
import { AuditPage } from '../admin/audit-page'
import { DeliveryPage } from '../admin/delivery-page'
import { StatusPage as AdminStatusPage } from '../admin/status-page'
import { PortalActivatePage } from '../features/customer/portal-activate-page'
import { PortalTicketPage, PortalTicketsPage } from '../features/customer/portal-tickets-page'
import { PortalAuthPage } from '../features/customer/portal-auth-page'
import { StatusCreatePage } from '../admin/status-create-page'
import { WebhooksPage } from '../admin/webhooks-page'
import { WebhookCreatePage } from '../admin/webhook-create-page'
import { BmaSyncPage } from '../admin/bma-sync-page'
import { BrandingPage } from '../settings/branding-page'
import { DashboardSettingsPage } from '../admin/dashboard-settings-page'
import { MySettingsPage } from '../settings/my-settings-page'
import { NotificationsPage } from '../settings/notifications-page'
import { SettingsPage } from '../settings/settings-page'
import { StickerTemplatePage } from '../settings/sticker-template-page'
import { NotFoundPage } from '../components/not-found-page'
import { RolesPage } from '../admin/roles-page'
import { RoleCreatePage } from '../admin/role-create-page'
import { GroupsPage } from '../admin/groups-page'
import { GroupCreatePage } from '../admin/group-create-page'
import { RouteErrorPage } from '../components/route-error-page'
import { DeadlinesPage } from '../admin/deadlines-page'
import { ContactsPage } from '../admin/contacts-page'
import { ConsentPage } from '../admin/consent-page'
import { LegalPage } from '../admin/legal-page'
import { EscalationPage } from '../admin/escalation-page'
import { EscalationStageCreatePage } from '../admin/escalation-stage-create-page'
import { TicketDefaultsPage } from '../admin/ticket-defaults-page'
import { DetectedErrorsPage } from '../admin/detected-errors-page'
import { DetectedErrorCreatePage } from '../admin/detected-error-create-page'
import { OncallPage } from '../admin/oncall-page'
import { OncallPoolCreatePage } from '../admin/oncall-pool-create-page'
import { TextTemplatesPage } from '../admin/text-templates-page'
import { TextTemplateCreatePage } from '../admin/text-template-create-page'
import { UsersPage } from '../admin/users-page'
import { UserCreatePage } from '../admin/user-create-page'
import { RequireSession } from '../auth/require-session'
import { MyShiftsPage } from '../features/oncall/my-shifts-page'
import { InboxPage } from '../features/notifications/inbox-page'
import { WebPushHelpPage } from '../features/notifications/web-push-help-page'
import { TvPage } from '../features/dashboard/tv-page'
import { StatsPage } from '../features/stats/stats-page'
import { StickerPage } from '../features/objects/sticker-page'
import { ObjectListPage } from '../features/objects/object-list-page'
import { ObjectCreatePage } from '../features/objects/object-create-page'
import { ObjectImportPage } from '../features/objects/object-import-page'
import { ObjectEditPage } from '../features/objects/object-edit-page'
import { InternalCreatePage } from '../features/tickets/internal-create-page'
import { TicketListPage } from '../features/tickets/ticket-list-page'
import { TicketDetailPage } from '../features/tickets/ticket-detail-page'
import { TicketSendPage } from '../features/tickets/ticket-send-page'
import { ReportFormPage } from '../features/tickets/report-form-page'
import { ObjectTicketPage } from '../features/tickets/object-ticket-page'
import { QrLandingPage } from '../features/tickets/qr-landing-page'
import { PublicLegalPage } from '../features/legal/legal-page'
import { TvLegalLinks, WithLegalFooter } from '../features/legal/legal-footer'
import { QrHistoryPage } from '../features/tickets/qr-history-page'
import { StatusPage } from '../features/tickets/status-page'

/**
 * The route table of the application (`apps/web/src/routes/index.tsx`).
 *
 * The table is exported next to the router, so a test can build a memory
 * router from the same routes (WP-M3-13).
 *
 * Two rules keep a wrong address out of the developer page of React Router:
 * the root route carries an `errorElement` (`RouteErrorPage`) and the last
 * child is the catch-all route of the not found page (`NotFoundPage`). The
 * public routes `/m/:token` and `/s/:token` stay outside the shell and are
 * more specific than the catch-all, so a reporter never sees the not found
 * page of the internal app.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        // The dashboard page is gone: the start page is the ticket list. A
        // customer with the role `customer` never reaches it: the frame of the
        // app sends him into his portal (ADR-0061).
        path: '/',
        element: <Navigate replace to="/tickets" />,
      },
      {
        // The administration home is gone (WP-M14-01): every administration
        // module is a link of the settings menu. An old bookmark lands there.
        path: '/admin',
        element: <Navigate replace to="/settings" />,
      },
      {
        path: '/admin/users',
        element: (
          <RequireSession>
            <UsersPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new user (WP-M14-158): the form does not lie
        // below the list of the users any more.
        path: '/admin/users/new',
        element: (
          <RequireSession>
            <UserCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/roles',
        element: (
          <RequireSession>
            <RolesPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new role (WP-M14-159): the form does not lie
        // below the list of the roles any more.
        path: '/admin/roles/new',
        element: (
          <RequireSession>
            <RoleCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/groups',
        element: (
          <RequireSession>
            <GroupsPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new group (WP-M14-160): the form does not lie
        // below the list of the groups any more.
        path: '/admin/groups/new',
        element: (
          <RequireSession>
            <GroupCreatePage />
          </RequireSession>
        ),
      },
      {
        // The audit log of the installation (ADR-0075).
        path: '/admin/logs',
        element: (
          <RequireSession>
            <LogsPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/api-keys',
        element: (
          <RequireSession>
            <ApiKeysPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new API key (WP-M14-164): the form does not lie
        // above the list of the keys any more.
        path: '/admin/api-keys/new',
        element: (
          <RequireSession>
            <ApiKeyCreatePage />
          </RequireSession>
        ),
      },
      {
        // The mailbox of the instance (ADR-0046): the SMTP connection, the
        // sender, the templates of the messages and the test mail.
        path: '/admin/email',
        element: (
          <RequireSession>
            <EmailPage />
          </RequireSession>
        ),
      },
      {
        // The switch of the customer portal (§19.13, ADR-0062): the
        // administration decides whether the instance has a customer portal and
        // whether a customer may register himself.
        path: '/admin/customers',
        element: (
          <RequireSession>
            <CustomersSettingsPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/channels',
        element: (
          <RequireSession>
            <ChannelsPage />
          </RequireSession>
        ),
      },
      {
        // Jeder Kanal hat seine eigene Seite (WP-M29-05): das Formular von
        // ChannelCard, das vorher auf der Kanalseite alle Kanäle auf einmal
        // zeigte, rendert hier genau einen Kanal.
        path: '/admin/channels/:kind',
        element: (
          <RequireSession>
            <ChannelPage />
          </RequireSession>
        ),
      },
      {
        // The legal data of the instance (ADR-0081, WP-M56-02).
        path: '/admin/legal',
        element: (
          <RequireSession>
            <LegalPage />
          </RequireSession>
        ),
      },
      {
        // The consent banner and its service register (ADR-0084, WP-M58-02).
        path: '/admin/consent',
        element: (
          <RequireSession>
            <ConsentPage />
          </RequireSession>
        ),
      },
      {
        // The contacts of the objects (ADR-0076, WP-M51-02).
        path: '/admin/contacts',
        element: (
          <RequireSession>
            <ContactsPage />
          </RequireSession>
        ),
      },
      {
        // The protocol of the instance (ADR-0071): who did what and when.
        path: '/admin/protocol',
        element: (
          <RequireSession>
            <AuditPage />
          </RequireSession>
        ),
      },
      {
        // The delivery problems of §11.8 (WP-M14-161b): the failing channels,
        // the lost messages and the quittature of a problem.
        path: '/admin/delivery',
        element: (
          <RequireSession>
            <DeliveryPage />
          </RequireSession>
        ),
      },
      {
        // The status administration of WP-M14-37: the ticket statuses are
        // configuration (`specs/07-escalation.md` §7.9), the table of
        // `ticket_statuses` is created and edited here.
        path: '/admin/statuses',
        element: (
          <RequireSession>
            <AdminStatusPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new status (WP-M14-166): the form does not lie
        // below the table of the statuses any more.
        path: '/admin/statuses/new',
        element: (
          <RequireSession>
            <StatusCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/webhooks',
        element: (
          <RequireSession>
            <WebhooksPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new webhook (WP-M14-165): the form does not lie
        // above the list of the webhooks any more.
        path: '/admin/webhooks/new',
        element: (
          <RequireSession>
            <WebhookCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/bma-sync',
        element: (
          <RequireSession>
            <BmaSyncPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/deadlines',
        element: (
          <RequireSession>
            <DeadlinesPage />
          </RequireSession>
        ),
      },
      {
        // The administration of stages, rules and actions is called „Workflow“
        // (ADR-0065 §3.11); the internal names (API, tables, export format)
        // keep the word escalation.
        path: '/admin/workflow',
        element: (
          <RequireSession>
            <EscalationPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new escalation stage (WP-M14-169): the form does
        // not lie below the list of the stages any more.
        path: '/admin/workflow/stages/new',
        element: (
          <RequireSession>
            <EscalationStageCreatePage />
          </RequireSession>
        ),
      },
      {
        // The former address of the workflow page: an old bookmark lands on
        // the new one.
        path: '/admin/escalation',
        element: <Navigate replace to="/admin/workflow" />,
      },
      {
        path: '/admin/escalation/stages/new',
        element: <Navigate replace to="/admin/workflow/stages/new" />,
      },
      {
        path: '/admin/defaults',
        element: (
          <RequireSession>
            <TicketDefaultsPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/detected-errors',
        element: (
          <RequireSession>
            <DetectedErrorsPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new detected error (WP-M14-163): the form does
        // not lie above the list of the catalog any more.
        path: '/admin/detected-errors/new',
        element: (
          <RequireSession>
            <DetectedErrorCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/oncall',
        element: (
          <RequireSession>
            <OncallPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new readiness pool (WP-M14-168): the form does
        // not lie below the list of the pools any more.
        path: '/admin/oncall/pools/new',
        element: (
          <RequireSession>
            <OncallPoolCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/oncall',
        element: (
          <RequireSession>
            <MyShiftsPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/text-templates',
        element: (
          <RequireSession>
            <TextTemplatesPage />
          </RequireSession>
        ),
      },
      {
        // The own page of the new fault type (WP-M14-162): the form does not
        // lie above the list of the fault types any more.
        path: '/admin/text-templates/new',
        element: (
          <RequireSession>
            <TextTemplateCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/branding',
        element: (
          <RequireSession>
            <BrandingPage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/sticker-template',
        element: (
          <RequireSession>
            <StickerTemplatePage />
          </RequireSession>
        ),
      },
      {
        path: '/admin/dashboard',
        element: (
          <RequireSession>
            <DashboardSettingsPage />
          </RequireSession>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequireSession>
            <SettingsPage />
          </RequireSession>
        ),
      },
      {
        path: '/settings/me',
        element: (
          <RequireSession>
            <MySettingsPage />
          </RequireSession>
        ),
      },
      {
        // The own channels of §11.12 (WP-M14-10): the Telegram section asks the
        // session-only linking routes of WP-M14-09 for a code and shows the
        // account after the redemption.
        path: '/settings/notifications',
        element: (
          <RequireSession>
            <NotificationsPage />
          </RequireSession>
        ),
      },
      {
        // The inbox of the signed-in user (WP-M14-120d): the messages that the
        // internal layer recorded before they left to the external channels.
        path: '/notifications',
        element: (
          <RequireSession>
            <InboxPage />
          </RequireSession>
        ),
      },
      {
        // The setup guide of web push (VAPID): the inbox links its message
        // about a missing server configuration to this page.
        path: '/help/web-push',
        element: (
          <RequireSession>
            <WebPushHelpPage />
          </RequireSession>
        ),
      },
      {
        path: '/objects/stickers',
        element: (
          <RequireSession>
            <StickerPage />
          </RequireSession>
        ),
      },
      {
        path: '/objects',
        element: (
          <RequireSession>
            <ObjectListPage />
          </RequireSession>
        ),
      },
      {
        path: '/objects/create',
        element: (
          <RequireSession>
            <ObjectCreatePage />
          </RequireSession>
        ),
      },
      {
        // The CSV import page keeps the office spreadsheet in the browser (WP-M10-14);
        // the API only ever sees the posted file text.
        path: '/objects/import',
        element: (
          <RequireSession>
            <ObjectImportPage />
          </RequireSession>
        ),
      },
      {
        path: '/objects/:objectNo/edit',
        element: (
          <RequireSession>
            <ObjectEditPage />
          </RequireSession>
        ),
      },
      {
        path: '/tickets/create',
        element: (
          <RequireSession>
            <InternalCreatePage />
          </RequireSession>
        ),
      },
      {
        path: '/tickets',
        element: (
          <RequireSession>
            <TicketListPage />
          </RequireSession>
        ),
      },
      {
        path: '/stats',
        element: (
          <RequireSession>
            <StatsPage />
          </RequireSession>
        ),
      },
      {
        path: '/tickets/:ticketNo',
        element: (
          <RequireSession>
            <TicketDetailPage />
          </RequireSession>
        ),
      },
      {
        // The prepared send view of a ticket (WP-M14-22): it replaces the
        // former e-mail and pdf views at `/email` and `/pdf`.
        path: '/tickets/:ticketNo/send',
        element: (
          <RequireSession>
            <TicketSendPage />
          </RequireSession>
        ),
      },
      {
        // The update page of the retired host update (WP-M2-44) is gone: the
        // update menu lives in the version badge of the header (WP-M3-10). An
        // old bookmark lands on the settings menu instead of a 404.
        path: '/admin/update',
        element: <Navigate replace to="/settings" />,
      },
      {
        // Every address that does not exist shows the not found page of the
        // application instead of the developer page of React Router.
        path: '*',
        element: (
          <RequireSession>
            <NotFoundPage />
          </RequireSession>
        ),
      },
    ],
  },
  // A QR reporter has no session: `/m/:token` is deliberately outside the `App` shell, so
  // it never renders the login form of `Shell` (WP-M2-05, specs/06-report-form.md §7.2).
  // The scan of a code opens the **landing page** of the object (WP-M38-03, ADR-0061):
  // the open tickets of the object come first, the report form is one tap away.
  {
    path: '/m/:token',
    element: <QrLandingPage />,
  },
  // The history of the object (WP-M51-01, ADR-0076 §4).
  {
    path: '/m/:token/historie',
    element: (
      <WithLegalFooter>
        <QrHistoryPage />
      </WithLegalFooter>
    ),
  },
  {
    path: '/m/:token/neu',
    element: <ReportFormPage />,
  },
  // The public view of an open ticket of the object (WP-M38-02, ADR-0061): the
  // QR code of the object is the capability — it lies outside the shell like
  // the report form, because a reporter never sees the login form.
  {
    path: '/m/:token/tickets/:ticketNo',
    element: (
      <WithLegalFooter>
        <ObjectTicketPage />
      </WithLegalFooter>
    ),
  },
  // The status link of the confirmation page is public as well: a reporter has no
  // session, so `/s/:token` stays outside the `Shell` (WP-M2-06b, PLAN §10).
  {
    path: '/s/:token',
    element: (
      <WithLegalFooter>
        <StatusPage />
      </WithLegalFooter>
    ),
  },
  // The wall display has no session either: `/tv/:token` is public, outside the
  // `Shell`, and more specific than the catch-all (WP-M9-16, specs/11-dashboard.md §11.7).
  {
    path: '/tv/:token',
    element: (
      <>
        <TvPage />
        <TvLegalLinks />
      </>
    ),
  },

  // The portal of the customer (`specs/19-customer-portal.md` §19.3): its pages lie
  // outside the shell, like the report form — a customer never sees the menu of
  // the office.
  { path: '/portal/auth', element: <PortalAuthPage /> },
  // The public legal pages (ADR-0081 §2, WP-M56-03): outside the shell, no session.
  { path: '/impressum', element: <PublicLegalPage kind="imprint" /> },
  { path: '/datenschutz', element: <PublicLegalPage kind="privacy" /> },
  // The landing page of the customer (ADR-0061): the open tickets first, the
  // closed ones below — and exactly one open ticket opens its detail.
  {
    path: '/portal',
    element: (
      <WithLegalFooter>
        <PortalTicketsPage />
      </WithLegalFooter>
    ),
  },
  {
    path: '/portal/activate/:token',
    element: (
      <WithLegalFooter>
        <PortalActivatePage />
      </WithLegalFooter>
    ),
  },
  {
    path: '/portal/tickets',
    element: (
      <WithLegalFooter>
        <PortalTicketsPage />
      </WithLegalFooter>
    ),
  },
  {
    path: '/portal/tickets/:ticketNo',
    element: (
      <WithLegalFooter>
        <PortalTicketPage />
      </WithLegalFooter>
    ),
  },
]

export const router = createBrowserRouter(routes)
