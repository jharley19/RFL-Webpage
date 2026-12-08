// RHL pages: loads data/rhl.json (built by scripts/update-rhl.py from ESPN) and renders
// the standings, records and team pages. Teams are keyed by a slug of their current name.
(function () {
    var base = document.currentScript.src.replace(/rhl\/rhl\.js(\?.*)?$/, '');
    var D = {};

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function fmt(n) { return Number(n).toFixed(1); }
    function pct(w, l, t) { var g = w + l + t; return g ? ((w + t / 2) / g * 100).toFixed(1) : '0.0'; }
    function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
    function rec(w, l, t) { return w + '-' + l + (t ? '-' + t : ''); }
    function label(s) { var y = s.year != null ? s.year : s; return y + '/' + String(y + 1).slice(2); }
    function current() { return D.seasons.filter(function (s) { return s.status !== 'complete'; })[0]; }
    function rowFor(s, id) { return s.standings.filter(function (x) { return x.teamId === id; })[0]; }

    // Logos are ESPN URLs or paths in this repo (from the site root)
    function img(src) { return /^https?:/.test(src) ? src : base + src; }
    function logoHtml(src, name) {
        return src
            ? '<img class="st-logo" src="' + esc(img(src)) + '" alt="" loading="lazy">'
            : '<span class="st-logo is-initials" aria-hidden="true">' + esc((name || '?').slice(0, 2)) + '</span>';
    }
    // Team name, linked to its page when the team is in the current league
    function nameHtml(id, fallback) {
        var t = id && D.byId[id];
        return t ? '<a href="' + base + 'rhl/team.html?t=' + t.id + '">' + esc(t.name) + '</a>' : esc(fallback || D.names[id] || id);
    }
    function teamHtml(row) {
        var t = D.byId[row.teamId];
        return '<span class="st-team">' + logoHtml((t && t.logo) || row.logo, row.team) + nameHtml(row.teamId, row.team) + '</span>';
    }
    function stat(k, v, s) {
        return '<div class="stat"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + '</span></div>';
    }
    function table(title, cols, rows) {
        return '<table><tr>' + ['<th>' + title + '</th>'].concat(cols.map(function (c) { return '<th>' + c + '</th>'; })).join('') + '</tr>' +
            rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    }

    // One row per team per game: {year, week, playoff, id, pts, opp, oppPts}
    function teamGames() {
        var out = [];
        D.games.forEach(function (g) {
            out.push({ year: g.year, week: g.week, playoff: g.playoff, id: g.home, pts: g.hp, opp: g.away, oppPts: g.ap });
            out.push({ year: g.year, week: g.week, playoff: g.playoff, id: g.away, pts: g.ap, opp: g.home, oppPts: g.hp });
        });
        return out;
    }
    function when(g) { return label(g.year) + ' Wk ' + g.week + (g.playoff ? ', playoffs' : ''); }

    // All-time totals per team
    function totals() {
        var by = {}, list = [];
        D.seasons.slice().reverse().forEach(function (s) {
            s.standings.forEach(function (r) {
                var o = by[r.teamId];
                if (!o) { o = by[r.teamId] = { teamId: r.teamId, name: r.team, w: 0, l: 0, t: 0, pf: 0, titles: [] }; list.push(o); }
                o.name = r.team; o.w += r.w; o.l += r.l; o.t += r.t; o.pf += r.pf;
                if (s.status === 'complete' && r.place === 1) { o.titles.push(label(s)); }
            });
        });
        return list;
    }

    var R = {
        ready: fetch(base + 'data/rhl.json', { cache: 'no-cache' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                D = d; D.byId = {};
                d.teams.forEach(function (t) { D.byId[t.id] = t; });
                // Names of teams no longer in the league, from the seasons they played
                D.names = {};
                d.seasons.forEach(function (s) { s.standings.forEach(function (r) { if (!D.names[r.teamId]) { D.names[r.teamId] = r.team; } }); });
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
                (last ? pill((label)(last) + ' Champion', '&#127942; ' + esc((function (s) { return rowFor(s, s.champion); })(last).team), 'is-champ') : '');
            el.standingsHead.textContent = (label)(shown) + (c ? ' Standings' : ' Final Standings');
            el.standings.innerHTML = shown.standings.map(function (r) {
                return li(c ? r.seed : r.place, (teamHtml)(r), rec(r.w, r.l, r.t));
            }).join('');
            el.champs.innerHTML = done.length
                ? done.map(function (s) { var r = (function (s) { return rowFor(s, s.champion); })(s); return li((label)(s), (teamHtml)(r)); }).join('')
                : '<li>No champion yet.</li>';
            el.about.innerHTML = '<strong>Commissioner:</strong> Harry Heck<br><strong>Year Established: </strong>2021/2022';
        },

        renderUpdated: function (el) {
            var c = current();
            el.innerHTML = 'Data from <a href="' + D.league.url + '" target="_blank">ESPN</a>, updated ' + D.updated +
                (c ? '. ' + label(c) + ' is in progress (through week ' + c.weeksPlayed + ' of ' + c.regularSeasonWeeks + ').' : '.');
        },

        renderStandings: function (jump, el) {
            jump.innerHTML = D.seasons.map(function (s) { return '<a href="#y' + s.year + '">' + label(s) + '</a>'; }).join('');
            el.innerHTML = D.seasons.map(function (s) {
                var done = s.status === 'complete';
                var cap = label(s) + (done ? ' Final Standings' : ' Standings (in progress, through week ' + s.weeksPlayed + ')') +
                    ' <small>Top ' + s.playoffTeams + ' make the playoffs</small>';
                return '<table class="standings' + (done ? '' : ' is-live') + '" id="y' + s.year + '"><caption>' + cap + '</caption><tr>' +
                    '<th><abbr title="' + (done ? 'Final place' : 'Current seed') + '">#</abbr></th><th>Team</th><th>Record</th>' +
                    '<th><abbr title="Winning Percentage">Win %</abbr></th>' +
                    '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                    '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th>' +
                    '<th><span class="th-full">Streak</span><abbr class="th-short" title="Streak">Strk</abbr></th></tr>' +
                    s.standings.map(function (r) {
                        return '<tr><td>' + (done ? r.place : r.seed) + '</td><td>' + teamHtml(r) + '</td><td>' + rec(r.w, r.l, r.t) +
                            '</td><td>' + pct(r.w, r.l, r.t) + '</td><td>' + fmt(r.pf) + '</td><td>' + fmt(r.pa) + '</td><td>' + esc(r.streak) + '</td></tr>';
                    }).join('') + '</table>';
            }).join('');
        },

        renderRecords: function (el) {
            var live = current();
            var tot = totals();
            var nm = function (o) { return nameHtml(o.teamId, o.name); };
            var sort = function (f) { return tot.slice().sort(function (a, b) { return f(b) - f(a) || b.pf - a.pf; }); };
            var champs = sort(function (o) { return o.titles.length; }).filter(function (o) { return o.titles.length; });
            var wins = sort(function (o) { return o.w; }), losses = sort(function (o) { return o.l; });
            var liveNote = live ? ' <small>(includes ' + label(live) + ' to date)</small>' : '';

            var seasonRows = [];
            D.seasons.forEach(function (s) { s.standings.forEach(function (r) { seasonRows.push({ s: s, r: r }); }); });
            var sName = function (x) { return nameHtml(x.r.teamId, x.r.team) + ' <small>(' + label(x.s) + (x.s.status === 'complete' ? '' : ', in progress') + ')</small>'; };
            var pfSeason = seasonRows.slice().sort(function (a, b) { return b.r.pf - a.r.pf; });
            var bestSeason = seasonRows.slice().sort(function (a, b) { return b.r.w - a.r.w || b.r.pf - a.r.pf; });

            // Playoff rounds span two weeks, so weekly records use the regular season only
            var wk = teamGames().filter(function (g) { return !g.playoff; });
            var high = wk.slice().sort(function (a, b) { return b.pts - a.pts; });
            var low = wk.slice().sort(function (a, b) { return a.pts - b.pts; });
            var won = wk.filter(function (g) { return g.pts > g.oppPts; });
            var blow = won.slice().sort(function (a, b) { return (b.pts - b.oppPts) - (a.pts - a.oppPts); });
            var close = won.slice().sort(function (a, b) { return (a.pts - a.oppPts) - (b.pts - b.oppPts); });
            var lossHigh = wk.filter(function (g) { return g.pts < g.oppPts; }).sort(function (a, b) { return b.pts - a.pts; });
            var who = function (g) { return nameHtml(g.id) + ' <small>(' + when(g) + ')</small>'; };
            var game = function (g, v) { return [nameHtml(g.id) + ' vs ' + nameHtml(g.opp) + ' <small>(' + when(g) + ')</small>', v]; };

            el.innerHTML =
                '<section><h2>All Time</h2><div class="stats">' +
                stat('Most Championships', champs.length ? champs[0].titles.length : 0,
                    champs.length ? champs.filter(function (o) { return o.titles.length === champs[0].titles.length; }).map(function (o) { return nm(o) + ' (' + o.titles.join(', ') + ')'; }).join('; ') : 'No completed seasons yet') +
                stat('Most Wins', wins[0].w, nm(wins[0])) +
                stat('Most Losses', losses[0].l, nm(losses[0])) +
                '</div><div class="grid">' +
                (champs.length ? table('Most Championships', ['Titles', 'Seasons'], champs.map(function (o) { return [nm(o), o.titles.length, o.titles.join(', ')]; })) : '') +
                table('Most Wins' + liveNote, ['W', 'Record'], wins.slice(0, 10).map(function (o) { return [nm(o), o.w, rec(o.w, o.l, o.t)]; })) +
                table('Most Losses' + liveNote, ['L', 'Record'], losses.slice(0, 10).map(function (o) { return [nm(o), o.l, rec(o.w, o.l, o.t)]; })) +
                '</div></section>' +

                '<section><h2>Single Season</h2><div class="stats">' +
                stat('Most Points For', fmt(pfSeason[0].r.pf), sName(pfSeason[0])) +
                stat('Best Record', rec(bestSeason[0].r.w, bestSeason[0].r.l, bestSeason[0].r.t), sName(bestSeason[0])) +
                '</div><div class="grid">' +
                table('Most Points For', ['PF'], pfSeason.slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.pf)]; })) +
                table('Most Wins', ['W', 'Record'], bestSeason.slice(0, 10).map(function (x) { return [sName(x), x.r.w, rec(x.r.w, x.r.l, x.r.t)]; })) +
                table('Fewest Points For', ['PF'], pfSeason.filter(function (x) { return x.s.status === 'complete'; }).reverse().slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.pf)]; })) +
                '</div></section>' +

                (wk.length ? '<section><h2>Single Week</h2><div class="stats">' +
                stat('Highest Score', fmt(high[0].pts), who(high[0])) +
                stat('Lowest Score', fmt(low[0].pts), who(low[0])) +
                stat('Biggest Blowout', fmt(blow[0].pts - blow[0].oppPts), who(blow[0])) +
                stat('Closest Win', fmt(close[0].pts - close[0].oppPts), who(close[0])) +
                stat('Most Points in a Loss', fmt(lossHigh[0].pts), who(lossHigh[0])) +
                '</div><div class="grid">' +
                table('Highest Scores', ['Pts'], high.slice(0, 10).map(function (g) { return game(g, fmt(g.pts)); })) +
                table('Lowest Scores', ['Pts'], low.slice(0, 10).map(function (g) { return game(g, fmt(g.pts)); })) +
                table('Biggest Blowouts', ['Margin'], blow.slice(0, 10).map(function (g) { return game(g, fmt(g.pts - g.oppPts)); })) +
                '</div></section>' : '');
        },

        // Trophy case from finished seasons: final standings plus regular-season weekly scores
        renderTrophyCase: function (el, id) {
            var games = teamGames().filter(function (g) { return !g.playoff; });
            var res = RFL.seasonAwards(D.seasons.filter(function (s) { return s.status === 'complete'; }).map(function (s) {
                return {
                    label: label(s),
                    rows: s.standings.map(function (r) { return { place: r.place, seed: r.seed, pf: r.pf, mine: r.teamId === id }; }),
                    weeks: games.filter(function (g) { return g.year === s.year; }).map(function (g) { return { pts: g.pts, mine: g.id === id }; })
                };
            }));
            RFL.renderTrophies(el, res.titles, res.awards);
        },

        renderTeam: function (id) {
            var t = D.byId[id];
            if (!t) { document.getElementById('rhl-team-name').textContent = 'Team not found'; return; }
            document.title = t.name + ' | RHL';
            document.getElementById('rhl-team-name').textContent = t.name;
            if (t.logo) {
                document.querySelector('.team-hero').style.setProperty('--team-logo', 'url("' + img(t.logo) + '")');
                document.getElementById('rhl-badge').innerHTML = '<img src="' + esc(img(t.logo)) + '" alt="' + esc(t.name) + ' logo">';
            } else {
                document.getElementById('rhl-badge').innerHTML = '<span class="rhl-initials">' + esc(t.abbrev || t.name.slice(0, 2)) + '</span>';
            }

            var tot = { w: 0, l: 0, t: 0, titles: [] };
            D.seasons.forEach(function (s) {
                var x = rowFor(s, t.id); if (!x) { return; }
                tot.w += x.w; tot.l += x.l; tot.t += x.t;
                if (s.status === 'complete' && x.place === 1) { tot.titles.push(label(s)); }
            });
            var chip = function (k, v, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + k + '</span>' + v + '</li>'; };
            document.getElementById('team-meta').innerHTML =
                chip('Manager', esc(t.manager)) +
                chip('Record', rec(tot.w, tot.l, tot.t)) +
                chip('Titles', tot.titles.length ? tot.titles.join(', ') : '0', tot.titles.length ? 'is-gold' : '');

            // Roster: lineup order for starters, then bench and IR grouped C, LW, RW, D, G
            var order = { C: 1, LW: 2, RW: 3, D: 4, G: 5 };
            var rows = function (list, sorted) {
                if (sorted) { list = list.slice().sort(function (a, b) { return (order[a.p] || 9) - (order[b.p] || 9); }); }
                return list.map(function (p) {
                    return '<span class="ro-row"><span class="ro-pos ro-' + esc(p.p) + '">' + esc(p.p) + '</span><span class="ro-player">' +
                        esc(p.n) + (p.t ? ' <small>' + esc(p.t) + '</small>' : '') + '</span></span>';
                }).join('');
            };
            var r = t.roster;
            document.getElementById('team-roster').innerHTML = '<span class="ro-list">' + rows(r.starters, true) +
                (r.bench.length ? '<span class="ro-sep">Bench</span>' + rows(r.bench, true) : '') +
                (r.ir.length ? '<span class="ro-sep">Injured Reserve</span>' + rows(r.ir, true) : '') + '</span>';

            var row = function (k, v) { return '<dt>' + k + '</dt><dd>' + (v || '<span class="ti-none">None</span>') + '</dd>'; };
            var finishes = D.seasons.filter(function (s) { return s.status === 'complete'; }).map(function (s) {
                var x = rowFor(s, t.id);
                var medal = x ? ({ 1: ' is-gold', 2: ' is-silver', 3: ' is-bronze' }[x.place] || (x.place === s.teams ? ' is-last' : '')) : '';
                return x ? '<li class="ti-finish' + medal + '"><span class="ti-year">' + label(s) + '</span><span class="ti-place">' + ord(x.place) + '</span></li>' : '';
            }).join('');
            document.getElementById('team-info').innerHTML = '<dl class="ti-grid">' +
                row('Manager', esc(t.manager)) +
                row('Co-Manager', t.coManagers.map(esc).join(', ')) +
                row('Abbreviation', esc(t.abbrev)) +
                '</dl>' + (finishes ? '<h3 class="ti-sub">Season Finishes</h3><ol class="ti-finishes">' + finishes + '</ol>' : '');

            document.getElementById('team-seasons').innerHTML = '<table class="standings"><tr><th>Season</th><th>Record</th>' +
                '<th><abbr title="Playoff seed">Seed</abbr></th><th><abbr title="Final place">Finish</abbr></th>' +
                '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th></tr>' +
                D.seasons.map(function (s) {
                    var x = rowFor(s, t.id);
                    if (!x) { return ''; }
                    return '<tr><td>' + label(s) + '</td><td>' + rec(x.w, x.l, x.t) + '</td><td>' + x.seed + ' of ' + s.teams +
                        '</td><td>' + (x.place ? ord(x.place) : 'In progress') + '</td><td>' + fmt(x.pf) + '</td><td>' + fmt(x.pa) + '</td></tr>';
                }).join('') + '</table>';

            // Game log, newest first
            var log = teamGames().filter(function (g) { return g.id === t.id; }).sort(function (a, b) { return b.year - a.year || b.week - a.week; });
            document.getElementById('team-games').innerHTML = log.length ? '<table class="standings"><tr><th>Week</th><th>Opponent</th><th>Result</th><th>Score</th></tr>' +
                log.map(function (g) {
                    var res = g.pts > g.oppPts ? 'W' : g.pts < g.oppPts ? 'L' : 'T';
                    return '<tr><td>' + when(g) + '</td><td>' + nameHtml(g.opp) + '</td><td class="gl-' + res + '">' + res + '</td><td>' + fmt(g.pts) + '&ndash;' + fmt(g.oppPts) + '</td></tr>';
                }).join('') + '</table>' : '<p>No games played yet.</p>';
        }
    };
    window.RHL = R;
})();
