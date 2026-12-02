
#!/usr/bin/env python3
"""Cross-check new Lotto Max draws against several sources and (optionally) add them to draws.csv.

Rules (kept deliberately strict so the data stays clean):
  * A draw is added only if at least 2 independent sources list it, and EVERY source that lists
    that date shows exactly the same seven numbers and bonus.
  * It must pass the same rules as the web page (number pool for that date, seven different
    numbers, bonus not one of them, a normal draw day, not in the future, date not already on file).
  * With --require-official the WCLC "recent winning numbers" page is also compared when it can be read:
    if it is readable and does not show the draw, the draw is held back. If it can't be read at all
    (it blocks automated access), the independent sources decide and a note is printed.
  * Default mode is a dry run: nothing is written unless --write is given.
  * With --skip-if-current (used by the scheduled runs) it exits at once, without contacting any site,
    when the most recent draw that should have happened is already on file.

Modes
  update (default)  look for new draws; with --write append the agreed ones to draws.csv
  --check           validate the whole file and audit the most recent draws against the sources
                    (exit code 1 if the file has bad lines or the sources clearly disagree with it)
Uses only the Python standard library.
"""
import argparse
import html
import os
import re
import sys
import urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

POOL_50_FROM = '2019-05-14'   # first draw with numbers 1-50 (earlier: 1-49)
POOL_52_FROM = '2026-04-14'   # first draw with numbers 1-52
MIN_SOURCES = 2
MAX_ADD = 20

SOURCES = {
    'lottoresultstoday': 'https://lottoresultstoday.com/lotto-max/past-results',
    'lottonumbers': 'https://ca.lottonumbers.com/lotto-max/past-numbers',
    'lotteryguru': 'https://lotteryguru.com/canada-lottery-results/ca-lotto-max/ca-lotto-max-results-history',
    'lotteryextreme': 'https://www.lotteryextreme.com/canada/lottomax-results',
}
OFFICIAL_URL = 'https://www.wclc.com/recent-winning-numbers.htm'

MONTHS = {m: i for i, m in enumerate(
    ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], 1)}
_MON = (r'(?P<mon>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|'
        r'sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)')
_SEP = r'[\s|,]+'          # spaces, commas or the "|" that stands in for HTML tags
_WD = r'(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?' + _SEP + r')?'
DATE_RES = [
    re.compile(r'\b' + _WD + _MON + r'\.?' + _SEP + r'(?P<day>\d{1,2})(?:st|nd|rd|th)?' + _SEP + r'(?P<year>\d{4})', re.I),
    re.compile(r'\b(?P<day>\d{1,2})(?:st|nd|rd|th)?[\s|]+(?:of[\s|]+)?' + _MON + r'\.?' + _SEP + r'(?P<year>\d{4})', re.I),
    re.compile(r'\b(?P<year>\d{4})-(?P<mm>\d{2})-(?P<dd>\d{2})\b'),
]
OFFICIAL_RX = re.compile(r'((?:\d{1,2}[\s|,\-]+){6}\d{1,2})[\s|]*bonus[\s|:#\-]*(\d{1,2})', re.I)


# ----------------------------------------------------------------------------- rules
def pool_top(d):
    return 52 if d >= POOL_52_FROM else (50 if d >= POOL_50_FROM else 49)


def valid_date(s):
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', s or ''):
        return False
    try:
        date.fromisoformat(s)
        return True
    except ValueError:
        return False


def normal_day(d):
    wd = date.fromisoformat(d).weekday()          # Monday = 0
    return wd in (1, 4) if d >= POOL_50_FROM else wd == 4


def rule_problem(d, mains, bonus):
    top = pool_top(d)
    if len(mains) != 7 or len(set(mains)) != 7:
        return 'the seven main numbers must all be different'
    if any(x < 1 or x > top for x in list(mains) + [bonus]):
        return 'numbers must be between 1 and %d for a draw on %s' % (top, d)
    if bonus in mains:
        return 'the bonus can’t be one of the seven main numbers'
    return None


