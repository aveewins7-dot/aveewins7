const fs = require('fs');
const path = require('path');

const RSS_URL = 'https://www.espn.com/espn/rss/news';

function cleanText(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function run() {
  const res = await fetch(RSS_URL, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });

  if (!res.ok) {
    throw new Error(`ESPN feed fetch failed: ${res.status}`);
  }

  const xml = await res.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8);

  const articles = items.map((match, idx) => {
    const block = match[1];
    const title = cleanText((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || 'Sports Update');
    const desc = cleanText((block.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || '');
    const pubDateRaw = cleanText((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
    const link = cleanText((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');

    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
    const dateStr = isNaN(parsedDate.getTime())
      ? new Date().toISOString().slice(0, 10)
      : parsedDate.toISOString().slice(0, 10);

    const summary = desc.length > 150 ? `${desc.slice(0, 147)}...` : (desc || title);
    const content = [
      desc || title,
      'Stay tuned for live match coverage, lineups, and odds comparisons across our partner sportsbooks.',
      link ? `Source reference: ${link}` : '',
      'Use promo code AVEE when signing up on supported platforms.'
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      id: `espn-${idx + 1}`,
      title,
      category: 'ESPN Top Sports',
      date: dateStr,
      summary,
      content
    };
  });

  if (!articles.length) {
    throw new Error('No articles parsed from ESPN RSS feed');
  }

  fs.writeFileSync(path.join(process.cwd(), 'news.json'), JSON.stringify(articles, null, 2) + '\n');
  console.log(`Updated news.json with ${articles.length} articles.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
