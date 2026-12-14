# Sky

The planes over the Rogue Valley right now, drawn as slow ink trails on paper.

**Use it:** https://mgilvryallen.github.io/sky/

- **Ink trails:** each plane leaves a brush stroke behind it that dries and fades over twenty minutes. The lower it flies, the darker and wider the stroke; airliners at 35,000 feet are fine pale lines.
- **Firefighting aircraft in red:** air tankers, scoopers, Skycranes and Chinooks on civil registrations, plus anything squawking 1255, the code for firefighting aircraft. A small red seal rides at the front of the stroke.
- **Helicopters** have an open ring at the head of the stroke.
- **Tap the end of a trail** to see the flight, the aircraft, how high and how fast.
- **Where:** the Rogue Valley (centered on Talent), or wherever you are.
- **How far:** close (15 miles), the valley (40) or wide (90).
- **Keep the screen on** if you want to leave it up like a clock.
- Towns, peaks and the Medford airport are marked faintly for bearings, with north at the top.
- Add `#demo` to the address to see it with made-up planes, fire tanker included.

## Put it on your phone

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap the menu, then **Install app**.

It needs a signal to show planes. It checks for new positions every ten seconds while it's open and stops when you switch away.

## Where the planes come from

Planes broadcast their own position (ADS-B). Volunteers' receivers pick it up and share it free: this reads [adsb.fi](https://adsb.fi), falling back to [adsb.lol](https://adsb.lol). No account or key. These feeds are for non-commercial use. Some planes, mostly military and small private ones, don't broadcast or ask not to be shown.

Neither feed lets a web page on another site read it directly, so the page goes through a small pass-through that adds the header browsers need: `netlify/functions/feed.mjs` (or the same thing for Cloudflare in `cloudflare-worker.js`). Its address goes in `PROXY` near the top of the script in `index.html`. Served from Netlify itself, the page finds it on its own.

## Make your own copy

Click **Use this template** on GitHub, then **Settings → Pages**, source `main`. Everything is in `index.html`: the default place is `VALLEY` near the top, the landmarks are in `PLACES`, and the firefighting types are in `FIRE_TYPES`.

Made by [M'Gilvry Allen](https://mgilvryallen.com).
