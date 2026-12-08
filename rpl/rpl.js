// RPL pages: loads data/rpl.json (built by scripts/update-rpl.py) and renders the
// standings and team pages. Past seasons are tied to current teams by manager (teamId).
(function () {
    var base = document.currentScript.src.replace(/rpl\/rpl\.js(\?.*)?$/, '');
    var D = {};

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function fmt(n) { return Number(n).toFixed(2); }
    function pct(w, l, t) { var g = w + l + t; return g ? ((w + t / 2) / g * 100).toFixed(1) : '0.0'; }
    function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
    function rec(w, l, t) { return w + '-' + l + '-' + t; }

    // A standings row: links to the current team page when the manager is still in the league
    function teamHtml(row) {
        var t = row.teamId && D.byId[row.teamId];
        var img = (t && t.avatar) || row.avatar;
        var logo = img
            ? '<img class="st-logo" src="' + esc(img) + '" alt="" loading="lazy">'
            : '<span class="st-logo is-initials" aria-hidden="true">' + esc((row.team || '?').slice(0, 2)) + '</span>';
        var label = t ? '<a href="' + base + 'rpl/team.html?t=' + t.id + '">' + esc(row.team) + '</a>' : '<span>' + esc(row.team) + '</span>';
        return '<span class="st-team">' + logo + label + '</span>';
    }
    function current() { return D.seasons.filter(function (s) { return s.status !== 'complete'; })[0]; }
    function rowFor(s, id) { return s.standings.filter(function (x) { return x.teamId === id; })[0]; }

    function label(s) { return s.year + '/' + String(s.year + 1).slice(2); }
    function stat(k, v, s) {
        return '<div class="stat"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="s">' + s + '</span></div>';
    }
    function table(title, cols, rows) {
        return '<table><tr>' + ['<th>' + title + '</th>'].concat(cols.map(function (c) { return '<th>' + c + '</th>'; })).join('') + '</tr>' +
            rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    }
    // Name for a manager across seasons: the current team name (linked) when still in the league
    function nameHtml(teamId, fallback) {
        var t = teamId && D.byId[teamId];
        return t ? '<a href="' + base + 'rpl/team.html?t=' + t.id + '">' + esc(t.name) + '</a>' : esc(fallback);
    }
    // All-time totals per manager (current team, or the old team name for managers who left)
    function totals() {
        var by = {}, list = [];
        D.seasons.slice().reverse().forEach(function (s) {
            s.standings.forEach(function (r) {
                var k = r.teamId || ('old:' + r.team);
                var o = by[k];
                if (!o) { o = by[k] = { teamId: r.teamId, name: r.team, w: 0, l: 0, t: 0, pf: 0, seasons: 0, titles: [] }; list.push(o); }
                o.name = r.team; o.w += r.w; o.l += r.l; o.t += r.t; o.pf += r.pf; o.seasons += 1;
                if (s.status === 'complete' && r.place === 1) { o.titles.push(label(s)); }
            });
        });
        return list;
    }

    var R = {
        ready: fetch(base + 'data/rpl.json', { cache: 'no-cache' })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                D = d; D.byId = {};
                d.teams.forEach(function (t) { D.byId[t.id] = t; });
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
            el.about.innerHTML = '<strong>Commissioner:</strong> Jeremy Harley<br><strong>Year Established: </strong>2025/2026';
        },

        renderUpdated: function (el) {
            var c = current();
            el.innerHTML = 'Data from <a href="' + D.league.url + '" target="_blank">Sleeper</a>, updated ' + D.updated +
                (c ? '. ' + c.year + '/' + String(c.year + 1).slice(2) + ' is in progress (through gameweek ' + c.weeksPlayed + ').' : '.');
        },

        renderStandings: function (jump, el) {
            var label = function (s) { return s.year + '/' + String(s.year + 1).slice(2); };
            jump.innerHTML = D.seasons.map(function (s) { return '<a href="#y' + s.year + '">' + label(s) + '</a>'; }).join('');
            el.innerHTML = D.seasons.map(function (s) {
                var done = s.status === 'complete';
                var cap = label(s) + (done ? ' Final Table' : ' Table (in progress, through gameweek ' + s.weeksPlayed + ')');
                return '<table class="standings' + (done ? '' : ' is-live') + '" id="y' + s.year + '"><caption>' + cap + '</caption><tr>' +
                    '<th><abbr title="' + (done ? 'Final place' : 'Current position') + '">#</abbr></th><th>Team</th><th>Record</th>' +
                    '<th><abbr title="Winning Percentage">Win %</abbr></th>' +
                    '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                    '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th>' +
                    '<th><span class="th-full">Max Points</span><abbr class="th-short" title="Max Points For">Max</abbr></th></tr>' +
                    s.standings.map(function (r) {
                        return '<tr><td>' + (done ? r.place : r.seed) + '</td><td>' + teamHtml(r) + '</td><td>' + rec(r.w, r.l, r.t) +
                            '</td><td>' + pct(r.w, r.l, r.t) + '</td><td>' + fmt(r.pf) + '</td><td>' + fmt(r.pa) + '</td><td>' + fmt(r.maxPf) + '</td></tr>';
                    }).join('') + '</table>';
            }).join('');
        },

        renderRecords: function (el) {
            var tot = totals();
            var live = current();
            var nm = function (o) { return nameHtml(o.teamId, o.name); };
            var sort = function (f) { return tot.slice().sort(function (a, b) { return f(b) - f(a) || b.pf - a.pf; }); };
            var champs = sort(function (o) { return o.titles.length; }).filter(function (o) { return o.titles.length; });
            var wins = sort(function (o) { return o.w; }), losses = sort(function (o) { return o.l; });

            var seasonRows = [];
            D.seasons.forEach(function (s) { s.standings.forEach(function (r) { seasonRows.push({ s: s, r: r }); }); });
            var sName = function (x) {
                return nameHtml(x.r.teamId, x.r.team) + ' <small>(' + label(x.s) + (x.s.status === 'complete' ? '' : ', in progress') + ')</small>';
            };
            var pfSeason = seasonRows.slice().sort(function (a, b) { return b.r.pf - a.r.pf; });
            var bestSeason = seasonRows.slice().sort(function (a, b) { return b.r.w - a.r.w || b.r.pf - a.r.pf; });
            var liveNote = live ? ' <small>(includes ' + label(live) + ' to date)</small>' : '';

            el.innerHTML =
                '<section><h2>All Time</h2><div class="stats">' +
                stat('Most Championships', champs.length ? champs[0].titles.length : 0, champs.filter(function (o) { return o.titles.length === champs[0].titles.length; }).map(function (o) { return nm(o) + ' (' + o.titles.join(', ') + ')'; }).join('; ')) +
                stat('Most Wins', wins[0].w, nm(wins[0])) +
                stat('Most Losses', losses[0].l, nm(losses[0])) +
                '</div><div class="grid">' +
                table('Most Championships', ['Titles', 'Seasons'], champs.map(function (o) { return [nm(o), o.titles.length, o.titles.join(', ')]; })) +
                table('Most Wins' + liveNote, ['W', 'Record'], wins.slice(0, 10).map(function (o) { return [nm(o), o.w, rec(o.w, o.l, o.t)]; })) +
                table('Most Losses' + liveNote, ['L', 'Record'], losses.slice(0, 10).map(function (o) { return [nm(o), o.l, rec(o.w, o.l, o.t)]; })) +
                '</div></section>' +

                '<section><h2>Single Season</h2><div class="stats">' +
                stat('Most Points For', fmt(pfSeason[0].r.pf), sName(pfSeason[0])) +
                stat('Best Record', rec(bestSeason[0].r.w, bestSeason[0].r.l, bestSeason[0].r.t), sName(bestSeason[0])) +
                '</div><div class="grid">' +
                table('Most Points For', ['PF'], pfSeason.slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.pf)]; })) +
                table('Most Wins', ['W', 'Record'], bestSeason.slice(0, 10).map(function (x) { return [sName(x), x.r.w, rec(x.r.w, x.r.l, x.r.t)]; })) +
                table('Most Max Points', ['Max PF'], seasonRows.slice().sort(function (a, b) { return b.r.maxPf - a.r.maxPf; }).slice(0, 10).map(function (x) { return [sName(x), fmt(x.r.maxPf)]; })) +
                '</div></section>';
        },

        // Trophy case from finished seasons' final tables (RPL has no weekly scores)
        renderTrophyCase: function (el, id) {
            var res = RFL.seasonAwards(D.seasons.filter(function (s) { return s.status === 'complete'; }).map(function (s) {
                return { label: label(s), rows: s.standings.map(function (r) { return { place: r.place, seed: r.seed, pf: r.pf, mine: r.teamId === id }; }) };
            }));
            RFL.renderTrophies(el, res.titles, res.awards);
        },

        renderTeam: function (id) {
            var t = D.byId[id];
            if (!t) { document.getElementById('rpl-team-name').textContent = 'Team not found'; return; }
            document.title = t.name + ' | RPL';
            document.documentElement.setAttribute('data-team', 'rpl-' + t.id);
            document.getElementById('rpl-team-name').textContent = t.name;
            if (t.avatar) {
                document.querySelector('.team-hero').style.setProperty('--team-logo', 'url("' + t.avatar + '")');
                document.getElementById('rpl-badge').innerHTML = '<img src="' + esc(t.avatar) + '" alt="' + esc(t.name) + ' logo">';
            }

            // All-time totals across every season this manager played
            var tot = { w: 0, l: 0, t: 0, pf: 0, titles: [], seasons: 0 };
            D.seasons.forEach(function (s) {
                var x = rowFor(s, t.id); if (!x) { return; }
                tot.w += x.w; tot.l += x.l; tot.t += x.t; tot.pf += x.pf;
                if (s.status === 'complete') { tot.seasons++; if (x.place === 1) { tot.titles.push(s.year + '/' + String(s.year + 1).slice(2)); } }
            });
            var chip = function (label, val, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + label + '</span>' + val + '</li>'; };
            document.getElementById('team-meta').innerHTML =
                chip('Manager', esc(t.manager)) +
                chip('Record', rec(tot.w, tot.l, tot.t)) +
                chip('Titles', tot.titles.length ? tot.titles.join(', ') : '0', tot.titles.length ? 'is-gold' : '');

            // Roster: starters in lineup order, then bench grouped GK, D, M, F
            var posOf = function (pid) { var p = D.players[pid]; return p ? (p.p === 'DEF' ? 'D' : p.p) : '?'; };
            var order = { GK: 1, D: 2, M: 3, F: 4 };
            var rows = function (list, sorted) {
                if (sorted) { list = list.slice().sort(function (a, b) { return (order[posOf(a)] || 9) - (order[posOf(b)] || 9); }); }
                return list.map(function (pid) {
                    var p = D.players[pid] || { n: pid, t: '' };
                    return '<span class="ro-row"><span class="ro-pos ro-' + posOf(pid) + '">' + posOf(pid) + '</span><span class="ro-player">' +
                        esc(p.n) + (p.t ? ' <small>' + esc(p.t) + '</small>' : '') + '</span></span>';
                }).join('');
            };
            var r = t.roster;
            document.getElementById('team-roster').innerHTML = '<span class="ro-list">' + rows(r.starters) +
                (r.bench.length ? '<span class="ro-sep">Bench</span>' + rows(r.bench, true) : '') +
                (r.ir.length ? '<span class="ro-sep">Injured Reserve</span>' + rows(r.ir, true) : '') + '</span>';

            // Basic info + finishes
            var names = [];
            D.seasons.forEach(function (s) { var x = rowFor(s, t.id); if (x && x.team !== t.name && names.indexOf(x.team) < 0) { names.push(x.team); } });
            var row = function (label, val) { return '<dt>' + label + '</dt><dd>' + (val || '<span class="ti-none">None</span>') + '</dd>'; };
            var finishes = D.seasons.filter(function (s) { return s.status === 'complete'; }).map(function (s) {
                var x = rowFor(s, t.id);
                var medal = x ? ({ 1: ' is-gold', 2: ' is-silver', 3: ' is-bronze' }[x.place] || (x.place === s.teams ? ' is-last' : '')) : '';
                return x ? '<li class="ti-finish' + medal + '"><span class="ti-year">' + s.year + '/' + String(s.year + 1).slice(2) +
                    '</span><span class="ti-place">' + ord(x.place) + '</span></li>' : '';
            }).join('');
            document.getElementById('team-info').innerHTML = '<dl class="ti-grid">' +
                row('Manager', esc(t.manager)) +
                row('Co-Manager', t.coManagers.map(esc).join(', ')) +
                row('Former Team Names', names.length ? '<ul class="ti-list">' + names.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
                '</dl>' + (finishes ? '<h3 class="ti-sub">Season Finishes</h3><ol class="ti-finishes">' + finishes + '</ol>' : '');

            // Season by season
            document.getElementById('team-seasons').innerHTML = '<table class="standings"><tr><th>Season</th><th>Team Name</th><th>Record</th>' +
                '<th><abbr title="League position">Pos</abbr></th><th><abbr title="Final place">Finish</abbr></th>' +
                '<th><span class="th-full">Points For</span><abbr class="th-short" title="Points For">PF</abbr></th>' +
                '<th><span class="th-full">Points Against</span><abbr class="th-short" title="Points Against">PA</abbr></th></tr>' +
                D.seasons.map(function (s) {
                    var x = rowFor(s, t.id);
                    if (!x) { return ''; }
                    return '<tr><td>' + s.year + '/' + String(s.year + 1).slice(2) + '</td><td>' + esc(x.team) + '</td><td>' + rec(x.w, x.l, x.t) +
                        '</td><td>' + x.seed + ' of ' + s.teams + '</td><td>' + (x.place ? ord(x.place) : 'In progress') + '</td><td>' + fmt(x.pf) +
                        '</td><td>' + fmt(x.pa) + '</td></tr>';
                }).join('') + '</table>';
        }
    };
    window.RPL = R;
})();
