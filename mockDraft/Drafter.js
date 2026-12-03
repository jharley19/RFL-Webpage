// RFL mock draft: draft board, bot drafters, pick clock and league settings.

var TEAMS = 10;
var SLOT_ORDER = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'DST'];
var FLEX_POS = ['RB', 'WR', 'TE'];
var SLOT_LIMITS = { QB: 3, RB: 4, WR: 5, TE: 3, FLEX: 4, DST: 2 };
var SCORING = { ppr: 'PPR', half: 'Half PPR', standard: 'Standard' };
var CLOCK_CHOICES = [[0, 'Off'], [30, '30 sec'], [60, '1 min'], [90, '1 min 30 sec'], [120, '2 min'], [180, '3 min'], [300, '5 min']];
var DEFAULTS = { pickTime: 90, rounds: 15, scoring: 'ppr', slots: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 2, DST: 1 } };
var SETTINGS_KEY = 'rflMockDraftSettings';
var STAR_KEY = 'rflMockDraftStarred';

var settings = loadSettings();
var allPlayers = [];    // full ADP pool for the current scoring format
var adpNote = '';       // set when the requested scoring format has no ADP file
var players = [];       // players still available, sorted by ADP
var drafters = [];      // drafters[team - 1] = players that team has taken
var pickOrder = [];     // [{ spot: '2.09', team: 2, round: 2, no: 19 }]
var boardPicks = {};    // spot -> player
var pickIndex = 0;

var myteam = 'empty';   // team number as a string once claimed
var myteamID;           // 'Team 3'
var myTeamName = '';
var draftStarted = false;
var draftDone = false;
var autoset = false;    // user is filling a specific board spot by hand
var autocurrspot;

var posFilter = 'ALL';
var searchTerm = '';
var queue = [];         // player names, in draft-preference order
var starred = loadStarred();
var lastNote = '';

var clockTimer = null;
var clockDeadline = 0;

// ---------- Settings ----------
function loadSettings() {
	var s = JSON.parse(JSON.stringify(DEFAULTS));
	try {
		var saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
		if (saved) {
			if (CLOCK_CHOICES.some(function (c) { return c[0] === saved.pickTime; })) s.pickTime = saved.pickTime;
			if (SCORING[saved.scoring]) s.scoring = saved.scoring;
			if (saved.rounds >= 1 && saved.rounds <= 30) s.rounds = saved.rounds | 0;
			SLOT_ORDER.forEach(function (k) {
				var v = saved.slots && saved.slots[k];
				if (v >= 0 && v <= SLOT_LIMITS[k]) s.slots[k] = v | 0;
			});
		}
	} catch (e) {}
	return s;
}

