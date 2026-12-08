#!/usr/bin/env python3
"""Fill in data/videos.json, the list behind videos.html.

data/videos.json is the list of RFL videos. To add one, add an entry to "videos" with at
least its YouTube link (or id) and a title:

    {"url": "https://youtu.be/XXXXXXXXXXX", "title": "2026 Draft", "category": "draft"}

category is "league", "draft" or "team"; team videos also need "team", the team's id from
data/teams.json (for example "dictator"). Then run

    python3 scripts/update-videos.py

It reads each new video's upload date and length from its public YouTube page, checks
whether it can still be watched, and sorts the list newest first. Videos already filled in
are not looked up again, except private or missing ones, in case they're back.
"""
import json
import os
import re
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'videos.json')
UA = 'rfl-site-updater'


def video_id(v):
    m = re.search(r'(?:youtu\.be/|[?&]v=|/shorts/)([A-Za-z0-9_-]{11})', v.get('url', ''))
    return v.get('id') or (m.group(1) if m else None)


def lookup(vid):
    req = urllib.request.Request('https://www.youtube.com/watch?v=' + vid, headers={'User-Agent': UA, 'Accept-Language': 'en-US'})
    html = urllib.request.urlopen(req, timeout=20).read().decode('utf-8', 'replace')
    date = re.search(r'"(?:uploadDate|publishDate)":"([^"]+)"', html) or re.search(r'itemprop="uploadDate" content="([^"]+)"', html)
    length = re.search(r'"lengthSeconds":"(\d+)"', html)
    play = re.search(r'"playabilityStatus":\{"status":"([A-Z_]+)"(?:,"reason":"([^"]*)")?', html)
    code, reason = (play.group(1), (play.group(2) or '').lower()) if play else ('OK', '')
    # ok, age (plays after signing in to YouTube), private or unavailable
    status = 'ok' if code == 'OK' else 'age' if 'age' in reason else 'private' if 'private' in reason else 'unavailable'
    return {
        'date': date.group(1)[:10] if date else None,
        'seconds': int(length.group(1)) if length else None,
        'status': status,
    }


def main():
    data = json.load(open(OUT, encoding='utf-8'))
    videos, seen = [], set()
    for v in data['videos']:
        vid = video_id(v)
        if not vid:
            print('skipped, no YouTube id:', v)
            continue
        if vid in seen:
            print('skipped duplicate:', vid, v.get('title'))
            continue
        seen.add(vid)
        out = {'id': vid, 'title': v.get('title', '').strip(), 'category': v.get('category', 'league'),
               'team': v.get('team'), 'date': v.get('date'), 'seconds': v.get('seconds'), 'status': v.get('status')}
        if not (out['date'] and out['status'] in ('ok', 'age')):
            try:
                found = lookup(vid)
                out.update({k: found[k] or out[k] for k in found})
            except Exception as e:  # keep the video with what it had
                print('lookup failed for', vid, e)
                out['status'] = out['status'] or 'ok'
            print(out['date'], out['status'], vid, out['title'])
            time.sleep(0.3)
        videos.append(out)
    videos.sort(key=lambda v: (v['date'] or '', v['title']), reverse=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'updated': time.strftime('%Y-%m-%d'), 'videos': videos}, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print(len(videos), 'videos,', sum(1 for v in videos if not v['date']), 'without a date')


if __name__ == '__main__':
    main()
