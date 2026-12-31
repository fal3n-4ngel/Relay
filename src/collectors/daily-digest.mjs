import { pathToFileURL } from 'node:url';
import { checkAllSites } from './sites.mjs';

const WMO_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Heavy thunderstorm with hail',
};

async function fetchWeather(env = process.env) {
  const lat = env.RELAY_WEATHER_LAT;
  const lon = env.RELAY_WEATHER_LON;
  if (!lat || !lon) return null;

  const tz = encodeURIComponent(env.RELAY_WEATHER_TZ || 'UTC');
  const label = env.RELAY_WEATHER_LABEL || `${lat}, ${lon}`;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=${tz}&forecast_days=1`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const d = data.daily;
    const code = d.weather_code?.[0];
    const condition = WMO_CODES[code] || `Code ${code}`;
    const min = Math.round(d.temperature_2m_min?.[0]);
    const max = Math.round(d.temperature_2m_max?.[0]);
    const rain = d.precipitation_probability_max?.[0] ?? 0;

    return {
      summaryLine: `${label}: ${condition}, ${min}°–${max}°C · Rain ${rain}%`,
      items: [
        {
          title: `${label} — ${condition}`,
          badge: `${min}°–${max}°C`,
          body: `Rain probability: ${rain}%${rain >= 50 ? ' (Carry an umbrella)' : ''}`,
        },
      ],
    };
  } catch (err) {
    return {
      summaryLine: 'Weather unavailable',
      items: [{ title: label, badge: 'ERROR', ok: false, body: err.message }],
    };
  }
}

async function fetchHackerNews(limit = 5) {
  try {
    const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', {
      signal: AbortSignal.timeout(10_000),
    });
    if (!idsRes.ok) throw new Error(`HTTP ${idsRes.status}`);
    const ids = (await idsRes.json()).slice(0, limit);

    const stories = await Promise.all(
      ids.map(async (id) => {
        const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
          signal: AbortSignal.timeout(8_000),
        });
        return r.json();
      })
    );

    return stories.filter(Boolean).map((s) => ({
      title: s.title,
      url: s.url || `https://news.ycombinator.com/item?id=${s.id}`,
      badge: `${s.score ?? 0} pts`,
      body: `${s.descendants ?? 0} comments · by ${s.by}`,
    }));
  } catch (err) {
    return [{ title: 'Hacker News unavailable', badge: 'ERROR', ok: false, body: err.message }];
  }
}

export async function buildDailyDigest() {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  const [sites, weather, hnItems] = await Promise.all([
    checkAllSites(),
    fetchWeather(),
    fetchHackerNews(5),
  ]);

  const downCount = sites.filter((s) => !s.ok).length;
  const uptimeSummary =
    sites.length === 0
      ? 'No sites configured'
      : downCount === 0
        ? `All ${sites.length} sites up`
        : `${downCount}/${sites.length} sites down`;

  const sections = [];
  if (sites.length > 0) {
    sections.push({ title: 'Sites & Uptime', jpLabel: '稼働状況', items: sites });
  }
  if (weather) {
    sections.push({ title: 'Weather & Rain', jpLabel: '天気', items: weather.items });
  }
  sections.push({ title: 'Hacker News Top 5', jpLabel: '技術記事', items: hnItems });

  return {
    date,
    title: `Morning Briefing — ${date}`,
    summary: weather ? `${uptimeSummary} · ${weather.summaryLine}` : uptimeSummary,
    sections,
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const payload = await buildDailyDigest();
  console.log(JSON.stringify(payload));
}
