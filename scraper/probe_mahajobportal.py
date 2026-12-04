"""Step 1 for a second government source: LOOK at mahajobportal.in, write nothing to your database.
Run on your PC:  python probe_mahajobportal.py
It checks robots.txt, reads the first page of listings, opens ONE job page, and saves what it saw
to mahajobportal_probe.json so we can build the real scraper from the real page layout.
"""
import json
import re
import time
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

BASE = 'https://www.mahajobportal.in/'
HEADERS = {'User-Agent': 'DwarSing job portal (dwarsing.in) - contact dwarsing.contact@gmail.com'}
JOB_URL = re.compile(r'/Jobs/(\d+)/([^/?#]+)')


def get(url):
    r = requests.get(url, headers=HEADERS, timeout=20)
    r.raise_for_status()
    return r


rp = RobotFileParser(urljoin(BASE, 'robots.txt'))
try:
    robots_text = get(urljoin(BASE, 'robots.txt')).text
    rp.parse(robots_text.splitlines())
    print('--- robots.txt ---')
    print(robots_text[:1500])
except Exception as e:
    robots_text = ''
    rp = None
    print(f'robots.txt could not be read ({e}) - treating as "no rules found"')

allowed_home = rp.can_fetch(HEADERS['User-Agent'], BASE) if rp else True
print(f'\nrobots.txt allows reading the home page: {allowed_home}')
if not allowed_home:
    raise SystemExit('STOP: robots.txt does not allow it. Nothing more will be fetched.')

soup = BeautifulSoup(get(BASE).content, 'html.parser')
jobs, seen = [], set()
for a in soup.find_all('a', href=True):
    m = JOB_URL.search(a['href'])
    if not m or m.group(1) in seen:
        continue
    seen.add(m.group(1))
    card = a.find_parent(['article', 'li', 'div'])
    jobs.append({
        'id': int(m.group(1)), 'slug': m.group(2), 'url': urljoin(BASE, a['href']),
        'link_text': a.get_text(' ', strip=True)[:200],
        'card_text': (card.get_text(' | ', strip=True)[:400] if card else ''),
    })
print(f'\nFound {len(jobs)} job links on the first page. Newest ids: {[j["id"] for j in jobs[:8]]}')
for j in jobs[:6]:
    print(f"- #{j['id']} {j['link_text'][:90]!r}\n    slug: {j['slug']}")

detail = {}
if jobs:
    first = jobs[0]
    if rp and not rp.can_fetch(HEADERS['User-Agent'], first['url']):
        print('\nrobots.txt does not allow job pages - skipping the detail page.')
    else:
        time.sleep(1.5)
        d = BeautifulSoup(get(first['url']).content, 'html.parser')
        detail = {
            'url': first['url'],
            'title_tag': d.title.get_text(strip=True) if d.title else '',
            'h1': [h.get_text(' ', strip=True) for h in d.find_all('h1')][:3],
            'h2': [h.get_text(' ', strip=True) for h in d.find_all('h2')][:10],
            'tables': [[[c.get_text(' ', strip=True)[:80] for c in r.find_all(['td', 'th'])] for r in t.find_all('tr')][:8] for t in d.find_all('table')][:4],
            'external_links': sorted({urlparse(a['href']).netloc for a in d.find_all('a', href=True) if a['href'].startswith('http') and 'mahajobportal' not in a['href']})[:15],
            'pdf_links': [a['href'] for a in d.find_all('a', href=True) if a['href'].lower().endswith('.pdf')][:5],
        }
        print('\n--- one job page ---')
        print(json.dumps(detail, ensure_ascii=False, indent=1)[:1800])

with open('mahajobportal_probe.json', 'w', encoding='utf-8') as f:
    json.dump({'jobs': jobs, 'detail': detail, 'robots': robots_text}, f, ensure_ascii=False, indent=1)
print('\nSaved mahajobportal_probe.json - send it to Claude. Nothing was written to your database.')