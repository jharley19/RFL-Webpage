#!/usr/bin/env python3
"""Rebuild data/rpl.json from the Sleeper API for the RPL (English Premier League fantasy).

Run from the repo root:  python3 scripts/update-rpl.py
It follows previous_league_id back through every season,
so each new season only needs CURRENT_LEAGUE updated.

Sleeper does not serve weekly matchups for soccer, so standings come from roster totals.
Managers can change between seasons, so past seasons are tied to current teams by manager
(user id), not roster id.
"""
import json, os, re, sys, time, urllib.request

CURRENT_LEAGUE = '1386525040949886976'
API = 'https://api.sleeper.app/v1/'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'rpl.json')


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
    url = ((user or {}).get('metadata') or {}).get('avatar')
    if url:
        return url
    return 'https://sleepercdn.com/avatars/thumbs/' + user['avatar'] if (user or {}).get('avatar') else None


def team_name(user, rid):
    u = user or {}
    return ((u.get('metadata') or {}).get('team_name') or u.get('display_name') or 'Team %d' % rid).strip()


def owners(r):
    return [x for x in [r.get('owner_id')] + (r.get('co_owners') or []) if x]


def build():
    raw, lid = [], CURRENT_LEAGUE
    while lid and lid != '0':
        print('fetching', lid, file=sys.stderr)
        raw.append({
            'league': get('league/' + lid),
            'users': get('league/%s/users' % lid) or [],
            'rosters': get('league/%s/rosters' % lid) or [],
            'winners': get('league/%s/winners_bracket' % lid) or [],
        })
        lid = raw[-1]['league'].get('previous_league_id')

    cur = raw[0]
    users = {u['user_id']: u for u in cur['users']}

    teams, user_team, needed = [], {}, set()
    for r in sorted(cur['rosters'], key=lambda r: r['roster_id']):
        u = users.get(r['owner_id'])
        name = team_name(u, r['roster_id'])
        sid = slug(name)
        for uid in owners(r):
            user_team[uid] = sid
        starters = [p for p in (r.get('starters') or []) if p and p != '0']
        ir = r.get('reserve') or []
        bench = [p for p in (r.get('players') or []) if p not in starters and p not in ir]
        needed.update(starters + bench + ir)
        teams.append({
            'id': sid, 'rosterId': r['roster_id'], 'name': name,
            'manager': (u or {}).get('display_name'),
            'coManagers': [users[c]['display_name'] for c in (r.get('co_owners') or []) if c in users],
            'avatar': avatar(u),
            'roster': {'starters': starters, 'bench': bench, 'ir': ir},
        })

    seasons = []
    for s in raw:
        L, st_ = s['league'], s['league']['settings']
        su = {u['user_id']: u for u in s['users']}
        po_start = st_.get('playoff_week_start') or 0
        rows = []
        for r in s['rosters']:
            st = r['settings']
            u = su.get(r['owner_id'])
            tid = next((user_team[x] for x in owners(r) if x in user_team), None)
            rows.append({
                'teamId': tid, 'team': team_name(u, r['roster_id']), 'manager': (u or {}).get('display_name'),
                'avatar': avatar(u), 'rosterId': r['roster_id'],
                'w': st.get('wins', 0), 'l': st.get('losses', 0), 't': st.get('ties', 0),
                'pf': pts(st, 'fpts'), 'pa': pts(st, 'fpts_against'), 'maxPf': pts(st, 'ppts'),
            })
        rows.sort(key=lambda x: (-x['w'], -x['t'], -x['pf']))
        for i, x in enumerate(rows):
            x['seed'] = i + 1

        champion = None
        if L['status'] == 'complete':
            # Playoff places from the bracket when there was one; otherwise the final table is the finish
            place = {}
            if po_start:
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
            champion = rows[0]['teamId'] or rows[0]['team']

        seasons.append({
            'year': int(L['season']), 'name': L['name'], 'leagueId': L['league_id'], 'status': L['status'],
            'teams': len(rows), 'weeksPlayed': st_.get('last_scored_leg') or 0,
            'playoffs': bool(po_start), 'playoffTeams': st_.get('playoff_teams') if po_start else 0,
            'champion': champion, 'standings': rows,
        })

    print('fetching players', file=sys.stderr)
    allp = get('players/clubsoccer:epl')
    players = {}
    for pid in needed:
        p = allp.get(pid) or {}
        name = p.get('full_name') or ' '.join(x for x in (p.get('first_name'), p.get('last_name')) if x) or pid
        players[pid] = {'n': name.strip(), 'p': p.get('position') or (p.get('fantasy_positions') or ['?'])[0], 't': p.get('team_abbr') or ''}

    data = {
        'updated': time.strftime('%Y-%m-%d'),
        'league': {'name': cur['league']['name'], 'id': CURRENT_LEAGUE,
                   'url': 'https://sleeper.com/leagues/' + CURRENT_LEAGUE},
        'teams': teams, 'seasons': seasons, 'players': players,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('wrote', os.path.normpath(OUT), file=sys.stderr)


if __name__ == '__main__':
    build()
