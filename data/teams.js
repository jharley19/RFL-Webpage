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
        cat('season', 'Season Honors', '&#129351;', /First Place|Highest Scoring|Most Points|Comeback/i),
        cat('bowls', 'Bowl Games', '&#127944;', /Bowl/i),
        cat('shame', 'Hall of Shame', '&#129313;', /Last Place|Worst Draft|Draft Bust/i),
        cat('draft', 'Draft &amp; Moves', '&#128203;', /Draft|Pickup|Trade/i),
        cat('games', 'Big Games', '&#128293;', /Performance/i),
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
        renderTrophyCase: function (el, id) {
            var t = RFL.team(id);
            if (!el || !t) { return; }
            var byName = {};
            (t.awards || []).forEach(function (a) {
                var m = /^(\d{4})\s+(.+)$/.exec(String(a).trim());
                if (!m) { return; }
                var name = m[2] === 'First Place Regular Season' ? 'Regular Season First Place' : m[2];
                (byName[name] = byName[name] || []).push(+m[1]);
            });
            var groups = TROPHY_CATS.map(function (c) { return { cat: c, items: [] }; });
            Object.keys(byName).forEach(function (name) {
                var g = groups.filter(function (g) { return g.cat.test(name); })[0] || groups[groups.length - 1];
                g.items.push({ name: name, years: byName[name].sort(function (a, b) { return b - a; }) });
            });
            var tile = function (cls, icon, name, years) {
                return '<li class="tc-tile ' + cls + '">' +
                    '<span class="tc-icon" aria-hidden="true">' + icon + '</span>' +
                    '<span class="tc-name">' + name + '</span>' +
                    (years.length > 1 ? '<span class="tc-count" aria-label="' + years.length + ' times">&times;' + years.length + '</span>' : '') +
                    '<span class="tc-years">' + years.join(' &middot; ') + '</span></li>';
            };
            var titles = (t.championships || []).slice().sort(function (a, b) { return b - a; });
            var total = Object.keys(byName).reduce(function (n, k) { return n + byName[k].length; }, 0);
            var html = '<p class="tc-summary">' +
                (titles.length ? '<strong>' + titles.length + '</strong> championship' + (titles.length > 1 ? 's' : '') + ' &middot; ' : '') +
                '<strong>' + total + '</strong> award' + (total === 1 ? '' : 's') + '</p>';
            if (titles.length) {
                html += '<ul class="tc-grid tc-champ-row">' + tile('tc-champ', '&#127942;', 'League Champion', titles) + '</ul>';
            }
            groups.sort(function (a, b) { return TROPHY_ORDER.indexOf(a.cat.key) - TROPHY_ORDER.indexOf(b.cat.key); });
            groups.forEach(function (g) {
                if (!g.items.length) { return; }
                g.items.sort(function (a, b) { return b.years.length - a.years.length || b.years[0] - a.years[0]; });
                html += '<section class="tc-group tc-' + g.cat.key + '"><h3>' + g.cat.label + '</h3><ul class="tc-grid">' +
                    g.items.map(function (i) { return tile('', g.cat.icon, i.name, i.years); }).join('') + '</ul></section>';
            });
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