function saveSettings() {
	try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

function starterCount(slots) {
	return SLOT_ORDER.reduce(function (n, k) { return n + slots[k]; }, 0);
}

function benchCount() {
	return Math.max(0, settings.rounds - starterCount(settings.slots));
}

// The ADP file only has so many players, so cap the rounds to what it can fill.
function maxRounds() {
	return Math.max(1, Math.floor(allPlayers.length / TEAMS));
}

function settingsSummary() {
	var lineup = SLOT_ORDER.filter(function (k) { return settings.slots[k]; })
		.map(function (k) { return (settings.slots[k] > 1 ? settings.slots[k] + ' ' : '') + k; }).join(', ');
	var clock = CLOCK_CHOICES.filter(function (c) { return c[0] === settings.pickTime; })[0][1];
	return settings.rounds + ' rounds · ' + SCORING[settings.scoring] + ' · Clock: ' + clock +
		' · ' + lineup + (benchCount() ? ', ' + benchCount() + ' BN' : '');
}

// ---------- Players ----------
function fetchAdp(url) {
	return fetch(url).then(function (res) {
		if (!res.ok) throw new Error('Failed to load ' + url);
		return res.json();
	});
}

function loadPlayers(scoring) {
	var file = scoring === 'ppr' ? './adp-data.json' : './adp-data-' + scoring + '.json';
	adpNote = '';
	return fetchAdp(file)
		.catch(function () {
			if (scoring === 'ppr') throw new Error('Failed to load adp-data.json');
			adpNote = 'No ' + SCORING[scoring] + ' ADP yet, so rankings use PPR ADP.';
			return fetchAdp('./adp-data.json');
		})
		.then(function (data) {
			allPlayers = [];
			if (!data || !Array.isArray(data.players)) return;
			data.players.forEach(function (p) {
				if (p.position === 'PK') return;
				allPlayers.push({
					name: p.name,
					pos: p.position === 'DEF' ? 'DST' : p.position,
					team: p.team,
					adp: p.adp_formatted,
					adpValue: Number(p.adp) || 999,
					bye: p.bye
				});
			});
			allPlayers.sort(byAdp);
		});
}

function byAdp(a, b) { return a.adpValue - b.adpValue; }

function sortPlayers() { players.sort(byAdp); }

// ---------- Board ----------
function pad2(n) { return n < 10 ? '0' + n : String(n); }

function buildPickOrder() {
	pickOrder = [];
	for (var r = 1; r <= settings.rounds; r++) {
		for (var p = 1; p <= TEAMS; p++) {
			pickOrder.push({ spot: r + '.' + pad2(p), team: r % 2 ? p : TEAMS + 1 - p, round: r, no: (r - 1) * TEAMS + p });
		}
	}
}

function pickForSpot(spot) {
	return pickOrder.find(function (pk) { return pk.spot === spot; });
}

function buildBoard() {
	var html = '<tr>';
	for (var t = 1; t <= TEAMS; t++) {
		html += '<th><button type="button" class="team-btn" id="Team ' + t + '" onclick="teamFunction(\'Team ' + t + '\')"></button></th>';
	}
	html += '</tr>';
	for (var r = 1; r <= settings.rounds; r++) {
		html += '<tr>';
		for (var team = 1; team <= TEAMS; team++) {
			var spot = r + '.' + pad2(r % 2 ? team : TEAMS + 1 - team);
			html += '<td><button type="button" class="slot" id="' + spot + '" onclick="posFunction(\'' + spot + '\')"></button></td>';
		}
		html += '</tr>';
	}
	document.getElementById('board').innerHTML = html;
	updateTeamHeaders();
	Object.keys(boardPicks).forEach(paintSpot);
	pickOrder.forEach(function (pk) { paintSpot(pk.spot); });
}

function updateTeamHeaders() {
	for (var t = 1; t <= TEAMS; t++) {
		var b = document.getElementById('Team ' + t);
		var mine = myteamID === 'Team ' + t;
		b.textContent = mine ? myTeamName : 'Team ' + t;
		b.classList.toggle('is-mine', mine);
	}
}

function paintSpot(spot) {
	var b = document.getElementById(spot);
	if (!b) return;
	var p = boardPicks[spot];
	var pk = currentPick();
	b.textContent = p ? p.name : spot;
	b.className = 'slot' + (p ? ' pos-' + p.pos : '') + (pk && pk.spot === spot ? ' on-clock' : '') +
		(autoset && autocurrspot === spot ? ' is-target' : '');
	b.title = p ? p.name + ' (' + p.pos + ', ' + p.team + ') at ' + spot : 'Pick ' + spot;
}

function paintBoard() {
	pickOrder.forEach(function (pk) { paintSpot(pk.spot); });
}

// Clear every pick and rebuild the board for the current settings (only before the draft starts).
function resetDraft() {
	stopClock();
	players = allPlayers.slice();
	drafters = [];
	for (var t = 0; t < TEAMS; t++) drafters.push([]);
	boardPicks = {};
	pickIndex = 0;
	autoset = false;
	buildPickOrder();
	buildBoard();
	document.getElementById('settingsSummary').textContent = settingsSummary();
	renderPlayers();
}

// ---------- Draft flow ----------
function initializePlayers() {
	buildPlayerPanel();
	buildSettingsDialog();
	initDockResize();
	document.getElementById('settingsBtn').addEventListener('click', openSettings);
	loadPlayers(settings.scoring)
		.then(function () {
			if (settings.rounds > maxRounds()) settings.rounds = maxRounds();
			resetDraft();
		})
		.catch(function (err) { console.error('Player load error:', err); });
}

function currentPick() {
	return draftStarted && !draftDone ? pickOrder[pickIndex] : null;
}

function isMyTurn() {
	var pk = currentPick();
	return !!pk && myteam !== 'empty' && pk.team == myteam;
}

function canDraft() {
	return autoset || isMyTurn();
}

function startFunction() {
	if (draftStarted || !pickOrder.length) return;
	draftStarted = true;
	var b = document.getElementById('start');
	b.textContent = 'Drafting...';
	b.disabled = true;
	pickIndex = 0;
	document.getElementById('resetBtn').hidden = false;
	advance();
}

// Clear the board and go back to the pre-draft state. Keeps the claimed team, stars and queue.
function resetFunction() {
	if (!draftStarted) return;
	if (!confirm('Reset the draft? Every pick on the board will be cleared.')) return;
	draftStarted = false;
	draftDone = false;
	lastNote = '';
	var b = document.getElementById('start');
	b.textContent = 'Start';
	b.disabled = false;
	document.getElementById('resetBtn').hidden = true;
	resetDraft();
}

// Run bot picks until it's the user's turn or the draft ends.
function advance() {
	stopClock();
	while (pickIndex < pickOrder.length) {
		var pk = pickOrder[pickIndex];
		if (boardPicks[pk.spot]) { pickIndex++; continue; }
		if (myteam !== 'empty' && pk.team == myteam) break;
		var choice = botChoice(drafters[pk.team - 1], true);
		if (!choice) { pickIndex = pickOrder.length; break; }
		makePick(choice, pk);
		pickIndex++;
	}
	if (pickIndex >= pickOrder.length) draftDone = true;
	paintBoard();
	renderPlayers();
	if (isMyTurn()) {
		startClock();
		var b = document.getElementById(currentPick().spot);
		if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}
}

function makePick(player, pk) {
	player.draftedAt = pk.spot;
	player.pickNo = pk.no;
	drafters[pk.team - 1].push(player);
	boardPicks[pk.spot] = player;
	players = players.filter(function (x) { return x !== player; });
	paintSpot(pk.spot);
}

function unpick(spot) {
	var p = boardPicks[spot];
	var pk = pickForSpot(spot);
	delete boardPicks[spot];
	drafters[pk.team - 1] = drafters[pk.team - 1].filter(function (x) { return x !== p; });
	players.push(p);
	sortPlayers();
	paintSpot(spot);
}

function playerDrafted(name) {
	var p = players.find(function (x) { return x.name == name; });
	if (!p) return;
	if (autoset) {
		var target = pickForSpot(autocurrspot);
		autoset = false;
		lastNote = '';
		if (target && !boardPicks[target.spot]) makePick(p, target);
		paintBoard();
		renderPlayers();
	} else if (isMyTurn()) {
		makePick(p, currentPick());
		pickIndex++;
		advance();
	}
}

function teamFunction(teamId) {
	if (draftStarted) return;
	if (myteam !== 'empty' && myteamID !== teamId && !confirm('Are you sure you want to change teams?')) return;
	var name = prompt("Please enter your team's name", myteamID === teamId ? myTeamName : '');
	if (name == null) return;
	myteamID = teamId;
	myteam = teamId.split(' ')[1];
	myTeamName = name.trim() || teamId;
	updateTeamHeaders();
	renderPlayers();
}

function posFunction(spot) {
	var pk = currentPick();
	if (boardPicks[spot]) {
		if (confirm('Are you sure you want to remove ' + boardPicks[spot].name + ' from pick ' + spot + '?')) {
			unpick(spot);
			renderPlayers();
		}
	} else if (pk && pk.spot === spot) {
		// The live pick: just use the player list.
	} else if (confirm('Select a player below to be drafted at pick ' + spot + '.')) {
		autoset = true;
		autocurrspot = spot;
		paintBoard();
		renderPlayers();
	}
}

// ---------- Bots ----------
function countPos(team, pos) {
	return team.filter(function (x) { return x.pos == pos; }).length;
}

// Open starting spots for a team, by position.
function needsFor(team) {
	var s = settings.slots;
	var need = {};
	['QB', 'RB', 'WR', 'TE', 'DST'].forEach(function (k) { need[k] = s[k] - countPos(team, k); });
	var surplus = FLEX_POS.reduce(function (n, k) { return n + Math.max(0, -need[k]); }, 0);
	need.FLEX = s.FLEX - surplus;
	return need;
}

// Pick from the best five available by ADP, steering toward an
// eligible lineup as the team runs out of picks.
function botChoice(team, randomize) {
	var need = needsFor(team);
	var left = settings.rounds - team.length;
	var unmet = ['QB', 'RB', 'WR', 'TE', 'DST'].reduce(function (n, k) { return n + Math.max(0, need[k]); }, 0) + Math.max(0, need.FLEX);
	var caps = { QB: settings.slots.QB + 1, TE: settings.slots.TE + 1, DST: settings.slots.DST };
	var pool;
	if (left <= unmet) {
		pool = players.filter(function (x) {
			return need[x.pos] > 0 || (need.FLEX > 0 && FLEX_POS.indexOf(x.pos) !== -1);
		});
	} else {
		pool = players.filter(function (x) { return !(x.pos in caps) || countPos(team, x.pos) < caps[x.pos]; });
	}
	if (!pool.length) pool = players;
	var top = pool.slice(0, 5);
	if (!top.length) return null;
	return randomize ? top[Math.floor(Math.random() * top.length)] : top[0];
}

// ---------- Pick clock ----------
function startClock() {
	stopClock();
	if (settings.pickTime && isMyTurn()) {
		clockDeadline = Date.now() + settings.pickTime * 1000;
		clockTimer = setInterval(tickClock, 250);
	}
	renderClock();
}

function stopClock() {
	if (clockTimer) clearInterval(clockTimer);
	clockTimer = null;
	renderClock();
}

function tickClock() {
	if (Date.now() >= clockDeadline) autoPick();
	else renderClock();
}

function renderClock() {
	var el = document.getElementById('pick-clock');
	if (!el) return;
	if (!clockTimer) { el.hidden = true; return; }
	var left = Math.max(0, Math.ceil((clockDeadline - Date.now()) / 1000));
	el.hidden = false;
	el.textContent = Math.floor(left / 60) + ':' + pad2(left % 60);
	el.classList.toggle('is-low', left <= 10);
	el.setAttribute('aria-label', left + ' seconds left to pick');
}

// Time ran out: take the top of the queue, or the best fit by ADP.
function autoPick() {
	stopClock();
	if (!isMyTurn()) return;
	autoset = false;
	var qName = queue.find(function (n) { return players.some(function (p) { return p.name == n; }); });
	var p = qName ? players.find(function (x) { return x.name == qName; }) : botChoice(drafters[myteam - 1], false);
	if (!p) return;
	var spot = currentPick().spot;
	playerDrafted(p.name);
	lastNote = "Time ran out, so " + p.name + " was auto-drafted at " + spot + ".";
	renderPlayers();
}

// ---------- Settings dialog ----------
function buildSettingsDialog() {
	var d = document.createElement('dialog');
	d.id = 'settingsDialog';
	var clockOpts = CLOCK_CHOICES.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('');
	var scoringOpts = Object.keys(SCORING).map(function (k) { return '<option value="' + k + '">' + SCORING[k] + '</option>'; }).join('');
	var slotInputs = SLOT_ORDER.map(function (k) {
		return '<label class="set-slot"><span>' + k + '</span><input type="number" name="slot-' + k + '" min="0" max="' + SLOT_LIMITS[k] + '" step="1" data-lock></label>';
	}).join('');
	d.innerHTML =
		'<form method="dialog" id="settingsForm">' +
			'<h2>Draft settings</h2>' +
			'<p class="set-lock-note" hidden>The draft has started, so only the pick clock can change. Use Reset draft to change the rest.</p>' +
			'<div class="set-grid">' +
				'<label>Time per pick<select name="pickTime">' + clockOpts + '</select></label>' +
				'<label>Scoring<select name="scoring" data-lock>' + scoringOpts + '</select></label>' +
				'<label>Roster size (rounds)<input type="number" name="rounds" min="1" step="1" data-lock></label>' +
			'</div>' +
			'<fieldset><legend>Starting lineup</legend><div class="set-slots">' + slotInputs + '</div>' +
				'<p class="set-bench" id="set-bench"></p></fieldset>' +
			'<p class="set-error" id="set-error" role="alert"></p>' +
			'<div class="set-actions">' +
				'<button type="button" id="set-defaults">Reset to defaults</button>' +
				'<span></span>' +
				'<button type="button" id="set-cancel">Cancel</button>' +
				'<button type="submit" id="set-save" class="set-primary">Save</button>' +
			'</div>' +
		'</form>';
	document.body.appendChild(d);

	var form = d.querySelector('form');
	form.addEventListener('input', validateSettingsForm);
	form.addEventListener('submit', function (e) {
		e.preventDefault();
		if (validateSettingsForm()) applySettings(readSettingsForm());
		d.close();
	});
	d.querySelector('#set-cancel').addEventListener('click', function () { d.close(); });
	d.querySelector('#set-defaults').addEventListener('click', function () {
		var keepClock = draftStarted ? settings.pickTime : DEFAULTS.pickTime;
		fillSettingsForm(draftStarted ? settings : DEFAULTS);
		form.pickTime.value = keepClock;
		validateSettingsForm();
	});
}

function fillSettingsForm(s) {
	var form = document.getElementById('settingsForm');
	form.pickTime.value = s.pickTime;
	form.scoring.value = s.scoring;
	form.rounds.value = Math.min(s.rounds, maxRounds());
	form.rounds.max = maxRounds();
	SLOT_ORDER.forEach(function (k) { form['slot-' + k].value = s.slots[k]; });
}

function readSettingsForm() {
	var form = document.getElementById('settingsForm');
	var s = { pickTime: Number(form.pickTime.value), scoring: form.scoring.value, rounds: Number(form.rounds.value), slots: {} };
	SLOT_ORDER.forEach(function (k) { s.slots[k] = Number(form['slot-' + k].value); });
	return s;
}

function validateSettingsForm() {
	var s = readSettingsForm();
	var err = '';
	var starters = starterCount(s.slots);
	if (!Number.isInteger(s.rounds) || s.rounds < 1 || s.rounds > maxRounds()) {
		err = 'Roster size must be between 1 and ' + maxRounds() + ' (the ADP list has ' + allPlayers.length + ' players for ' + TEAMS + ' teams).';
	} else if (SLOT_ORDER.some(function (k) { return !Number.isInteger(s.slots[k]) || s.slots[k] < 0 || s.slots[k] > SLOT_LIMITS[k]; })) {
		err = 'Each lineup slot must be a whole number within its limit.';
	} else if (starters < 1) {
		err = 'The lineup needs at least one starter.';
	} else if (starters > s.rounds) {
		err = 'The lineup has ' + starters + ' starters but only ' + s.rounds + ' roster spots.';
	}
	document.getElementById('set-error').textContent = err;
	document.getElementById('set-bench').textContent = 'Starters: ' + starters + ' · Bench: ' + Math.max(0, s.rounds - starters);
	document.getElementById('set-save').disabled = !!err;
	return !err;
}

function openSettings() {
	var d = document.getElementById('settingsDialog');
	fillSettingsForm(settings);
	d.querySelectorAll('[data-lock]').forEach(function (el) { el.disabled = draftStarted; });
	d.querySelector('.set-lock-note').hidden = !draftStarted;
	validateSettingsForm();
	d.showModal();
}

function applySettings(s) {
	var rebuild = !draftStarted && (s.rounds !== settings.rounds || s.scoring !== settings.scoring);
	var rescore = !draftStarted && s.scoring !== settings.scoring;
	var clockChanged = s.pickTime !== settings.pickTime;
	if (draftStarted) {
		settings.pickTime = s.pickTime;
	} else {
		settings = s;
	}
	saveSettings();
	document.getElementById('settingsSummary').textContent = settingsSummary();

	if (rescore) {
		loadPlayers(settings.scoring).then(function () {
			if (settings.rounds > maxRounds()) { settings.rounds = maxRounds(); saveSettings(); }
			resetDraft();
		}).catch(function (err) { console.error(err); });
	} else if (rebuild) {
		resetDraft();
	} else {
		if (clockChanged && isMyTurn()) startClock();
		renderPlayers();
	}
}

// ---------- Roster ----------
function displayRoster() {
	var mine = myteam == 'empty' ? [] : drafters[myteam - 1].slice().sort(function (a, b) { return a.pickNo - b.pickNo; });
	var left = mine.slice();
	var rows = [];
	function take(test) {
		var i = left.findIndex(test);
		return i < 0 ? null : left.splice(i, 1)[0];
	}
	SLOT_ORDER.forEach(function (slot) {
		for (var i = 0; i < settings.slots[slot]; i++) {
			rows.push([slot, take(slot == 'FLEX'
				? function (x) { return FLEX_POS.indexOf(x.pos) !== -1; }
				: function (x) { return x.pos == slot; })]);
		}
	});
	left.forEach(function (p) { rows.push(['BN', p]); });
	for (var b = left.length; b < benchCount(); b++) rows.push(['BN', null]);

	var html = '<table><tr><th>Slot</th><th>Player</th><th>Team</th><th>Bye</th></tr>';
	rows.forEach(function (r) {
		var p = r[1];
		html += '<tr><td>' + r[0] + '</td><td>' + (p ? esc(p.name) : '') + '</td><td>' + (p ? esc(p.team) : '') + '</td><td>' + (p ? esc(p.bye) : '') + '</td></tr>';
	});
	document.getElementById('roster').innerHTML = html + '</table>';
}

// ---------- Player picker: position filters, search, star, queue ----------
function loadStarred() {
	try { return JSON.parse(localStorage.getItem(STAR_KEY) || '[]'); } catch (e) { return []; }
}

function saveStarred() {
	try { localStorage.setItem(STAR_KEY, JSON.stringify(starred)); } catch (e) {}
}

function isStarred(name) { return starred.indexOf(name) !== -1; }
function isQueued(name) { return queue.indexOf(name) !== -1; }

function esc(s) {
	return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
		return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
	});
}

