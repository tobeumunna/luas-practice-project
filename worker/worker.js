/**
 * myLUAS relay — a Cloudflare Worker.
 *
 * Browsers can't read the official Luas Forecasting API from another website
 * (it sends no CORS headers), so this Worker fetches it on the app's behalf
 * and returns JSON in the shape index.html expects.
 *
 *   GET /stops              -> { stops: [{ id, name, line, lat, lng }] }
 *   GET /forecast?stop=ID   -> { stopName, message, directions: [{ name, trams: [{ destination, due }] }] }
 *
 * Data: Transport Infrastructure Ireland, Luas Forecasting API (luasforecasts.rpa.ie). No API key needed.
 */

const UPSTREAM = "https://luasforecasts.rpa.ie/xml/get.ashx";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": maxAge ? "public, max-age=" + maxAge : "no-store",
      ...CORS,
    },
  });
}

const decode = (s) =>
  String(s)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&").trim();

function attr(tag, name) {
  const m = tag.match(new RegExp("\\b" + name + '\\s*=\\s*"([^"]*)"', "i"));
  return m ? decode(m[1]) : "";
}

async function upstream(params, cacheTtl) {
  const url = UPSTREAM + "?" + new URLSearchParams({ ...params, encrypt: "false" });
  const res = await fetch(url, { cf: { cacheTtl, cacheEverything: true } });
  if (!res.ok) throw new Error("Luas API returned HTTP " + res.status);
  return res.text();
}

export function parseStops(xml) {
  const stops = [];
  for (const [, lineTag, body] of xml.matchAll(/<line\b([^>]*)>([\s\S]*?)<\/line>/gi)) {
    const lineName = attr(lineTag, "name");
    const line = /red/i.test(lineName) ? "red" : /green/i.test(lineName) ? "green" : lineName.toLowerCase();
    for (const [, stopTag, name] of body.matchAll(/<stop\b([^>]*)>([\s\S]*?)<\/stop>/gi)) {
      stops.push({
        id: attr(stopTag, "abrev"),
        name: decode(name),
        line,
        lat: Number(attr(stopTag, "lat")),
        lng: Number(attr(stopTag, "long")),
      });
    }
  }
  return { stops };
}

export function parseForecast(xml) {
  const info = (xml.match(/<stopInfo\b([^>]*)>/i) || [, ""])[1];
  const message = decode((xml.match(/<message>([\s\S]*?)<\/message>/i) || [, ""])[1]);
  const directions = [];
  for (const [, dirTag, body] of xml.matchAll(/<direction\b([^>]*)>([\s\S]*?)<\/direction>/gi)) {
    const trams = [];
    for (const [, tramTag] of body.matchAll(/<tram\b([^>]*?)\/?>/gi)) {
      const destination = attr(tramTag, "destination");
      const raw = attr(tramTag, "dueMins");
      if (!destination || /no trams forecast/i.test(destination) || raw === "") continue;
      const due = /^due$/i.test(raw) ? "Due" : /^\d+$/.test(raw) ? Number(raw) : raw;
      trams.push({ destination, due });
    }
    directions.push({ name: attr(dirTag, "name"), trams });
  }
  return { stopName: attr(info, "stop"), stopId: attr(info, "stopAbv"), message, directions };
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

    const url = new URL(request.url);
    try {
      if (url.pathname === "/stops") {
        return json(parseStops(await upstream({ action: "list" }, 86400)), 200, 3600);
      }
      if (url.pathname === "/forecast") {
        const stop = (url.searchParams.get("stop") || "").trim();
        if (!/^[A-Za-z]{2,4}$/.test(stop)) return json({ error: "Missing or invalid ?stop= code, e.g. ?stop=RAN" }, 400);
        return json(parseForecast(await upstream({ action: "forecast", stop: stop.toLowerCase() }, 10)), 200, 10);
      }
      return json({
        name: "myLUAS relay",
        endpoints: ["/stops", "/forecast?stop=RAN"],
        source: "Transport Infrastructure Ireland, Luas Forecasting API (luasforecasts.rpa.ie)",
      });
    } catch (e) {
      return json({ error: "upstream_error", message: e.message }, 502);
    }
  },
};
