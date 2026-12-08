// RFL videos page: every league, draft and team video from data/videos.json in one grid,
// newest first, with filter chips and a search box. Videos play in a pop-up player.
// ?team=<team id> or ?c=league|draft opens the page filtered.
(function () {
    var root = document.currentScript.src.replace(/components\/videos\.js(\?.*)?$/, '');

    // team id -> logo file in teamPages/teamLogos, and whether it's an emblem (transparent background)
    var LOGOS = {
        dictator: ['dictatorLogo.png'], redArmy: ['redArmyLogo.png', 1], bigOunce: ['bigOunceLogo.png'],
        grudensPlan: ['grudensPlanLogo.png'], marijuanas: ['marijuanasLogoTrim.png', 1],
        hurtsHelicopter: ['hurtsHelicopterLogo.png'], goofyGod: ['goofyGodLogo.png'],
        mulletMan: ['mulletManLogo.png', 1], sleepyNick: ['sleepyNickLogo.png'], wackAttacks: ['wackAttacksLogo.jpg']
    };
    var CATS = { league: 'RFL League', draft: 'RFL Draft' };
    var STATUS = { age: 'Age-restricted', 'private': 'Private', unavailable: 'Unavailable' };

    var videos = [], names = {}, els = {};
    var state = { filter: 'all', q: '' };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function channel(v) { return v.category === 'team' ? (names[v.team] || 'Former Team') : CATS[v.category] || 'RFL'; }
    function key(v) { return v.category === 'team' ? 'team:' + v.team : v.category; }
    function avatar(v) {
        var l = v.category === 'team' && LOGOS[v.team];
        if (l) { return '<img class="vd-avatar' + (l[1] ? ' is-emblem' : '') + '" src="' + root + 'teamPages/teamLogos/' + l[0] + '" alt="" loading="lazy">'; }
        if (v.category === 'team') {
            var n = (names[v.team] || '?').replace(/^The\s+/, '');
            return '<span class="vd-avatar is-initials" aria-hidden="true">' + esc(n.slice(0, 2)) + '</span>';
        }
        return '<img class="vd-avatar is-emblem" src="' + root + 'RFL%20LOGO.png" alt="" loading="lazy">';
    }
    function duration(s) {
        if (!s) { return ''; }
        var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = String(s % 60).padStart(2, '0');
        return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec;
    }
    function ago(iso) {
        if (!iso) { return 'Date unknown'; }
        var days = (Date.now() - new Date(iso + 'T12:00:00')) / 864e5;
        var unit = days >= 365 ? ['year', 365] : days >= 30 ? ['month', 30] : days >= 7 ? ['week', 7] : ['day', 1];
        var n = Math.max(1, Math.floor(days / unit[1]));
        return n + ' ' + unit[0] + (n > 1 ? 's' : '') + ' ago';
    }
    function longDate(iso) {
        return iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
    }
    function watchUrl(v) { return 'https://www.youtube.com/watch?v=' + v.id; }

    function card(v) {
        var off = v.status === 'private' || v.status === 'unavailable';
        var popup = v.status === 'ok';
        var attrs = popup ? ' data-play="' + v.id + '"' : ' target="_blank" rel="noopener"';
        return '<li class="vd-card' + (off ? ' is-off' : '') + '">' +
            '<a class="vd-thumb" href="' + watchUrl(v) + '"' + attrs + ' aria-label="' + esc(v.title) + '">' +
                '<img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="" loading="lazy">' +
                (STATUS[v.status] ? '<span class="vd-flag">' + STATUS[v.status] + '</span>' : '') +
                (v.seconds ? '<span class="vd-time">' + duration(v.seconds) + '</span>' : '') +
                (popup ? '<span class="vd-play" aria-hidden="true"></span>' : '') +
            '</a>' +
            '<div class="vd-info">' + avatar(v) +
                '<div class="vd-text">' +
                    '<a class="vd-title" href="' + watchUrl(v) + '"' + attrs + '>' + esc(v.title) + '</a>' +
                    '<span class="vd-channel">' + esc(channel(v)) + '</span>' +
                    '<span class="vd-date" title="' + longDate(v.date) + '">' + ago(v.date) + (v.date ? ' &middot; ' + longDate(v.date) : '') + '</span>' +
                '</div>' +
            '</div></li>';
    }

    function chips() {
        var count = {};
        videos.forEach(function (v) { count[key(v)] = (count[key(v)] || 0) + 1; });
        var list = [['all', 'All', videos.length]];
        ['league', 'draft'].forEach(function (c) { if (count[c]) { list.push([c, c === 'league' ? 'League' : 'Draft', count[c]]); } });
        Object.keys(count).filter(function (k) { return k.indexOf('team:') === 0; })
            .sort(function (a, b) { return count[b] - count[a] || channel({ category: 'team', team: a.slice(5) }).localeCompare(channel({ category: 'team', team: b.slice(5) })); })
            .forEach(function (k) { list.push([k, channel({ category: 'team', team: k.slice(5) }), count[k]]); });
        els.chips.innerHTML = list.map(function (c) {
            var on = c[0] === state.filter;
            return '<button type="button" class="vd-chip' + (on ? ' is-on' : '') + '" data-filter="' + esc(c[0]) + '" aria-pressed="' + on + '">' +
                esc(c[1]) + '<span>' + c[2] + '</span></button>';
        }).join('');
    }

    function render() {
        var q = state.q.toLowerCase();
        var shown = videos.filter(function (v) {
            return (state.filter === 'all' || key(v) === state.filter) &&
                (!q || (v.title + ' ' + channel(v)).toLowerCase().indexOf(q) > -1);
        });
        els.count.textContent = shown.length + ' video' + (shown.length === 1 ? '' : 's');
        els.grid.innerHTML = shown.length ? shown.map(card).join('') : '<li class="vd-empty">No videos match.</li>';
        chips();
    }

    function setUrl() {
        var p = new URLSearchParams();
        if (state.filter.indexOf('team:') === 0) { p.set('team', state.filter.slice(5)); }
        else if (state.filter !== 'all') { p.set('c', state.filter); }
        history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
    }

    function play(id) {
        var v = videos.filter(function (x) { return x.id === id; })[0];
        if (!v) { return; }
        els.frame.src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0';
        els.title.textContent = v.title;
        els.meta.innerHTML = esc(channel(v)) + (v.date ? ' &middot; ' + longDate(v.date) : '');
        els.open.href = watchUrl(v);
        els.dialog.showModal();
    }

    window.RFLVideos = {
        init: function (o) {
            els = o;
            var p = new URLSearchParams(location.search);
            if (p.get('team')) { state.filter = 'team:' + p.get('team'); }
            else if (CATS[p.get('c')]) { state.filter = p.get('c'); }

            els.chips.addEventListener('click', function (e) {
                var b = e.target.closest('[data-filter]');
                if (!b) { return; }
                state.filter = b.getAttribute('data-filter');
                setUrl(); render();
            });
            els.search.addEventListener('input', function () { state.q = els.search.value.trim(); render(); });
            els.grid.addEventListener('click', function (e) {
                var a = e.target.closest('[data-play]');
                if (!a || e.metaKey || e.ctrlKey || e.shiftKey) { return; }
                e.preventDefault();
                play(a.getAttribute('data-play'));
            });
            // Stop playback when the player closes
            els.dialog.addEventListener('close', function () { els.frame.src = 'about:blank'; });
            els.dialog.addEventListener('click', function (e) { if (e.target === els.dialog) { els.dialog.close(); } });

            return Promise.all([
                fetch(root + 'data/videos.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
                fetch(root + 'data/teams.json').then(function (r) { return r.json(); })
            ]).then(function (d) {
                d[1].teams.forEach(function (t) { names[t.id] = t.name; });
                videos = d[0].videos.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
                // A team with no videos yet: say so, and show every video
                if (!videos.some(function (v) { return key(v) === state.filter; })) {
                    if (state.filter.indexOf('team:') === 0 && names[state.filter.slice(5)]) {
                        els.grid.insertAdjacentHTML('beforebegin', '<p class="vd-note">No ' + esc(names[state.filter.slice(5)]) + ' videos yet, so here are all of them.</p>');
                    }
                    state.filter = 'all';
                    setUrl();
                }
                render();
            }).catch(function (e) {
                console.error('Could not load the videos', e);
                els.grid.innerHTML = '<li class="vd-empty">Could not load the videos.</li>';
            });
        }
    };
})();
