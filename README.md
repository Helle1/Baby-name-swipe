# Baby Name Finder

Two people swipe through first names on their own phones, give stars, and see where they agree. Installable PWA in German and English, no login.

- **Discover:** right = like, left = dislike. The 1,000 most frequent names come first, shuffled, then all the others.
- **Search:** finds any name, including similar spellings, and likes it directly.
- **Filter:** by style (Italian, French, …) and tradition, double names, rarity, length, first letter or single names while swiping. Kept per search on the device; likes, stars and matches stay untouched.
- **Rate:** 1–5 stars for your own likes. Your partner never sees your stars.
- **Results:** names you both gave 5 stars, names you both like, and your other likes.
- **Together:** an invitation link for exactly one partner, live matches, optional push notifications, one search per child.

## Architecture

| Folder | Content |
|---|---|
| `src/domain` | Rules without Vue or Supabase: shuffling, filtering, merging swipes, ranking, name files, spelling variants |
| `src/services` | Supabase, push, local storage, sharing |
| `src/stores` | State: couple and searches, names and swipes, UI |
| `src/views`, `src/components`, `src/i18n` | User interface |
| `supabase/migrations` | Database. Tables are in the unexposed `private` schema; clients can only call functions that check access |
| `supabase/functions/notify-match` | Push notifications |
| `scripts` | Icons and the static pages for link previews |
| `data/names` | Name lists |

Swipes are stored on the device first and synced afterwards; per name the latest change wins. The database detects matches under a lock, so two simultaneous likes cannot miss each other.

## Development

```sh
npm install
npm run dev
npm test        # needs PostgreSQL on localhost:5432 (postgres/postgres) or TEST_DATABASE_URL
npm run build   # type check, app and preview pages
```

The end-to-end test uses the installed Chrome, or the browser in `CHROMIUM_PATH`. `SCREENSHOT_DIR` keeps pictures of the main screens.

## Setup

1. **Supabase:** run the files in `supabase/migrations` in order and deploy `supabase/functions/notify-match` with JWT verification off (it checks the user itself). Under Authentication, allow anonymous sign-ins. Put the project URL and the publishable key into `.env`.
2. **GitHub Pages:** Settings → Pages → Source: GitHub Actions. Every push to `main` is tested and deployed. For another domain, set `APP_URL` for the build.
3. **Admin:** create a user with email and password in Supabase, then run `insert into private.admins select id from auth.users where email = '…';`. The admin page is at `#/admin`.
4. **Captcha (optional):** create a Cloudflare Turnstile widget. Set `VITE_TURNSTILE_SITE_KEY` in `.env` and deploy, then enter the secret key in Supabase under Authentication → Bot and Abuse Protection.

## Name lists

Upload lists on the admin page as a semicolon-separated CSV file:

```csv
name;count;variants;styles;origin_de;meaning_de;origin_en;meaning_en
Anna;39543;Ánna;german,italian,slavic,christian;Hebräisch;die Begnadete, Form von Hannah;Hebrew;favour, grace, form of Hannah
```

Only `name` is required. `styles` takes the codes from `src/domain/nameStyles.ts`. Spellings that occur fewer than 50 times can be merged into the closest common spelling during the import. Preview pages for shared names are built from `data/names`, so names that were only uploaded share a link to the app instead.

To add a language for the interface, add a file in `src/i18n` and list it in `src/i18n/index.ts`.

## Data

First names and counts: Statistics Austria (Statistik Austria), first names 1984–2025, spelling variants merged. The meanings and styles are drafts and only partly checked against sources.
