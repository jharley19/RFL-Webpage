#!/usr/bin/env python3
"""Refresh data/rhl.json from the RHL's ESPN fantasy hockey league.

Usage: python3 scripts/update-rhl.py

Reads ESPN's public league API (the league must be set to "viewable to public").
ESPN only serves the current season publicly, so seasons already saved in
data/rhl.json are kept and the current season is replaced on each run. Run it
again before a new season starts to keep the finished one.

Past seasons: ESPN only serves them to league members. To pull them once, set
your own ESPN sign-in cookies in your terminal, then run the script:

    export ESPN_S2='...'    # the espn_s2 cookie from fantasy.espn.com
    export ESPN_SWID='...'  # the SWID cookie, including the {braces}
    python3 scripts/update-rhl.py

The cookies are only sent to ESPN. They are never written to data/rhl.json,
which only gets standings and scores. Never commit them.
"""
import json
import os
import re
import urllib.request
from datetime import date

LEAGUE_ID = '1898994259'
API = 'https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl'
LEAGUE_URL = 'https://fantasy.espn.com/hockey/league?leagueId=' + LEAGUE_ID
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'rhl.json')

POS = {1: 'C', 2: 'LW', 3: 'RW', 4: 'D', 5: 'G'}
BENCH, IR = 7, 8


# Logos kept in this repo, for teams whose ESPN logo is an upload (paths from the site root)
LOCAL_LOGOS = {'zj-golden-knights': 'rhl/teamLogos/zj-golden-knights.png'}


def public_logo(url):
    """Logos uploaded to ESPN (mystique-api) need an ESPN login, so they break on a public page."""
    return '' if 'mystique-api.fantasy.espn.com' in (url or '') else (url or '')


def cookie():
    s2, swid = os.environ.get('ESPN_S2', '').strip(), os.environ.get('ESPN_SWID', '').strip()
    return f'espn_s2={s2}; SWID={swid}' if s2 and swid else ''


