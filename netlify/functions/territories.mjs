// Whose territory a place is on, from Native Land Digital (native-land.ca).
// Used by the almanac (mgilvryallen.github.io/almanac), not by Sky. It lives on Sky's Netlify site
// so almanac updates never start a Netlify deploy. The almanac page asks /territories?lat=..&lon=..
// and this adds the key, which lives only in Netlify's NATIVE_LAND_KEY setting, then passes back each territory's name, its page on
// native-land.ca and its colour. The boundaries themselves are left out, and nothing is kept:
// Native Land Digital's data treaty asks that its data isn't stored or passed on without permission.

const ORIGINS = ['https://mgilvryallen.github.io', 'https://glistening-kashata-90181e.netlify.app'];

export default async (req) => {
    const origin = req.headers.get('origin');
    const cors = {
        'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
        'Vary': 'Origin',
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json; charset=utf-8',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    if (req.method !== 'GET') return new Response('{"error":"GET only"}', { status: 405, headers: cors });

    const u = new URL(req.url);
    const lat = Number(u.searchParams.get('lat')), lon = Number(u.searchParams.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
        return new Response('{"error":"lat and lon, please"}', { status: 400, headers: cors });
    const key = (globalThis.Netlify && Netlify.env.get('NATIVE_LAND_KEY')) || process.env.NATIVE_LAND_KEY;
    if (!key) return new Response('{"error":"no key set"}', { status: 503, headers: cors });

    // about 100 m is plenty, and asks Native Land for no more precision than the page needs
    const position = lat.toFixed(3) + ',' + lon.toFixed(3);
    const api = 'https://native-land.ca/api/index.php?maps=territories&position=' + position + '&key=' + encodeURIComponent(key);
    try {
        const res = await fetch(api, { headers: { accept: 'application/json', 'User-Agent': 'almanac (mgilvryallen.github.io/almanac)' }, signal: AbortSignal.timeout(6000) });
        if (!res.ok) return new Response(JSON.stringify({ error: 'native-land ' + res.status }), { status: 502, headers: cors });
        const data = await res.json();
        if (data && !Array.isArray(data) && data.error) return new Response(JSON.stringify({ error: 'native-land: ' + String(data.error).slice(0, 200) }), { status: 502, headers: cors });
        const features = Array.isArray(data) ? data : Array.isArray(data && data.features) ? data.features : [];
        const seen = new Set();
        const territories = [];
        for (const f of features) {
            const p = (f && f.properties) || {};
            const name = String(p.Name || p.name || '').trim();
            if (!name || seen.has(name)) continue;
            seen.add(name);
            const slug = String(p.Slug || p.slug || '');
            const link = String(p.description || p.url || (/^[a-z0-9-]+$/.test(slug) ? 'https://native-land.ca/maps/territories/' + slug + '/' : ''));
            territories.push({
                name,
                url: /^https:\/\/native-land\.ca\//.test(link) ? link : null,
                color: /^#[0-9a-f]{3,8}$/i.test(p.color || '') ? p.color : null,
            });
        }
        return new Response(JSON.stringify({ territories }), { status: 200, headers: cors });
    } catch (e) {
        return new Response('{"error":"could not reach native-land.ca"}', { status: 502, headers: cors });
    }
};

export const config = { path: '/territories' };
