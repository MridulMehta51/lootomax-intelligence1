import os, sys, tempfile, unittest
from datetime import date
sys.path.insert(0, os.path.dirname(__file__))
from scripts import update_draws as u

BASE = 'date,n1,n2,n3,n4,n5,n6,n7,bonus\n2026-11-17,3,4,10,24,32,46,52,7\n2026-11-20,6,8,20,33,40,44,47,41\n'
NEW = {  # date -> (mains, bonus)
    '2026-11-24': ((10, 11, 13, 17, 20, 29, 39), 19),
    '2026-11-27': ((5, 9, 10, 20, 25, 34, 45), 32),
}
MON = {1:'January',2:'February',3:'March',4:'April',5:'May',6:'June',7:'July',8:'August',9:'September',10:'October',11:'November',12:'December'}
WD = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']

def page1(rows):   # table with "Fri, Nov 27, 2026 | 5 - 9 - ... | 32 | $40,000,000"
    out = ''.join('<tr><td>%s, %s %d, %d</td><td>%s</td><td>%d</td><td>$40,000,000</td></tr>' % (
        WD[date.fromisoformat(d).weekday()][:3], MON[int(d[5:7])][:3], int(d[8:]), int(d[:4]), ' - '.join(map(str, v[0])), v[1]) for d, v in rows.items())
    return '<html><script>var x=1999;</script><table>' + out + '</table></html>'

def page2(rows):   # "Friday November 27 2026 | 5 9 10 ... 45 32 + 40 MaxPlus"
    out = ''.join('<tr><td>%s %s %d %d</td><td>%s %d + 40 MaxPlus</td><td>$40 Million</td><td>737,774</td></tr>' % (
        WD[date.fromisoformat(d).weekday()], MON[int(d[5:7])], int(d[8:]), int(d[:4]), ' '.join(map(str, v[0])), v[1]) for d, v in rows.items())
    return '<table>' + out + '</table>'

def page3(rows):   # "27th November 2026" then one number per cell
    out = ''.join('<tr><td>%dth %s %d</td>%s<td>%d</td></tr>' % (
        int(d[8:]), MON[int(d[5:7])], int(d[:4]), ''.join('<td>%d</td>' % x for x in v[0]), v[1]) for d, v in rows.items())
    return '<table>' + out + '</table>'

OFFICIAL = '<div>RECENT WINNING NUMBERS</div><div>5 9 10 20 25 34 45 Bonus 32</div>'
URLS = {'a': 'http://a', 'b': 'http://b', 'c': 'http://c'}
TODAY = date(2026, 12, 2)

def mkfetch(pages, official=OFFICIAL):
    def f(url):
        if url == 'http://official':
            if official is None: raise OSError('down')
            return official
        p = pages[url]
        if p is None: raise OSError('down')
        return p
    return f

def go(pages, csv=BASE, **kw):
    with tempfile.NamedTemporaryFile('w', suffix='.csv', delete=False) as fh:
        fh.write(csv); path = fh.name
    kw.setdefault('official', OFFICIAL)
    off = kw.pop('official')
    res = u.run(path, fetch=mkfetch(pages, off), today=TODAY, sources=URLS, official_url='http://official', **kw)
    with open(path) as fh: res['text'] = fh.read()
    os.unlink(path)
    return res

ALL3 = {'http://a': page1(NEW), 'http://b': page2(NEW), 'http://c': page3(NEW)}

