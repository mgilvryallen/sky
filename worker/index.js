// Sky's small pass-throughs on Cloudflare Workers: the same four that run on Netlify in
// netlify/functions, under one Worker with the same paths, so the page only needs a new address.
//   /feed         planes near a point (adsb.fi, then adsb.lol), adds the CORS header browsers need
//   /plane        owner and route for one plane (adsbdb.com, adsb.lol)
//   /sats         CelesTrak's list of brighter satellites, cached for six hours
//   /territories  Native Land Digital lookup for the almanac; the key is the NATIVE_LAND_KEY secret
// Each takes only the numbers or codes it needs, so none can be used to fetch anything else.

const UA = { 'User-Agent': 'sky (mgilvryallen.github.io/sky)' };
const JSON_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Content-Type': 'application/json' };
const json = (obj, status = 200, headers = JSON_CORS) => new Response(JSON.stringify(obj), { status, headers });

// ---- /feed ----------------------------------------------------------------------------
const FEEDS = [
    (lat, lon, nm) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${nm}`,
    (lat, lon, nm) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}`
];

async function feed(url) {
    const q = url.searchParams;
    const lat = Number(q.get('lat')), lon = Number(q.get('lon')), nm = Math.round(Number(q.get('nm')));
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && nm >= 1 && nm <= 250)) return json({ error: 'lat, lon and nm (1 to 250) please' }, 400);
    for (const make of FEEDS) {
        try {
            const res = await fetch(make(lat.toFixed(3), lon.toFixed(3), nm), { headers: UA, signal: AbortSignal.timeout(6000) });
            if (!res.ok) continue;
            return new Response(await res.text(), { headers: { ...JSON_CORS, 'Cache-Control': 'public, max-age=5' } });
        } catch (e) { /* try the next feed */ }
    }
    return json({ error: 'no feed answered' }, 502);
}

// ---- /plane ---------------------------------------------------------------------------
const airport = a => a && {
    iata: a.iata || a.iata_code || '',
    icao: a.icao || a.icao_code || '',
    city: a.location || a.municipality || '',
    name: a.name || '',
    lat: Number(a.lat ?? a.latitude),
    lon: Number(a.lon ?? a.longitude)
};

