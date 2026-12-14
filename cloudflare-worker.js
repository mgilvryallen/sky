// The same pass-through as netlify/functions/feed.mjs, for Cloudflare Workers instead.
// Paste this into a new Worker and deploy it; the page then reads https://<worker>.workers.dev/feed

const FEEDS = [
    (lat, lon, nm) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${nm}`,
    (lat, lon, nm) => `https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}`
];

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Content-Type': 'application/json' };

export default {
    async fetch(req) {
        const q = new URL(req.url).searchParams;
        const lat = Number(q.get('lat')), lon = Number(q.get('lon')), nm = Math.round(Number(q.get('nm')));
        if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && nm >= 1 && nm <= 250)) {
            return new Response(JSON.stringify({ error: 'lat, lon and nm (1 to 250) please' }), { status: 400, headers: CORS });
        }
        for (const url of FEEDS) {
            try {
                const res = await fetch(url(lat.toFixed(3), lon.toFixed(3), nm), { headers: { 'User-Agent': 'sky (mgilvryallen.github.io/sky)' } });
                if (!res.ok) continue;
                return new Response(await res.text(), { headers: { ...CORS, 'Cache-Control': 'public, max-age=5' } });
            } catch (e) { /* next feed */ }
        }
        return new Response(JSON.stringify({ error: 'no feed answered' }), { status: 502, headers: CORS });
    }
};
