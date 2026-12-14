// Looks up more about one plane for the Sky page: who owns it (adsbdb.com, from public aircraft
// registers) and where the flight is going (adsb.lol's route list, which checks the route against
// where the plane actually is; adsbdb's route list as a fallback). Both are free with no key.
// Takes only a transponder code, a callsign and a position, so it can't fetch anything else.

const HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET',
    'Content-Type': 'application/json'
};
const UA = { 'User-Agent': 'sky (mgilvryallen.github.io/sky)' };

const airport = a => a && {
    iata: a.iata || a.iata_code || '',
    icao: a.icao || a.icao_code || '',
    city: a.location || a.municipality || '',
    name: a.name || '',
    lat: Number(a.lat ?? a.latitude),
    lon: Number(a.lon ?? a.longitude)
};

async function json(url, init) {
    const res = await fetch(url, { ...init, headers: { ...UA, ...(init && init.headers) }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(res.status);
    return res.json();
}

async function owner(hex) {
    if (!hex) return null;
    try {
        const a = (await json(`https://api.adsbdb.com/v0/aircraft/${hex}`)).response.aircraft;
        return {
            owner: a.registered_owner || '',
            ownerCountry: a.registered_owner_country_name || '',
            manufacturer: a.manufacturer || '',
            type: a.type || '',
            registration: a.registration || ''
        };
    } catch (e) {
        return null;
    }
}

async function lolRoute(callsign, lat, lon) {
    // adsb.lol checks the route against where the plane actually is
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    try {
        const list = await json('https://api.adsb.lol/api/0/routeset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ planes: [{ callsign, lat, lng: lon }] })
        });
        const r = Array.isArray(list) ? list[0] : null;
        const ports = r && (r._airports || []).map(airport);
        if (!ports || ports.length < 2) return null;
        return { from: ports[0], to: ports[ports.length - 1], stops: ports.slice(1, -1), plausible: r.plausible === undefined ? null : !!r.plausible, source: 'adsb.lol' };
    } catch (e) {
        return null;
    }
}

async function dbRoute(callsign) {
    try {
        const r = (await json(`https://api.adsbdb.com/v0/callsign/${callsign}`)).response.flightroute;
        return { from: airport(r.origin), to: airport(r.destination), stops: [], plausible: null, airline: (r.airline && r.airline.name) || '', source: 'adsbdb' };
    } catch (e) {
        return null;
    }
}

async function route(callsign, lat, lon) {
    if (!callsign) return null;
    const [lol, db] = await Promise.all([lolRoute(callsign, lat, lon), dbRoute(callsign)]);
    if (lol) return { ...lol, airline: (db && db.airline) || '' };
    return db;
}

export default async (req) => {
    const q = new URL(req.url).searchParams;
    const hex = (q.get('hex') || '').toUpperCase();
    const callsign = (q.get('callsign') || '').toUpperCase().trim();
    const lat = Number(q.get('lat')), lon = Number(q.get('lon'));
    if ((hex && !/^[0-9A-F]{6}$/.test(hex)) || (callsign && !/^[A-Z0-9]{2,8}$/.test(callsign)) || (!hex && !callsign)) {
        return new Response(JSON.stringify({ error: 'hex (6 hex digits) and/or callsign please' }), { status: 400, headers: HEADERS });
    }
    const [aircraft, flight] = await Promise.all([owner(hex), route(callsign, lat, lon)]);
    return new Response(JSON.stringify({ aircraft, route: flight }), {
        headers: { ...HEADERS, 'Cache-Control': 'public, max-age=600' }
    });
};

export const config = { path: '/plane' };
