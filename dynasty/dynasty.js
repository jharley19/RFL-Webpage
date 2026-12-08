// RFL Dynasty pages: loads data/dynasty.json (built by scripts/update-dynasty.py) and renders
// the teams, team, standings and records pages.
(function () {
    var base = document.currentScript.src.replace(/dynasty\/dynasty\.js(\?.*)?$/, '');
    var D = {};

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function fmt(n) { return Number(n).toFixed(2); }
    function pct(w, l, t) { var g = w + l + t; return g ? ((w + t / 2) / g * 100).toFixed(1) : '0.0'; }
    function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
    function rec(w, l, t) { return w + '-' + l + (t ? '-' + t : ''); }

    function team(rid) { return D.byRoster[rid]; }
    function teamHtml(rid, name) {
        var t = team(rid);
        var logo = t && t.avatar
            ? '<img class="st-logo" src="' + esc(t.avatar) + '" alt="" loading="lazy">'
            : '<span class="st-logo is-initials" aria-hidden="true">' + esc((name || '?').slice(0, 2)) + '</span>';
        var label = t ? '<a href="' + base + 'dynasty/team.html?t=' + t.id + '">' + esc(name || t.name) + '</a>' : '<span>' + esc(name) + '</span>';
        return '<span class="st-team">' + logo + label + '</span>';
    }
    function complete() { return D.seasons.filter(function (s) { return s.status === 'complete'; }); }
    function current() { return D.seasons.filter(function (s) { return s.status !== 'complete'; })[0]; }
    function regWeeks() { return D.weekly.filter(function (g) { return !g.playoff; }); }

    // All-time totals per roster id, regular season (every season, including the one in progress)
    function totals() {
        var out = {};
        D.teams.forEach(function (t) { out[t.rosterId] = { rid: t.rosterId, w: 0, l: 0, t: 0, pf: 0, pa: 0, titles: [], playoffs: 0, seasons: 0 }; });
        D.seasons.forEach(function (s) {
            s.standings.forEach(function (r) {
                var o = out[r.rosterId]; if (!o) { return; }
                o.w += r.w; o.l += r.l; o.t += r.t; o.pf += r.pf; o.pa += r.pa;
                if (s.status === 'complete') {
                    o.seasons++;
                    if (r.place <= (s.playoffTeams || 4)) { o.playoffs++; }
                    if (r.place === 1) { o.titles.push(s.year); }
                }
            });
        });
        return Object.keys(out).map(function (k) { return out[k]; });
    }

    function stat(k, v, s) {
        return '<div class="stat"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + '</span></div>';
    }
    function table(title, cols, rows) {
        return '<table><tr>' + ['<th>' + title + '</th>'].concat(cols.map(function (c) { return '<th>' + c + '</th>'; })).join('') + '</tr>' +
            rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    }
    function who(g) { return esc(team(g.rosterId).name) + ' (' + g.year + ' Wk ' + g.week + ')'; }

    // RFL team (data/teams.json) run by each dynasty team's manager, for the "(Dynasty)" awards listed there
    var RFL_TEAM = {
        'tallahassee-thunder': 'dictator', 'anchorage-avalanche': 'bigOunce', 'albuquerque-blue-skies': 'hurtsHelicopter',
        'alabama-outlaws': 'grudensPlan', 'indianapolis-longhorns': 'mulletMan', 'honolulu-hippies': 'marijuanas',
        'knoxville-nickies': 'sleepyNick', 'satans-kingdom-demogorgon': 'wackAttacks', 'los-angeles-crips': 'goofyGod',
        'blacksburg-chokers': 'redArmy'
    };

    // Trophy case awards for one roster, from finished seasons: {name: [years]}, plus its titles
    function trophies(rid) {
        var by = {}, titles = [];
        var add = function (name, year) { (by[name] = by[name] || []).push(year); };
        var best = function (list, val, pick) {  // every entry tied for the top (pick > 0) or bottom value
            var v = list.reduce(function (m, x) { return pick > 0 ? Math.max(m, val(x)) : Math.min(m, val(x)); }, pick > 0 ? -Infinity : Infinity);
            return list.filter(function (x) { return val(x) === v; });
        };
        complete().forEach(function (s) {
            var y = s.year, rows = s.standings, mine = rows.filter(function (r) { return r.rosterId === rid; })[0];
            if (!mine) { return; }
            if (mine.place === 1) { titles.push(y); }
            if (mine.place === 2) { add('Runner-Up', y); }
            if (mine.place === 3) { add('Third Place', y); }
            if (mine.place === rows.length) { add('Last Place', y); }
            if (mine.seed === 1) { add('Regular Season First Place', y); }
            var pf = function (r) { return r.pf; }, mineOnly = function (l) { return l.some(function (r) { return r.rosterId === rid; }); };
            if (mineOnly(best(rows, pf, 1))) { add('Highest Scoring Team', y); }
            if (mineOnly(best(rows, pf, -1))) { add('Fewest Points For', y); }
            var weeks = regWeeks().filter(function (g) { return g.year === y; }), pts = function (g) { return g.pts; };
            if (weeks.length) {
                if (mineOnly(best(weeks, pts, 1))) { add('Week High Score', y); }
                if (mineOnly(best(weeks, pts, -1))) { add('Week Low Score', y); }
            }
            var count = {};
            D.trades.filter(function (tr) { return tr.year === y; }).forEach(function (tr) {
                tr.sides.forEach(function (sd) { count[sd.rosterId] = (count[sd.rosterId] || 0) + 1; });
            });
            var most = Math.max.apply(null, Object.keys(count).map(function (k) { return count[k]; }).concat([0]));
            if (most > 1 && count[rid] === most) { add('Most Trades', y); }
        });
        return { titles: titles, awards: by };
    }

    var R = {
        ready: fetch(base + 'data/dynasty.json', { cache: 'no-cache' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                D = d; D.byRoster = {}; D.byId = {};
                d.teams.forEach(function (t) { D.byRoster[t.rosterId] = t; D.byId[t.id] = t; });
                return R;
            }),

        // League home page: hero pills, current standings, champions and an about blurb
        renderHome: function (el) {
            var c = current(), done = D.seasons.filter(function (s) { return s.status === 'complete'; });
            var shown = c || done[0], last = done[0];
            var first = D.seasons[D.seasons.length - 1];
            var li = function (rank, html, extra) {
                return '<li><span class="tl-rank">' + rank + '</span><span class="tl-name">' + html + '</span>' + (extra ? '<span class="tl-rec">' + extra + '</span>' : '') + '</li>';
            };
            var pill = function (k, v, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + k + '</span>' + v + '</li>'; };
            el.meta.innerHTML = pill('Est.', first.year) + pill('Teams', D.teams.length) + pill('Seasons', D.seasons.length) +
                (last ? pill((function (s) { return String(s.year); })(last) + ' Champion', '&#127942; ' + esc((function (s) { return s.standings.filter(function (x) { return x.rosterId === s.champion; })[0]; })(last).team), 'is-champ') : '');
            el.standingsHead.textContent = (function (s) { return String(s.year); })(shown) + (c ? ' Standings' : ' Final Standings');
            el.standings.innerHTML = shown.standings.map(function (r) {
                return li(c ? r.seed : r.place, (function (r) { return teamHtml(r.rosterId, r.team); })(r), rec(r.w, r.l, r.t));
            }).join('');
            el.champs.innerHTML = done.length
                ? done.map(function (s) { var r = (function (s) { return s.standings.filter(function (x) { return x.rosterId === s.champion; })[0]; })(s); return li((function (s) { return String(s.year); })(s), (function (r) { return teamHtml(r.rosterId, r.team); })(r)); }).join('')
                : '<li>No champion yet.</li>';
            el.about.innerHTML = '<strong>Commissioner:</strong> Jeremy Harley<br><strong>Year Established: </strong>2022';
        },

        renderUpdated: function (el) {
            var c = current();
            el.innerHTML = 'Data from <a href="' + D.league.url + '" target="_blank">Sleeper</a>, updated ' + D.updated +
                (c ? '. ' + c.year + ' is in progress (through week ' + c.weeksPlayed + ').' : '.');
        },

        renderStandings: function (jump, el) {
            jump.innerHTML = D.seasons.map(function (s) { return '<a href="#y' + s.year + '">' + s.year + '</a>'; }).join('');
            el.innerHTML = D.seasons.map(function (s) {
                var done = s.status === 'complete';
                var cap = done ? s.year + ' Final Standings' : s.year + ' Standings (in progress, through week ' + s.weeksPlayed + ')';
                return '<table class="standings' + (done ? '' : ' is-live') + '" id="y' + s.year + '"><caption>' + cap + '</caption><tr>' +
                    '<th><abbr title="' + (done ? 'Final place' : 'Current seed') + '">#</abbr></th><th>Team</th><th>Record</th>' +
                    '<th><abbr title="Winning Percentage">Win %</abbr></th>' +
                    '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                    '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th></tr>' +
                    s.standings.map(function (r) {
                        return '<tr><td>' + (done ? r.place : r.seed) + '</td><td>' + teamHtml(r.rosterId, r.team) + '</td><td>' + rec(r.w, r.l, r.t) +
                            '</td><td>' + pct(r.w, r.l, r.t) + '</td><td>' + fmt(r.pf) + '</td><td>' + fmt(r.pa) + '</td></tr>';
                    }).join('') + '</table>';
            }).join('');
        },

        renderRecords: function (el) {
            var tot = totals();
            var by = function (f, dir) { return tot.slice().sort(function (a, b) { return dir * (f(b) - f(a)); }); };
            var top = function (list, f) { var v = f(list[0]); return list.filter(function (o) { return f(o) === v; }); };
            var names = function (list) { return list.map(function (o) { return esc(team(o.rid).name); }).join(', '); };
            var wp = function (o) { return (o.w + o.t / 2) / Math.max(1, o.w + o.l + o.t); };

            var champs = by(function (o) { return o.titles.length; }, 1);
            var bestWp = by(wp, 1), mostPf = by(function (o) { return o.pf; }, 1);

            // Seasons (complete only)
            var seasonRows = [];
            complete().forEach(function (s) { s.standings.forEach(function (r) { seasonRows.push({ year: s.year, r: r }); }); });
            var bestSeason = seasonRows.slice().sort(function (a, b) { return b.r.w - a.r.w || b.r.pf - a.r.pf; });
            var pfSeason = seasonRows.slice().sort(function (a, b) { return b.r.pf - a.r.pf; });
            var sName = function (x) { return esc(team(x.r.rosterId).name) + ' (' + x.year + ')'; };

            // Weeks (regular season)
            var wk = regWeeks();
            var high = wk.slice().sort(function (a, b) { return b.pts - a.pts; });
            var low = wk.slice().sort(function (a, b) { return a.pts - b.pts; });
            var wins = wk.filter(function (g) { return g.pts > g.oppPts; });
            var blow = wins.slice().sort(function (a, b) { return (b.pts - b.oppPts) - (a.pts - a.oppPts); });
            var close = wins.slice().sort(function (a, b) { return (a.pts - a.oppPts) - (b.pts - b.oppPts); });
            var lossHigh = wk.filter(function (g) { return g.pts < g.oppPts; }).sort(function (a, b) { return b.pts - a.pts; });
            var gameRow = function (g, v) { return [esc(team(g.rosterId).name) + ' vs ' + esc(team(g.opp).name) + ' <small>(' + g.year + ' Wk ' + g.week + ')</small>', v]; };

            var champTable = complete().map(function (s) {
                var p = function (n) { var r = s.standings.filter(function (x) { return x.place === n; })[0]; return r ? esc(team(r.rosterId).name) : ''; };
                var seed1 = s.standings.filter(function (x) { return x.seed === 1; })[0];
                return [s.year, p(1), p(2), p(3), esc(team(seed1.rosterId).name)];
            });

            el.innerHTML =
                '<section><h2>All Time</h2><div class="stats">' +
                stat('Most Championships', champs[0].titles.length, top(champs, function (o) { return o.titles.length; }).map(function (o) { return esc(team(o.rid).name) + ' (' + o.titles.join(', ') + ')'; }).join('; ')) +
                stat('Best Win %', (wp(bestWp[0]) * 100).toFixed(1), names(top(bestWp, wp)) + ' (' + rec(bestWp[0].w, bestWp[0].l, bestWp[0].t) + ')') +
                stat('Most Points For', fmt(mostPf[0].pf), names([mostPf[0]])) +
                stat('Most Playoff Appearances', by(function (o) { return o.playoffs; }, 1)[0].playoffs, names(top(by(function (o) { return o.playoffs; }, 1), function (o) { return o.playoffs; }))) +
                '</div><div class="grid grid-wide">' +
                table('Champions', ['Runner-up', '3rd', 'Reg. Season #1'], champTable.map(function (r) { return [r[0] + ' &ndash; ' + r[1], r[2], r[3], r[4]]; })) +
                table('All-Time Records', ['W-L', 'Win %', 'PF', 'Titles', 'Playoffs'], bestWp.map(function (o) {
                    return [esc(team(o.rid).name), rec(o.w, o.l, o.t), (wp(o) * 100).toFixed(1), fmt(o.pf), o.titles.length, o.playoffs + '/' + o.seasons];
                })) +
                '</div></section>' +

                '<section><h2>Single Season</h2><div class="stats">' +
                stat('Best Record', rec(bestSeason[0].r.w, bestSeason[0].r.l, bestSeason[0].r.t), sName(bestSeason[0])) +
                stat('Most Points For', fmt(pfSeason[0].r.pf), sName(pfSeason[0])) +
                stat('Fewest Points For', fmt(pfSeason[pfSeason.length - 1].r.pf), sName(pfSeason[pfSeason.length - 1])) +
                '</div><div class="grid">' +
                table('Best Records', ['Record', 'PF'], bestSeason.slice(0, 10).map(function (x) { return [sName(x), rec(x.r.w, x.r.l, x.r.t), fmt(x.r.pf)]; })) +
                table('Most Points For', ['PF'], pfSeason.slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.pf)]; })) +
                table('Fewest Points For', ['PF'], pfSeason.slice().reverse().slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.pf)]; })) +
                '</div></section>' +

                '<section><h2>Single Week</h2><div class="stats">' +
                stat('Highest Score', fmt(high[0].pts), who(high[0])) +
                stat('Lowest Score', fmt(low[0].pts), who(low[0])) +
                stat('Biggest Blowout', fmt(blow[0].pts - blow[0].oppPts), who(blow[0])) +
                stat('Closest Win', fmt(close[0].pts - close[0].oppPts), who(close[0])) +
                stat('Most Points in a Loss', fmt(lossHigh[0].pts), who(lossHigh[0])) +
                '</div><div class="grid">' +
                table('Highest Scores', ['Pts'], high.slice(0, 10).map(function (g) { return gameRow(g, fmt(g.pts)); })) +
                table('Lowest Scores', ['Pts'], low.slice(0, 10).map(function (g) { return gameRow(g, fmt(g.pts)); })) +
                table('Biggest Blowouts', ['Margin'], blow.slice(0, 10).map(function (g) { return gameRow(g, fmt(g.pts - g.oppPts)); })) +
                '</div></section>';
        },

        renderTrades: function (filtersEl, listEl) {
            var trades = D.trades || [];
            var years = [];
            trades.forEach(function (t) { if (years.indexOf(t.year) < 0) { years.push(t.year); } });
            var q = new URLSearchParams(location.search);
            var teams = D.teams.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
            var opt = function (v, label, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; };
            filtersEl.innerHTML =
                '<label>Season <select id="tr-year">' + opt('', 'All seasons', !q.get('y')) +
                years.map(function (y) { return opt(y, y, String(y) === q.get('y')); }).join('') + '</select></label>' +
                '<label>Team <select id="tr-team">' + opt('', 'All teams', !q.get('t')) +
                teams.map(function (t) { return opt(t.id, t.name, t.id === q.get('t')); }).join('') + '</select></label>' +
                '<span class="tr-count" id="tr-count"></span>';
            var posOf = function (pid) { var p = D.players[pid]; var pos = p ? p.p : '?'; return pos === 'DEF' ? 'DST' : pos; };
            var rounds = { 1: '1st', 2: '2nd', 3: '3rd' };
            var date = function (ts) { return ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
            var side = function (x) {
                var items = x.players.map(function (pid) {
                    var p = D.players[pid] || { n: pid, t: '' };
                    return '<li class="ro-row"><span class="ro-pos ro-' + posOf(pid) + '">' + posOf(pid) + '</span><span class="ro-player">' +
                        esc(p.n) + (p.t ? ' <small>' + p.t + '</small>' : '') + '</span></li>';
                }).concat(x.picks.map(function (k) {
                    var via = k.from !== x.rosterId && team(k.from) ? ' <small>via ' + esc(team(k.from).name) + '</small>' : '';
                    var got = '';
                    if (k.player) {
                        var dp = D.players[k.player] || { n: k.player, p: '' };
                        var pos = dp.p === 'DEF' ? 'DST' : dp.p;
                        got = '<span class="tr-drafted"><span class="ro-pos ro-' + pos + '">' + pos + '</span><span>' + esc(dp.n) +
                            ' <small>Pick ' + k.pick + (k.by !== x.rosterId && team(k.by) ? ', drafted by ' + esc(team(k.by).name) : '') + '</small></span></span>';
                    }
                    return '<li class="ro-row tr-pick"><span class="ro-pos ro-PICK">PICK</span><span class="ro-player">' + k.season + ' ' +
                        (rounds[k.round] || ord(k.round)) + ' Round' + via + got + '</span></li>';
                })).concat(x.faab ? ['<li class="ro-row"><span class="ro-pos ro-FAAB">FAAB</span><span class="ro-player">$' + x.faab + '</span></li>'] : []);
                return '<div class="tr-side"><h3>' + teamHtml(x.rosterId) + ' <span class="tr-gets">receives</span></h3><ul class="ro-list">' +
                    (items.join('') || '<li class="tr-none">Nothing</li>') + '</ul></div>';
            };
            var draw = function () {
                var y = document.getElementById('tr-year').value, tid = document.getElementById('tr-team').value;
                var rid = tid && D.byId[tid] ? D.byId[tid].rosterId : null;
                var list = trades.filter(function (t) {
                    return (!y || String(t.year) === y) && (!rid || t.sides.some(function (x) { return x.rosterId === rid; }));
                });
                var u = new URL(location.href);
                if (y) { u.searchParams.set('y', y); } else { u.searchParams.delete('y'); }
                if (tid) { u.searchParams.set('t', tid); } else { u.searchParams.delete('t'); }
                history.replaceState(null, '', u);
                document.getElementById('tr-count').textContent = list.length + ' trade' + (list.length === 1 ? '' : 's');
                listEl.innerHTML = list.length ? list.map(function (t) {
                    return '<article class="tr-card"><header class="tr-head"><span>' + date(t.ts) + '</span><span>' + t.year + ' Season' +
                        (t.week ? ' &middot; Week ' + t.week : '') + '</span></header><div class="tr-sides">' + t.sides.map(side).join('') + '</div></article>';
                }).join('') : '<p class="tr-empty">No trades match these filters.</p>';
            };
            filtersEl.addEventListener('change', draw);
            draw();
        },
        // Trophy case on the team page; needs data/teams.js (window.RFL) for the "(Dynasty)" awards listed there
        renderTrophyCase: function (el, id) {
            var t = D.byId[id];
            if (!el || !t || !window.RFL) { return; }
            var tr = trophies(t.rosterId);
            var extra = RFL_TEAM[t.id] ? RFL.awards(RFL_TEAM[t.id], true) : {};
            Object.keys(extra).forEach(function (n) { tr.awards[n] = (tr.awards[n] || []).concat(extra[n]); });
            RFL.renderTrophies(el, tr.titles, tr.awards);
        },

        renderTeam: function (id) {
            var t = D.byId[id];
            if (!t) { document.getElementById('dy-team-name').textContent = 'Team not found'; return; }
            var o = totals().filter(function (x) { return x.rid === t.rosterId; })[0];
            document.title = t.name + ' | RFL Dynasty';
            document.documentElement.setAttribute('data-team', 'dy-' + t.id);
            document.getElementById('dy-team-name').textContent = t.name;
            var hero = document.querySelector('.team-hero');
            if (t.avatar) {
                hero.style.setProperty('--team-logo', 'url("' + t.avatar + '")');
                document.getElementById('dy-badge').innerHTML = '<img src="' + esc(t.avatar) + '" alt="' + esc(t.name) + ' logo">';
            }
            var chip = function (label, val, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + label + '</span>' + val + '</li>'; };
            document.getElementById('team-meta').innerHTML =
                chip('Manager', esc(t.manager)) +
                chip('Record', rec(o.w, o.l, o.t) + ' (' + pct(o.w, o.l, o.t) + '%)') +
                chip('Titles', o.titles.length ? '&#127942; ' + o.titles.join(', ') : '0', o.titles.length ? 'is-champ' : '') +
                chip('Playoffs', o.playoffs + '/' + o.seasons);

            // Roster
            var posOf = function (pid) { var p = D.players[pid]; var pos = p ? p.p : '?'; return pos === 'DEF' ? 'DST' : pos; };
            var order = { QB: 1, RB: 2, WR: 3, TE: 4, K: 5, DST: 6 };
            var rows = function (list, sorted) {
                if (sorted) { list = list.slice().sort(function (a, b) { return (order[posOf(a)] || 9) - (order[posOf(b)] || 9); }); }
                return list.map(function (pid) {
                    var p = D.players[pid] || { n: pid, t: '' };
                    return '<span class="ro-row"><span class="ro-pos ro-' + posOf(pid) + '">' + posOf(pid) + '</span><span class="ro-player">' +
                        esc(p.n) + (p.t ? ' <small>' + p.t + '</small>' : '') + '</span></span>';
                }).join('');
            };
            var r = t.roster;
            document.getElementById('team-roster').innerHTML = '<span class="ro-list">' + rows(r.starters) +
                (r.bench.length ? '<span class="ro-sep">Bench</span>' + rows(r.bench, true) : '') +
                (r.taxi.length ? '<span class="ro-sep">Taxi Squad</span>' + rows(r.taxi, true) : '') +
                (r.ir.length ? '<span class="ro-sep">Injured Reserve</span>' + rows(r.ir, true) : '') + '</span>';

            // Basic info + finishes
            var names = [];
            D.seasons.forEach(function (s) {
                s.standings.forEach(function (x) { if (x.rosterId === t.rosterId && x.team !== t.name && names.indexOf(x.team) < 0) { names.push(x.team); } });
            });
            var row = function (label, val) { return '<dt>' + label + '</dt><dd>' + (val || '<span class="ti-none">None</span>') + '</dd>'; };
            var medal = { 1: ' is-gold', 2: ' is-silver', 3: ' is-bronze', 10: ' is-last' };
            var finishes = complete().map(function (s) {
                var x = s.standings.filter(function (y) { return y.rosterId === t.rosterId; })[0];
                return x ? '<li class="ti-finish' + (medal[x.place] || '') + '"><span class="ti-year">' + s.year + '</span><span class="ti-place">' + ord(x.place) + '</span></li>' : '';
            }).join('');
            document.getElementById('team-info').innerHTML = '<dl class="ti-grid">' +
                row('Manager', esc(t.manager)) +
                row('Co-Manager', t.coManagers.map(esc).join(', ')) +
                row('Former Team Names', names.length ? '<ul class="ti-list">' + names.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
                '</dl>' + (finishes ? '<h3 class="ti-sub">Season Finishes</h3><ol class="ti-finishes">' + finishes + '</ol>' : '');

            // Season by season
            document.getElementById('team-seasons').innerHTML = '<table class="standings"><tr><th>Season</th><th>Team Name</th><th>Record</th>' +
                '<th><abbr title="Regular season seed">Seed</abbr></th><th><abbr title="Final place">Finish</abbr></th>' +
                '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th></tr>' +
                D.seasons.map(function (s) {
                    var x = s.standings.filter(function (y) { return y.rosterId === t.rosterId; })[0];
                    if (!x) { return ''; }
                    return '<tr><td>' + s.year + '</td><td>' + esc(x.team) + '</td><td>' + rec(x.w, x.l, x.t) + '</td><td>' + x.seed +
                        '</td><td>' + (x.place ? ord(x.place) : 'In progress') + '</td><td>' + fmt(x.pf) + '</td><td>' + fmt(x.pa) + '</td></tr>';
                }).join('') + '</table>';
        }
    };
    window.Dynasty = R;
})();
