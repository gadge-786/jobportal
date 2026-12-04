"""Second government source: mahajobportal.in  ->  saved as DRAFTS (hidden) for you to rewrite in the admin panel.
Only the English title, the vacancy count and the last date are taken from the listing page. Nothing else is copied.
Modes:
  python mahajobportal.py             preview: reads the site, prints what it would do, writes nothing
  python mahajobportal.py save-dry    also reads your database, shows duplicates and what WOULD be saved
  python mahajobportal.py save        saves new jobs as hidden drafts (is_active = false)
"""
import re
import sys
import time
from urllib.parse import urljoin
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

from jobmatch import find_duplicate, is_latin

BASE = 'https://www.mahajobportal.in/'
HEADERS = {'User-Agent': 'DwarSing job portal (dwarsing.in) - contact dwarsing.contact@gmail.com'}
JOB_URL = re.compile(r'/Jobs/(\d+)/([^/?#]+)')
MAX_NEW_PER_RUN = 15           # every new row can trigger a Google Indexing API call
SKIP_WORDS = ('update', 'news', 'result', 'admit-card', 'answer-key', 'syllabus', 'cut-off', 'merit-list', 'hall-ticket')

CATEGORY_BY_SECTION = {'bank-bharti': 'banking', 'shikshak-bharti': 'teaching'}

MONTHS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
MONTHS_MR = ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर']
MR_DIGITS = str.maketrans('०१२३४५६७८९', '0123456789')


def fetch_cards():
    rp = RobotFileParser(urljoin(BASE, 'robots.txt'))
    try:
        rp.parse(requests.get(urljoin(BASE, 'robots.txt'), headers=HEADERS, timeout=20).text.splitlines())
    except Exception:
        rp = None
    if rp and not rp.can_fetch(HEADERS['User-Agent'], BASE):
        raise SystemExit('robots.txt does not allow reading the home page - stopping.')
    r = requests.get(BASE, headers=HEADERS, timeout=20)
    r.raise_for_status()
    soup = BeautifulSoup(r.content, 'html.parser')
    cards, seen = [], set()
    for a in soup.find_all('a', href=True):
        m = JOB_URL.search(a['href'])
        if not m or m.group(1) in seen:
            continue
        seen.add(m.group(1))
        card = a.find_parent(['article', 'li', 'div'])
        cards.append({'id': int(m.group(1)), 'slug': m.group(2), 'url': urljoin(BASE, a['href']),
                      'link_text': a.get_text(' ', strip=True),
                      'card_text': card.get_text(' | ', strip=True) if card else ''})
    return cards


def english_title(card):
    """'Kisan Shikshan Sanstha Sangli Bharti 2026: किसन ...' -> 'Kisan Shikshan Sanstha Sangli Bharti 2026'"""
    text = re.sub(r'\s*\|\s*MahaJobPortal\s*$', '', card['link_text']).strip()
    head = text.split(':')[0].strip() if ':' in text else text
    if is_latin(head) and len(head) >= 10:
        return head
    return ' '.join(w.upper() if len(w) <= 3 else w.capitalize() for w in card['slug'].split('-') if not w.isdigit() or len(w) == 4)


def vacancies(card):
    m = re.search(r'पदे:\s*\|\s*(\d+)', card['card_text'])
    if m:
        return int(m.group(1))
    m = re.search(r'(\d+)\s*(?:posts?|vacanc|जागा|पदे)', card['link_text'], re.I)
    return int(m.group(1)) if m else None


def parse_last_date(text):
    """Only a date right after 'last date' / 'apply by' (other dates in a summary may be interview dates)."""
    t = (text or '').translate(MR_DIGITS)
    kw = r'(?:last\s*date(?:\s*to\s*apply)?|apply\s*(?:online\s*)?by|till|before|शेवटची\s*तारीख)\s*(?:is|:|-)?\s*'
    m = re.search(kw + r'(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+|[ऀ-ॿ]+)\.?,?\s+(\d{4})', t, re.I)
    if not m:
        return None
    day, mon, year = int(m.group(1)), m.group(2), m.group(3)
    mon_l = mon.lower()
    idx = next((i for i, x in enumerate(MONTHS_EN) if x.startswith(mon_l[:3]) and len(mon_l) >= 3), None)
    if idx is None:
        idx = next((i for i, x in enumerate(MONTHS_MR) if mon.startswith(x)), None)
    if idx is None or not (1 <= day <= 31):
        return None
    return f'{day} {MONTHS_EN[idx].capitalize()} {year}'


