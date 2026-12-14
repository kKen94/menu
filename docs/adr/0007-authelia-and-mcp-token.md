# 0007. Who gets in: Authelia for the app, a token for the MCP server

- **Status:** accepted, 2026-12-13
- **Criteria:** A1, A3, M1

## Context

The app is on the internet (A1), behind a reverse proxy that handles the login with Authelia. An MCP client, however,
cannot follow the redirect to the login page.

## Options

1. **Authelia in front of the pages and the APIs, and a fixed token in the header for the MCP server.** There is no
   login to write in the app.
2. **A login inside the app,** with users and passwords in the database. A piece of security to write and maintain.
3. **OAuth for the MCP server,** with Authelia as the OpenID Connect provider. It is more standard, but needs more
   configuration.

## Decision

Option 1, with two routes on the reverse proxy: everything goes through Authelia, except the `/mcp` path, where the app
checks the token in the `Authorization` header itself. The token never goes in the URL, because URLs end up in logs and
proxies.

## Consequences

- The app has no users or passwords: whoever gets past Authelia is in.
- The app's port is open only to the reverse proxy, because whoever reaches it directly skips Authelia. How this is done
  depends on the machine: the same Docker network as the proxy, or a firewall.
- The token is a secret: it stays out of the repo, is compared in constant time and is changed without touching the
  code.
- The MCP server answers 403 to an invalid `Origin` header, against DNS rebinding.
- **To test before relying on it:** that claude.ai connectors really accept the token in the header. If they do not, a
  new ADR chooses option 3.
- **To test at the first release, on an iPhone:** the login inside the installed PWA, the session that expires while the
  app is open, and the manifest with the icons, which the browser downloads without cookies if the link to the manifest
  lacks `crossorigin="use-credentials"`.
