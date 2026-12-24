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

/**
 * Toggles Jahia FULL read-only mode via the tools maintenance page (the mechanism
 * driving renderContext.readOnlyStatus, which the JSP branches on).
 *
 * The tools pages reject a request with parameters unless it carries the access token they
 * hand to the logged-in user ("Missing token", HTTP 500, on Jahia 8.2.3.x and later). So the
 * page is first loaded without parameters, as a root user would open it, and its own
 * "enable / disable full read-only mode" link, which carries that token, is followed. The
 * page only links to the opposite state: no link means the mode is already the requested
 * one, which the status line confirms. The token stays out of the Cypress log (log: false,
 * and no URL in any assertion message).
 */
export function setFullReadOnly(enabled: boolean): void {
    const auth = {user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD')};
    cy.request({method: 'GET', url: MAINTENANCE_PAGE, auth, log: false}).then(page => {
        const html = String(page.body);
        const link = html.match(new RegExp(`href="(\\?fullReadOnlyMode=${enabled}&[^"]+)"`));
        if (!link) {
            const status = html.match(/full read-only mode is currently <strong>([A-Z_]+)<\/strong>/);
            expect(status?.[1], 'full read-only mode status').to.eq(enabled ? 'ON' : 'OFF');
            return;
        }

        cy.request({
            method: 'GET',
            url: MAINTENANCE_PAGE + link[1].replace(/&amp;/g, '&'),
            auth,
            log: false,
            failOnStatusCode: false
        }).then(response => {
            expect(response.status, `switching full read-only mode ${enabled ? 'on' : 'off'}`).to.eq(200);
        });
    });
}

export const enableReadOnly = (): void => setFullReadOnly(true);
export const disableReadOnly = (): void => setFullReadOnly(false);

/**
 * Toggles Jahia's LEGACY partial read-only mode (readOnlyMode, not fullReadOnlyMode).
 * Stage 6 verified empirically that this switch does NOT feed
 * renderContext.readOnlyStatus (only the full read-only controller writes it) — it
 * merely blocks edit/contribute/studio/administration. See the 09 spec.
 */
export function setPartialReadOnly(enabled: boolean): void {
    cy.request({
        method: 'GET',
        url: `/modules/tools/maintenance.jsp?readOnlyMode=${enabled}`,
        auth: {user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD')},
        failOnStatusCode: false
    });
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