def latest_expected_draw(now=None):
    """Date of the most recent draw that should already have happened.
    Draws are at 10:30 pm Eastern; a draw counts from 11 pm Eastern on its day."""
    local = (now or datetime.now(timezone.utc)).astimezone(ZoneInfo('America/Toronto'))
    for i in range(14):
        day = (local.date() - timedelta(days=i)).isoformat()
        if normal_day(day) and (i > 0 or local.hour >= 23):
            return day
    return None


def parse_draws(text):
    """Return ({date: (mains, bonus)}, [problems]) using the same rules as the web page."""
    draws, problems = {}, []
    for i, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith('#') or re.match(r'date\s*,', line, re.I):
            continue
        where = 'Line %d (%s)' % (i, line[:40])
        f = [x.strip() for x in line.split(',')]
        if len(f) != 9:
            problems.append('%s: expected 9 values but found %d' % (where, len(f)))
            continue
        if not valid_date(f[0]):
            problems.append('%s: the date must look like 2026-12-01' % where)
            continue
        try:
            n = [int(x) for x in f[1:]]
        except ValueError:
            problems.append('%s: every number must be a whole number' % where)
            continue
        mains, bonus = tuple(sorted(n[:7])), n[7]
        p = rule_problem(f[0], mains, bonus)
        if p:
            problems.append('%s: %s' % (where, p))
            continue
        if f[0] in draws:
            problems.append('%s: that date is already listed' % where)
            continue
        draws[f[0]] = (mains, bonus)
    return draws, problems


