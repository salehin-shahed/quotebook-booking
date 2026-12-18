# QuoteBook — Instant Booking & Quote Calculator for Local Services

**Live demo:** https://salehin-shahed.github.io/quotebook-booking/

A complete booking widget for the small service businesses that lose jobs to
"call for a quote": cleaning, plumbing, salon & beauty, and handyman trades.
The customer picks a service, sees an honest itemised price update live,
chooses a real available date and time, and gets a booking reference
instantly — no phone tag, no waiting for a callback.

Built by [Salehin Shahed](https://github.com/salehin-shahed), Founder & CEO of
FlowCraft Agency, as Day 4 of a one-project-a-day GitHub series. Every project
doubles as a FlowCraft portfolio demo and a sellable service: this exact
widget is the kind of booking system FlowCraft installs on small-business
websites so visitors turn into booked jobs instead of bouncing.

## Features

- **4 trades, 12 bookable services** — regular/deep/end-of-tenancy cleans,
  leak repair, boiler service, free bathroom quote visit, cut & finish,
  full colour, bridal trial, TV mounting, flat-pack assembly, room painting
- **Live itemised quote** — base price × property/hair/room size, optional
  extras, and recurring-visit discounts (weekly −15%, fortnightly −10%,
  monthly −5%), with the 20% deposit shown before confirming
- **14-day availability calendar** — per-service time slots; pre-booked slots
  grey out deterministically (same service + date + time always agrees),
  and your own bookings block the slot too
- **Instant confirmation** — booking reference (`QB-YYYYMMDD-XXXXX`), full
  summary, and a one-click **WhatsApp-ready message** to send the business
- **My bookings** — saved in `localStorage`, cancellable (cancelling frees
  the slot again), with a live count badge in the header
- **Friendly validation** — name, phone, email and postcode checked with
  inline errors; the confirm button only enables when everything is ready
- **Fully responsive** — sticky quote summary on desktop, stacked on mobile;
  no framework, no build step, no network calls

## Tech

Pure HTML, CSS and JavaScript. No dependencies, no build step, no server.
Sample catalogue data lives in `js/data.js` — swap in a real business's
services and prices and the widget works as-is; a production version would
connect the same front end to the business's diary, payments and
notifications.

## Run it

Open `index.html` in any browser, or serve the folder:

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then visit the printed local address.

## Project structure

```
index.html      Page structure and booking form
css/style.css   All styling (responsive, sticky summary)
js/data.js      Trades, services, prices, extras, time slots
js/app.js       Quote engine, availability, booking flow, localStorage
```
