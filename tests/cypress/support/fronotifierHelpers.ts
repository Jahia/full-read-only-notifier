import {DocumentNode} from 'graphql';

/**
 * Shared helpers for the Full Read-Only Notifier Cypress specs added by the
 * SUPPORT-646 coverage initiative (05+). The pre-existing specs (01-04) keep their own
 * inline copies untouched.
 */

export const SITE_KEY = 'digitall';
export const WEBSITE_PATH = `/sites/${SITE_KEY}/home.html`;
export const COMPONENT_PARENT = `/sites/${SITE_KEY}/home/footer-1`;
export const COOKIE_NAME = 'full_read_only';
export const BANNER = '[id="froBanner"]';

/* eslint-disable @typescript-eslint/no-var-requires */
export const updateFronotifierSettings: DocumentNode = require('graphql-tag/loader!../fixtures/graphql/mutation/updateFronotifierSettings.graphql');
export const getFronotifierSettings: DocumentNode = require('graphql-tag/loader!../fixtures/graphql/query/getFronotifierSettings.graphql');
export const addFronotifierComponent: DocumentNode = require('graphql-tag/loader!../fixtures/graphql/mutation/addFronotifierComponent.graphql');
export const deleteNode: DocumentNode = require('graphql-tag/loader!../fixtures/graphql/mutation/deleteNode.graphql');
export const publishNode: DocumentNode = require('graphql-tag/loader!../fixtures/graphql/mutation/publishNode.graphql');
/* eslint-enable @typescript-eslint/no-var-requires */

const MAINTENANCE_PAGE = '/modules/tools/maintenance.jsp';

/** A switch of the tools maintenance page: its link parameter and the status line it prints. */
interface MaintenanceSwitch {
    label: string;
    param: string;
    status: RegExp;
}

const FULL_READ_ONLY: MaintenanceSwitch = {
    label: 'full read-only mode',
    param: 'fullReadOnlyMode',
    status: /The full read-only mode is currently <strong>([A-Z_]+)<\/strong>/
};

const PARTIAL_READ_ONLY: MaintenanceSwitch = {
    label: 'legacy read-only mode',
    param: 'readOnlyMode',
    status: /The read-only mode is currently <strong>([A-Z_]+)<\/strong>/
};

/**
 * Switches a mode of the tools maintenance page on or off, and asserts the page then reports it.
 *
 * The tools pages reject a request with parameters unless it carries the access token they
 * hand to the logged-in user ("Missing token", HTTP 500, on Jahia 8.2.3.x and later). So the
 * page is first loaded without parameters, as a root user would open it, and its own
 * "enable / disable" link for that mode, which carries that token, is followed. The page only
 * links to the opposite state: when the status line already reports the requested state,
 * nothing is sent. The token stays out of the Cypress log (log: false, and no URL in any
 * assertion message).
 */
function switchMaintenanceMode(modeSwitch: MaintenanceSwitch, enabled: boolean): void {
    const auth = {user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD')};
    const expected = enabled ? 'ON' : 'OFF';
    const statusOf = (body: unknown): string | undefined => String(body).match(modeSwitch.status)?.[1];

    cy.request({method: 'GET', url: MAINTENANCE_PAGE, auth, log: false}).then(page => {
        if (statusOf(page.body) === expected) {
            return;
        }

        const link = String(page.body).match(new RegExp(`href="(\\?${modeSwitch.param}=${enabled}&[^"]+)"`));
        expect(link !== null, `link to switch ${modeSwitch.label} ${expected}`).to.eq(true);
        cy.request({
            method: 'GET',
            url: MAINTENANCE_PAGE + (link as RegExpMatchArray)[1].replace(/&amp;/g, '&'),
            auth,
            log: false,
            failOnStatusCode: false
        }).then(response => {
            expect(response.status, `switching ${modeSwitch.label} ${expected}`).to.eq(200);
            expect(statusOf(response.body), `${modeSwitch.label} status`).to.eq(expected);
        });
    });
}

/**
 * Toggles Jahia FULL read-only mode via the tools maintenance page (the mechanism
 * driving renderContext.readOnlyStatus, which the JSP branches on).
 */
export function setFullReadOnly(enabled: boolean): void {
    switchMaintenanceMode(FULL_READ_ONLY, enabled);
}

export const enableReadOnly = (): void => setFullReadOnly(true);
export const disableReadOnly = (): void => setFullReadOnly(false);

/**
 * Toggles Jahia's LEGACY partial read-only mode (readOnlyMode, not fullReadOnlyMode), which
 * blocks the edit/contribute/studio/administration modes. Spec 09 checks that this mode does
 * not show the notifier banner, which follows the full read-only status only.
 */
export function setPartialReadOnly(enabled: boolean): void {
    switchMaintenanceMode(PARTIAL_READ_ONLY, enabled);
}

/** Writes the notifier settings via the module's own (sanitizing) GraphQL mutation. */
export function writeSettings(contentOff: string, contentOn: string): void {
    cy.apollo({
        mutation: updateFronotifierSettings,
        variables: {siteKey: SITE_KEY, contentOff, contentOn}
    });
}

/** Publishes the site-level fronotifier settings node so LIVE pages see the values. */
export function publishSettingsNode(): void {
    cy.apollo({
        mutation: publishNode,
        variables: {path: `/sites/${SITE_KEY}/fronotifier`}
    });
}

/** Best-effort delete (does not fail when the node does not exist). */
export function bestEffortDelete(path: string): void {
    cy.request({
        method: 'POST',
        url: '/modules/graphql',
        body: {
            query: `mutation { jcr(workspace: EDIT) { mutateNode(pathOrId: "${path}") { delete } } }`
        },
        auth: {user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD')},
        failOnStatusCode: false,
        log: false
    });
}

/**
 * Adds a jnt:full_read_only_notifier component under the home footer and publishes the
 * parent so the notifier script is injected into live pages. Removes any leftover node
 * from a previous run first.
 */
export function addAndPublishComponent(componentName: string): void {
    bestEffortDelete(`${COMPONENT_PARENT}/${componentName}`);
    cy.apollo({
        mutation: addFronotifierComponent,
        variables: {parentPath: COMPONENT_PARENT, name: componentName}
    });
    cy.apollo({
        mutation: publishNode,
        variables: {path: COMPONENT_PARENT}
    });
}

/** Deletes the component and republishes the parent so LIVE is cleaned up too. */
export function removeAndPublishComponent(componentName: string): void {
    cy.apollo({
        mutation: deleteNode,
        variables: {path: `${COMPONENT_PARENT}/${componentName}`}
    });
    cy.apollo({
        mutation: publishNode,
        variables: {path: COMPONENT_PARENT}
    });
}

/** Raw (non-Apollo) GraphQL POST as root — used to probe schema shape and workspaces. */
export function rawGraphQl(query: string): Cypress.Chainable<
    Cypress.Response<{
        data?: Record<string, unknown> | null
        errors?: Array<{ message: string }>
    }>
> {
    return cy.request({
        method: 'POST',
        url: '/modules/graphql',
        body: {query},
        auth: {user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD')},
        failOnStatusCode: false
    });
}
