import { pathToFileURL } from 'node:url';
import { checkAllSites } from './sites.mjs';

const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=8.5241&longitude=76.9366&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=1';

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

async function fetchWeather() {
  try {
    const res = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const d = data.daily;
    const code = d.weather_code?.[0];
    const condition = WMO_CODES[code] || `Code ${code}`;
    const min = Math.round(d.temperature_2m_min?.[0]);
    const max = Math.round(d.temperature_2m_max?.[0]);
    const rain = d.precipitation_probability_max?.[0] ?? 0;

    return {
      summaryLine: `Thiruvananthapuram: ${condition}, ${min}°–${max}°C · Rain ${rain}%`,
      items: [
        {
          title: `Thiruvananthapuram, Kerala — ${condition}`,
          badge: `${min}°–${max}°C`,
          body: `Rain probability: ${rain}%${rain >= 50 ? ' (Carry an umbrella)' : ''}`,
        },
      ],
    };
  } catch (err) {
    return {
      summaryLine: 'Weather unavailable',
      items: [{ title: 'Thiruvananthapuram, Kerala', badge: 'ERROR', ok: false, body: err.message }],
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
  const uptimeSummary = downCount === 0
    ? `All ${sites.length} sites up`
    : `${downCount}/${sites.length} sites down`;

  return {
    date,
    title: `Morning Briefing — ${date}`,
    summary: `${uptimeSummary} · ${weather.summaryLine}`,
    sections: [
      {
        title: 'Sites & Uptime',
        jpLabel: '稼働状況',
        items: sites,
      },
      {
        title: 'Weather & Rain',
        jpLabel: '天気',
        items: weather.items,
      },
      {
        title: 'Hacker News Top 5',
        jpLabel: '技術記事',
        items: hnItems,
      },
    ],
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const payload = await buildDailyDigest();
  console.log(JSON.stringify(payload));
}