function poolFor(filter) {
	if (filter == 'ALL') return players;
	if (filter == 'STAR') return players.filter(function (p) { return isStarred(p.name); });
	if (filter == 'FLEX') return players.filter(function (p) { return FLEX_POS.indexOf(p.pos) !== -1; });
	return players.filter(function (p) { return p.pos == filter; });
}

function statusText() {
	if (autoset) return 'Choose a player for pick ' + autocurrspot;
	if (!draftStarted) return myteam == 'empty' ? 'Claim a team on the board, then press Start' : 'Press Start to begin';
	if (draftDone) return 'Draft complete';
	if (isMyTurn()) return (lastNote ? lastNote + ' ' : '') + "You're on the clock: pick " + currentPick().spot;
	return '';
}

// STACK / HANDCUFF / CROWDED hints based on the user's roster so far
function rosterTeams() {
	var t = { qb: [], rb: [], rec: [] };
	if (myteam == 'empty') return t;
	drafters[myteam - 1].forEach(function (p) {
		if (p.pos == 'QB') t.qb.push(p.team);
		else if (p.pos == 'RB') t.rb.push(p.team);
		else if (p.pos == 'WR' || p.pos == 'TE') t.rec.push(p.team);
	});
	return t;
}

function playerTags(x, t) {
	var tags = [];
	if (x.pos == 'QB' && t.rec.indexOf(x.team) !== -1) tags.push('STACK');
	if (x.pos == 'RB' && t.rb.indexOf(x.team) !== -1) tags.push('HANDCUFF');
	if (x.pos == 'WR' || x.pos == 'TE') {
		if (t.qb.indexOf(x.team) !== -1) tags.push('STACK');
		if (t.rec.indexOf(x.team) !== -1) tags.push('CROWDED');
	}
	return tags.map(function (g) { return '<span class="pl-tag tag-' + g.toLowerCase() + '">' + g + '</span>'; }).join('');
}

