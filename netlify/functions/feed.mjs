// Passes the free aircraft feeds through to the Sky page. The feeds don't let a web page on
// another site read them directly (no CORS headers), so this asks for the page and adds them.
// Only takes a latitude, longitude and radius, so it can't be used to fetch anything else.

const FEEDS = [
    (lat, lon, nm) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${nm}`,
    (lat, lon, nm) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}`
];

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET',
    'Content-Type': 'application/json'
};

export default async (req) => {
    const q = new URL(req.url).searchParams;
    const lat = Number(q.get('lat')), lon = Number(q.get('lon')), nm = Math.round(Number(q.get('nm')));
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && nm >= 1 && nm <= 250)) {
        return new Response(JSON.stringify({ error: 'lat, lon and nm (1 to 250) please' }), { status: 400, headers: CORS });
    }
    for (const url of FEEDS) {
        try {
            const res = await fetch(url(lat.toFixed(3), lon.toFixed(3), nm), {
                headers: { 'User-Agent': 'sky (mgilvryallen.github.io/sky)' },
                signal: AbortSignal.timeout(6000)
            });
            if (!res.ok) continue;
            const body = await res.text();
            return new Response(body, { headers: { ...CORS, 'Cache-Control': 'public, max-age=5' } });
        } catch (e) {
            // try the next feed
        }
    }
    return new Response(JSON.stringify({ error: 'no feed answered' }), { status: 502, headers: CORS });
};

export const config = { path: '/feed' };
