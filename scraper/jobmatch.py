"""Same-job matching helpers shared by the extra scrapers. Pure functions, no network, no database.
(Same rules as the ones inside scraper.py, kept here so new scrapers can use them without importing it.)"""
import re

STOP_WORDS = {
    'online', 'form', 'apply', 'posts', 'post', 'vacancy', 'vacancies', 'recruitment', 'various', 'bharti',
    'notification', 'out', 'soon', 'result', 'results', 'admit', 'card', 'cards', 'answer', 'key',
    'syllabus', 'and', 'the', 'for', 'more', 'new', 'latest', 'of', 'in', 'at', 'to', 'exam', 'date',
    'merit', 'list', 'final', 'with', 'last', 'extended', 'released', 'check', 'download', 'jobs', 'job',
}


def _clean(title):
    return re.sub(r'(?<=\d),(?=\d)', '', (title or '').lower())          # 2,861 -> 2861


def core_words(title):
    return {w for w in re.findall(r'[a-z]{2,}', _clean(title)) if w not in STOP_WORDS}


def key_numbers(title):
    """Vacancy counts (2+ digits, not a year) and ordinals like 71st"""
    t = _clean(title)
    nums = {n for n in re.findall(r'\b\d{2,}\b', t) if not (2020 <= int(n) <= 2035)}
    nums |= set(re.findall(r'\b\d+(?:st|nd|rd|th)\b', t))
    return nums


def is_latin(title):
    letters = [c for c in (title or '') if c.isalpha()]
    return bool(letters) and sum(1 for c in letters if ord(c) < 128) / len(letters) >= 0.7


def same_title(a, b):
    """True when two English titles look like the same recruitment."""
    wa, wb = core_words(a), core_words(b)
    if len(wa) < 2 or len(wb) < 2:
        return False
    na, nb = key_numbers(a), key_numbers(b)
    if na and nb and not (na & nb):
        return False                                   # different vacancy count / edition
    shared = len(wa & wb)
    overlap = shared / len(wa | wb)
    contained = shared / min(len(wa), len(wb))
    return overlap >= 0.6 or (contained >= 0.8 and shared >= 2) or (bool(na & nb) and overlap >= 0.4)


def find_duplicate(title, existing_titles):
    """First existing English title that looks like the same job, or None."""
    for ex in existing_titles:
        if is_latin(ex) and same_title(title, ex):
            return ex
    return None