function buildPlayerPanel() {
	var filters = ['ALL', 'QB', 'RB', 'WR', 'TE', 'FLEX', 'DST'];
	var html = '<div class="pl-toolbar"><div class="pl-filters" role="group" aria-label="Filter by position">';
	filters.forEach(function (f) { html += '<button type="button" data-filter="' + f + '">' + f + '</button>'; });
	html += '<button type="button" data-filter="STAR">&#9733; Starred</button></div>';
	html += '<input type="search" id="pl-search" placeholder="Search players or teams" aria-label="Search players">';
	html += '<span id="pl-status" role="status"></span>';
	html += '<span id="pick-clock" class="pick-clock" role="timer" hidden></span></div>';
	html += '<p id="pl-note" class="pl-note" hidden></p>';
	html += '<div id="pl-rows"></div>';
	document.getElementById('playerList').innerHTML = html;

	document.getElementById('pl-search').addEventListener('input', function (e) {
		searchTerm = e.target.value.trim().toLowerCase();
		document.getElementById('pl-rows').scrollTop = 0;
		renderPlayers();
	});
	document.getElementById('draftDock').addEventListener('click', onDockClick);
}

function renderPlayers() {
	var rowsEl = document.getElementById('pl-rows');
	if (!rowsEl) return;

	// Drop queued players that someone else has taken
	queue = queue.filter(function (n) { return players.some(function (p) { return p.name == n; }); });

	var can = canDraft();
	var t = rosterTeams();
	var list = poolFor(posFilter);
	if (searchTerm) {
		list = list.filter(function (p) {
			return p.name.toLowerCase().indexOf(searchTerm) !== -1 || String(p.team).toLowerCase() === searchTerm;
		});
	}
	var lockedTitle = draftStarted ? 'Wait for your pick' : 'Start the draft first';

	var html = '<div class="pl-row pl-head" aria-hidden="true"><span></span><span>ADP</span><span>Player</span>' +
		'<span>Pos</span><span class="pl-team">Team</span><span class="pl-bye">Bye</span><span></span><span></span></div>';
	list.forEach(function (p) {
		var star = isStarred(p.name);
		var queued = isQueued(p.name);
		html += '<div class="pl-row' + (star ? ' is-starred' : '') + '" data-name="' + esc(p.name) + '">' +
			'<button type="button" class="pl-star" data-action="star" aria-pressed="' + star + '" title="' +
				(star ? 'Unstar' : 'Star') + ' ' + esc(p.name) + '">' + (star ? '&#9733;' : '&#9734;') + '</button>' +
			'<span class="pl-adp">' + esc(p.adp) + '</span>' +
			'<span class="pl-name">' + esc(p.name) + playerTags(p, t) + '</span>' +
			'<span class="pl-pos pos-' + esc(p.pos) + '">' + esc(p.pos) + '</span>' +
			'<span class="pl-team">' + esc(p.team) + '</span>' +
			'<span class="pl-bye">' + esc(p.bye) + '</span>' +
			'<button type="button" class="pl-queue' + (queued ? ' is-queued' : '') + '" data-action="queue" aria-pressed="' + queued + '">' +
				(queued ? '&#10003; Queued' : '+ Queue') + '</button>' +
			'<button type="button" class="pl-draft" data-action="draft"' + (can ? '' : ' disabled title="' + lockedTitle + '"') + '>Draft</button>' +
			'</div>';
	});
	if (!list.length) {
		html += '<p class="pl-empty">' + (posFilter == 'STAR' && !searchTerm ? 'Star players to keep them handy here.' : 'No players match.') + '</p>';
	}
	rowsEl.innerHTML = html;

	document.querySelectorAll('#playerList [data-filter]').forEach(function (b) {
		var on = b.getAttribute('data-filter') == posFilter;
		b.classList.toggle('is-active', on);
		b.setAttribute('aria-pressed', on);
	});
	var status = document.getElementById('pl-status');
	status.textContent = statusText();
	status.classList.toggle('is-live', can);
	var note = document.getElementById('pl-note');
	note.textContent = adpNote;
	note.hidden = !adpNote;

	renderQueue(can);
	displayRoster();
}

