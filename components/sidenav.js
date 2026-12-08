// Pop-out side navigation for the RFL site.
// Usage: <script src="<path-to-root>/components/sidenav.js"></script>
// Optional, set before the script tag for a page-specific video group:
//   window.pageVideosLabel = "Team Videos";
//   window.pageVideosContent = '<a href="...">...</a>';
(function () {
    var script = document.currentScript;
    var root = script.src.replace(/components\/sidenav\.js(\?.*)?$/, '');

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

    var LEAGUE_VIDEOS = [
        ['https://youtu.be/I5AjigexrEU', '2021 RFL Draft'],
        ['https://youtu.be/hTfTKxbhBHc', 'Announcing Our 10th and Final RFL Member For 2021!'],
        ['https://youtu.be/89NbZ0oGmTQ', '2021 State of the League Address'],
        ['https://youtu.be/oua0MqRtpLg', "The Red Army's 2020 Punishment"],
        ['https://youtu.be/5dfQiQEzpYM', '2020 Waterbets'],
        ['https://youtu.be/_btkqdhmESU', '2020 Exit Interviews'],
        ['https://youtu.be/Ap3etxqNsV4', 'Our 2020 Draft'],
        ['https://youtu.be/gpnV7FCJTdg', 'Draft Day 2020 Hype Video'],
        ['https://www.youtube.com/watch?v=801p3bd-SEk', '2019 Exit Interviews'],
        ['https://youtu.be/i6lJSjG6js8', 'Our 2019 Draft'],
        ['https://youtu.be/YFUnB669-rE', '2019 Commish Annoucement']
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

    var pageVideos = window.pageVideosLabel
        ? group('page-videos', window.pageVideosLabel, window.pageVideosContent || '', false)
        : '';

    var navHTML =
        '<button type="button" class="rfl-sidenav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="rfl-sidenav">' +
            '<span></span><span></span><span></span></button>' +
        '<div class="rfl-sidenav-backdrop" hidden></div>' +
        '<nav id="rfl-sidenav" class="rfl-sidenav" aria-label="Site" aria-hidden="true">' +
            '<div class="rfl-sidenav-head">' +
                '<a href="' + root + 'index.html"><img src="' + root + 'RFL%20LOGO.png" alt="RFL home" /></a>' +
                '<button type="button" class="rfl-sidenav-close" aria-label="Close menu">&times;</button>' +
            '</div>' +
            '<div class="rfl-sidenav-links">' +
                link('index.html', 'Home') +
                ext('https://sleeper.com/leagues/1318775731773272064', 'League Home &#8599;') +
                link('standings1.html', 'Standings') +
                link('records/records.html', 'Records') +
                link('draftHistory/draft.html', 'Drafts') +
                link('Past Teams.html', 'Former Teams') +
                link('mockDraft/mockDraft.html', 'Mock Draft') +
                group('teams', 'Teams', teamLinks, onTeamPage) +
                group('constitutions', 'Constitutions',
                    ext('https://docs.google.com/document/d/1Ordo6iEAwmNMPma8bL7XhKjpG39hDVXmTds-g_Evo_Y/edit?usp=sharing', 'Redraft Constitution') +
                    ext('https://docs.google.com/document/d/1XL_mZfZFp3BuuPxZKAaj86ta0NUO0yCTxiirq7NWBGw/edit?usp=sharing', 'Dynasty Constitution'),
                    false) +
                pageVideos +
                group('league-videos', 'League Videos',
                    LEAGUE_VIDEOS.map(function (v) { return ext(v[0], v[1]); }).join(''), false) +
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
        '.rfl-group.open .rfl-caret{transform:rotate(-135deg)}' +
        '.rfl-group-body{display:none;background:rgba(0,0,0,.22)}' +
        '.rfl-group.open .rfl-group-body{display:block}' +
        '.rfl-group-body a{padding-left:32px;font-size:15px}' +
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
