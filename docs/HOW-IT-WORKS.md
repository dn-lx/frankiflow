# How the FrankiFlow website works

> **Which version is this?** This guide describes commit `81df841` (10 December 2026, branch `develop`). The website is being redesigned right now, so some files may have changed since.

This guide is for a beginner who wants to direct an AI coding agent. It uses short sentences. Each technical word is explained in the [glossary](#13-glossary).

## Contents

1. [The short version](#1-the-short-version)
2. [The whole system](#2-the-whole-system)
3. [Folder map](#3-folder-map)
4. [How pages load their files](#4-how-pages-load-their-files)
5. [Where does a text on screen come from?](#5-where-does-a-text-on-screen-come-from)
6. [The database](#6-the-database)
7. [Three stories, step by step](#7-three-stories-step-by-step)
8. [How a price is calculated](#8-how-a-price-is-calculated)
9. [I want to change X, open file Y](#9-i-want-to-change-x-open-file-y)
10. [Every file in public/assets](#10-every-file-in-publicassets)
11. [How to run and test it](#11-how-to-run-and-test-it)
12. [Leftovers and traps](#12-leftovers-and-traps)
13. [Glossary](#13-glossary)
14. [Five example prompts for a coding agent](#14-five-example-prompts-for-a-coding-agent)

## 1. The short version

The project is three things in one:

| Part | Address on the site | What it does |
| --- | --- | --- |
| Company website | `/` (German), `/en/` (English), service pages | Shows what FrankiFlow offers. Has a contact form. |
| Quote calculator | `/calculator/` | Visitor picks a service and size, sees a price, downloads a PDF, sends an enquiry. |
| Admin area | `/admin/` | The owner signs in, edits texts, prices, photos and checklists, and reads enquiries. |

There is **no framework** (no React, no build tool for the pages). Each page is a plain HTML file. It loads some CSS files (looks) and JavaScript files (behaviour).

## 2. The whole system

```mermaid
flowchart LR
  subgraph Browser["Visitor's browser"]
    Pages["HTML, CSS and JavaScript"]
  end

  subgraph Netlify["Netlify: the web host"]
    Static["Static files from the public folder"]
    AuthFn["Function neon-auth"]
    MailFn["Function frankiflow-email"]
    MediaFn["Function media"]
    Blobs[("Netlify Blobs: uploaded photos")]
  end

  subgraph Neon["Neon: database service"]
    Auth["Neon Auth: logins"]
    API["Neon Data API"]
    DB[("Postgres database")]
  end

  Resend["Resend: sends email"]
  ESM["esm.sh: delivers two code libraries"]
  Stats["Supabase function: page statistics only"]

  Static -->|"sends pages"| Pages
  Pages -->|"login and visitor token"| AuthFn
  AuthFn --> Auth
  Pages -->|"read and write data"| API
  API --> DB
  Pages -->|"after an enquiry"| MailFn
  MailFn -->|"direct database access"| DB
  MailFn --> Resend
  Pages -->|"show or upload photos"| MediaFn
  MediaFn --> Blobs
  MediaFn -->|"is this an admin?"| API
  Pages -->|"loads libraries"| ESM
  Pages -->|"anonymous page views"| Stats
```

In words:

- **Netlify** sends the pages to the browser. It also runs three small server programs, called **functions**.
- The browser talks to the **Neon Data API** to read prices and texts, and to save enquiries.
- The **database itself decides who may see what**. This is called row level security. The rules are in `neon/access.sql`.
- The app **moved from Supabase to Neon**. One thing is still on Supabase: the page statistics (`posthog.js`).

> **Confusing name, important:** the code has a variable called `supabase`. It is really the **Neon** client. It is made in `public/assets/backend.js` and was given the old name so the rest of the code did not have to change.

### The three functions

| File | Job | Who may use it |
| --- | --- | --- |
| `netlify/functions/neon-auth.mjs` | Passes login requests from `/neon-auth/*` on to Neon Auth. | Everyone |
| `netlify/functions/frankiflow-email.mjs` | Sends emails through Resend. Makes a small PDF for the owner. | Enquiry emails: everyone. Payment link email: admin only. |
| `netlify/functions/media.mjs` | Stores and serves photos at `/media/*`. Max 4 MB per image. | Read: everyone. Upload and delete: admin only. |

`netlify/lib/neon.mjs` is a small shared helper. It asks the database "is this person an admin?".

### Settings that live in Netlify, not in the code

Only the names are listed here. **Never write their values into any file.** Netlify scans the files and stops the build if it finds one.

| Name | Used for |
| --- | --- |
| `NEXT_PUBLIC_NEON_DATA_API_URL` | Address of the database API. The build writes it into `config.js`. |
| `NEON_AUTH_URL` | Address of the login service. |
| `DATABASE_URL` | Direct database access for the email function. |
| `RESEND_API_KEY` | Permission to send email. |

### What happens when code is published

```mermaid
flowchart LR
  A["You or an agent push code to GitHub"] --> B["Netlify notices the push"]
  B --> C["Build step: scripts/inject-config.mjs"]
  C -->|"writes the database address into config.js"| D["Publishes the public folder"]
  C -->|"variable missing"| X["Build fails"]
  D --> E["Website is live for that branch"]
```

Branches: `develop` is for testing. `main` is the real website. Only the owner decides when `develop` goes to `main`.

## 3. Folder map

```mermaid
flowchart TD
  Root["frankiflow"]
  Root --> Public["public: the website itself"]
  Root --> Netlify["netlify: server functions"]
  Root --> NeonDir["neon: database access rules"]
  Root --> Mig["migrations: old SQL that created tables"]
  Root --> Tests["tests: quick automatic checks"]
  Root --> E2E["e2e: checks in a real browser"]
  Root --> Scripts["scripts: helper programs"]
  Root --> Docs["docs: written notes"]
  Root --> Agents[".agents: instructions for AI agents"]
  Root --> GH[".github: automatic jobs on GitHub"]
  Root --> Brand["brand: original logo files"]
  Root --> Old["next-preview: LEFTOVER experiment, not live"]
  Root --> Obs["observability: error reporting helper, not used by any page"]

  Public --> Home["index.html: German home page"]
  Public --> En["en: English home and service pages"]
  Public --> Calc["calculator: the quote calculator"]
  Public --> Admin["admin: the admin area"]
  Public --> Svc["6 German service page folders"]
  Public --> Legal["impressum, datenschutz, company-policy"]
  Public --> Redir["preisrechner: only forwards to calculator"]
  Public --> Assets["assets: all CSS, JavaScript and images"]
```

Other important files in the top folder:

| File | What it is |
| --- | --- |
| `netlify.toml` | Netlify settings: build command, redirects, security rules. |
| `package.json` | List of commands (`npm test` and so on) and libraries. |
| `AGENTS.md` | The rules every AI agent must read first. |
| `README.md`, `DEPLOYMENT.md` | Older notes. Parts are out of date (they still say Supabase and "no functions"). |

## 4. How pages load their files

This is the most confusing part of the project. Here is the key idea:

> The files are stacked in **layers**. A first file builds the basics. Later files **add to it or correct it**. If two CSS files set the same thing, the one loaded **later wins**.

### 4.1 Which page loads what

```mermaid
flowchart LR
  Home["Home page, German and English"] --> AppJS["app.js"]
  Home --> Shell["shared-site-header.js and shared-shell-router.js"]
  Home --> Motion["v2-motion.js"]

  Calc["Calculator"] --> CalcJS["calculator-app-v3.js"]
  Calc --> Island["calculator-mobile-island.js"]
  Calc --> Shell
  Calc --> Motion

  Admin["Admin"] --> AdminJS["admin.js"]

  Service["12 service pages"] --> Photo["service-page-photo.js"]
  Impr["Impressum"] --> LegalJS["legal.js"]
  Priv["Datenschutz"] --> LegalPage["legal-page.js"]
  PR["preisrechner"] --> RedirJS["preisrechner-redirect.js"]
  Policy["Company policy"] --> None["no JavaScript, only styles.css"]
```

The English home page also loads `en-lang.js` first. It only remembers "this visitor reads English".

The page statistics file `posthog.js` is loaded by the home pages, the calculator, Impressum, Datenschutz and five German service pages. The English service pages and the property care page do not load it.

### 4.2 Home page JavaScript: one starter, four layers

`app.js` is only four lines. It loads these files **in this order**:

```mermaid
flowchart TD
  App["app.js: the starter"]
  App -->|"1"| Base["app-base.js: loads settings, contact details, prices of the discount, language switch"]
  App -->|"2"| Enh["app-enhancements.js: managed texts, FAQ, gallery, contact form"]
  App -->|"3, a fix layer"| Ref["homepage-refinements.js: small wording fixes on top"]
  App -->|"4, a fix layer"| About["homepage-about-nav.js: About Us fold-out boxes and links"]
  Base --> Enh --> Ref --> About
```

Layers 3 and 4 change things that the HTML or earlier layers already put on the screen. So if a text "jumps back" after you change it, a later layer is probably overwriting it.

### 4.3 Admin JavaScript: same pattern

```mermaid
flowchart TD
  A["admin.js: the starter"]
  A --> B["admin-base.js: login, tabs, site texts, photos, prices, checklists, enquiries, import and export"]
  B --> C["admin-enhancements.js: adds hero title size and photo helpers"]
  C --> D["admin-logo-size.js: adds logo size and header height controls"]
  D --> E["admin-cms-v2.js: adds the homepage editor for visibility, About Us and FAQ"]
  E --> F["admin-unified-ui.js: rearranges everything to look consistent"]
```

### 4.4 Calculator JavaScript

```mermaid
flowchart TD
  HTML["calculator/index.html"]
  HTML --> Main["calculator-app-v3.js: the ONE main controller"]
  HTML --> Island["calculator-mobile-island.js: floating price bubble on phones"]
  Main --> Engine["calculator-engine.js: the price maths"]
  Main --> Lists["checklists.js: service checklists"]
  Main --> Back["backend.js: connection to Neon"]
  Main -.->|"only when the PDF button is pressed"| PDF["jsPDF library from esm.sh"]

  subgraph Dead["NOT loaded by any page: old fix files"]
    F1["calculator-runtime-fix.js"]
    F2["calculator-overrides.js"]
    F3["calculator-header-revert.js: undoes a style from calculator-overrides"]
  end
```

The "NOT loaded" box is important. Those three files look like they matter. **They do nothing.** An agent that edits them will see no change on the website.

### 4.5 Shared helper files

```mermaid
flowchart BT
  config["config.js: basic settings"]
  backend["backend.js: full Neon client"] --> config
  pricing["pricing.js: passes the client on"] --> backend
  rest["public-rest.js: light read-only access"] --> config
  appfiles["home page files"] --> pricing
  adminfiles["admin files"] --> pricing
  calc["calculator-app-v3.js"] --> backend
  legal["legal.js"] --> backend
  photo["service-page-photo.js"] --> rest
  logo["header-logo-settings.js"] --> rest
  i18n["site-i18n.js: extra translations and fixes"] --> i18nbase["site-i18n-base.js: main dictionary"]
```

An arrow means "uses".

### 4.6 CSS: the stack of looks

`styles.css` is a collector. It pulls in eight other files, then adds a few rules of its own.

```mermaid
flowchart TD
  S["styles.css"]
  S --> c1["1. styles-base.css: the foundation"]
  c1 --> c2["2. enhancements.css"]
  c2 --> c3["3. ui-tweaks.css"]
  c3 --> c4["4. homepage-cms.css"]
  c4 --> c5["5. cms-refinement.css"]
  c5 --> c6["6. admin-unified-ui.css"]
  c6 --> c7["7. admin-logo-size.css"]
  c7 --> c8["8. header-logo-2x.css"]
  c8 --> own["9. extra rules written inside styles.css"]
```

Which pages use which stack (top loads first, bottom wins):

```mermaid
flowchart LR
  subgraph H["Home page"]
    direction TB
    h1["styles.css and its 8 files"] --> h2["frontend-refresh.css"] --> h3["shared-site-header.css"] --> h4["v2-redesign.css: wins"]
  end
  subgraph C["Calculator"]
    direction TB
    k1["calculator.css"] --> k2["shared-site-header.css"] --> k3["frontend-refresh.css"] --> k4["v2-redesign.css: wins"]
  end
  subgraph O["Admin, service and legal pages"]
    direction TB
    o1["styles.css and its 8 files only"]
  end
```

**Tip:** to change the look of the home page or calculator, check `v2-redesign.css` first. It has the last word.

### 4.7 Moving between home page and calculator

`shared-shell-router.js` makes switching between the home page and the calculator feel instant. It does not reload the whole page. It fetches only the middle part and swaps it in.

```mermaid
sequenceDiagram
  actor V as Visitor
  participant R as shared-shell-router.js
  participant N as Netlify
  V->>R: clicks Calculator on the home page
  R->>N: fetch the calculator page
  N-->>R: HTML text
  R->>R: add missing CSS and scripts
  R->>R: hide the old middle part, show the new one
  R-->>V: calculator appears, header stays
```

The header and footer of these pages are not written in the HTML. `shared-site-header.js` builds them. Service pages and legal pages have their own header written directly in their HTML.

## 5. Where does a text on screen come from?

A text can come from **three places**. The database wins over the code.

```mermaid
flowchart TD
  A["1. Written in the HTML file"] --> B["2. Backup text inside a JavaScript file"]
  B --> C["3. Text saved in the database through Admin"]
  C --> D["What the visitor sees"]
  E["site-i18n files: translate German to English"] --> D
```

So if you edit an HTML file and nothing changes on the live site, the text is probably saved in the database. Change it in `/admin/` instead.

## 6. The database

A **table** is like a spreadsheet. This diagram comes from the SQL in `migrations/` and `neon/`, plus the way the code uses the tables.

```mermaid
erDiagram
  frankiflow_site_settings {
    smallint id PK "always 1"
    text hero_title "and many other texts, DE and EN"
    text hero_image_path "which photo is the hero"
    text email
    text phone
    jsonb faq_items
    jsonb about_sections
    jsonb section_visibility
    integer header_logo_width_px
    integer header_height_px
  }
  frankiflow_gallery {
    uuid id PK
    text title
    text alt_text
    text storage_path "name of the file in Netlify Blobs"
    text category
    integer sort_order
    boolean active
  }
  frankiflow_quote_requests {
    uuid id PK
    text service_key
    text frequency_key
    numeric area_sqm
    integer contract_months
    numeric estimated_monthly
    text customer_name
    text customer_email
    text message
    boolean privacy_accepted
    text status "new, contacted, quoted, won, lost, archived"
  }
  frankiflow_checklists {
    text service_key PK
    text label_de
    text label_en
    jsonb sections
  }
  frankiflow_testimonials {
    uuid id PK
    text customer_name
    text quote
    smallint rating
    boolean published
  }
  pricing_config {
    text key "for example service_settings"
    jsonb value "the price rules"
    boolean is_public
  }
  pricing_admin_users {
    uuid user_id "matches a login in Neon Auth"
    text email
    text role
    boolean active
  }
  frankiflow_email_events {
    text entity_type
    uuid entity_id "which enquiry or payment"
    text event_type
    text recipient
  }
  frankiflow_copy {
    text copy_key
    text text_de
    text text_en
  }

  frankiflow_gallery |o..o| frankiflow_site_settings : "hero_image_path points to a photo"
  frankiflow_quote_requests ||..o{ frankiflow_email_events : "emails sent for it"
  pricing_config }o..o{ frankiflow_quote_requests : "price rules shape the estimate"
  frankiflow_checklists ||..o{ frankiflow_quote_requests : "same service_key"
  pricing_admin_users ||..o{ frankiflow_site_settings : "admin edits"
```

The lines are **dotted** on purpose. They are logical links. The database does not force them.

Good to know:

- The SQL for `site_settings`, `gallery`, `testimonials`, `quote_requests` and `checklists` is in `migrations/`. The other tables have **no creation script in this repository**. Their columns above are the ones the code uses.
- `neon/access.sql` also names tables that the website pages never use: `frankiflow_clients`, `frankiflow_employees`, `frankiflow_jobs`, `frankiflow_job_checklist_items`, `frankiflow_service_proofs`, `admin_security`, `admin_sessions`. The email function reads `frankiflow_payments`. The database functions read `private_billing_details` and `invoice_number_settings` (for invoices).
- The `migrations/` files were written for Supabase. Do not run them on Neon as they are.

### Who may do what

```mermaid
flowchart LR
  V["Visitor, not signed in"]
  A["Signed-in admin"]
  V -->|"read"| Pub["Site settings, active photos, checklists, copy texts, public prices, published testimonials"]
  V -->|"create only, cannot read back"| Q["Enquiries"]
  A -->|"read and change"| Pub
  A -->|"read and change"| Q
  A -->|"through special database functions"| Bill["Bank details and invoice numbers"]
```

These rules are enforced **inside the database**. Hiding a button in the browser is not security. These rules are.

## 7. Three stories, step by step

### 7.1 A visitor calculates a quote

```mermaid
sequenceDiagram
  actor V as Visitor
  participant P as calculator-app-v3.js
  participant D as Neon database
  participant E as calculator-engine.js

  V->>P: opens the calculator
  P-->>V: shows a form with built-in backup prices
  P->>D: ask for public price rules and checklists
  D-->>P: current prices and checklists
  P-->>V: updates the form
  V->>P: picks service, area, how often
  P->>E: calculate with these choices
  E-->>P: price per visit, per month, first month
  P-->>V: shows the prices
  V->>P: presses download
  P-->>V: creates a PDF inside the browser
```

All the maths happens in the visitor's browser. Nothing is saved at this point.

### 7.2 A visitor sends an enquiry

```mermaid
sequenceDiagram
  actor V as Visitor
  participant B as Browser
  participant D as Neon database
  participant F as Function frankiflow-email
  participant R as Resend

  V->>B: fills in name, email, accepts privacy
  B->>D: save the enquiry with status new
  D-->>B: saved
  par email to the owner
    B->>F: type admin_enquiry
  and confirmation to the visitor
    B->>F: type enquiry_received
  end
  F->>D: read the enquiry, check it was not emailed already
  F->>R: send email
  R-->>F: sent
  F->>D: note that this email was sent
  F-->>B: result
  B-->>V: thank you message, or a warning if the email failed
```

There are two forms that do this:

- The contact form on the home page. Code: `sendEnquiry` in `app-enhancements.js`.
- The request window in the calculator. Code: `submitServiceRequest` in `calculator-app-v3.js`. It also attaches a PDF of the quote to the owner's email.

If the email fails, **the enquiry is still saved**. The admin can see it.

### 7.3 The admin signs in and reads enquiries

```mermaid
sequenceDiagram
  actor O as Owner
  participant A as admin-base.js
  participant N as Function neon-auth
  participant L as Neon Auth
  participant D as Neon database

  O->>A: types email and password
  A->>N: sign in
  N->>L: pass the request on
  L-->>N: login token
  N-->>A: login token
  A->>D: is this user an active admin?
  D-->>A: yes
  A-->>O: shows the admin area
  A->>D: get the newest 100 enquiries
  D->>D: row security checks the token
  D-->>A: enquiries
  A-->>O: table of enquiries
  O->>A: changes a status, for example to contacted
  A->>D: save the new status
```

The database sometimes answers with an empty list because it missed the login token. `retry-read.js` then asks again.

## 8. How a price is calculated

This is `calculator-engine.js`, simplified. All numbers (base price, price per square metre, discounts) come from the admin's price settings.

```mermaid
flowchart TD
  A["Base price of the service, minus the long contract discount"] --> B["Add area times price per square metre"]
  B --> C["Use at least the minimum charge"]
  C --> D{"Deep cleaning?"}
  D -->|"yes"| E["Add a percentage on top"]
  D -->|"no"| F["Keep price"]
  E --> G["Add equipment fee if chosen"]
  F --> G
  G --> H["Add window cleaning if chosen"]
  H --> I["Add VAT if ticked"]
  I --> J["Price per visit"]
  J --> K["Times visits per month = monthly price"]
  K --> L["New customer: discount for the first month"]
```

"Window cleaning only" is a special case. Then only the window price counts.

## 9. I want to change X, open file Y

All paths start in the project folder.

| I want to change... | Open this |
| --- | --- |
| **Prices** on the live site | No code. Sign in at `/admin/`, prices tab. |
| How the price is **calculated** | `public/assets/calculator-engine.js` |
| Backup prices (used if the database is unreachable) | `FALLBACK` in `public/assets/calculator-app-v3.js` and `FALLBACK_PRICING` in `public/assets/pricing.js` |
| Words in the calculator | `TEXT` in `public/assets/calculator-app-v3.js` and `public/calculator/index.html` |
| Calculator layout | `public/calculator/index.html`, `public/assets/calculator.css`, `public/assets/v2-redesign.css` |
| The downloadable quote PDF | `downloadQuotePdf` in `public/assets/calculator-app-v3.js` |
| Home page texts | First try `/admin/`. Otherwise `public/index.html` and `public/en/index.html` |
| English translations | `public/assets/site-i18n-base.js` and `public/assets/site-i18n.js` |
| FAQ and About Us | `/admin/`, homepage editor |
| Header menu and footer (home and calculator) | `public/assets/shared-site-header.js` |
| Header look | `public/assets/shared-site-header.css` |
| Colours and general look | `public/assets/v2-redesign.css` first, then `public/assets/styles-base.css` |
| Contact form behaviour | `public/assets/app-enhancements.js` |
| The emails that get sent | `netlify/functions/frankiflow-email.mjs` |
| Phone number or email shown | `/admin/`. Also written in `config.js`, `shared-site-header.js` and the PDF code |
| A service page, for example office cleaning | `public/bueroreinigung-frankfurt/index.html` and `public/en/office-cleaning-frankfurt/index.html` |
| Photos | `/admin/`, photos tab |
| Checklists | `/admin/`, checklists tab. Backup copy: `public/assets/checklists.js` |
| Admin screen | `public/admin/index.html` and `public/assets/admin-base.js` |
| Impressum | `public/impressum/index.html`, `public/assets/legal.js` |
| Privacy page | `public/datenschutz/index.html` |
| Who may read or write data | `neon/access.sql` (careful: security) |
| Redirects and security rules | `netlify.toml` |
| What Google sees | `public/sitemap.xml`, `public/robots.txt`, and the top of each HTML file |

## 10. Every file in public/assets

### JavaScript that is used

| File | In one line |
| --- | --- |
| `app.js` | Starter for the home page. Loads the four files below in order. |
| `app-base.js` | Home page basics: site settings, discount, contact links, hero photo, language switch. |
| `app-enhancements.js` | Home page extras: managed texts, FAQ, gallery, clickable service cards, contact form. |
| `homepage-refinements.js` | Small fix layer for wording and the footer About link. |
| `homepage-about-nav.js` | Builds the About Us fold-out boxes and keeps its links right. |
| `shared-site-header.js` | Builds the header and footer on home and calculator. |
| `shared-shell-router.js` | Switches between home and calculator without a full reload. |
| `v2-motion.js` | Gentle fade-in animations while scrolling. |
| `calculator-app-v3.js` | The calculator: form, prices on screen, print, PDF, enquiry, admin invoice. |
| `calculator-engine.js` | Pure price maths. Has its own tests. |
| `calculator-mobile-island.js` | Floating price bubble on phones. |
| `checklists.js` | Backup service checklists in German and English. |
| `admin.js` | Starter for the admin area. |
| `admin-base.js` | Main admin logic. |
| `admin-enhancements.js` | Adds hero title size and photo category helpers. |
| `admin-logo-size.js` | Adds logo size and header height controls. |
| `admin-cms-v2.js` | Editor for section visibility, About Us and FAQ. |
| `admin-unified-ui.js` | Rearranges admin panels so they look the same. |
| `config.js` | Basic settings: phone, email, favicon. The database address is filled in at build time. |
| `backend.js` | Creates the Neon connection (named `supabase`). Also photos and function calls. |
| `pricing.js` | Passes the connection on to other files. Its price functions are only used by an unused file. |
| `public-rest.js` | Small read-only database access, so simple pages load faster. |
| `retry-read.js` | Asks the database again if the answer is empty. |
| `on-return.js` | Refreshes data when the visitor comes back to the browser tab. |
| `header-logo-settings.js` | Applies the admin's logo size and header height. |
| `site-i18n.js` | Translation add-ons and fixes on top of the base file. |
| `site-i18n-base.js` | Main German to English dictionary and language switching. |
| `service-page-photo.js` | Puts a photo at the top of each service page. |
| `legal.js` | Fills the Impressum with owner and address from the database. |
| `legal-page.js` | Language switch for the privacy page. |
| `en-lang.js` | Remembers that the visitor chose English. |
| `preisrechner-redirect.js` | Sends the old `/preisrechner/` address to `/calculator/`. |
| `posthog.js` | Anonymous page statistics. Sends to a Supabase function despite its name. |

### JavaScript that is NOT used (leftovers)

| File | In one line |
| --- | --- |
| `calculator-runtime-fix.js` | Old emergency copy of calculator logic. No page loads it. |
| `calculator-overrides.js` | Old patches for the calculator. No page loads it. |
| `calculator-header-revert.js` | Undid a style from the file above. No page loads it. |
| `header-nav.js` | Old mobile menu. Replaced by `shared-site-header.js`. |
| `preisrechner-page.js` | Script of the old calculator page. No page loads it. |

### CSS

| File | In one line |
| --- | --- |
| `styles.css` | Collector file. Imports eight files and adds About Us and menu rules. |
| `styles-base.css` | The foundation: colours, layout, buttons, forms. |
| `enhancements.css` | Hero title size and several later additions. |
| `ui-tweaks.css` | Small button and mobile adjustments. |
| `homepage-cms.css` | Styles for sections the admin can show or hide. |
| `cms-refinement.css` | Styles for the admin homepage editor. |
| `admin-unified-ui.css` | Consistent look for admin panels. |
| `admin-logo-size.css` | Look of the logo size controls. |
| `header-logo-2x.css` | Adjustable logo width and header height. |
| `frontend-refresh.css` | A visual refresh layer on top. |
| `v2-redesign.css` | The newest visual layer. Loaded last, so it wins. |
| `shared-site-header.css` | Look of the shared header and footer. |
| `calculator.css` | Calculator layout and print layout. |

### Images

| File | In one line |
| --- | --- |
| `frankiflow-logo.png` | Main logo, used in headers. |
| `frankiflow-hero.png` | Large picture at the top of pages. |
| `frankiflow-favicon-32.png` | Tiny icon in the browser tab. |
| `whatsapp.svg` | WhatsApp icon. |
| `frankiflow-favicon.svg` | Icon file that nothing uses. |
| `logo.svg` | Logo file that nothing uses. |
| `brand/frankiflow-full-dark-transparent.svg` | Logo in the footer. |
| `brand/frankiflow-full-transparent-1024.png` | Logo on printed and PDF quotes. |
| `brand/frankiflow-full-navy-512.png` | Logo variant, not used by any page. |
| `brand/frankiflow-icon-navy-192.png` | Square icon, not used by any page. |

## 11. How to run and test it

You need [Node.js](https://nodejs.org) installed. Type these in a terminal, inside the project folder.

| Step | Command | What it does |
| --- | --- | --- |
| Install once | `npm install` | Downloads the libraries. |
| Look at the pages | `node scripts/static-server.mjs public 4173` | Starts a small local web server. Open `http://127.0.0.1:4173`. Stop with Ctrl+C. |
| Check for typos in code | `npm run check` | Reads the main JavaScript files and reports syntax errors. |
| Run quick tests | `npm test` | Runs the tests in `tests/`. |
| Browser tests | `npm run test:e2e` | Opens real browsers and clicks around. First time: `npx playwright install`. |

**The local server shows pages only.** It has no database, no login, no email and no photo upload. To test those, push to `develop` and use the Netlify test website.

**Known result on Windows (at this commit):** `npm test` shows 79 passed and 1 failed ("every browser-print page anchors the company footer..."). The test expects Unix line endings, and Windows saves files with different ones.

```mermaid
flowchart LR
  A["Change code"] --> B["npm run check"]
  B --> C["npm test"]
  C --> D["Look at it locally"]
  D --> E["Commit and push to develop"]
  E --> F["Check the Netlify test website"]
  F -->|"owner approves"| G["develop goes to main: live"]
  F -->|"something wrong"| A
```

## 12. Leftovers and traps

| Thing | What to know |
| --- | --- |
| The name `supabase` in code | It is the Neon connection. |
| Words "Supabase" in admin screen texts and error messages | Old wording. |
| `next-preview/` | A trial rebuild with Next.js (a framework). Netlify does not publish it. |
| `migrations/` | Written for Supabase. History, not the current setup. |
| `posthog.js` | The one part still using Supabase. |
| `README.md` | Says the backend is Supabase and there are no functions. Out of date. |
| `neon/README.md`, last section | Says to point two files at another database. Those files now read Netlify variables. |
| `AGENTS.md` | Still says "keep the Supabase boundary". |
| `github/` (without the dot) | A stray folder. GitHub only reads `.github/`. |
| `preisrechner/` | Old address, only forwards. |
| Payment emails in the email function | The website pages never ask for them, and there is no payment screen in this code. |
| Two sections in the home page HTML (`calculator-cta-section`, `local-seo-section`) | They are in the file but hidden and removed when the page loads. |
| Backup prices | Written in more than one file, and not all numbers match (window price per square metre is 3 in the calculator and 2.5 in `pricing.js`). |
| `?v=...` after file names | A version tag. It forces browsers to fetch the new file. |

## 13. Glossary

| Word | Meaning |
| --- | --- |
| **HTML** | The content and structure of a page. |
| **CSS** | The looks: colours, sizes, positions. |
| **JavaScript** | The behaviour: what happens when you click. |
| **Browser** | The program that shows websites, such as Chrome or Safari. |
| **Static file** | A file sent to the browser exactly as it is saved. |
| **Netlify** | The company that hosts the website. |
| **Function** (Netlify) | A small program that runs on the server, not in the browser. |
| **Netlify Blobs** | File storage at Netlify. Used for photos. |
| **Neon** | The company that hosts the database. |
| **Database** | Where data is stored in tables. Here it is Postgres. |
| **SQL** | The language for talking to a database. |
| **API** | A door through which programs ask each other for things. |
| **Auth** | Authentication: checking who you are. |
| **Token** | A temporary pass that proves who you are. |
| **Row level security** | Database rules about who may see or change each row. |
| **Resend** | A service that sends email. |
| **esm.sh** | A website that delivers code libraries to the browser. |
| **Library** | Code written by others that we reuse. |
| **Environment variable** | A setting stored on the server, outside the code. Often secret. |
| **Build** | The preparation step before publishing. |
| **Deploy** | Publishing a new version. |
| **Repository** | The project folder with its full history. |
| **Commit** | A saved snapshot of changes. |
| **Push** | Sending commits to GitHub. |
| **Branch** | A separate line of work. `develop` is for testing, `main` is live. |
| **Test** | Code that checks other code still works. |
| **Fallback** | A backup value used when the real one cannot be loaded. |
| **CMS** | Content management system: the screens for editing website content. |
| **Hero** | The big first section at the top of a page. |
| **Agent** | An AI that reads and changes code when you ask. |

## 14. Five example prompts for a coding agent

Copy, adjust and send. Good prompts say **what**, **where**, **what must not change**, and **how to check**.

1. **A text change**
   > On the German and English home page, change the contact section heading to "..." (German) and "..." (English). First check whether this text comes from the database, the HTML or a JavaScript file, and tell me. Work on `develop`. Do not change anything else.

2. **A new calculator option**
   > Add an optional extra "oven cleaning" to the calculator with a fixed price of 25 euros per visit, in German and English. Put the maths in `calculator-engine.js` and add a test for it. Show me a plan before you edit. Run `npm run check` and `npm test`.

3. **A look change**
   > On phones, make the main buttons on the home page bigger and easier to tap. Remember that `v2-redesign.css` loads last. Show me a screenshot before and after.

4. **Finding a bug**
   > The contact form on the home page shows an error after I press send. Find the cause. Follow the path from `app-enhancements.js` to the database and the email function. Explain it in simple words before fixing. Do not print any secret values.

5. **Safe cleanup**
   > Check that `calculator-runtime-fix.js`, `calculator-overrides.js`, `calculator-header-revert.js`, `header-nav.js` and `preisrechner-page.js` are not loaded anywhere. If so, delete them, run `npm run check` and `npm test`, and tell me the result. One commit on `develop`, nothing else.