async function getJson(u, init) {
    const res = await fetch(u, { ...init, headers: { ...UA, ...(init && init.headers) }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(res.status);
    return res.json();
}

async function owner(hex) {
    if (!hex) return null;
    try {
        const a = (await getJson(`https://api.adsbdb.com/v0/aircraft/${hex}`)).response.aircraft;
        return { owner: a.registered_owner || '', ownerCountry: a.registered_owner_country_name || '', manufacturer: a.manufacturer || '', type: a.type || '', registration: a.registration || '' };
    } catch (e) { return null; }
}

async function lolRoute(callsign, lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    try {
        const list = await getJson('https://api.adsb.lol/api/0/routeset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ planes: [{ callsign, lat, lng: lon }] })
        });
        const r = Array.isArray(list) ? list[0] : null;
        const ports = r && (r._airports || []).map(airport);
        if (!ports || ports.length < 2) return null;
        return { from: ports[0], to: ports[ports.length - 1], stops: ports.slice(1, -1), plausible: r.plausible === undefined ? null : !!r.plausible, source: 'adsb.lol' };
    } catch (e) { return null; }
}

async function dbRoute(callsign) {
    try {
        const r = (await getJson(`https://api.adsbdb.com/v0/callsign/${callsign}`)).response.flightroute;
        return { from: airport(r.origin), to: airport(r.destination), stops: [], plausible: null, airline: (r.airline && r.airline.name) || '', source: 'adsbdb' };
    } catch (e) { return null; }
}

async function plane(url) {
    const q = url.searchParams;
    const hex = (q.get('hex') || '').toUpperCase();
    const callsign = (q.get('callsign') || '').toUpperCase().trim();
    const lat = Number(q.get('lat')), lon = Number(q.get('lon'));
    if ((hex && !/^[0-9A-F]{6}$/.test(hex)) || (callsign && !/^[A-Z0-9]{2,8}$/.test(callsign)) || (!hex && !callsign)) {
        return json({ error: 'hex (6 hex digits) and/or callsign please' }, 400);
    }
    const route = async () => {
        if (!callsign) return null;
        const [lol, db] = await Promise.all([lolRoute(callsign, lat, lon), dbRoute(callsign)]);
        return lol ? { ...lol, airline: (db && db.airline) || '' } : db;
    };
    const [aircraft, flight] = await Promise.all([owner(hex), route()]);
    return new Response(JSON.stringify({ aircraft, route: flight }), { headers: { ...JSON_CORS, 'Cache-Control': 'public, max-age=600' } });
}

// ---- /sats ----------------------------------------------------------------------------
// CelesTrak asks that its lists be fetched a few times a day at most, so the list is kept in
// Cloudflare's cache for six hours. (The cache works on a custom domain such as
// api.mgilvryallen.com; on the workers.dev address the browser's one-hour cache still applies.)
const SATS = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle';
const TEXT_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Content-Type': 'text/plain; charset=utf-8' };

async function sats(req, ctx) {
    const cache = globalThis.caches && caches.default;
    const key = new Request(new URL('/sats', req.url).toString());
    if (cache) {
        const hit = await cache.match(key);
        if (hit) return hit;
    }
    try {
        const res = await fetch(SATS, { headers: UA, signal: AbortSignal.timeout(10000), cf: { cacheTtl: 21600, cacheEverything: true } });
        const body = await res.text();
        if (!res.ok || !/^1 \d/m.test(body)) throw new Error('not a list of orbits');
        const out = new Response(body, { headers: { ...TEXT_CORS, 'Cache-Control': 'public, max-age=3600' } });
        if (cache && ctx) {
            const kept = new Response(body, { headers: { ...TEXT_CORS, 'Cache-Control': 'public, max-age=21600' } });
            ctx.waitUntil(cache.put(key, kept));
        }
        return out;
    } catch (e) {
        return new Response('CelesTrak did not answer', { status: 502, headers: { ...TEXT_CORS, 'Cache-Control': 'no-store' } });
    }
}

// ---- /territories ---------------------------------------------------------------------
// Used by the almanac, not by Sky. Passes back each territory's name, its native-land.ca page
// and its colour; the boundaries are left out and nothing is kept, as Native Land Digital's
// data treaty asks.
const ORIGINS = ['https://mgilvryallen.github.io', 'https://mgilvryallen.com', 'https://www.mgilvryallen.com'];

async function territories(req, url, env) {
    const origin = req.headers.get('origin');
    const cors = {
        'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
        'Vary': 'Origin',
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8'
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ error: 'lat and lon, please' }, 400, cors);
    const key = env && env.NATIVE_LAND_KEY;
    if (!key) return json({ error: 'no key set' }, 503, cors);

    // about 100 m is plenty, and asks Native Land for no more precision than the page needs
    const api = 'https://native-land.ca/api/index.php?maps=territories&position=' + lat.toFixed(3) + ',' + lon.toFixed(3) + '&key=' + encodeURIComponent(key);
    try {
        const res = await fetch(api, { headers: { accept: 'application/json', 'User-Agent': 'almanac (mgilvryallen.github.io/almanac)' }, signal: AbortSignal.timeout(6000) });
        if (!res.ok) return json({ error: 'native-land ' + res.status }, 502, cors);
        const data = await res.json();
        if (data && !Array.isArray(data) && data.error) return json({ error: 'native-land: ' + String(data.error).slice(0, 200) }, 502, cors);
        const features = Array.isArray(data) ? data : Array.isArray(data && data.features) ? data.features : [];
        const seen = new Set();
        const list = [];
        for (const f of features) {
            const p = (f && f.properties) || {};
            const name = String(p.Name || p.name || '').trim();
            if (!name || seen.has(name)) continue;
            seen.add(name);
            const slug = String(p.Slug || p.slug || '');
            const link = String(p.description || p.url || (/^[a-z0-9-]+$/.test(slug) ? 'https://native-land.ca/maps/territories/' + slug + '/' : ''));
            list.push({
                name,
                url: /^https:\/\/native-land\.ca\//.test(link) ? link : null,
                color: /^#[0-9a-f]{3,8}$/i.test(p.color || '') ? p.color : null
            });
        }
        return json({ territories: list }, 200, cors);
    } catch (e) {
        return json({ error: 'could not reach native-land.ca' }, 502, cors);
    }
}

// ---- routing --------------------------------------------------------------------------
export default {
    async fetch(req, env, ctx) {
        const url = new URL(req.url);
        const path = url.pathname.replace(/\/+$/, '') || '/';
        if (path === '/territories') return territories(req, url, env);
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: JSON_CORS });
        if (req.method !== 'GET') return json({ error: 'GET only' }, 405);
        if (path === '/feed') return feed(url);
        if (path === '/plane') return plane(url);
        if (path === '/sats') return sats(req, ctx);
        if (path === '/') return json({ ok: true, paths: ['/feed', '/plane', '/sats', '/territories'] });
        return json({ error: 'not found' }, 404);
    }
};
