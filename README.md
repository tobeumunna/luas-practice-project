# 🚋 myLUAS

**🔗 [Open the live app](https://tobeumunna.github.io/luas-practice-project/)**

Live departure times for Dublin's **Luas** trams. Pick your stop (or let the app find the nearest one) and see the next trams in both directions, updated every 20 seconds.

The whole app is one file, `index.html`, with no build step or dependencies. Live times come through a small relay of our own, a free Cloudflare Worker (see [How it works](#how-it-works)).

## Project files

| File | What it is |
| --- | --- |
| `index.html` | The app: HTML, CSS and JavaScript in one file, served by GitHub Pages |
| `worker/worker.js` | The relay that runs on Cloudflare Workers and fetches the official Luas data |
| `README.md` | This file |

## Features

- **My Stop:** choose any Red Line or Green Line stop from the list. Your choice is remembered on the device, so the app opens straight to it next time.
- **Nearest stop:** uses your location to pick the closest stop.
- **Next tram at a glance:** a countdown ring shows minutes until the soonest tram, with its destination and direction. It flashes **Due** when a tram is arriving.
- **Both directions:** the next three trams each way, with a progress bar showing how close each one is.
- **Auto-refresh:** fetches new times every 20 seconds, with a countdown ring on the refresh button, and refreshes right away when you return to the tab.
- **Service messages** from the operator are shown when there are any.
- **Line colours:** the accent colour switches to Red Line red or Green Line green to match your stop.
- **Light and dark themes:** "Dublin by day" and "Dublin by night". The app follows your system setting and remembers your choice.
- **Original scene:** an animated SVG of Dublin with the skyline, a needle spire, Georgian terraces with coloured doors, the Liffey and a Luas crossing a bridge.
- Clear error messages with a **Try again** button. The layout is responsive and respects *reduced motion*.

## How it works

```
myLUAS (GitHub Pages) ──► myluas-relay (Cloudflare Worker) ──► Luas Forecasting API (TII)
```

Browsers can't read the official Luas Forecasting API from another website, so the app goes through a small relay: a free Cloudflare Worker whose code is in [`worker/worker.js`](worker/worker.js). It fetches the official XML feed (no API key needed), converts it to JSON and adds the CORS headers browsers need.

The relay address is the `API` constant at the top of the `<script>` in `index.html`. It currently points to `https://myluas-relay.umunna-tobe.workers.dev`.

| Endpoint | Returns |
| --- | --- |
| `GET /stops` | `{ stops: [{ id, name, line, lat, lng }] }` |
| `GET /forecast?stop=ID` | `{ stopName, message, directions: [{ name, trams: [{ destination, due }] }] }` |

A `due` value of `"Due"` means the tram is arriving now. Stop IDs are the official short codes, for example `RAN` for Ranelagh. Try it: [`/forecast?stop=RAN`](https://myluas-relay.umunna-tobe.workers.dev/forecast?stop=RAN).

**Caching and limits:** the stop list is cached for an hour and tram times for 10 seconds, so the app stays fast and the official API isn't overloaded. The relay runs on Cloudflare's free plan, which allows 100,000 requests a day, far more than this app needs.

### Updating the relay

In the Cloudflare dashboard, open **Workers & Pages → myluas-relay → Edit code**, paste in the new `worker/worker.js` and click **Deploy**.

## Run it

Use the [live app](https://tobeumunna.github.io/luas-practice-project/), or open `index.html` in a modern browser. The relay must be online. The **Nearest** button also needs location permission, and browsers only allow location on `https://` pages or `localhost`.

## Troubleshooting

| What you see | What it means |
| --- | --- |
| **Offline** pill and "Couldn't load the stop list" | The relay can't be reached. Open the [relay address](https://myluas-relay.umunna-tobe.workers.dev/) to check it's up, and check the Worker in the Cloudflare dashboard. |
| An error that mentions `upstream_error` | The relay is up, but the official Luas API didn't respond. This is usually temporary, so try again in a minute. |
| "Couldn't find your location" | Location permission was denied or isn't available. Pick your stop from the list instead. |

## Changelog

- **2 Dec 2026:** The BDAIB class relay (`luas-class.kluxy.app`) shut down on 17 Nov 2026, so the app stopped loading times (`HTTP 410: ended`). It now uses its own Cloudflare Worker relay, `myluas-relay`. Nothing else in the app changed.

## Credits

Data from Transport Infrastructure Ireland. Built by Tobe Umunna for BDAIB.