def category_of(url):
    m = re.search(r'/category/([^/]+)/', url)
    return CATEGORY_BY_SECTION.get(m.group(1) if m else '', 'government')


def company_of(title):
    c = re.sub(r'\s*(?:Recruitment|Bharti)\b.*$', '', title, flags=re.I).strip()
    return c or title


def to_job(card, placeholder='Soon'):
    """Card -> draft row, or None when it should be skipped (not a recruitment post)."""
    slug = card['slug'].lower()
    if any(w in slug for w in SKIP_WORDS):
        return None
    base = english_title(card)
    if not re.search(r'bharti|recruitment', base, re.I):
        return None
    n = vacancies(card)
    title = base if (n is None or re.search(rf'\b{n}\b', base)) else f'{base} ({n:02d} Vacancy)'
    return {
        'title': title, 'company': company_of(base), 'category': category_of(card['url']),
        'job_type': 'government', 'location': 'See notification', 'salary': 'See notification',
        'description': f'{title}. Details will be added.', 'apply_link': '',
        'last_date': parse_last_date(card['link_text'] + ' ' + card['card_text']) or placeholder,
        'is_active': False, 'is_featured': False, 'source_url': card['url'],
    }


def existing_from_db(db):
    titles, urls, start = [], set(), 0
    while True:
        res = db.table('jobs').select('title, source_url').order('id').range(start, start + 499).execute()
        if not res.data:
            return titles, urls
        for r in res.data:
            if r.get('title'):
                titles.append(r['title'])
            if r.get('source_url'):
                urls.add(r['source_url'].strip().rstrip('/').lower())
        start += len(res.data)


def plan(cards, titles, urls, placeholder='Soon'):
    """-> (rows to add, [(title, reason)] skipped). Pure function."""
    add, skipped = [], []
    for c in cards:
        job = to_job(c, placeholder)
        if not job:
            skipped.append((c['link_text'][:70], 'not a recruitment post'))
            continue
        if job['source_url'].rstrip('/').lower() in urls:
            continue                                   # already saved on an earlier run (even if you renamed it)
        dup = find_duplicate(job['title'], titles + [a['title'] for a in add])
        if dup:
            skipped.append((job['title'], f"same as existing: {dup[:60]}"))
            continue
        add.append(job)
    return add, skipped


def run(mode):
    cards = fetch_cards()
    print(f'Read {len(cards)} job links from {BASE}')
    placeholder, db = 'Soon', None
    if mode in ('save', 'save-dry'):
        import os
        from dotenv import load_dotenv
        from supabase import create_client
        try:
            from last_date import PLACEHOLDER as placeholder
        except Exception:
            pass
        load_dotenv()
        db = create_client(os.getenv('SUPABASE_URL'), os.getenv('SUPABASE_KEY'))
        titles, urls = existing_from_db(db)
        if len(titles) < 50:
            raise SystemExit('ABORTING: could not read the existing jobs properly, nothing was added.')
        print(f'Existing jobs read from database: {len(titles)}')
    else:
        titles, urls = [], set()
    add, skipped = plan(cards, titles, urls, placeholder)
    for t, why in skipped:
        print(f'- skip: {t}  [{why}]')
    print(f'\nNew drafts found: {len(add)} (saving at most {MAX_NEW_PER_RUN} per run)')
    saved = 0
    for job in add[:MAX_NEW_PER_RUN]:
        print(f"+ {'WOULD SAVE' if mode != 'save' else 'Saving'} [{job['category']}] {job['title']} | last date: {job['last_date']}")
        if mode == 'save':
            try:
                db.table('jobs').insert(job).execute()
                saved += 1
            except Exception as e:
                print(f'  Error inserting: {e}')
            time.sleep(0.3)
    print(f"\nDone. {'Saved ' + str(saved) + ' hidden drafts.' if mode == 'save' else 'Nothing was written.'}")


if __name__ == '__main__':
    run(sys.argv[1] if len(sys.argv) > 1 else 'preview')