class T(unittest.TestCase):
    def test_parsers_read_all_three_layouts(self):
        for p in (page1(NEW), page2(NEW), page3(NEW)):
            self.assertEqual(u.find_draws(p), NEW)
    def test_adds_when_all_agree(self):
        r = go(ALL3, write=True)
        self.assertEqual(r['added'], ['2026-11-24,10,11,13,17,20,29,39,19', '2026-11-27,5,9,10,20,25,34,45,32'])
        self.assertTrue(r['text'].endswith('2026-11-27,5,9,10,20,25,34,45,32\n'))
        self.assertEqual(r['text'].count('\n'), BASE.count('\n') + 2)
    def test_dry_run_writes_nothing(self):
        r = go(ALL3, write=False)
        self.assertEqual(len(r['added']), 2); self.assertEqual(r['text'], BASE)
    def test_adds_when_two_of_three_list_it(self):
        r = go({'http://a': page1(NEW), 'http://b': page2(NEW), 'http://c': page3({})}, write=True)
        self.assertEqual(len(r['added']), 2)
    def test_single_source_is_not_enough(self):
        r = go({'http://a': page1(NEW), 'http://b': page2({}), 'http://c': page3({})}, write=True)
        self.assertEqual(r['added'], []); self.assertTrue(any('Waiting' in w for w in r['warnings'])); self.assertEqual(r['text'], BASE)
    def test_any_disagreement_blocks(self):
        bad = dict(NEW); bad['2026-11-27'] = ((5, 9, 10, 20, 25, 34, 46), 32)
        r = go({'http://a': page1(NEW), 'http://b': page2(NEW), 'http://c': page3(bad)}, write=True)
        self.assertEqual(r['added'], ['2026-11-24,10,11,13,17,20,29,39,19'])
        self.assertTrue(any('disagree' in w for w in r['warnings']))
    def test_invalid_nonday_future_and_known_dates_skipped(self):
        rows = {'2026-11-25': ((1, 2, 3, 4, 5, 6, 7), 8),       # Wednesday
                '2026-12-04': ((1, 2, 3, 4, 5, 6, 7), 8),       # future
                '2026-11-20': ((6, 8, 20, 33, 40, 44, 47), 41)}  # already on file
        r = go({'http://a': page1(rows), 'http://b': page2(rows), 'http://c': page3(rows)}, write=True)
        self.assertEqual(r['added'], []); self.assertEqual(r['text'], BASE)
    def test_pool_rule_by_date(self):
        rows = {'2026-04-03': ((1, 2, 3, 4, 5, 6, 51), 8)}       # 51 not valid before 2026-04-14
        pages = {'http://a': page1(rows), 'http://b': page2(rows), 'http://c': page3(rows)}
        csv2 = 'date,n1,n2,n3,n4,n5,n6,n7,bonus\n2026-03-31,6,11,31,38,40,46,50,37\n'
        r = go(pages, csv=csv2, write=True)
        self.assertEqual(r['added'], [])
    def test_require_official(self):
        only27 = {k: v for k, v in NEW.items() if k == '2026-11-27'}
        pages = {'http://a': page1(only27), 'http://b': page2(only27), 'http://c': page3(only27)}
        self.assertEqual(len(go(pages, write=True, require_official=True)['added']), 1)
        self.assertEqual(go(pages, write=True, require_official=True, official='<p>5 9 10 20 25 34 46 Bonus 32</p>')['added'], [])
        self.assertEqual(go(pages, write=True, require_official=True, official=None)['added'], [])
        self.assertEqual(len(go(pages, write=True, require_official=False, official=None)['added']), 1)
    def test_audit_flags_clear_mismatch(self):
        csv = BASE + '2026-11-24,10,11,13,17,20,29,40,19\n'
        r = go(ALL3, csv=csv, check_only=True)
        self.assertEqual(r['code'], 1); self.assertTrue(any('looks wrong' in e for e in r['errors']))
    def test_audit_partial_disagreement_is_only_a_warning(self):
        csv = BASE + '2026-11-24,10,11,13,17,20,29,39,19\n'
        wrong = dict(NEW); wrong['2026-11-24'] = ((10, 11, 13, 17, 20, 29, 40), 19)
        r = go({'http://a': page1(NEW), 'http://b': page2(NEW), 'http://c': page3(wrong)}, csv=csv, check_only=True)
        self.assertEqual(r['code'], 0); self.assertTrue(r['warnings'])
    def test_check_flags_bad_lines(self):
        r = go(ALL3, csv=BASE + '2026-11-24,1,2,3\n2026-13-01,1,2,3,4,5,6,7,8\n', check_only=True)
        self.assertEqual(r['code'], 1); self.assertEqual(len([e for e in r['errors'] if 'draws.csv problem' in e]), 2)
    def test_all_sources_down_does_nothing(self):
        r = go({'http://a': None, 'http://b': None, 'http://c': None}, write=True)
        self.assertEqual(r['code'], 0); self.assertEqual(r['added'], []); self.assertEqual(r['text'], BASE)
    def test_file_without_trailing_newline(self):
        r = go(ALL3, csv=BASE.rstrip('\n'), write=True)
        self.assertEqual(r['text'].count('\n'), BASE.count('\n') + 2 - 1 + 1)
        self.assertNotIn('\n\n', r['text'])
    def test_real_file_passes_format_check_offline(self):
        real = os.path.join(os.path.dirname(__file__), '..', 'draws.csv')
        r = u.run(real, check_only=True, fetch=lambda url: (_ for _ in ()).throw(OSError('offline')), today=TODAY)
        self.assertEqual(r['errors'], []); self.assertEqual(r['code'], 0)

if __name__ == '__main__':
    unittest.main(verbosity=2)