function renderQueue(can) {
	var el = document.getElementById('queueList');
	document.getElementById('q-count').textContent = queue.length ? '(' + queue.length + ')' : '';
	if (!queue.length) {
		el.innerHTML = '<li class="q-empty">Press + Queue on players you want next. When the clock runs out, the top of your queue is drafted for you.</li>';
		return;
	}
	el.innerHTML = queue.map(function (n, i) {
		var p = players.find(function (x) { return x.name == n; });
		return '<li data-name="' + esc(n) + '">' +
			'<span class="pl-pos pos-' + esc(p.pos) + '">' + esc(p.pos) + '</span>' +
			'<span class="q-name">' + esc(n) + '</span>' +
			'<button type="button" class="q-btn" data-action="up" title="Move up"' + (i ? '' : ' disabled') + '>&#8593;</button>' +
			'<button type="button" class="q-btn" data-action="unqueue" title="Remove from queue">&times;</button>' +
			'<button type="button" class="pl-draft" data-action="draft"' + (can ? '' : ' disabled') + '>Draft</button>' +
			'</li>';
	}).join('');
}

function onDockClick(e) {
	var f = e.target.closest('[data-filter]');
	if (f) {
		posFilter = f.getAttribute('data-filter');
		document.getElementById('pl-rows').scrollTop = 0;
		renderPlayers();
		return;
	}
	var btn = e.target.closest('[data-action]');
	if (!btn || btn.disabled) return;
	var holder = btn.closest('[data-name]');
	if (!holder) return;
	var name = holder.getAttribute('data-name');
	var action = btn.getAttribute('data-action');
	var inQueue = holder.tagName == 'LI';

	if (action == 'draft') {
		lastNote = '';
		playerDrafted(name);
		return;
	} else if (action == 'star') {
		if (isStarred(name)) starred = starred.filter(function (n) { return n != name; });
		else starred.push(name);
		saveStarred();
	} else if (action == 'queue' || action == 'unqueue') {
		if (isQueued(name)) queue = queue.filter(function (n) { return n != name; });
		else if (action == 'queue') queue.push(name);
	} else if (action == 'up') {
		var i = queue.indexOf(name);
		if (i > 0) { queue.splice(i, 1); queue.splice(i - 1, 0, name); }
	}
	renderPlayers();

	// Keep keyboard focus on the same control after re-rendering
	var scope = inQueue ? '#queueList' : '#pl-rows';
	var again = document.querySelector(scope + ' [data-name="' + CSS.escape(name) + '"] [data-action="' + action + '"]');
	if (again && !again.disabled) again.focus();
}

