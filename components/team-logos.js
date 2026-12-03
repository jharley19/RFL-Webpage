// Team logos for lists and tables. Marks up any element holding just a team name
// with its logo and a link to the team page; defunct teams get an initials badge.
// Usage: <script src="./components/team-logos.js"></script>, then RFLLogos.decorate('selector')
(function () {
    var root = document.currentScript.src.replace(/components\/team-logos\.js(\?.*)?$/, '');

    // name -> [team page id, logo file, emblem? (logo with transparent background)]
    var TEAMS = {
        'The Dictator': ['dictator', 'dictatorLogo.png'],
        'The Red Army': ['redArmy', 'redArmyLogo.png', 1],
        'Big Ounce': ['bigOunce', 'bigOunceLogo.png'],
        "Gruden's Plan": ['grudensPlan', 'grudensPlanLogo.png'],
        'Maryland Marijuanas': ['marijuanas', 'marijuanasLogoTrim.png', 1],
        'The Hurts Helicopter': ['hurtsHelicopter', 'hurtsHelicopterLogo.png'],
        'The Hurts Helicopters': ['hurtsHelicopter', 'hurtsHelicopterLogo.png'],
        'Goofy God': ['goofyGod', 'goofyGodLogo.png'],
        'Mullet Man': ['mulletMan', 'mulletManLogo.png', 1],
        'Sleepy Nick': ['sleepyNick', 'sleepyNickLogo.png'],
        'Wack Attacks': ['wackAttacks', 'wackAttacksLogo.jpg']
    };

    function html(name) {
        var t = TEAMS[name];
        var initials = name.replace(/^The\s+/, '').split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2);
        var badge = t
            ? '<img class="st-logo' + (t[2] ? ' is-emblem' : '') + '" src="' + root + 'teamPages/teamLogos/' + t[1] + '" alt="" loading="lazy">'
            : '<span class="st-logo is-initials" aria-hidden="true">' + initials + '</span>';
        var label = t ? '<a href="' + root + 'teamPages/' + t[0] + '.html">' + name + '</a>' : '<span>' + name + '</span>';
        return '<span class="st-team">' + badge + label + '</span>';
    }

    window.RFLLogos = {
        html: html,
        decorate: function (selector) {
            document.querySelectorAll(selector).forEach(function (el) {
                el.innerHTML = html(el.textContent.trim());
            });
        }
    };
})();
