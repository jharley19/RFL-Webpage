#!/usr/bin/env python3
"""Rebuild data/dynasty.json from the Sleeper API for the RFL Dynasty league.

Run from the repo root:  python3 scripts/update-dynasty.py
It follows previous_league_id back to the first Sleeper season, so each new
season only needs CURRENT_LEAGUE updated.
"""
import json, os, re, sys, time, urllib.request

CURRENT_LEAGUE = '1318775685891788800'
API = 'https://api.sleeper.app/v1/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'dynasty.json')


def get(path):
    for attempt in range(3):
        try:
            req = urllib.request.Request(API + path, headers={'User-Agent': 'rfl-site-updater'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2)


def pts(s, key):
    return round(s.get(key, 0) + s.get(key + '_decimal', 0) / 100, 2)


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def avatar(user):
    url = (user.get('metadata') or {}).get('avatar')
    if url:
        return url
    return 'https://sleepercdn.com/avatars/thumbs/' + user['avatar'] if user.get('avatar') else None


def fetch_season(league_id):
    league = get('league/' + league_id)
    season = {
        'league': league,
        'users': get('league/%s/users' % league_id),
        'rosters': get('league/%s/rosters' % league_id),
        'winners': get('league/%s/winners_bracket' % league_id) or [],
        'matchups': {},
    }
    last = league['settings'].get('last_scored_leg') or 0
    if league['status'] == 'complete':
        last = max(last, league['settings'].get('playoff_week_start', 15) + 2)
    for week in range(1, last + 1):
        m = get('league/%s/matchups/%d' % (league_id, week)) or []
        if any(x.get('points') for x in m):
            season['matchups'][week] = m
    season['drafts'] = []
    for dr in get('league/%s/drafts' % league_id) or []:
        if dr.get('status') == 'complete':
            dr['picks'] = get('draft/%s/picks' % dr['draft_id']) or []
            season['drafts'].append(dr)
    season['trades'] = []
    seen = set()
    for rnd in range(0, 19):
        for t in get('league/%s/transactions/%d' % (league_id, rnd)) or []:
            if t.get('type') == 'trade' and t.get('status') == 'complete' and t['transaction_id'] not in seen:
                seen.add(t['transaction_id'])
                season['trades'].append(t)
    return season


def build():
    raw, lid = [], CURRENT_LEAGUE
    while lid and lid != '0':
        print('fetching', lid, file=sys.stderr)
        s = fetch_season(lid)
        raw.append(s)
        lid = s['league'].get('previous_league_id')

    cur = raw[0]
    users = {u['user_id']: u for u in cur['users']}

    def team_name(user, rid):
        return (((user or {}).get('metadata') or {}).get('team_name') or (user or {}).get('display_name') or 'Team %d' % rid).strip()

    # Teams keyed by roster id (Sleeper keeps roster ids stable across seasons)
    teams, rid_slug = [], {}
    needed = set()
    for r in sorted(cur['rosters'], key=lambda r: r['roster_id']):
        u = users.get(r['owner_id'])
        name = team_name(u, r['roster_id'])
        sid = slug(name)
        rid_slug[r['roster_id']] = sid
        starters = [p for p in (r.get('starters') or []) if p and p != '0']
        taxi, ir = r.get('taxi') or [], r.get('reserve') or []
        bench = [p for p in (r.get('players') or []) if p not in starters and p not in taxi and p not in ir]
        needed.update(starters + bench + taxi + ir)
        teams.append({
            'id': sid, 'rosterId': r['roster_id'], 'name': name,
            'manager': (u or {}).get('display_name'),
            'coManagers': [users[c]['display_name'] for c in (r.get('co_owners') or []) if c in users],
            'avatar': avatar(u),
            'roster': {'starters': starters, 'bench': bench, 'taxi': taxi, 'ir': ir},
        })

    seasons, weekly, trades, drafted = [], [], [], {}
    for s in raw:
        L = s['league']
        year = int(L['season'])
        su = {u['user_id']: u for u in s['users']}
        po_start = L['settings'].get('playoff_week_start', 15)
        rows = []
        for r in s['rosters']:
            st = r['settings']
            rows.append({
                'rosterId': r['roster_id'], 'team': team_name(su.get(r['owner_id']), r['roster_id']),
                'w': st.get('wins', 0), 'l': st.get('losses', 0), 't': st.get('ties', 0),
                'pf': pts(st, 'fpts'), 'pa': pts(st, 'fpts_against'),
            })
        rows.sort(key=lambda x: (-x['w'], -x['t'], -x['pf']))
        for i, x in enumerate(rows):
            x['seed'] = i + 1

        champion = None
        if L['status'] == 'complete':
            place = {}
            for m in s['winners']:
                if m.get('p') in (1, 3) and m.get('w'):
                    place[m['w']], place[m['l']] = m['p'], m['p'] + 1
            nxt = len(place) + 1
            for x in rows:
                if x['rosterId'] not in place:
                    place[x['rosterId']] = nxt
                    nxt += 1
            for x in rows:
                x['place'] = place[x['rosterId']]
            rows.sort(key=lambda x: x['place'])
            champion = rows[0]['rosterId']

        weeks = sorted(int(w) for w in s['matchups'])
        for w in weeks:
            games = {}
            for m in s['matchups'][w]:
                if m.get('matchup_id') is not None:
                    games.setdefault(m['matchup_id'], []).append(m)
            for pair in games.values():
                if len(pair) != 2:
                    continue
                a, b = pair
                for me, opp in ((a, b), (b, a)):
                    weekly.append({'year': year, 'week': w, 'rosterId': me['roster_id'],
                                   'pts': round(me.get('points') or 0, 2),
                                   'opp': opp['roster_id'], 'oppPts': round(opp.get('points') or 0, 2),
                                   'playoff': w >= po_start})

        # Draft results keyed by (season, round, original roster id), so traded picks can show who was taken.
        # draft_slot is the original owner's column; draft_order maps user id -> slot.
        owner_rid = {}
        for r in s['rosters']:
            for uid in [r.get('owner_id')] + (r.get('co_owners') or []):
                if uid:
                    owner_rid[uid] = r['roster_id']
        for dr in s['drafts']:
            slot_rid = {int(k): v for k, v in (dr.get('slot_to_roster_id') or {}).items()}
            for uid, slot in (dr.get('draft_order') or {}).items():
                if uid in owner_rid:
                    slot_rid.setdefault(slot, owner_rid[uid])
            teams_n = dr['settings'].get('teams') or len(s['rosters'])
            for pk in dr['picks']:
                orig = slot_rid.get(pk.get('draft_slot'))
                if orig is None or not pk.get('player_id'):
                    continue
                in_round = (pk['pick_no'] - 1) % teams_n + 1
                drafted[(int(dr['season']), pk['round'], orig)] = {
                    'player': pk['player_id'], 'pick': '%d.%02d' % (pk['round'], in_round), 'by': pk.get('roster_id')}
                needed.add(pk['player_id'])

        for t in s['trades']:
            side = {rid: {'rosterId': rid, 'players': [], 'picks': [], 'faab': 0} for rid in t.get('roster_ids') or []}
            for pid, rid in (t.get('adds') or {}).items():
                side.setdefault(rid, {'rosterId': rid, 'players': [], 'picks': [], 'faab': 0})['players'].append(pid)
                needed.add(pid)
            for pk in t.get('draft_picks') or []:
                side.setdefault(pk['owner_id'], {'rosterId': pk['owner_id'], 'players': [], 'picks': [], 'faab': 0})['picks'].append(
                    {'season': int(pk['season']), 'round': pk['round'], 'from': pk['roster_id']})
            for wb in t.get('waiver_budget') or []:
                side.setdefault(wb['receiver'], {'rosterId': wb['receiver'], 'players': [], 'picks': [], 'faab': 0})['faab'] += wb['amount']
            for x in side.values():
                x['picks'].sort(key=lambda k: (k['season'], k['round']))
            trades.append({'id': t['transaction_id'], 'year': year, 'week': t.get('leg'),
                           'ts': t.get('status_updated') or t.get('created'),
                           'sides': sorted(side.values(), key=lambda x: x['rosterId'])})

        seasons.append({
            'year': year, 'leagueId': L['league_id'], 'status': L['status'],
            'weeksPlayed': len([w for w in weeks if w < po_start]),
            'playoffWeekStart': po_start, 'playoffTeams': L['settings'].get('playoff_teams'),
            'champion': champion, 'standings': rows,
        })

    for t in trades:
        for x in t['sides']:
            for k in x['picks']:
                d = drafted.get((k['season'], k['round'], k['from']))
                if d:
                    k.update(d)

    print('fetching players', file=sys.stderr)
    allp = get('players/nfl')
    players = {}
    for pid in needed:
        p = allp.get(pid) or {}
        name = p.get('full_name') or ' '.join(x for x in (p.get('first_name'), p.get('last_name')) if x) or pid
        players[pid] = {'n': name, 'p': p.get('position') or (p.get('fantasy_positions') or ['?'])[0], 't': p.get('team') or 'FA'}

    data = {
        'updated': time.strftime('%Y-%m-%d'),
        'league': {'name': cur['league']['name'], 'id': CURRENT_LEAGUE,
                   'url': 'https://sleeper.com/leagues/' + CURRENT_LEAGUE},
        'teams': teams, 'seasons': seasons, 'weekly': weekly, 'trades': sorted(trades, key=lambda x: -(x['ts'] or 0)), 'players': players,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', os.path.normpath(OUT), file=sys.stderr)


if __name__ == '__main__':
    build()
