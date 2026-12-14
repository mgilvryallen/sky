// Passes CelesTrak's list of the brighter satellites (orbits as two-line elements) through to
// the Sky page. Netlify's cache keeps a copy for six hours, so CelesTrak is asked a few times a
// day however many people open the page, which is what CelesTrak asks of anyone using its lists.
// Takes no input, so it can't be used to fetch anything else.

const SOURCE = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle';

const HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET',
    'Content-Type': 'text/plain; charset=utf-8'
};

export default async () => {
    try {
        const res = await fetch(SOURCE, {
            headers: { 'User-Agent': 'sky (mgilvryallen.github.io/sky)' },
            signal: AbortSignal.timeout(10000)
        });
        const body = await res.text();
        if (!res.ok || !/^1 \d/m.test(body)) throw new Error('not a list of orbits');
        return new Response(body, {
            headers: {
                ...HEADERS,
                'Cache-Control': 'public, max-age=3600',
                'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=21600, stale-while-revalidate=86400'
            }
        });
    } catch (e) {
        return new Response('CelesTrak did not answer', { status: 502, headers: { ...HEADERS, 'Cache-Control': 'no-store' } });
    }
};

export const config = { path: '/sats' };