// ---------- Resizable dock ----------
var DOCK_KEY = 'rflMockDraftDockH';
var DOCK_MIN = 160;

function dockMax() { return Math.max(DOCK_MIN, window.innerHeight - 120); }

function setDockHeight(px, save) {
	var h = Math.round(Math.min(dockMax(), Math.max(DOCK_MIN, px)));
	document.documentElement.style.setProperty('--dock-h', h + 'px');
	var handle = document.getElementById('dockHandle');
	if (handle) {
		handle.setAttribute('aria-valuenow', h);
		handle.setAttribute('aria-valuemax', dockMax());
	}
	if (save) { try { localStorage.setItem(DOCK_KEY, h); } catch (e) {} }
}

function initDockResize() {
	var dock = document.getElementById('draftDock');
	var handle = document.createElement('div');
	handle.id = 'dockHandle';
	handle.className = 'dock-handle';
	handle.tabIndex = 0;
	handle.setAttribute('role', 'separator');
	handle.setAttribute('aria-orientation', 'horizontal');
	handle.setAttribute('aria-label', 'Resize player panel');
	handle.setAttribute('aria-valuemin', DOCK_MIN);
	handle.title = 'Drag to resize. Double-click to reset.';
	dock.insertBefore(handle, dock.firstChild);

	var saved = null;
	try { saved = Number(localStorage.getItem(DOCK_KEY)) || null; } catch (e) {}
	if (saved) setDockHeight(saved, false);

	// Leave room under the board so the last round can scroll above the dock.
	function syncPadding() { document.body.style.paddingBottom = (dock.offsetHeight + 24) + 'px'; }
	if (window.ResizeObserver) new ResizeObserver(syncPadding).observe(dock);
	syncPadding();
	window.addEventListener('resize', function () {
		if (dock.offsetHeight > dockMax()) setDockHeight(dockMax(), false);
		syncPadding();
	});

	var startY = 0, startH = 0;
	function onMove(e) { setDockHeight(startH + (startY - e.clientY), false); }
	function onUp() {
		handle.classList.remove('is-dragging');
		document.body.classList.remove('dock-resizing');
		window.removeEventListener('pointermove', onMove);
		window.removeEventListener('pointerup', onUp);
		setDockHeight(dock.offsetHeight, true);
	}
	handle.addEventListener('pointerdown', function (e) {
		e.preventDefault();
		startY = e.clientY;
		startH = dock.offsetHeight;
		handle.classList.add('is-dragging');
		document.body.classList.add('dock-resizing');
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	});
	handle.addEventListener('dblclick', function () {
		document.documentElement.style.removeProperty('--dock-h');
		try { localStorage.removeItem(DOCK_KEY); } catch (e) {}
		handle.setAttribute('aria-valuenow', dock.offsetHeight);
	});
	handle.addEventListener('keydown', function (e) {
		var step = e.shiftKey ? 80 : 20;
		if (e.key === 'ArrowUp') setDockHeight(dock.offsetHeight + step, true);
		else if (e.key === 'ArrowDown') setDockHeight(dock.offsetHeight - step, true);
		else return;
		e.preventDefault();
	});
	handle.setAttribute('aria-valuenow', dock.offsetHeight);
	handle.setAttribute('aria-valuemax', dockMax());
}
