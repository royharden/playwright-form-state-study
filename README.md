# Playwright form-state study

A synthetic HTML form and keyboard test for accessible validation and status
messages. Blank and whitespace-only input display “Name is required”. A valid
synthetic name displays “Saved: Ada”, and a subsequent blank submission clears
the stale success state. The test checks focus order, keyboard submission, and
the exact accessible roles and names using the included HTML fixture.

Open form.html locally to inspect the form. It loads no remote resources.
The automated check uses Playwright's page.setContent with the same file and
expects about:blank, zero requests and no new local listeners. The negative
control hides the alert and checks that the corresponding assertion fails.

## Setup and execution boundary

The lockfile pins Playwright and playwright-core to 1.64.1. Node.js 20 or later is
required. With the packages already in a local npm cache,
npm ci --offline --ignore-scripts installs the locked JavaScript dependencies.
The browser test additionally requires an existing compatible Linux Chromium and
Chromium Headless Shell revision 1248, browser 156.0.8078.4. This project contains
no browser binaries. Use the PLAYWRIGHT_BROWSERS_PATH directory that holds the
verified browser installation, with browser downloads disabled.

Run form_state.mjs only through a verified external OS isolation launcher that
enforces inherited connect and bind denial for the complete browser process
tree, keeps Chromium sandboxing enabled, and gives the run an isolated,
temporary profile and cache. Stop before launch if any prerequisite cannot be
verified. node --check form_state.mjs checks syntax without launching a browser.

The original October 30, 2026 study recorded an isolated browser pass and a
separate reviewer rerun. Publication staging checked the recovered source,
dependency metadata and syntax. It did not repeat the browser execution.

## Upstream attribution

Playwright is an Apache-2.0 dependency from Microsoft. The study uses its
published API and refers to the v1.64.1 source at commit
cfe490d941f992655948eee8fd4fd94e1c4234bf. See
https://github.com/microsoft/playwright/tree/cfe490d941f992655948eee8fd4fd94e1c4234bf
and the dependency's exact LICENSE and NOTICE under notices/.
