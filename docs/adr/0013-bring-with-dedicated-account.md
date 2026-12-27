# 0013. Bring directly, with a dedicated account

- **Status:** superseded by [0018](0018-shopping-list-in-the-app.md), 2026-12-27; accepted, 2026-12-13
- **Criteria:** P3, P4

## Context

The chosen ingredients go into the Bring list only through a gesture in the app (P3) or after an explicit yes in chat
(P4): nothing goes out on its own.

## Options

1. **The unofficial Bring REST API, the one open-source integrations use, with a dedicated Bring account** that shares
   the shopping list. Bring does not document it.
2. **The official recipe import.** Bring reads a public page with the recipe data in the schema.org format, and opens
   the app with the ingredients
   ([Bring guide](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration)). However, the
   app's pages sit behind Authelia, and the official button is for partners
   ([Bring, partners](https://getbring.com/en/recipe-partners)).
3. **Copy the list as text** and paste it into Bring by hand.

## Decision

Option 1, with the dedicated account: its credentials open only Bring.

## To be verified before the feature

- What Bring's terms of use say about an undocumented API.
- Which library to use, or whether to write a minimal client on the same endpoints.
- That the dedicated account sees the shared list and can write to it.

## Consequences

- Only one module talks to Bring: if the API changes, the change is made there.
- Every call has a timeout and, if Bring does not answer, a clear error, in the app and in chat.
- If the API stops working, option 3 remains.
