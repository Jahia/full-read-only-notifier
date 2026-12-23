# Full Read-Only Notifier

## Overview

This module displays a transient banner notification to users when a Jahia DX instance enters or exits full read-only mode. Each state transition is shown only once per browser session (tracked via cookie), so users are informed without being repeatedly interrupted.

Two notifications are configurable per site:
- **Read-only ON** — shown once when the instance enters read-only mode
- **Read-only OFF** — shown once when the instance returns to normal mode

## Requirements

| Requirement | Version |
|---|---|
| Jahia | ≥ 8.2.3.11 |
| `app-shell` | ≥ 4.1 |
| `graphql-dxm-provider` | ≥ 3.4.0 |
| `richtext-ckeditor5` | any |

`jahia-depends`: `default,siteSettings,graphql-dxm-provider,richtext-ckeditor5,app-shell=4.1`

## Installation

1. Build or download the module JAR.
2. Deploy it to your Jahia instance.
3. Activate the module on the target site(s).

## Configuration

Once installed and activated on a site, the notification messages are managed through the Jahia administration UI:

**Administration → Sites → `<site>` → Full Read-Only Notifier**
(`/jahia/administration/{siteKey}/fullReadOnlyNotifierManager`)

The settings panel provides two CKEditor5 WYSIWYG editors:
- **Content On** — HTML message shown when the instance enters read-only mode.
- **Content Off** — HTML message shown when the instance exits read-only mode.

Both fields support full rich-text formatting (bold, italic, links, lists, headings, images, etc.). Settings are stored per site in the JCR under `/sites/{siteKey}/fronotifier`.

If no custom message is configured, built-in default messages are used:
- *On*: "The website is currently in read-only mode, some functionalities might be disabled"
- *Off*: "The website is not in read-only mode anymore"

Settings can also be read and updated via GraphQL:

```graphql
query {
    fronotifierSettings(siteKey: "mySite") {
        contentOn
        contentOff
    }
}
```

```graphql
mutation {
    updateFronotifierSettings(
        siteKey: "mySite"
        contentOn: "<p>The site is currently in read-only mode.</p>"
        contentOff: "<p>The site is back to normal.</p>"
    )
}
```

> Both operations require the `siteAdminUsers` permission.

## How It Works

A lightweight JSP component is rendered on each page. It checks the current read-only status via `renderContext.readOnlyStatus` and manages a `full_read_only` session cookie:

| Server state | Cookie present | Action |
|---|---|---|
| Read-only | No | Show "on" notification, set cookie |
| Read-only | Yes | Do nothing (already notified) |
| Normal | Yes | Show "off" notification, remove cookie |
| Normal | No | Do nothing |

The notification renders as a fixed-position banner (top-right corner) with a dismiss button. It is injected via plain JavaScript with no frontend framework dependency.

## Building

### Prerequisites

- Java 11+
- Maven 3.x
- Node.js v22.6.0 (managed by the Maven frontend plugin)

### Build

```bash
mvn clean install
```

The Maven build installs Node/Yarn automatically, bundles the React admin panel via Vite, and packages everything into an OSGi JAR.

## Known Limitations and Deferred Work

### Architecture: static JCRTemplate lookup

`FullReadOnlyNotifierQueryExtension` and `FullReadOnlyNotifierMutationExtension` both obtain
the JCR session via `JCRTemplate.getInstance()` — a static factory call inherited from the
original implementation. This makes the top-level GraphQL methods untestable without a running
OSGi container.

**Deferred fix**: inject `JCRTemplate` (or a thin wrapper) as an OSGi `@Reference` field so
the full call path can be unit-tested without the package-private seam. This requires adding a
small service-layer abstraction and is deferred to avoid a larger rearchitecture in the current
patch release. The `readSettings` / `writeSettings` package-private helpers introduced in
`2.0.4-SNAPSHOT` provide coverage in the meantime.

### HTML sanitization

Admin-authored HTML (`contentOn` / `contentOff`) is sanitized server-side at write time using
Jsoup's `Safelist.relaxed()` allowlist extended with `class`, `style`, `target`, and `rel`
attributes. This strips `<script>`, inline event handlers, and `javascript:` URIs.

The JSP rendering layer applies an additional output-side control. Both controls must be
maintained independently as defence-in-depth.
