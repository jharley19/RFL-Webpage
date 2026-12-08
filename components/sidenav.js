// Pop-out side navigation for the RFL site.
// Usage: <script src="<path-to-root>/components/sidenav.js"></script>
(function () {
    var script = document.currentScript;
    var root = script.src.replace(/components\/sidenav\.js(\?.*)?$/, '');
    // League pages show their league's logo in place of the RFL one
    var leagueHome = (function () {
        var m = location.pathname.match(/\/(rpl|dynasty|rhl)\//);
        return root + (m ? m[1] + '/' : '') + 'index.html';
    })();
    var leagueLogo = (function () {
        var m = location.pathname.match(/\/(rpl|dynasty|rhl)\//);
        var files = { rpl: 'rpl/rpl-logo.png', dynasty: 'dynasty/dynasty-logo.png', rhl: 'rhl/rhl-logo.png' };
        return m ? root + files[m[1]] : root + 'RFL%20LOGO.png';
    })();

    var TEAMS = [
        ['dictator', 'The Dictator', 'png'],
        ['redArmy', 'The Red Army', 'png'],
        ['bigOunce', 'Big Ounce', 'png'],
        ['grudensPlan', "Gruden's Plan", 'png'],
        ['marijuanas', 'Maryland Marijuanas', 'jpg'],
        ['hurtsHelicopter', 'The Hurts Helicopter', 'png'],
        ['goofyGod', 'Goofy God', 'png'],
        ['mulletMan', 'Mullet Man', 'png'],
        ['sleepyNick', 'Sleepy Nick', 'png'],
        ['wackAttacks', 'Wack Attacks', 'jpg']
    ];

    // RPL: [team page id (rpl/team.html?t=...), name, Sleeper avatar]
    var RPL_TEAMS = [
        ['carrick-s-red-army', 'Carrick\u2019s Red Army', 'https://sleepercdn.com/avatars/thumbs/3ff34004f13a823510bc520d4f0c1c99'],
        ['chrisgotbraschler', 'chrisgotbraschler', 'https://sleepercdn.com/avatars/thumbs/22d9c845790063949d7ce41a24224ce8'],
        ['crystal-chelsicles', 'Crystal Chelsicles', 'https://sleepercdn.com/uploads/7f39b31237d3cfea70bb919c9f56f19c.jpg'],
        ['ethanswetdream', 'EthansWetDream', 'https://sleepercdn.com/avatars/thumbs/6d52c31e8e7fa2f07ce782ab7bba54fa'],
        ['fuck-the-packers', 'Fuck the Packers', 'https://sleepercdn.com/avatars/thumbs/f9bc6e678496fc0d92a357b034016c6c'],
        ['gopro-fc', 'Gopro FC', 'https://sleepercdn.com/uploads/bca1fba0d04af7562b2737569b945ce9.jpg'],
        ['jeydens', 'Jeydens', 'https://sleepercdn.com/avatars/thumbs/e2a88bcb5bcc393b000434357a42698c'],
        ['joesheisty711', 'JoeSheisty711', 'https://sleepercdn.com/avatars/thumbs/4f4090e5e9c3941414db40a871e3e909'],
        ['melissa-s-plan', 'Melissa\u2019s Plan', 'https://sleepercdn.com/uploads/b80b0229ed3a13aa0e19c4cf7e806f6f.jpg'],
        ['nolyn-gets-pegged', 'Nolyn Gets Pegged', 'https://sleepercdn.com/avatars/thumbs/7f040eabdb64ce849ed8920fa9dad6fe']
    ];

    // RHL: [team page id (rhl/team.html?t=...), name, ESPN logo]
    var RHL_TEAMS = [
        ['baltimore-killers', 'Baltimore Killers', 'https://g.espncdn.com/lm-static/logo-packs/core/StarsAndFlames/stars_flames-10.svg'],
        ['bettman-returns', 'Bettman Returns', 'https://awfulannouncing.com/wp-content/uploads/sites/94/2016/03/Gary-Bettman-smile.jpg'],
        ['blacksburg-chokers', 'Blacksburg Chokers', 'https://g.espncdn.com/lm-static/logo-packs/core/StarWarsTheRiseOfSkywalker/rise-skywalker-zorri.svg'],
        ['kannabis-komets-klub', 'Kannabis Komets Klub', ''],
        ['laplata-pot-leafs', 'LaPlata Pot Leafs', 'https://g.espncdn.com/lm-static/logo-packs/fhl/AtTheArena-RobbHarskamp/Hockey_At_The_Arena-10.svg'],
        ['pld-biggest-fan', 'PLD biggest fan', 'https://g.espncdn.com/lm-static/fhl/images/default_logos/12.svg'],
        ['the-lucky-doggs', 'The Lucky Doggs', 'https://i.pinimg.com/600x315/bd/d4/0c/bdd40c190ad2e650a5f54c7548fb1fb2.jpg'],
        ['zj-golden-knights', 'ZJ Golden Knights', 'rhl/teamLogos/zj-golden-knights.png']
    ];

    // RFL Dynasty: [team page id (dynasty/team.html?t=...), name, Sleeper avatar]
    var DYNASTY_TEAMS = [
        ['alabama-outlaws', 'Alabama Outlaws', 'https://sleepercdn.com/uploads/a81b5cf6dab5b0cb02de01bea778f4af.jpg'],
        ['albuquerque-blue-skies', 'Albuquerque Blue Skies', 'https://sleepercdn.com/uploads/6de3e634ef36eb2c570fa8d6845e2969.jpg'],
        ['anchorage-avalanche', 'Anchorage Avalanche', 'https://sleepercdn.com/uploads/ba9b1f1e0e504bd509dcace57a727980'],
        ['blacksburg-chokers', 'Blacksburg Chokers', 'https://sleepercdn.com/uploads/33a6d957f1dfdf50151b302b5ddc28f5'],
        ['honolulu-hippies', 'Honolulu Hippies', 'https://sleepercdn.com/uploads/4c85c2f3176b8d29f3ecd391fcfbbe92.jpg'],
        ['indianapolis-longhorns', 'Indianapolis Longhorns', 'https://sleepercdn.com/uploads/23c3942b6bc705110299ac848984b3d0.jpg'],
        ['knoxville-nickies', 'Knoxville Nickies', 'https://sleepercdn.com/uploads/5b847630dec7d0a1ba00d2824acf8854.jpg'],
        ['los-angeles-crips', 'Los Angeles Crips', 'https://sleepercdn.com/uploads/44cf6fc2560c96538f7cdbc2d35f0d8b.jpg'],
        ['satans-kingdom-demogorgon', 'Satans Kingdom Demogorgon', 'https://sleepercdn.com/uploads/ab7de2656a46dc3d7a57f8983fc7f664.jpg'],
        ['tallahassee-thunder', 'Tallahassee Thunder', 'https://sleepercdn.com/uploads/8c09dddb8740f11c712b06ff598e56f8.jpg']
    ];

    var here = decodeURIComponent(location.pathname).replace(/\/$/, '/index.html');

    function isCurrent(path) {
        return here.slice(-path.length) === path;
    }

    function link(path, label, icon) {
        var cls = isCurrent(path) ? ' class="current" aria-current="page"' : '';
        return '<a href="' + root + encodeURI(path) + '"' + cls + '>' + (icon || '') + label + '</a>';
    }

    function ext(href, label) {
        return '<a href="' + href + '" target="_blank" rel="noopener">' + label + '</a>';
    }

    function group(id, label, body, open) {
        return '<div class="rfl-group' + (open ? ' open' : '') + '">' +
            '<button type="button" class="rfl-group-btn" aria-expanded="' + !!open + '" aria-controls="rfl-g-' + id + '">' +
            label + '<span class="rfl-caret" aria-hidden="true"></span></button>' +
            '<div class="rfl-group-body" id="rfl-g-' + id + '">' + body + '</div></div>';
    }

    var teamLinks = TEAMS.map(function (t) {
        var logo = '<img src="' + root + 'teamPages/teamLogos/' + t[0] + 'Logo.' + t[2] + '" alt="" />';
        return link('teamPages/' + t[0] + '.html', t[1], logo);
    }).join('');
    var onTeamPage = TEAMS.some(function (t) { return isCurrent('teamPages/' + t[0] + '.html'); });

    var dynastyTeam = isCurrent('dynasty/team.html') ? new URLSearchParams(location.search).get('t') : null;
    var dynastyTeamLinks = DYNASTY_TEAMS.map(function (t) {
        var cur = t[0] === dynastyTeam ? ' class="current" aria-current="page"' : '';
        var logo = t[2] ? '<img src="' + t[2] + '" alt="" />' : '';
        return '<a href="' + root + 'dynasty/team.html?t=' + t[0] + '"' + cur + '>' + logo + t[1] + '</a>';
    }).join('');
    var rplTeam = isCurrent('rpl/team.html') ? new URLSearchParams(location.search).get('t') : null;
    var rplTeamLinks = RPL_TEAMS.map(function (t) {
        var cur = t[0] === rplTeam ? ' class="current" aria-current="page"' : '';
        var logo = t[2] ? '<img src="' + t[2] + '" alt="" />' : '';
        return '<a href="' + root + 'rpl/team.html?t=' + t[0] + '"' + cur + '>' + logo + t[1] + '</a>';
    }).join('');

    var rhlTeam = isCurrent('rhl/team.html') ? new URLSearchParams(location.search).get('t') : null;
    var rhlTeamLinks = RHL_TEAMS.map(function (t) {
        var cur = t[0] === rhlTeam ? ' class="current" aria-current="page"' : '';
        var src = /^https?:/.test(t[2]) ? t[2] : root + t[2];
        var logo = t[2] ? '<img src="' + src + '" alt="" />' : '';
        return '<a href="' + root + 'rhl/team.html?t=' + t[0] + '"' + cur + '>' + logo + t[1] + '</a>';
    }).join('');

    // Videos: on a team page the link opens the videos page filtered to that team
    var teamHere = TEAMS.filter(function (t) { return isCurrent('teamPages/' + t[0] + '.html'); })[0];
    var videosLink = (function () {
        var cur = isCurrent('videos.html') ? ' class="current" aria-current="page"' : '';
        var q = teamHere ? '?team=' + teamHere[0] : '';
        return '<a href="' + root + 'videos.html' + q + '"' + cur + '>' + (teamHere ? 'Team Videos' : 'Videos') + '</a>';
    })();

    // A page that isn't built yet: shown greyed out so the league's layout is visible
    function soon(label) {
        return '<span class="rfl-soon" aria-disabled="true">' + label + '<em>Soon</em></span>';
    }

    // [label, path]: a path links the page, no path shows it as coming soon
    function pages(list) {
        return list.map(function (p) { return p[1] ? link(p[1], p[0]) : soon(p[0]); }).join('');
    }

    // A league section opens on its own when you're on one of its pages
    function league(id, name, tag, body) {
        var label = '<span class="rfl-league-name">' + name + (tag ? '<small>' + tag + '</small>' : '') + '</span>';
        return '<div class="rfl-league">' + group(id, label, body, body.indexOf('aria-current') > -1) + '</div>';
    }

    var rfl =
        link('index.html', 'Home') +
        ext('https://sleeper.com/leagues/1318775731773272064', 'League Home &#8599;') +
        link('standings1.html', 'Standings') +
        link('records/records.html', 'Records') +
        link('draftHistory/draft.html', 'Drafts') +
        link('Past Teams.html', 'Former Teams') +
        link('mockDraft/mockDraft.html', 'Mock Draft') +
        group('teams', 'Teams', teamLinks, onTeamPage) +
        ext('https://docs.google.com/document/d/1Ordo6iEAwmNMPma8bL7XhKjpG39hDVXmTds-g_Evo_Y/edit?usp=sharing', 'Constitution &#8599;') +
        videosLink;

    // Other leagues: fill in a path as each page is built (e.g. 'dynasty/standings.html')
    var dynasty =
        ext('https://sleeper.com/leagues/1318775685891788800', 'League Home &#8599;') +
        pages([['Home', 'dynasty/index.html'], ['Standings', 'dynasty/standings.html'], ['Records', 'dynasty/records.html'], ['Trade History', 'dynasty/trades.html']]) +
        group('dynasty-teams', 'Teams', dynastyTeamLinks, !!dynastyTeam) +
        ext('https://docs.google.com/document/d/1XL_mZfZFp3BuuPxZKAaj86ta0NUO0yCTxiirq7NWBGw/edit?usp=sharing', 'Constitution &#8599;');
    var rpl =
        ext('https://sleeper.com/leagues/1386525040949886976', 'League Home &#8599;') +
        pages([['Home', 'rpl/index.html'], ['Standings', 'rpl/standings.html'], ['Records', 'rpl/records.html']]) +
        group('rpl-teams', 'Teams', rplTeamLinks, !!rplTeam);
    var rhl =
        ext('https://fantasy.espn.com/hockey/league?leagueId=1898994259', 'League Home &#8599;') +
        pages([['Home', 'rhl/index.html'], ['Standings', 'rhl/standings.html'], ['Records', 'rhl/records.html']]) +
        group('rhl-teams', 'Teams', rhlTeamLinks, !!rhlTeam);
    var rcfl =
        ext('https://college.fantasysports.yahoo.com/cfb/53820', 'League Home &#8599;') +
        pages([['Teams'], ['Standings'], ['Records']]);

    var navHTML =
        '<button type="button" class="rfl-sidenav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="rfl-sidenav">' +
            '<span></span><span></span><span></span></button>' +
        '<div class="rfl-sidenav-backdrop" hidden></div>' +
        '<nav id="rfl-sidenav" class="rfl-sidenav" aria-label="Site" aria-hidden="true">' +
            '<div class="rfl-sidenav-head">' +
                '<a href="' + leagueHome + '"><img src="' + leagueLogo + '" alt="League home" /></a>' +
                '<button type="button" class="rfl-sidenav-close" aria-label="Close menu">&times;</button>' +
            '</div>' +
            '<div class="rfl-sidenav-links">' +
                '<p class="rfl-nav-label">Leagues</p>' +
                league('rfl', 'RFL', 'Redraft', rfl) +
                league('dynasty', 'RFL Dynasty', '', dynasty) +
                league('rpl', 'RPL', 'Premier League', rpl) +
                league('rhl', 'RHL', 'Hockey', rhl) +
                league('rcfl', 'RCFL', 'College Football', rcfl) +
            '</div>' +
        '</nav>';

    var css =
        '.rfl-sidenav-toggle{position:fixed;top:14px;left:14px;z-index:1001;width:46px;height:46px;border:2px solid var(--rfl-red,red);border-radius:8px;' +
            'background:color-mix(in srgb,var(--rfl-navy,#0f1d45) 92%,transparent);cursor:pointer;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;padding:0;' +
            'box-shadow:0 2px 10px rgba(0,0,0,.5);transition:background .2s,opacity .2s}' +
        '.rfl-sidenav-toggle span{display:block;width:22px;height:3px;background:#fff;border-radius:2px}' +
        '.rfl-sidenav-toggle:hover,.rfl-sidenav-toggle:focus-visible{background:var(--rfl-red,red)}' +
        '.rfl-sidenav-toggle:hover span{background:#000}' +
        'body.rfl-nav-open .rfl-sidenav-toggle{opacity:0;pointer-events:none}' +
        '.rfl-sidenav-backdrop{position:fixed;inset:0;z-index:1002;background:rgba(0,0,0,.55);opacity:0;transition:opacity .25s}' +
        'body.rfl-nav-open .rfl-sidenav-backdrop{opacity:1}' +
        '.rfl-sidenav{position:fixed;top:0;left:0;bottom:0;z-index:1003;width:290px;max-width:85vw;padding:0;margin:0;float:none;border-radius:0;background:var(--rfl-navy,#0f1d45);color:#fff;' +
            'border-right:3px solid var(--rfl-red,red);transform:translateX(-105%);transition:transform .28s ease;display:flex;flex-direction:column;' +
            'font-family:inherit;box-shadow:4px 0 24px rgba(0,0,0,.6);visibility:hidden}' +
        'body.rfl-nav-open .rfl-sidenav{transform:none;visibility:visible}' +
        '.rfl-sidenav-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.12)}' +
        '.rfl-sidenav-head img{height:52px;width:auto;display:block}' +
        '.rfl-sidenav-close{background:none;border:0;color:#fff;font-size:32px;line-height:1;cursor:pointer;padding:0 6px}' +
        '.rfl-sidenav button,.rfl-sidenav-toggle{font-weight:inherit;transition:none}' +
        '.rfl-group-btn,.rfl-sidenav-close{border-radius:0}' +
        '.rfl-sidenav-close:hover{color:var(--rfl-red,red);background:none}' +
        '.rfl-sidenav-links{overflow-y:auto;padding:8px 0 24px;flex:1}' +
        '.rfl-sidenav a{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;padding:11px 20px;font-size:16px;' +
            'border-left:4px solid transparent;float:none;text-align:left}' +
        '.rfl-sidenav a:hover,.rfl-sidenav a:focus-visible{background:var(--rfl-red,red);color:#000}' +
        '.rfl-sidenav a.current{border-left-color:var(--rfl-red,red);background:rgba(255,255,255,.1);font-weight:bold}' +
        '.rfl-sidenav a img{width:22px;height:22px;object-fit:contain;flex:none}' +
        '.rfl-group-btn{width:100%;display:flex;justify-content:space-between;align-items:center;background:none;border:0;color:#fff;' +
            'font:inherit;font-size:16px;padding:11px 20px;cursor:pointer;border-left:4px solid transparent;text-align:left}' +
        '.rfl-group-btn:hover,.rfl-group-btn:focus-visible{background:rgba(255,255,255,.08);color:#ff5252}' +
        '.rfl-caret{width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);' +
            'transition:transform .2s;margin-left:10px;flex:none}' +
        '.rfl-group.open>.rfl-group-btn .rfl-caret{transform:rotate(-135deg)}' +
        '.rfl-group-body{display:none;background:rgba(0,0,0,.22)}' +
        '.rfl-group.open>.rfl-group-body{display:block}' +
        '.rfl-group-body a{padding-left:32px;font-size:15px}' +
        // League sections: a bold header per league, its pages one level in, its sub-groups (Teams, Videos) two levels in
        '.rfl-nav-label{margin:6px 20px 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.5)}' +
        '.rfl-league{border-top:1px solid rgba(255,255,255,.1)}' +
        '.rfl-league:last-child{border-bottom:1px solid rgba(255,255,255,.1)}' +
        '.rfl-league>.rfl-group>.rfl-group-btn{font-weight:bold;font-size:17px;padding-top:13px;padding-bottom:13px}' +
        '.rfl-league>.rfl-group.open>.rfl-group-btn{border-left-color:var(--rfl-red,red)}' +
        '.rfl-league-name{display:flex;align-items:baseline;gap:8px}' +
        '.rfl-league-name small{font-size:12px;font-weight:normal;color:rgba(255,255,255,.55)}' +
        '.rfl-league .rfl-group-body .rfl-group-btn{padding-left:32px;font-size:15px}' +
        '.rfl-league .rfl-group-body .rfl-group-body{background:rgba(0,0,0,.2)}' +
        '.rfl-league .rfl-group-body .rfl-group-body a{padding-left:44px;font-size:14px}' +
        '.rfl-soon{display:flex;align-items:center;justify-content:space-between;padding:11px 20px 11px 32px;font-size:15px;' +
            'color:rgba(255,255,255,.42);border-left:4px solid transparent;cursor:default}' +
        '.rfl-soon em{font-style:normal;font-size:10px;letter-spacing:.08em;text-transform:uppercase;border:1px solid rgba(255,255,255,.25);' +
            'border-radius:999px;padding:2px 8px}' +
        'body.rfl-nav-open{overflow:hidden}' +
        '@media (prefers-reduced-motion:reduce){.rfl-sidenav,.rfl-sidenav-backdrop{transition:none}}';

    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.innerHTML = navHTML;
    var nodes = Array.prototype.slice.call(wrap.childNodes);
    nodes.forEach(function (n) { document.body.insertBefore(n, document.body.firstChild); });
    // insertBefore(firstChild) reverses order; that's fine since all three are fixed-position.

    var body = document.body;
    var toggle = body.querySelector('.rfl-sidenav-toggle');
    var nav = body.querySelector('#rfl-sidenav');
    var backdrop = body.querySelector('.rfl-sidenav-backdrop');
    var closeBtn = nav.querySelector('.rfl-sidenav-close');

    function setOpen(open) {
        body.classList.toggle('rfl-nav-open', open);
        toggle.setAttribute('aria-expanded', open);
        nav.setAttribute('aria-hidden', !open);
        if (open) {
            backdrop.hidden = false;
            closeBtn.focus();
        } else {
            setTimeout(function () { if (!body.classList.contains('rfl-nav-open')) { backdrop.hidden = true; } }, 250);
            toggle.focus();
        }
    }

    toggle.addEventListener('click', function () { setOpen(true); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    backdrop.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && body.classList.contains('rfl-nav-open')) { setOpen(false); }
    });

    nav.addEventListener('click', function (e) {
        var btn = e.target.closest('.rfl-group-btn');
        if (!btn) { return; }
        var g = btn.parentNode;
        var open = !g.classList.contains('open');
        g.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open);
    });
})();
