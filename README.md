# Sky

The planes over the Rogue Valley, or anywhere you choose, drawn as slow ink trails over a faint map, with the satellites passing overhead.

**Use it:** https://mgilvryallen.github.io/sky/

- **Ink trails:** each plane leaves a brush stroke behind it that dries and fades over twenty minutes. The lower it flies, the darker and wider the stroke; airliners at 35,000 feet are fine pale lines.
- **Firefighting aircraft in red:** air tankers, scoopers, Skycranes and Chinooks on civil registrations, plus anything squawking 1255, the code for firefighting aircraft. A small red seal rides at the front of the stroke.
- **Helicopters** have an open ring at the head of the stroke.
- **Tap anywhere on a trail** to see the flight, the aircraft, how high and how fast, and, where the public databases know, who owns it, the airline and where it's flying from and to. A route is only shown if it passes where the plane actually is.
- **Follow** a plane from its box and the map keeps it in the middle.
- **A faint map underneath:** coastlines, country and state borders, lakes and rivers, with a small distance bar in the corner, so you can tell where you are and how far you're seeing as you zoom.
- **Drag to look around, pinch to zoom** (or use a mouse wheel), from a couple of miles across to several hundred. The round button brings you back home.
- **Satellites:** the brighter ones (the space stations, Hubble, old rocket stages) drawn in blue dots as a sky chart around home: the middle is straight overhead and the ring is the horizon. A small star means it's in sunlight while it's dark where you are, so you might see it. Tap one for its height and where to look. They can be turned off.
- **Where:** the Rogue Valley (centered on Talent), wherever you are, or any place you search for.
- **How far:** close (15 miles), the valley (40) or wide (90).
- **Keep the screen on** if you want to leave it up like a clock.
- Towns, peaks and the Medford airport are marked faintly for bearings around the Rogue Valley, with north at the top. Elsewhere, just the place you picked is marked.
- Add `#demo` to the address to see it with made-up planes, fire tanker included.

## Put it on your phone

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the menu, then **Install app**.

It needs a signal to show planes. It checks for new positions every ten seconds while it's open and stops when you switch away.

## Where the planes come from

Planes broadcast their own position (ADS-B). Volunteers' receivers pick it up and share it free: this reads [adsb.fi](https://adsb.fi), falling back to [adsb.lol](https://adsb.lol). No account or key. These feeds are for non-commercial use. Some planes, mostly military and small private ones, don't broadcast or ask not to be shown.

Neither feed lets a web page on another site read it directly, so the page goes through a small pass-through that adds the header browsers need: `netlify/functions/feed.mjs` on Netlify, or the same thing for Cloudflare in `worker/`. Its address goes in `NETLIFY` near the top of the script in `index.html`. Served from Netlify itself, the page finds it on its own.

`worker/` holds all four pass-throughs (feed, plane, sats, territories) as one Cloudflare Worker named sky-api, with the same paths as on Netlify. To run it: in Cloudflare, Workers & Pages, Create, Import a repository, pick this repo and set the root directory to `worker`. Add the Native Land key as a secret named `NATIVE_LAND_KEY` under the Worker's Settings, Variables and Secrets. `node worker/test.mjs` checks it locally without the network.

The same Netlify site has two more small functions: `sats.mjs` passes on [CelesTrak](https://celestrak.org)'s list of satellite orbits (kept for six hours, so CelesTrak is asked a few times a day), and `plane.mjs` looks up a plane's owner on [adsbdb.com](https://www.adsbdb.com) and its route on adsb.lol. The satellites' positions are worked out in the page with [satellite.js](https://github.com/shashwatak/satellite-js) (MIT license, in `satellite.min.js`). One more, `territories.mjs`, isn't for Sky: it asks [Native Land Digital](https://native-land.ca) whose territory a place is on for the [almanac](https://mgilvryallen.github.io/almanac), adding the API key from the site's `NATIVE_LAND_KEY` setting so the key never appears in a page. It lives here so almanac updates don't start a Netlify deploy. Place search uses [Open-Meteo](https://open-meteo.com)'s free list of places.

The map is [Natural Earth](https://www.naturalearthdata.com)'s 1:10m coastlines, borders, lakes and rivers (public domain), cut into 10-degree tiles in `map/` so a phone only loads the part of the world it's looking at. `map/index.json` lists the tiles; the open ocean has none.

## Make your own copy

Click **Use this template** on GitHub, then **Settings → Pages**, source `main`. Everything is in `index.html`: the default place is `VALLEY` near the top, the landmarks are in `PLACES`, and the firefighting types are in `FIRE_TYPES`.

Made by [M'Gilvry Allen](https://mgilvryallen.com).