# ----------------------------------------------------------------------------- fetching / parsing
def fetch_text(url, timeout=25):
    req = urllib.request.Request(url, headers={
        'User-Agent': 'Mozilla/5.0 (compatible; lotto-checker-bot/1.0)', 'Accept': 'text/html,*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode('utf-8', 'replace')


def html_to_text(raw):
    raw = re.sub(r'(?is)<(script|style|noscript)\b.*?</\1>', ' ', raw)
    raw = re.sub(r'(?s)<!--.*?-->', ' ', raw)
    raw = re.sub(r'(?s)<[^>]+>', ' | ', raw)
    raw = html.unescape(raw).replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', raw)


def _iso(m):
    g = m.groupdict()
    try:
        if g.get('mm'):
            return date(int(g['year']), int(g['mm']), int(g['dd'])).isoformat()
        return date(int(g['year']), MONTHS[g['mon'][:3].lower()], int(g['day'])).isoformat()
    except (ValueError, KeyError):
        return None


def find_draws(raw):
    """Find every 'date followed by seven numbers and a bonus' in a page. Returns {date: (mains, bonus)}."""
    text = html_to_text(raw)
    hits = []
    for rx in DATE_RES:
        for m in rx.finditer(text):
            iso = _iso(m)
            if iso:
                hits.append((m.start(), m.end(), iso))
    hits.sort()
    cleaned, last_end = [], -1
    for s, e, iso in hits:
        if s >= last_end:
            cleaned.append((s, e, iso))
            last_end = e
    found, conflicted = {}, set()
    for i, (s, e, iso) in enumerate(cleaned):
        stop = cleaned[i + 1][0] if i + 1 < len(cleaned) else len(text)
        ints = [int(x) for x in re.findall(r'\d+', text[e:min(stop, e + 160)])[:8]]
        if len(ints) < 8:
            continue
        mains, bonus = ints[:7], ints[7]
        if not all(1 <= x <= 52 for x in ints) or len(set(mains)) != 7 or bonus in mains:
            continue
        val = (tuple(sorted(mains)), bonus)
        if iso in found and found[iso] != val:
            conflicted.add(iso)
        found.setdefault(iso, val)
    for d in conflicted:           # a page that contradicts itself is not trusted for that date
        found.pop(d, None)
    return found


def official_results(raw):
    """Numbers shown on the official WCLC 'recent winning numbers' page (usually only the latest draw)."""
    text = html_to_text(raw)
    out = set()
    for m in OFFICIAL_RX.finditer(text):
        nums = [int(x) for x in re.findall(r'\d+', m.group(1))]
        b = int(m.group(2))
        if len(set(nums)) == 7 and all(1 <= x <= 52 for x in nums + [b]) and b not in nums:
            out.add((tuple(sorted(nums)), b))
    return out


# ----------------------------------------------------------------------------- main logic
def why(e):
    code = getattr(e, 'code', None)
    return '%s %s' % (type(e).__name__, code) if code else type(e).__name__


def fmt(v):
    return '%s + bonus %d' % (' '.join(map(str, v[0])), v[1])


def run(csv_path, write=False, require_official=False, audit_n=10, check_only=False,
        fetch=fetch_text, today=None, sources=None, official_url=OFFICIAL_URL,
        skip_if_current=False, now=None):
    sources = SOURCES if sources is None else sources
    today = (today or datetime.now(timezone.utc).date()).isoformat()
    rep, warns, errors, added = [], [], [], []

    with open(csv_path, encoding='utf-8') as fh:
        text = fh.read()
    on_file, problems = parse_draws(text)
    if problems:
        for p in problems:
            errors.append('draws.csv problem: ' + p)
    if not on_file:
        errors.append('draws.csv has no valid draws, so nothing was done.')
        return {'code': 1, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}
    last = max(on_file)
    rep.append('%d valid draws on file; latest is %s.' % (len(on_file), last))

    if skip_if_current and not check_only:
        expected = latest_expected_draw(now)
        if expected and last >= expected:
            rep.append('Up to date: the most recent draw so far (%s) is already on file, so no results sites were contacted.' % expected)
            return {'code': 0, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}
        rep.append('A newer draw (%s) is due, so the results sites will be checked.' % expected)

    got, down = {}, []
    for name, url in sources.items():
        try:
            got[name] = find_draws(fetch(url))
            rep.append('Source %s: read %d draws.' % (name, len(got[name])))
            if not got[name]:
                warns.append('Source %s was reachable but no draws could be read from it (its layout may have changed).' % name)
        except Exception as e:                           # network or HTTP problem
            got[name] = None
            down.append(name)
            warns.append('Source %s could not be read (%s).' % (name, why(e)))
    live = {k: v for k, v in got.items() if v}
    if not live:
        warns.append('No source could be read, so nothing was checked or added.')
        return {'code': 0, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}

    def votes(d):
        c, who = Counter(), {}
        for name, data in live.items():
            if d in data:
                c[data[d]] += 1
                who.setdefault(data[d], []).append(name)
        return c, who

    # ---- audit recent draws already on file
    mism = 0
    for d in sorted(on_file)[-audit_n:] if audit_n else []:
        c, who = votes(d)
        if not c:
            continue
        mine = on_file[d]
        others = [(v, n) for v, n in c.items() if v != mine]
        if not others:
            rep.append('Audit %s: matches %d source(s).' % (d, c[mine]))
            continue
        for v, n in others:
            msg = 'Audit %s: file has %s but %s show %s.' % (d, fmt(mine), ' and '.join(who[v]), fmt(v))
            if n >= MIN_SOURCES and c.get(mine, 0) == 0:
                errors.append(msg + ' The file looks wrong; check it against the official result.')
                mism += 1
            else:
                warns.append(msg + ' Only a partial disagreement, so please check the official result.')

    # ---- official page
    official = None
    try:
        official = official_results(fetch(official_url))
        rep.append('Official WCLC page: %d result(s) shown.' % len(official))
    except Exception as e:
        warns.append('The official WCLC page could not be read (%s). It may block automated access.' % why(e))

    if check_only:
        code = 1 if (problems or mism) else 0
        return {'code': code, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}

    # ---- look for new draws
    candidates = sorted({d for data in live.values() for d in data if last < d <= today})
    accepted = []
    for d in candidates:
        c, who = votes(d)
        if not normal_day(d):
            warns.append('Ignored %s: not a normal draw day (Tuesday or Friday).' % d)
            continue
        if len(c) > 1:
            warns.append('Skipped %s: sources disagree (%s).' % (d, '; '.join(
                '%s says %s' % (' & '.join(who[v]), fmt(v)) for v in c)))
            continue
        (val, n), = c.items()
        if n < MIN_SOURCES:
            warns.append('Waiting on %s: only %s lists it so far.' % (d, who[val][0]))
            continue
        p = rule_problem(d, val[0], val[1])
        if p:
            warns.append('Skipped %s: %s.' % (d, p))
            continue
        confirmed = official is not None and val in official
        if require_official and official is not None and not confirmed:
            # the official page could be read and it does not show this draw: that is a real disagreement
            warns.append('Held back %s: the official WCLC page is readable but does not show these numbers (it usually shows only the latest draw).' % d)
            continue
        accepted.append((d, val, who[val], confirmed))

    if require_official and official is None and accepted:
        warns.append('Official confirmation is switched on, but the official WCLC page can’t be read from here (it blocks automated access), so these draws were accepted on the strength of the independent sources alone.')
    if len(accepted) > MAX_ADD:
        warns.append('More than %d new draws found; adding only the first %d this run.' % (MAX_ADD, MAX_ADD))
        accepted = accepted[:MAX_ADD]
    for d, val, names, confirmed in accepted:
        line = '%s,%s,%d' % (d, ','.join(map(str, val[0])), val[1])
        added.append(line)
        rep.append('%s %s: %s (agreed by %s%s).' % ('ADD' if write else 'WOULD ADD', d, fmt(val), ', '.join(names),
                                                    '; official page confirms' if confirmed else ''))
    if not accepted:
        rep.append('No new verified draws to add.')
    if write and added:
        with open(csv_path, 'a', encoding='utf-8') as fh:
            if not text.endswith('\n'):
                fh.write('\n')
            fh.write('\n'.join(added) + '\n')
    return {'code': 0, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--csv', default='draws.csv')
    ap.add_argument('--write', action='store_true', help='save agreed draws (default is a dry run)')
    ap.add_argument('--require-official', action='store_true', help='also require the WCLC page to show the draw')
    ap.add_argument('--audit', type=int, default=10, help='how many recent draws on file to re-check')
    ap.add_argument('--check', action='store_true', help='validate the file and audit it; add nothing')
    ap.add_argument('--skip-if-current', action='store_true', help='exit early, without contacting any site, if the latest expected draw is already on file')
    a = ap.parse_args(argv)
    res = run(a.csv, write=a.write, require_official=a.require_official, audit_n=a.audit, check_only=a.check, skip_if_current=a.skip_if_current)

    mode = 'CHECK' if a.check else ('UPDATE (will save)' if a.write else 'DRY RUN (nothing will be saved)')
    out = ['Mode: ' + mode] + res['report']
    for w in res['warnings']:
        out.append('Note: ' + w)
        print('::warning::' + w) if os.environ.get('GITHUB_ACTIONS') else None
    for e in res['errors']:
        out.append('PROBLEM: ' + e)
        print('::error::' + e) if os.environ.get('GITHUB_ACTIONS') else None
    print('\n'.join(out))
    summ = os.environ.get('GITHUB_STEP_SUMMARY')
    if summ:
        with open(summ, 'a', encoding='utf-8') as fh:
            fh.write('### Lotto Max draw update\n\n' + '\n'.join('- ' + x for x in out) + '\n')
    gout = os.environ.get('GITHUB_OUTPUT')
    if gout:
        with open(gout, 'a', encoding='utf-8') as fh:
            fh.write('added=%d\n' % len(res['added']))
    return res['code']


if __name__ == '__main__':
    sys.exit(main())




# #!/usr/bin/env python3
# """Cross-check new Lotto Max draws against several sources and (optionally) add them to draws.csv.

# Rules (kept deliberately strict so the data stays clean):
#   * A draw is added only if at least 2 independent sources list it, and EVERY source that lists
#     that date shows exactly the same seven numbers and bonus.
#   * It must pass the same rules as the web page (number pool for that date, seven different
#     numbers, bonus not one of them, a normal draw day, not in the future, date not already on file).
#   * With --require-official the WCLC "recent winning numbers" page is also compared when it can be read:
#     if it is readable and does not show the draw, the draw is held back. If it can't be read at all
#     (it blocks automated access), the independent sources decide and a note is printed.
#   * Default mode is a dry run: nothing is written unless --write is given.

# Modes
#   update (default)  look for new draws; with --write append the agreed ones to draws.csv
#   --check           validate the whole file and audit the most recent draws against the sources
#                     (exit code 1 if the file has bad lines or the sources clearly disagree with it)
# Uses only the Python standard library.
# """
# import argparse
# import html
# import os
# import re
# import sys
# import urllib.request
# from collections import Counter
# from datetime import date, datetime, timezone

# POOL_50_FROM = '2019-05-14'   # first draw with numbers 1-50 (earlier: 1-49)
# POOL_52_FROM = '2026-04-14'   # first draw with numbers 1-52
# MIN_SOURCES = 2
# MAX_ADD = 20

# SOURCES = {
#     'lottoresultstoday': 'https://lottoresultstoday.com/lotto-max/past-results',
#     'lottonumbers': 'https://ca.lottonumbers.com/lotto-max/past-numbers',
#     'lotteryguru': 'https://lotteryguru.com/canada-lottery-results/ca-lotto-max/ca-lotto-max-results-history',
#     'lotteryextreme': 'https://www.lotteryextreme.com/canada/lottomax-results',
# }
# OFFICIAL_URL = 'https://www.wclc.com/recent-winning-numbers.htm'

# MONTHS = {m: i for i, m in enumerate(
#     ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], 1)}
# _MON = (r'(?P<mon>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|'
#         r'sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)')
# _SEP = r'[\s|,]+'          # spaces, commas or the "|" that stands in for HTML tags
# _WD = r'(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?' + _SEP + r')?'
# DATE_RES = [
#     re.compile(r'\b' + _WD + _MON + r'\.?' + _SEP + r'(?P<day>\d{1,2})(?:st|nd|rd|th)?' + _SEP + r'(?P<year>\d{4})', re.I),
#     re.compile(r'\b(?P<day>\d{1,2})(?:st|nd|rd|th)?[\s|]+(?:of[\s|]+)?' + _MON + r'\.?' + _SEP + r'(?P<year>\d{4})', re.I),
#     re.compile(r'\b(?P<year>\d{4})-(?P<mm>\d{2})-(?P<dd>\d{2})\b'),
# ]
# OFFICIAL_RX = re.compile(r'((?:\d{1,2}[\s|,\-]+){6}\d{1,2})[\s|]*bonus[\s|:#\-]*(\d{1,2})', re.I)


# # ----------------------------------------------------------------------------- rules
# def pool_top(d):
#     return 52 if d >= POOL_52_FROM else (50 if d >= POOL_50_FROM else 49)


# def valid_date(s):
#     if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', s or ''):
#         return False
#     try:
#         date.fromisoformat(s)
#         return True
#     except ValueError:
#         return False


# def normal_day(d):
#     wd = date.fromisoformat(d).weekday()          # Monday = 0
#     return wd in (1, 4) if d >= POOL_50_FROM else wd == 4


# def rule_problem(d, mains, bonus):
#     top = pool_top(d)
#     if len(mains) != 7 or len(set(mains)) != 7:
#         return 'the seven main numbers must all be different'
#     if any(x < 1 or x > top for x in list(mains) + [bonus]):
#         return 'numbers must be between 1 and %d for a draw on %s' % (top, d)
#     if bonus in mains:
#         return 'the bonus can’t be one of the seven main numbers'
#     return None


# def parse_draws(text):
#     """Return ({date: (mains, bonus)}, [problems]) using the same rules as the web page."""
#     draws, problems = {}, []
#     for i, raw in enumerate(text.splitlines(), 1):
#         line = raw.strip()
#         if not line or line.startswith('#') or re.match(r'date\s*,', line, re.I):
#             continue
#         where = 'Line %d (%s)' % (i, line[:40])
#         f = [x.strip() for x in line.split(',')]
#         if len(f) != 9:
#             problems.append('%s: expected 9 values but found %d' % (where, len(f)))
#             continue
#         if not valid_date(f[0]):
#             problems.append('%s: the date must look like 2026-12-01' % where)
#             continue
#         try:
#             n = [int(x) for x in f[1:]]
#         except ValueError:
#             problems.append('%s: every number must be a whole number' % where)
#             continue
#         mains, bonus = tuple(sorted(n[:7])), n[7]
#         p = rule_problem(f[0], mains, bonus)
#         if p:
#             problems.append('%s: %s' % (where, p))
#             continue
#         if f[0] in draws:
#             problems.append('%s: that date is already listed' % where)
#             continue
#         draws[f[0]] = (mains, bonus)
#     return draws, problems


# # ----------------------------------------------------------------------------- fetching / parsing
# def fetch_text(url, timeout=25):
#     req = urllib.request.Request(url, headers={
#         'User-Agent': 'Mozilla/5.0 (compatible; lotto-checker-bot/1.0)', 'Accept': 'text/html,*/*'})
#     with urllib.request.urlopen(req, timeout=timeout) as r:
#         return r.read().decode('utf-8', 'replace')


# def html_to_text(raw):
#     raw = re.sub(r'(?is)<(script|style|noscript)\b.*?</\1>', ' ', raw)
#     raw = re.sub(r'(?s)<!--.*?-->', ' ', raw)
#     raw = re.sub(r'(?s)<[^>]+>', ' | ', raw)
#     raw = html.unescape(raw).replace('\xa0', ' ')
#     return re.sub(r'\s+', ' ', raw)


# def _iso(m):
#     g = m.groupdict()
#     try:
#         if g.get('mm'):
#             return date(int(g['year']), int(g['mm']), int(g['dd'])).isoformat()
#         return date(int(g['year']), MONTHS[g['mon'][:3].lower()], int(g['day'])).isoformat()
#     except (ValueError, KeyError):
#         return None


# def find_draws(raw):
#     """Find every 'date followed by seven numbers and a bonus' in a page. Returns {date: (mains, bonus)}."""
#     text = html_to_text(raw)
#     hits = []
#     for rx in DATE_RES:
#         for m in rx.finditer(text):
#             iso = _iso(m)
#             if iso:
#                 hits.append((m.start(), m.end(), iso))
#     hits.sort()
#     cleaned, last_end = [], -1
#     for s, e, iso in hits:
#         if s >= last_end:
#             cleaned.append((s, e, iso))
#             last_end = e
#     found, conflicted = {}, set()
#     for i, (s, e, iso) in enumerate(cleaned):
#         stop = cleaned[i + 1][0] if i + 1 < len(cleaned) else len(text)
#         ints = [int(x) for x in re.findall(r'\d+', text[e:min(stop, e + 160)])[:8]]
#         if len(ints) < 8:
#             continue
#         mains, bonus = ints[:7], ints[7]
#         if not all(1 <= x <= 52 for x in ints) or len(set(mains)) != 7 or bonus in mains:
#             continue
#         val = (tuple(sorted(mains)), bonus)
#         if iso in found and found[iso] != val:
#             conflicted.add(iso)
#         found.setdefault(iso, val)
#     for d in conflicted:           # a page that contradicts itself is not trusted for that date
#         found.pop(d, None)
#     return found


# def official_results(raw):
#     """Numbers shown on the official WCLC 'recent winning numbers' page (usually only the latest draw)."""
#     text = html_to_text(raw)
#     out = set()
#     for m in OFFICIAL_RX.finditer(text):
#         nums = [int(x) for x in re.findall(r'\d+', m.group(1))]
#         b = int(m.group(2))
#         if len(set(nums)) == 7 and all(1 <= x <= 52 for x in nums + [b]) and b not in nums:
#             out.add((tuple(sorted(nums)), b))
#     return out


# # ----------------------------------------------------------------------------- main logic
# def why(e):
#     code = getattr(e, 'code', None)
#     return '%s %s' % (type(e).__name__, code) if code else type(e).__name__


# def fmt(v):
#     return '%s + bonus %d' % (' '.join(map(str, v[0])), v[1])


# def run(csv_path, write=False, require_official=False, audit_n=10, check_only=False,
#         fetch=fetch_text, today=None, sources=None, official_url=OFFICIAL_URL):
#     sources = SOURCES if sources is None else sources
#     today = (today or datetime.now(timezone.utc).date()).isoformat()
#     rep, warns, errors, added = [], [], [], []

#     with open(csv_path, encoding='utf-8') as fh:
#         text = fh.read()
#     on_file, problems = parse_draws(text)
#     if problems:
#         for p in problems:
#             errors.append('draws.csv problem: ' + p)
#     if not on_file:
#         errors.append('draws.csv has no valid draws, so nothing was done.')
#         return {'code': 1, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}
#     last = max(on_file)
#     rep.append('%d valid draws on file; latest is %s.' % (len(on_file), last))

#     got, down = {}, []
#     for name, url in sources.items():
#         try:
#             got[name] = find_draws(fetch(url))
#             rep.append('Source %s: read %d draws.' % (name, len(got[name])))
#             if not got[name]:
#                 warns.append('Source %s was reachable but no draws could be read from it (its layout may have changed).' % name)
#         except Exception as e:                           # network or HTTP problem
#             got[name] = None
#             down.append(name)
#             warns.append('Source %s could not be read (%s).' % (name, why(e)))
#     live = {k: v for k, v in got.items() if v}
#     if not live:
#         warns.append('No source could be read, so nothing was checked or added.')
#         return {'code': 0, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}

#     def votes(d):
#         c, who = Counter(), {}
#         for name, data in live.items():
#             if d in data:
#                 c[data[d]] += 1
#                 who.setdefault(data[d], []).append(name)
#         return c, who

#     # ---- audit recent draws already on file
#     mism = 0
#     for d in sorted(on_file)[-audit_n:] if audit_n else []:
#         c, who = votes(d)
#         if not c:
#             continue
#         mine = on_file[d]
#         others = [(v, n) for v, n in c.items() if v != mine]
#         if not others:
#             rep.append('Audit %s: matches %d source(s).' % (d, c[mine]))
#             continue
#         for v, n in others:
#             msg = 'Audit %s: file has %s but %s show %s.' % (d, fmt(mine), ' and '.join(who[v]), fmt(v))
#             if n >= MIN_SOURCES and c.get(mine, 0) == 0:
#                 errors.append(msg + ' The file looks wrong; check it against the official result.')
#                 mism += 1
#             else:
#                 warns.append(msg + ' Only a partial disagreement, so please check the official result.')

#     # ---- official page
#     official = None
#     try:
#         official = official_results(fetch(official_url))
#         rep.append('Official WCLC page: %d result(s) shown.' % len(official))
#     except Exception as e:
#         warns.append('The official WCLC page could not be read (%s). It may block automated access.' % why(e))

#     if check_only:
#         code = 1 if (problems or mism) else 0
#         return {'code': code, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}

#     # ---- look for new draws
#     candidates = sorted({d for data in live.values() for d in data if last < d <= today})
#     accepted = []
#     for d in candidates:
#         c, who = votes(d)
#         if not normal_day(d):
#             warns.append('Ignored %s: not a normal draw day (Tuesday or Friday).' % d)
#             continue
#         if len(c) > 1:
#             warns.append('Skipped %s: sources disagree (%s).' % (d, '; '.join(
#                 '%s says %s' % (' & '.join(who[v]), fmt(v)) for v in c)))
#             continue
#         (val, n), = c.items()
#         if n < MIN_SOURCES:
#             warns.append('Waiting on %s: only %s lists it so far.' % (d, who[val][0]))
#             continue
#         p = rule_problem(d, val[0], val[1])
#         if p:
#             warns.append('Skipped %s: %s.' % (d, p))
#             continue
#         confirmed = official is not None and val in official
#         if require_official and official is not None and not confirmed:
#             # the official page could be read and it does not show this draw: that is a real disagreement
#             warns.append('Held back %s: the official WCLC page is readable but does not show these numbers (it usually shows only the latest draw).' % d)
#             continue
#         accepted.append((d, val, who[val], confirmed))

#     if require_official and official is None and accepted:
#         warns.append('Official confirmation is switched on, but the official WCLC page can’t be read from here (it blocks automated access), so these draws were accepted on the strength of the independent sources alone.')
#     if len(accepted) > MAX_ADD:
#         warns.append('More than %d new draws found; adding only the first %d this run.' % (MAX_ADD, MAX_ADD))
#         accepted = accepted[:MAX_ADD]
#     for d, val, names, confirmed in accepted:
#         line = '%s,%s,%d' % (d, ','.join(map(str, val[0])), val[1])
#         added.append(line)
#         rep.append('%s %s: %s (agreed by %s%s).' % ('ADD' if write else 'WOULD ADD', d, fmt(val), ', '.join(names),
#                                                     '; official page confirms' if confirmed else ''))
#     if not accepted:
#         rep.append('No new verified draws to add.')
#     if write and added:
#         with open(csv_path, 'a', encoding='utf-8') as fh:
#             if not text.endswith('\n'):
#                 fh.write('\n')
#             fh.write('\n'.join(added) + '\n')
#     return {'code': 0, 'report': rep, 'warnings': warns, 'errors': errors, 'added': added}


# def main(argv=None):
#     ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
#     ap.add_argument('--csv', default='draws.csv')
#     ap.add_argument('--write', action='store_true', help='save agreed draws (default is a dry run)')
#     ap.add_argument('--require-official', action='store_true', help='also require the WCLC page to show the draw')
#     ap.add_argument('--audit', type=int, default=10, help='how many recent draws on file to re-check')
#     ap.add_argument('--check', action='store_true', help='validate the file and audit it; add nothing')
#     a = ap.parse_args(argv)
#     res = run(a.csv, write=a.write, require_official=a.require_official, audit_n=a.audit, check_only=a.check)

#     mode = 'CHECK' if a.check else ('UPDATE (will save)' if a.write else 'DRY RUN (nothing will be saved)')
#     out = ['Mode: ' + mode] + res['report']
#     for w in res['warnings']:
#         out.append('Note: ' + w)
#         print('::warning::' + w) if os.environ.get('GITHUB_ACTIONS') else None
#     for e in res['errors']:
#         out.append('PROBLEM: ' + e)
#         print('::error::' + e) if os.environ.get('GITHUB_ACTIONS') else None
#     print('\n'.join(out))
#     summ = os.environ.get('GITHUB_STEP_SUMMARY')
#     if summ:
#         with open(summ, 'a', encoding='utf-8') as fh:
#             fh.write('### Lotto Max draw update\n\n' + '\n'.join('- ' + x for x in out) + '\n')
#     gout = os.environ.get('GITHUB_OUTPUT')
#     if gout:
#         with open(gout, 'a', encoding='utf-8') as fh:
#             fh.write('added=%d\n' % len(res['added']))
#     return res['code']


# if __name__ == '__main__':
#     sys.exit(main())