def get(url):
    headers = {'User-Agent': 'rfl-site-updater'}
    if cookie():
        headers['Cookie'] = cookie()
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def clean(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def season_id():
    # The newest season ESPN serves publicly: try next year, then this year
    for sid in (date.today().year + 1, date.today().year):
        try:
            get(f'{API}/seasons/{sid}/segments/0/leagues/{LEAGUE_ID}?view=mStatus')
            return sid
        except urllib.error.HTTPError:
            continue
    raise SystemExit('ESPN did not return the league. Is it still viewable to public?')


def fetch_season(sid, current=None):
    """One season's teams, standings and games. For a past season, pass the current
    season's teams: a past team is matched to today's team page by manager (main manager
    first, one past team per page). Teams with no match keep their own name as an id."""
    views = '&'.join('view=' + v for v in ('mTeam', 'mSettings', 'mStandings', 'mStatus', 'mMatchupScore', 'mRoster'))
    d = get(f'{API}/seasons/{sid}/segments/0/leagues/{LEAGUE_ID}?{views}')
    pro = {} if current else {t['id']: t['abbrev'] for t in get(f'{API}/seasons/{sid}?view=proTeamSchedules_wl')['settings']['proTeams']}
    match = {}
    if current:
        taken = set()
        for rank in (0, 1):  # 0: past team's manager is the page's main manager; 1: any of its managers
            for pt in d['teams']:
                if pt['id'] in match:
                    continue
                for c in current:
                    owners = c.get('_owners', [])
                    pool = owners[:1] if rank == 0 else owners
                    if c['id'] not in taken and any(o in pool for o in pt.get('owners', [])):
                        match[pt['id']] = c; taken.add(c['id']); break

    settings = d['settings']
    sched = settings['scheduleSettings']
    reg_weeks = sched['matchupPeriodCount']
    members = {m['id']: clean(m.get('displayName')) for m in d.get('members', [])}
    year = sid - 1  # ESPN names a season by the year it ends

    teams, by_espn = [], {}
    for t in d['teams']:
        name = clean(t.get('name')) or clean(t.get('location', '') + ' ' + t.get('nickname', ''))
        owners = [members.get(o, '') for o in t.get('owners', []) if members.get(o)]
        entries = t.get('roster', {}).get('entries', [])

        def player(e):
            p = e['playerPoolEntry']['player']
            return {'n': clean(p.get('fullName')), 'p': POS.get(p.get('defaultPositionId'), '?'), 't': pro.get(p.get('proTeamId'), '')}

        now = match.get(t['id'])
        team = {
            'id': now['id'] if now else slug(name), 'espnId': t['id'], '_owners': t.get('owners', []), 'name': name, 'abbrev': t.get('abbrev', ''),
            'logo': public_logo(t.get('logo', '')), 'manager': owners[0] if owners else '', 'coManagers': owners[1:],
            'roster': {
                'starters': [player(e) for e in entries if e['lineupSlotId'] not in (BENCH, IR)],
                'bench': [player(e) for e in entries if e['lineupSlotId'] == BENCH],
                'ir': [player(e) for e in entries if e['lineupSlotId'] == IR],
            },
        }
        if not current and team['id'] in LOCAL_LOGOS:
            team['logo'] = LOCAL_LOGOS[team['id']]
        teams.append(team)
        by_espn[t['id']] = team

    games = []
    for g in d.get('schedule', []):
        if g.get('winner') in (None, 'UNDECIDED') or 'away' not in g:
            continue
        games.append({
            'year': year, 'week': g['matchupPeriodId'], 'playoff': g['matchupPeriodId'] > reg_weeks,
            'home': by_espn[g['home']['teamId']]['id'], 'hp': round(g['home']['totalPoints'], 2),
            'away': by_espn[g['away']['teamId']]['id'], 'ap': round(g['away']['totalPoints'], 2),
            'winner': g['winner'],
        })
    played = [g['week'] for g in games if not g['playoff']]
    final_ranks = [t.get('rankCalculatedFinal') or 0 for t in d['teams']]
    complete = all(final_ranks) and len(set(final_ranks)) == len(final_ranks)

    standings = []
    for t in d['teams']:
        r = t['record']['overall']
        standings.append({
            'teamId': by_espn[t['id']]['id'], 'team': by_espn[t['id']]['name'], 'manager': by_espn[t['id']]['manager'],
            'logo': by_espn[t['id']]['logo'], 'w': r['wins'], 'l': r['losses'], 't': r['ties'],
            'pf': round(r['pointsFor'], 2), 'pa': round(r['pointsAgainst'], 2),
            'seed': t.get('playoffSeed'), 'place': t.get('rankCalculatedFinal') if complete else None,
            'streak': (r.get('streakType') or '')[:1] + str(r.get('streakLength') or ''),
        })
    if current:  # past seasons: show the name the team had that year
        for row, t in zip(standings, d['teams']):
            row['team'] = clean(t.get('name')) or row['team']
            row['logo'] = public_logo(t.get('logo', ''))
    standings.sort(key=lambda x: (x['place'] or 99, x['seed'] or 99))
    season = {
        'year': year, 'name': clean(settings.get('name')), 'status': 'complete' if complete else 'in_season',
        'teams': len(teams), 'weeksPlayed': max(played) if played else 0, 'regularSeasonWeeks': reg_weeks,
        'playoffTeams': sched.get('playoffTeamCount'),
        'champion': standings[0]['teamId'] if complete else None, 'standings': standings,
    }
    return d, teams, season, games


def main():
    sid = season_id()
    d, teams, season, games = fetch_season(sid)
    settings, year = d['settings'], season['year']

    # Keep seasons saved earlier (ESPN no longer serves them publicly)
    old = {}
    if os.path.exists(OUT):
        with open(OUT) as f:
            old = json.load(f)
    seasons = [s for s in old.get('seasons', []) if s['year'] != year] + [season]
    all_games = [g for g in old.get('games', []) if g['year'] != year] + games

    # Past seasons need a member's cookies; fetch the ones not saved yet
    prev = d['status'].get('previousSeasons', [])
    saved = {s['year'] for s in seasons if s['status'] == 'complete'}
    missing = [p for p in prev if p - 1 not in saved]
    if missing and not cookie():
        print(f"Past seasons not saved yet: {', '.join(str(p) for p in missing)} (ESPN season ids). "
              "Set ESPN_S2 and ESPN_SWID to pull them; see the top of this script.")
    for p in missing if cookie() else []:
        try:
            _, _, ps, pg = fetch_season(p, teams)
        except urllib.error.HTTPError as e:
            print(f'Season {p - 1}/{str(p)[2:]}: ESPN said {e.code}. Are the cookies from a league member?')
            continue
        seasons = [s for s in seasons if s['year'] != ps['year']] + [ps]
        all_games = [g for g in all_games if g['year'] != ps['year']] + pg
        print(f"Added {ps['year']}/{str(ps['year'] + 1)[2:]}: {ps['status']}, {len(pg)} games")
    seasons.sort(key=lambda s: -s['year'])
    for t in teams:
        t.pop('_owners', None)

    out = {
        'updated': date.today().isoformat(),
        'league': {'id': LEAGUE_ID, 'name': clean(settings.get('name')), 'url': LEAGUE_URL, 'previousSeasons': prev},
        'teams': sorted(teams, key=lambda t: t['name'].lower()),
        'seasons': seasons,
        'games': sorted(all_games, key=lambda g: (-g['year'], g['week'])),
    }
    with open(OUT, 'w') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(f"Wrote {OUT}: {year}/{str(year + 1)[2:]} {season['status']} through week {season['weeksPlayed']}, "
          f"{len(teams)} teams, {len(games)} games")


if __name__ == '__main__':
    main()
