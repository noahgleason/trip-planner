# Group trip planner (Japan + China)

One shared site for the whole group: deadlines, voting on stops, a day-by-day itinerary, a crew readiness checklist, everyone's flights, and a decisions board. Every change saves to Netlify's built-in storage, so all 10 of you see the same plan. Open pages refresh every 15 seconds.

## What's inside

| Page | What it does |
|---|---|
| Overview | Countdown, route map, next deadlines, crew readiness, most-voted stops, pinned decisions |
| Deadlines | Flight, visa, ticket and booking deadlines. Set as "days before the trip", so they move when the dates change. Assign owners and tick them off. Export to calendar. |
| Stops & votes | 25 starter suggestions. Everyone votes; "Add to itinerary" drops a stop onto a day. |
| Itinerary | Day-by-day plan in local time. Each event has a "+ GCal" button, and there's a full .ics download plus a **live calendar subscription link**. |
| Crew | Everyone ticks their own checklist: passport, flights, China entry, insurance, data, Alipay, Visit Japan Web |
| Flights | Everyone adds their flights, giving an arrivals board for airport meetups |
| Decisions | Notes and agreed decisions; pin the important ones |
| Trip settings | Trip name, start date, route (cities and nights), backup download, reset |

## Deploy to Netlify (about 10 minutes)

The site needs Netlify Functions for the shared storage, so **don't use drag-and-drop deploy**. That only publishes the static files, and the site would open as a "local copy" that doesn't sync.

### Option A: GitHub (easiest to update later)
1. Create a new GitHub repository and upload everything in this folder (keep the folder structure).
2. In Netlify: **Add new site → Import an existing project → GitHub** and pick the repo.
3. Leave the build settings as they are (they're read from `netlify.toml`) and click **Deploy**.
4. Open the site URL and share it with the group.

### Option B: Netlify CLI from your computer
```bash
cd trip-planner
npm install
npx netlify-cli login
npx netlify-cli deploy --prod     # first time: choose "Create & configure a new project"
```

### Optional: add a group passcode
Netlify → your site → **Site configuration → Environment variables → Add variable**
`TRIP_PASSCODE` = something your group will remember. Then redeploy (Deploys → Trigger deploy).
Everyone enters it once per device. It keeps randoms out; it isn't bank-grade security, so don't store passport numbers or booking codes in the planner.

## First steps for the group
1. Each person opens the link and picks **Add me…** under "You are".
2. In **Trip settings**, set the real arrival date and nights per city, then untick "Dates are still a placeholder". Every deadline and itinerary date moves with it.
3. Everyone votes on stops. Then one or two people turn the winners into the itinerary.
4. Assign an owner to each deadline.

## Google Calendar
- **Live subscription (recommended):** Itinerary page → copy the subscription link → in Google Calendar on a computer: *Other calendars → + → From URL*. It updates as the plan changes; Google refreshes subscribed calendars on its own schedule, often every several hours.
- **One-time import:** download the .ics file and import it in Google Calendar settings.
- **Single events:** the "+ GCal" link on each event.

Times are stored as local time in each city and converted correctly (Japan is UTC+9, China UTC+8; neither uses daylight saving).

## Run it on your own computer
```bash
node dev-server.mjs        # needs Node 18+; open http://localhost:8888
```
Data is saved to `.local-trip.json`. Good for trying changes before deploying.

## Files
```
public/            the website (index.html, app.js, style.css)
public/shared/     logic shared by site and server: edits, dates, calendar export, starter plan (seed.js)
server/handler.mjs API logic
netlify/functions/trip.mjs   Netlify Function, stores the plan in Netlify Blobs
dev-server.mjs     local runner
```
To change the starter suggestions before deploying, edit `public/shared/seed.js`. After the first visit, change things in the app instead (or use Trip settings → Reset to reload the starter plan).

## A note on the travel info
The starter deadlines reflect rules as of December 2026: US passport holders need a China visa for a normal trip, but can use 240-hour visa-free transit when arriving from a third country (Japan) and flying on to another (home), through designated ports. Japan's departure tax is ¥3,000 and is built into airfares. Entry rules change, so confirm on the Chinese embassy and official Japan sites before booking.
