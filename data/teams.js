// Central team data for the RFL site. Edit data/teams.json, not the pages.
// Usage: <script src="../data/teams.js"></script>, then RFL.ready.then(...)
(function () {
    var base = document.currentScript.src.replace(/teams\.js(\?.*)?$/, '');

    function pct(t) {
        var g = t.wins + t.losses;
        return g ? Math.round((t.wins / g) * 100) + '%' : 'N/A';
    }

    // Trophy case categories, matched in order; the last one catches anything else
    function cat(key, label, icon, re) {
        return { key: key, label: label, icon: icon, test: function (n) { return re.test(n); } };
    }
    var TROPHY_CATS = [
        cat('games', 'Big Games', '&#128293;', /Performance|Week High/i),
        cat('season', 'Season Honors', '&#129351;', /First Place|Highest Scoring|Most Points|Comeback|Runner-Up|Third Place/i),
        cat('bowls', 'Bowl Games', '&#127944;', /Bowl/i),
        cat('shame', 'Hall of Shame', '&#129313;', /Last Place|Worst Draft|Draft Bust|Fewest Points|Week Low/i),
        cat('draft', 'Draft &amp; Moves', '&#128203;', /Draft|Pickup|Trade/i),
        cat('media', 'Media', '&#127916;', /Video/i),
        cat('other', 'Other', '&#11088;', /./)
    ];
    var TROPHY_ORDER = ['season', 'draft', 'games', 'bowls', 'media', 'shame', 'other'];

    var RFL = window.RFL = {
        teams: [],
        team: function (id) {
            return RFL.teams.filter(function (t) { return t.id === id; })[0];
        },
        winPct: pct,
        // Teams sorted by a numeric field, highest first, nulls dropped. Ties share a rank ("T-8.").
        top: function (field, n) {
            var list = RFL.teams.filter(function (t) { return t[field] != null; })
                .sort(function (a, b) { return b[field] - a[field]; }).slice(0, n || 10);
            return list.map(function (t) {
                var same = list.filter(function (o) { return o[field] === t[field]; }).length > 1;
                var rank = list.filter(function (o) { return o[field] > t[field]; }).length + 1;
                return { rank: (same ? 'T-' : '') + rank, team: t, value: t[field] };
            });
        },
        renderTeamInfo: function (el, id) {
            var t = RFL.team(id);
            if (!t) { return; }
            // Record, titles and playoff % live in the header chips; this is the rest
            var row = function (label, val) {
                return '<dt>' + label + '</dt><dd>' + (val || '<span class="ti-none">None</span>') + '</dd>';
            };
            // "Name (2013), Other (2014-2015)" -> one item per line
            var items = function (s) {
                if (!s) { return ''; }
                var parts = String(s).split(/,\s*(?![^(]*\))/);
                return parts.length > 1 ? '<ul class="ti-list">' + parts.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' : s;
            };
            var medal = { '1st': ' is-gold', '2nd': ' is-silver', '3rd': ' is-bronze', '10th': ' is-last' };
            var finishes = (t.finishes || []).map(function (f) {
                return '<li class="ti-finish' + (medal[f.place] || '') + '"><span class="ti-year">' + f.year +
                    '</span><span class="ti-place">' + f.place + '</span></li>';
            }).join('');
            el.innerHTML =
                '<dl class="ti-grid">' +
                row('Owner', t.owner) +
                row('Co-Manager', t.coManager) +
                row('Year Joined', t.yearJoined) +
                row('Former Co-Managers', items(t.formerCoManagers)) +
                row('Former Team Names', items(t.formerNames)) +
                '</dl>' +
                (finishes ? '<h3 class="ti-sub">Season Finishes</h3><ol class="ti-finishes">' + finishes + '</ol>' : '');
        },
        // Stat chips under the team name in the team page header
        renderTeamHeader: function (el, id) {
            var t = RFL.team(id);
            if (!el || !t) { return; }
            var chip = function (label, val, cls) {
                return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + label + '</span>' + val + '</li>';
            };
            var titles = t.championships || [];
            el.innerHTML =
                chip('Est.', t.yearJoined) +
                chip('Owner', t.owner) +
                chip('Record', t.wins + '&ndash;' + t.losses + ' (' + pct(t) + ')') +
                chip('Titles', titles.length ? '&#127942; ' + titles.join(', ') : '0', titles.length ? 'is-champ' : '') +
                chip('Playoffs', t.playoffPct);
        },
        // Trophy case: awards grouped by category, one tile per award with its years
        // Awards as {name: [years]} from "2024 Best Draft" strings. dynasty: true keeps only the
        // "(Dynasty)" awards (without the tag), false drops them, undefined keeps both.
        awards: function (id, dynasty) {
            var t = RFL.team(id), byName = {};
            ((t && t.awards) || []).forEach(function (a) {
                var m = /^(\d{4})\s+(.+)$/.exec(String(a).trim());
                if (!m) { return; }
                var isDy = /\s*\(Dynasty\)$/.test(m[2]);
                if (dynasty === true && !isDy) { return; }
                var name = m[2] === 'First Place Regular Season' ? 'Regular Season First Place' : m[2];
                if (dynasty === true) { name = name.replace(/\s*\(Dynasty\)$/, ''); }
                (byName[name] = byName[name] || []).push(+m[1]);
            });
            return byName;
        },
        renderTrophyCase: function (el, id) {
            var t = RFL.team(id);
            if (!el || !t) { return; }
            RFL.renderTrophies(el, t.championships || [], RFL.awards(id));
        },
        // Season awards for one team from finished seasons, for the Dynasty, RPL and RHL pages.
        // seasons: [{label, rows, weeks}] where rows are standings ({place, seed, pf, mine}) and weeks,
        // optional, are regular-season team scores ({pts, mine}). Ties share an award.
        // Returns {titles: [labels], awards: {name: [labels]}}.
        seasonAwards: function (seasons) {
            var by = {}, titles = [];
            var add = function (name, y) { (by[name] = by[name] || []).push(y); };
            var tops = function (list, val, dir) {
                var v = list.reduce(function (m, x) { return dir > 0 ? Math.max(m, val(x)) : Math.min(m, val(x)); }, dir > 0 ? -Infinity : Infinity);
                return list.filter(function (x) { return val(x) === v; }).some(function (x) { return x.mine; });
            };
            var pf = function (r) { return r.pf; }, pts = function (g) { return g.pts; };
            seasons.forEach(function (s) {
                var y = s.label, rows = s.rows, me = rows.filter(function (r) { return r.mine; })[0];
                if (!me) { return; }
                if (me.place === 1) { titles.push(y); }
                if (me.place === 2) { add('Runner-Up', y); }
                if (me.place === 3) { add('Third Place', y); }
                if (me.place === rows.length) { add('Last Place', y); }
                if (me.seed === 1) { add('Regular Season First Place', y); }
                if (tops(rows, pf, 1)) { add('Highest Scoring Team', y); }
                if (tops(rows, pf, -1)) { add('Fewest Points For', y); }
                if (s.weeks && s.weeks.length) {
                    if (tops(s.weeks, pts, 1)) { add('Week High Score', y); }
                    if (tops(s.weeks, pts, -1)) { add('Week Low Score', y); }
                }
            });
            return { titles: titles, awards: by };
        },
        // Draws a trophy case: championship banners, then one card per award category
        renderTrophies: function (el, championships, byName) {
            if (!el) { return; }
            var groups = TROPHY_CATS.map(function (c) { return { cat: c, items: [] }; });
            Object.keys(byName).forEach(function (name) {
                var g = groups.filter(function (g) { return g.cat.test(name); })[0] || groups[groups.length - 1];
                g.items.push({ name: name, years: byName[name].slice().sort(function (a, b) { return String(b).localeCompare(String(a)); }) });
            });
            var titles = championships.slice().sort(function (a, b) { return String(b).localeCompare(String(a)); });
            var total = Object.keys(byName).reduce(function (n, k) { return n + byName[k].length; }, 0);
            var html = '<p class="tc-summary">' +
                (titles.length ? '<strong>' + titles.length + '</strong> championship' + (titles.length > 1 ? 's' : '') + ' &middot; ' : '') +
                '<strong>' + total + '</strong> award' + (total === 1 ? '' : 's') + '</p>';
            // Championships hang as banners, one per title
            if (titles.length) {
                html += '<ul class="tc-banners" aria-label="Championships">' + titles.map(function (y) {
                    return '<li class="tc-banner"><span class="tc-banner-icon" aria-hidden="true">&#127942;</span>' +
                        '<span class="tc-banner-year">' + y + '</span><span class="tc-banner-label">League Champion</span></li>';
                }).join('') + '</ul>';
            }
            // Every other award: one card per category, one line per award with its years as pills
            groups.sort(function (a, b) { return TROPHY_ORDER.indexOf(a.cat.key) - TROPHY_ORDER.indexOf(b.cat.key); });
            var cards = groups.filter(function (g) { return g.items.length; }).map(function (g) {
                g.items.sort(function (a, b) { return b.years.length - a.years.length || String(b.years[0]).localeCompare(String(a.years[0])); });
                var n = g.items.reduce(function (k, i) { return k + i.years.length; }, 0);
                return '<section class="tc-card tc-' + g.cat.key + '"><h3><span class="tc-card-icon" aria-hidden="true">' + g.cat.icon + '</span>' +
                    g.cat.label + '<span class="tc-card-count">' + n + '</span></h3><ul class="tc-list">' +
                    g.items.map(function (i) {
                        return '<li><span class="tc-award">' + i.name + '</span><span class="tc-years">' +
                            i.years.map(function (y) { return '<span class="tc-year">' + y + '</span>'; }).join('') + '</span></li>';
                    }).join('') + '</ul></section>';
            }).join('');
            if (cards) { html += '<div class="tc-cards">' + cards + '</div>'; }
            if (!titles.length && !total) { html = '<p class="tc-empty">No hardware yet.</p>'; }
            el.innerHTML = html;
        },
        renderRoster: function (el, id) {
            var t = RFL.team(id);
            if (!t) { return; }
            // One row per slot with a colored position tile; a rule splits starters from bench
            var benched = false;
            el.innerHTML = '<span class="ro-list">' + t.roster.map(function (r) {
                var bench = r.pos === 'BN' || r.pos === 'RES';
                var sep = bench && !benched ? '<span class="ro-sep">Bench</span>' : '';
                benched = benched || bench;
                return sep + '<span class="ro-row"><span class="ro-pos ro-' + r.pos + '">' + r.pos +
                    '</span><span class="ro-player">' + r.player + '</span></span>';
            }).join('') + '</span>';
        }
    };

    RFL.ready = fetch(base + 'teams.json')
        .then(function (r) { return r.json(); })
        .then(function (d) { RFL.teams = d.teams; return RFL; })
        .catch(function (e) { console.error('Could not load teams.json', e); return RFL; });
})();
