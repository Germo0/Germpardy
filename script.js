import { database, authReady, ref, onValue, get, set, remove, runTransaction, serverTimestamp } from "./firebase.js";
/* Logo & Musik werden in config.js eingestellt. Fehlt die Datei oder enthält sie einen Tippfehler,
   läuft das Spiel trotzdem (mit Schriftzug statt Logo und dem eingebauten Chill-Loop). */
const CFG = window.GERMPARDY_CONFIG || {};
const CONFIG_OK = !!window.GERMPARDY_CONFIG;
const LOGO_FILE   = typeof CFG.logo === "string" ? CFG.logo : "";
const MUSIC_LOBBY = typeof CFG.musicLobby === "string" ? CFG.musicLobby : "";
const MUSIC_GAME  = Array.isArray(CFG.musicGame) ? CFG.musicGame.filter(x => typeof x === "string" && x) : [];
const MUSIC_QUIZ  = Array.isArray(CFG.musicQuiz) ? CFG.musicQuiz : [];
const MUSIC_TEST  = typeof CFG.musicTest === "string" ? CFG.musicTest : "";

/* ============ EINSTELLUNGEN – hier anpassen ============ */
const PLAYER_CODE = "GermPlayer0881";   // normaler Schlüssel für alle Spieler
const HOST_CODE   = "HostGermanNikolausMeier06122007Dezember";   // spezieller Schlüssel nur für den Host
const POINT_STEP  = 100;             // Basis-Punktwert (Reihe 1 = 100, Reihe 2 = 200, ...)

/* Jede Frage: ["Fragetext", "Antwort"]  –  optional mit Bild als 3. Eintrag: ["Welches Tier ist das?", "Fuchs", "fuchs.jpg"]
   (Bilddatei liegt im selben Ordner; Unterordner gehen auch, z. B. "bilder/fuchs.jpg") */
const CATEGORIES = [
  { name: "Geografie", questions: [
    ["Wie heißt die Hauptstadt von Spanien?", "Madrid"],
    ["Auf welchem Kontinent liegt Guinea?", "Afrika"],
    ["In welcher Region liegen die Bora Bora Insel?", "Pazifik/Südpazifik"],
    ["Von wem ist diese Flagge?", "Laos" , "Laos.png"],
    ["Welches Land ist dass?", "Kiribati", "Kiribati.png"] ]},
  { name: "Gedichte", questions: [
    ["Welches Land wird als 'Land der Dichter und Denker' bezeichnet?", "Deutschland"],
    ["Wie nennt man das Reimschema ABAB?", "Kreuzreim"],
    ["Wie nennt man ein Gedicht mit 14 Zeilen?", "Sonett"],
    ["Welcher deutsche Dichter schrieb das Werk „Mondnacht“?", "Joseph von Eichendorff"],
    ["Vervollständige das Gedicht:\n\nDie Luft ging durch die Felder,\nDie Ähren wogten sacht.\nEs rauschten leis _______,\nSo sternklar war die Nacht.", "die Wälder"] ]},
  { name: "Gaming", questions: [
    ["Wie heißt der Standard-Hauptcharakter in Minecraft?", "Steve/Alex"],
    ["Welches Soulslike-Spiel gilt als besonders einsteigerfreundlich?", "Elden Ring"],
    ["Wie viele verschiedene Pokémon gibt es bis einschließlich Generation 9 im Nationalen Pokédex?", "1.025"],
    ["Welches Entwicklerstudio entwickelte die Mafia-Spielreihe?", "Hangar 13"],
    ["Wie heißt dieser Charakter?", "Hornet" , "Hornet.png"] ]},
  { name: "Geschichte", questions: [
    ["In welchem Jahr fiel die Berliner Mauer?", "1989"],
    ["Wer war der erste Mensch auf dem Mond?", "Neil Armstrong"],
    ["Wer war der erste Bundeskanzler der Bundesrepublik Deutschland?", "Konrad Adenauer"],
    ["Welchen Spitznamen erhielt Julius Caesar von seinen Soldaten?", "Kahlkopf"],
    ["Wie viele Jahre dauerte die Indonesisch-Malaiische Konfrontation?", "3 Jahre, (1963–1966)"] ]},
  { name: "Galaxie", questions: [
    ["Wie heißt der Stern im Zentrum unseres Sonnensystems?", "Die Sonne"],
    ["Wie heißt die Galaxie, in der sich unser Sonnensystem befindet?", "Milchstraße"],
    ["Wie nennt man ein Objekt, aus dem nicht einmal Licht entkommen kann?", "Schwarzes Loch"],
    ["Wie viele bekannte Monde hat der Jupiter?", "115"],
    ["Wie heißt der der Sonne nächstgelegene Stern?", "Proxima Centauri"] ]}
];

/* ----- Seite 2, Ultimate-Frage und Spielregeln ----- */
const CATEGORIES_2 = [
  { name: "Anime", questions: [
    ["Wie heißt das neunschwänzige Bijū in Naruto?", "Kurama"],
    ["Welcher Manga ist der meistverkaufte Manga aller Zeiten?", "One Piece"],
    ["Welcher Manga gilt als einer der frühesten Manga?", "The Tale of the Monkey King"],
    ["Welches Studio animiert den Anime „Dr. Stone“?", "TMS Entertainment"],
    ["Welcher Anime gilt wegen seiner schlechten CGI-Animation als besonders unbeliebt?", "Ex-Arm"] ]},
  { name: "Essen", questions: [
    ["Aus welchem Land stammt die Paella?", "Spanien"],
    ["Was gilt als das teuerste Gewürz der Welt?", "Safran"],
    ["Wie nennt man das traditionelle osteuropäische Getränk aus fermentiertem Roggenbrot?", "Kwas"],
    ["Welches italienische Gericht besteht aus dünn geschnittenem rohem Rindfleisch, das meist mit Parmesan serviert wird?", "Carpaccio"],
    ["Wie nennt man dieses Gericht?", "Balut" , "Balut.png"] ]},
  { name: "Filme", questions: [
    ["Welcher Film handelt von einem Clownfisch, der seinen Sohn sucht?", "Findet Nemo"],
    ["Wer spielt Jack Dawson in „Titanic“?", "Leonardo DiCaprio"],
    ["Wer führte bei „Dune“ (2021) Regie?", "Denis Villeneuve"],
    ["Welcher Film gewann 1995 den Oscar als bester Film?", "Forrest Gump"],
    ["In wie vielen regulären Kinofilmen spielte Brad Pitt zwischen 2010 und 2015 (einschließlich) mit, inklusive Sprechrollen?", "11"] ]},
  { name: "Musik", quiz: true, questions: [      // 800 und 1000 Punkte = Musik-Fragen, siehe config.js
    ["Welcher Künstler veröffentlichte den Hit „Blinding Lights“?", "The Weeknd"],
    ["Welcher Musiker komponierte trotz seiner zunehmenden Taubheit weiter?", "Ludwig van Beethoven"],
    ["Welcher Sänger gewann 2019 den MTV Video Music Award für Song of the Year?", "Lil Nas X"],
    ["Welcher Song ist das?", "Songtitel – Interpret"],
    ["Welcher Song ist das?", "Songtitel – Interpret"] ]},
  { name: "Mythologien", questions: [
    ["Wie heißt der Göttervater der griechischen Mythologie?", "Zeus"],
    ["Was waren die Eltern von Zeus?", "Titanen"],
    ["Wie heißt die Welt, in der die nordischen Götter leben?", "Asgard"],
    ["Wie heißt die altägyptische Göttin des Nachthimmels?", "Nut"],
    ["Wie heißt der Fährmann, der die Toten über den Fluss Styx bringt?", "Charon"] ]}
];
const PAGES = [CATEGORIES, CATEGORIES_2];
const PAGE_FACTOR = [1, 2];            // Punkte-Faktor je Seite, z. B. [1, 2] = Seite 2 zählt doppelt
const WRONG_FACTOR = 0.5;              // Minuspunkte = Hälfte der Punkte
const STEAL_FACTOR = 0.5;              // Klauen: Hälfte der Punkte
const ULTIMATE_POINTS = 1000;
const TIMER_SECONDS = 8;               // Länge des Timers, den der Host starten kann
const ULTIMATE = ["Welches ist das einzige Säugetier, das aktiv fliegen kann?", "Die Fledermaus"];

/* ============ Gemeinsamer Firebase-Spielzustand (ein Raum: main) ============ */
const ROOM = "rooms/main";
const emptyState = () => ({ phase: "lobby", page: 0, turn: 0, order: [], host: null, players: {}, avatars: {}, ready: {}, used: {}, current: null });
let sharedState = emptyState();
let membersByUid = {};
let uidByName = {};
let firebaseReady = false;
let membersLoaded = false;
let stateUnsubscribe = null, membersUnsubscribe = null, buzzUnsubscribe = null;
let musicTestSeen = 0, testAudio = null;

function load() { return sharedState; }
function render() {
  if (!me || intro || !firebaseReady) return;
  const s = load();
  latest = s;
  if (s.page !== pageSeen) { if (pageSeen === 0 && s.page === 1 && view === "game") pageTransition(); pageSeen = s.page; }
  if (s.sfx && s.sfx.n !== sfxSeen) { sfxSeen = s.sfx.n; sfx(s.sfx.kind); }
  if (s.musicTest && s.musicTest.n && s.musicTest.n !== musicTestSeen) {
    musicTestSeen = s.musicTest.n;
    playMusicTest(s.musicTest.file || MUSIC_TEST);
  }
  if (me.role === "player" && membersLoaded && !uidByName[me.name]) return logout("Du wurdest vom Host aus dem Spiel entfernt.");
  const want = s.phase === "playing" ? "game" : "lobby";
  if (view === "lobby" && want === "game") return playIntro();
  if (view !== want) showView(want);
  if (want === "lobby") { musicHold(false); syncMedia(null); return renderLobby(s); }
  renderPagebar(s); renderTurn(s); renderBoard(s); renderPlayers(s); renderScores(s); renderHost(s); renderQuestion(s); tickTimer();
}

async function startFirebaseSync() {
  const user = await authReady;
  if (!user) throw new Error("Firebase-Anmeldung fehlgeschlagen. Prüfe die Authentifizierung.");
  firebaseReady = true;
  stateUnsubscribe = onValue(ref(database, `${ROOM}/state`), snap => {
    sharedState = Object.assign(emptyState(), snap.val() || {});
    sharedState.players ||= {}; sharedState.avatars ||= {}; sharedState.order ||= []; sharedState.used ||= {};
    // RTDB lässt leere Arrays häufig weg. Für die Spiellogik immer Arrays bereitstellen.
    if (sharedState.current) {
      if (!Array.isArray(sharedState.current.buzzed)) sharedState.current.buzzed = [];
      if (!Array.isArray(sharedState.current.wrong)) sharedState.current.wrong = [];
      if (sharedState.current.eligible != null && !Array.isArray(sharedState.current.eligible)) sharedState.current.eligible = Object.values(sharedState.current.eligible);
    }
    render();
  }, err => console.error("[GERMPARDY] Spielstand:", err));
  membersUnsubscribe = onValue(ref(database, `${ROOM}/members`), snap => {
    membersByUid = snap.val() || {}; uidByName = {}; membersLoaded = true;
    const entries = Object.entries(membersByUid).sort((a,b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
    const players = {}, avatars = {}, ready = {}, order = [];
    for (const [uid, member] of entries) {
      if (!member || !member.name || member.role !== "player") continue;
      uidByName[member.name] = uid; order.push(member.name);
      players[member.name] = Number(sharedState.players?.[member.name] ?? 0);
      ready[member.name] = member.ready === true;
      if (member.avatar) avatars[member.name] = member.avatar;
    }
    sharedState.players = players; sharedState.order = order;
    sharedState.avatars = avatars; sharedState.ready = ready;
    const hostEntry = entries.find(([,m]) => m && m.role === "host");
    sharedState.host = hostEntry ? hostEntry[1].name : null;
    render();
  }, err => console.error("[GERMPARDY] Warteraum:", err));
  buzzUnsubscribe = onValue(ref(database, `${ROOM}/buzz`), snap => {
    if (!isHost()) return;
    const events = snap.val() || {};
    for (const [uid, event] of Object.entries(events)) {
      if (event && event.name) {
        const c = sharedState.current;
        if (c && c.stage === "buzz") {
          const wrong = Array.isArray(c.wrong) ? c.wrong : [];
          const buzzed = Array.isArray(c.buzzed) ? c.buzzed : [];
          if (!wrong.includes(event.name) && !buzzed.includes(event.name)) {
            c.buzzed = [...buzzed, event.name];
            set(ref(database, `${ROOM}/state`), sharedState).catch(console.error);
          }
        }
        remove(ref(database, `${ROOM}/buzz/${uid}`)).catch(console.error);
      }
    }
  }, err => console.error("[GERMPARDY] Buzzer:", err));
}

function update(fn) {
  if (!isHost()) { console.warn("[GERMPARDY] Nur der Host darf den Spielstand ändern."); return; }
  const s = structuredClone(sharedState);
  fn(s);
  // Die Spielerliste stammt aus den eigenen Firebase-Mitgliedseinträgen.
  s.order = ordered(s);
  s.players = Object.fromEntries(s.order.map(n => [n, Number(s.players?.[n] ?? sharedState.players[n] ?? 0)]));
  sharedState = s; render();
  set(ref(database, `${ROOM}/state`), s).catch(err => {
    console.error("[GERMPARDY] Speichern fehlgeschlagen:", err);
    alert("Der Spielstand konnte nicht gespeichert werden. Prüfe die Firebase-Datenbankregeln.");
  });
}
/* ============ Hilfsfunktionen ============ */
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/* ----- Wechselnde Spielinfos im Warteraum ----- */
const LOBBY_TIPS = [
  "Du hast nur 8 Sekunden, um die Frage zu beantworten!",
  "Schnapp dir die Frage so schnell du kannst!",
  "Manche Fragen sind schwerer als andere – manche wirken sogar unfair!",
  "Wirst du gewinnen? Keine AI – hier gewinnt, wer mehr Luck hat!"
];
let lobbyTipIndex = 0;
const lobbyTipText = document.getElementById("lobby-tip-text");
const lobbyTipDots = document.querySelectorAll("#lobby-tips .lobby-tip-dots span");
if (lobbyTipText) {
  setInterval(() => {
    lobbyTipText.classList.add("is-changing");
    setTimeout(() => {
      lobbyTipIndex = (lobbyTipIndex + 1) % LOBBY_TIPS.length;
      lobbyTipText.textContent = LOBBY_TIPS[lobbyTipIndex];
      lobbyTipDots.forEach((dot, i) => dot.classList.toggle("active", i === lobbyTipIndex));
      lobbyTipText.classList.remove("is-changing");
    }, 250);
  }, 6000);
}
let me = JSON.parse(sessionStorage.getItem("jpardy_me") || "null");
let view = null, intro = false, audio = null, latest = null, sfxSeen = (load().sfx || {}).n || 0, pageSeen = load().page || 0;
const isHost = () => !!me && me.role === "host";
const value = (row, page = 0) => (row + 1) * POINT_STEP * (PAGE_FACTOR[page] || 1);
const pointsOf = c => value(c.row, c.page);
// Reihenfolge = wer zuerst im Warteraum war
const ordered = s => [...s.order.filter(n => s.players[n] !== undefined), ...Object.keys(s.players).filter(n => !s.order.includes(n))];
function removePlayer(s, n) { delete s.players[n]; delete s.avatars[n]; s.order = s.order.filter(x => x !== n); }
function kickPlayer(s, n) {       // Spieler entfernen, ohne die Reihenfolge durcheinanderzubringen
  const names = ordered(s), i = names.indexOf(n), t = names.length ? s.turn % names.length : 0;
  removePlayer(s, n);
  s.turn = i >= 0 && i < t ? t - 1 : t;
  const c = s.current;
  if (c) {
    if (!c.ultimate && c.turnPlayer === n) s.current = null;
    else { c.buzzed = c.buzzed.filter(x => x !== n); c.wrong = c.wrong.filter(x => x !== n); if (c.eligible) c.eligible = c.eligible.filter(x => x !== n); }
  }
}
function advanceTurn(s) { const n = ordered(s).length; if (n) s.turn = (s.turn + 1) % n; }
function topScorers(s) {   // alle mit Platz 1, aber nur bei Gleichstand (mind. 2)
  const n = ordered(s); if (n.length < 2) return [];
  const max = Math.max(...n.map(x => s.players[x])), top = n.filter(x => s.players[x] === max);
  return top.length >= 2 ? top : [];
}
const activeBuzzer = c => {
  // Firebase RTDB speichert leere Arrays nicht zuverlässig; deshalb defensiv normalisieren.
  const buzzed = Array.isArray(c?.buzzed) ? c.buzzed : [];
  const wrong = Array.isArray(c?.wrong) ? c.wrong : [];
  return c?.ultimate ? buzzed.find(n => !wrong.includes(n)) : buzzed[0];
};

function unlockAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch {}
}
document.addEventListener("pointerdown", () => { unlockAudio(); if (me) musicStart(); }, { once: true });

/* ============ Login / Logout ============ */
const storageOK = (() => {
  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); sessionStorage.setItem("__t", "1"); sessionStorage.removeItem("__t"); return true; }
  catch { return false; }
})();
function safeLogin() {          // Fehler werden angezeigt statt still zu verschwinden
  try { login(); } catch (e) { console.error(e); $("login-error").textContent = "Fehler: " + e.message; }
}
$("login-btn").onclick = safeLogin;
["name", "code"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") safeLogin(); }));
if (!CONFIG_OK) $("login-error").textContent = "Hinweis: config.js wurde nicht geladen – Logo und eigene Musik fehlen. Prüfe, ob config.js im Ordner liegt und Anführungszeichen/Kommas stimmen.";

async function login() {
  if (!storageOK) return $("login-error").textContent = "Dein Browser blockiert den Speicher. Öffne die Seite über einen lokalen Server (z. B. VS Code „Live Server“) oder einen anderen Browser.";
  unlockAudio();
  const name = $("name").value.trim(), code = $("code").value, err = $("login-error");
  if (!name) return err.textContent = "Bitte gib einen Namen ein.";
  let role;
  if (code === HOST_CODE) role = "host";
  else if (code === PLAYER_CODE) role = "player";
  else return err.textContent = "Falscher Code. Bitte prüfe deinen Schlüssel.";
  err.textContent = "Verbinde mit dem Warteraum …";
  try {
    const user = await authReady;
    if (!user) throw new Error("Firebase-Anmeldung nicht möglich.");
    await startFirebaseSync();
    const membersSnap = await get(ref(database, `${ROOM}/members`));
    membersByUid = membersSnap.val() || {};
    const low = name.toLowerCase();
    const duplicate = Object.entries(membersByUid).some(([uid,m]) => uid !== user.uid && m?.name?.toLowerCase() === low);
    if (duplicate) return err.textContent = "Dieser Name ist schon vergeben.";
    if (role === "host") {
      const claim = await runTransaction(ref(database, `${ROOM}/meta/hostUid`), current => current == null || current === user.uid ? user.uid : current);
      if (!claim.committed || claim.snapshot.val() !== user.uid) return err.textContent = "Der Host-Platz ist bereits vergeben. Nur ein Host kann den Raum steuern.";
    } else {
      const hostSnap = await get(ref(database, `${ROOM}/meta/hostUid`));
      if (!hostSnap.exists()) return err.textContent = "Der Host muss den Raum zuerst öffnen.";
      if (sharedState.phase !== "lobby") return err.textContent = "Das Spiel läuft bereits. Bitte warte auf die nächste Lobby.";
    }
    me = { name, role, uid: user.uid };
    sessionStorage.setItem("jpardy_me", JSON.stringify(me));
    await set(ref(database, `${ROOM}/members/${user.uid}`), { name, role, joinedAt: Date.now(), ready: false });
    err.textContent = "";
    musicStart();
    if (!sharedState.avatars[name]) openEditor();
    render();
  } catch (e) {
    console.error(e);
    err.textContent = "Firebase-Fehler: " + (e.message || "Verbindung fehlgeschlagen.");
  }
}

async function logout(msg = "") {
  const old = me; me = null;
  sessionStorage.removeItem("jpardy_me");
  if (old?.uid && sharedState.phase === "lobby") {
    try { await remove(ref(database, `${ROOM}/members/${old.uid}`)); }
    catch (e) { console.error("Abmelden fehlgeschlagen:", e); }
    if (old.role === "host") {
      try { await remove(ref(database, `${ROOM}/meta/hostUid`)); } catch (e) { console.error(e); }
    }
  }
  musicStop(); musicHold(false); syncMedia(null);
  $("avatar-editor").classList.add("hidden");
  $("code").value = ""; $("login-error").textContent = msg;
  showView("login");
}

function showView(v) {
  view = v;
  if (v !== "login") musicMode(v);
  ["login", "lobby", "game"].forEach(id => $(id).classList.toggle("hidden", id !== v));
  const inside = v !== "login";
  $("corner").classList.toggle("hidden", !inside);
  $("actions").classList.toggle("hidden", !inside);
  $("avatar-btn").classList.toggle("hidden", !me);
  $("music-test-btn").classList.toggle("hidden", !isHost());
  $("end-session-btn").classList.toggle("hidden", !isHost());
  $("reset-btn").classList.toggle("hidden", !(isHost() && v === "game"));
  $("lobby-btn").classList.toggle("hidden", !(isHost() && v === "game"));
  $("who").textContent = me ? (isHost() ? `Host: ${me.name}` : `Spieler: ${me.name}`) : "";
  $("who").classList.toggle("host", isHost());
}

/* ============ Rendering ============ */
function avatarEl(s, name, cls = "") {
  if (s.avatars[name]) { const i = el("img", "avatar " + cls); i.src = s.avatars[name]; i.alt = ""; return i; }
  return el("span", "avatar ph " + cls, name.charAt(0).toUpperCase());
}

function renderLobby(s) {
  $("lobby-player").classList.toggle("hidden", isHost());
  $("lobby-host").classList.toggle("hidden", !isHost());
  const readyBtn = $("ready-btn");
  if (!isHost() && me?.uid) {
    const ready = !!s.ready?.[me.name];
    readyBtn.classList.remove("hidden");
    readyBtn.classList.toggle("active", ready);
    readyBtn.textContent = ready ? "✓ Bereit" : "Bereit";
    readyBtn.onclick = () => set(ref(database, `${ROOM}/members/${me.uid}/ready`), !ready)
      .catch(err => console.error("Bereitschaft konnte nicht gespeichert werden:", err));
  } else {
    readyBtn.classList.add("hidden");
  }
  if (!isHost()) return;
  const names = ordered(s);
  $("lobby-count").textContent = names.length ? `${names.length} im Warteraum (Reihenfolge = Beitrittszeit)` : "Noch niemand im Warteraum.";
  $("start-btn").disabled = !names.length;
  const list = $("lobby-list"); list.innerHTML = "";
  names.forEach((n, i) => {
    const li = el("li"), kick = el("button", "btn ghost", "Entfernen");
    const status = el("small", s.ready?.[n] ? "ready-label" : "not-ready-label", s.ready?.[n] ? "✓ Bereit" : "Noch nicht bereit");
    kick.onclick = () => { const uid = uidByName[n]; if (uid) remove(ref(database, `${ROOM}/members/${uid}`)).catch(console.error); update(st => kickPlayer(st, n)); };
    li.append(el("span", "rank", (i + 1) + "."), avatarEl(s, n), el("strong", "", n), status, kick); list.appendChild(li);
  });
}
$("start-btn").onclick = () => update(s => { s.phase = "playing"; });

function renderBoard(s) {
  const b = $("board"); b.innerHTML = "";
  if (s.page === 2) {                       // Ultimate läuft oder Spiel beendet
    const names = ordered(s), p = el("div", "endpanel");
    if (s.current) {
      p.append(el("h2", "", "ULTIMATE-FRAGE LÄUFT …"));
      b.appendChild(p); return;
    }
    p.classList.add("final-results");
    p.append(el("div", "winner-flash", "★  SPIEL BEENDET  ★"));
    p.append(el("h2", "", "DIE SIEGER"));
    if (names.length) {
      const ranked = names.map(name => ({ name, points: Number(s.players[name] || 0), avatar: s.avatars[name] }))
        .sort((a, z) => z.points - a.points);
      const podium = el("div", "podium");
      const positions = [
        { rank: 2, item: ranked[1], cls: "second" },
        { rank: 1, item: ranked[0], cls: "first" },
        { rank: 3, item: ranked[2], cls: "third" }
      ];
      positions.forEach(pos => {
        if (!pos.item) return;
        const card = el("div", `podium-place ${pos.cls}`);
        const medal = el("div", "podium-medal", pos.rank === 1 ? "👑" : pos.rank === 2 ? "🥈" : "🥉");
        const face = pos.item.avatar ? el("img", "podium-avatar") : el("div", "podium-avatar podium-placeholder", pos.item.name.slice(0,1).toUpperCase());
        if (pos.item.avatar) { face.src = pos.item.avatar; face.alt = ""; }
        card.append(medal, face, el("strong", "podium-name", pos.item.name), el("span", "podium-points", `${pos.item.points} Punkte`), el("div", "podium-step", `${pos.rank}. PLATZ`));
        podium.appendChild(card);
      });
      p.appendChild(podium);
      if (ranked.length > 3) p.append(el("p", "other-players", `Weitere Spieler: ${ranked.slice(3).map(x => x.name).join(", ")}`));
      if (ranked.length > 1 && ranked[0].points === ranked[1].points) p.append(el("p", "hint", "Punktgleichstand auf dem ersten Platz"));
    }
    b.appendChild(p); return;
  }
  const cats = PAGES[s.page];
  cats.forEach(c => b.appendChild(el("div", "cat", c.name)));
  for (let row = 0; row < 5; row++) cats.forEach((c, col) => {
    const id = `${s.page}-${col}-${row}`, used = !!s.used[id];
    const t = el("button", "tile" + (used ? " used" : ""), value(row, s.page));
    t.disabled = used || !isHost() || !!s.current;
    t.setAttribute("aria-label", `${c.name} für ${value(row, s.page)} Punkte`);
    t.onclick = () => update(st => {
      const names = ordered(st); if (!names.length) return;
      st.current = { id, page: st.page, col, row, stage: "turn", turnPlayer: names[st.turn % names.length],
                     wrong: [], buzzed: [], showAnswer: false, note: "", result: "" };
      st.used[id] = true;
    });
    b.appendChild(t);
  });
}

function renderPlayers(s) {
  const row = $("players"); row.innerHTML = "";
  ordered(s).forEach(n => {
    const card = el("div", "pcard"), info = el("div", "pinfo");
    info.append(el("span", "pname", n), el("span", "ppts" + (s.players[n] < 0 ? " neg" : ""), s.players[n]));
    card.append(avatarEl(s, n, "pic"), info);
    if (isHost()) {            // nur der Host sieht diesen Button
      const k = el("button", "btn ghost kick", "Kicken");
      k.onclick = () => { if (confirm(`${n} wirklich aus dem Spiel entfernen?`)) { const uid = uidByName[n]; if (uid) remove(ref(database, `${ROOM}/members/${uid}`)).catch(console.error); update(st => kickPlayer(st, n)); } };
      card.appendChild(k);
    }
    row.appendChild(card);
  });
}

function renderHost(s) {
  const c = $("host-card"); c.innerHTML = "";
  c.classList.toggle("hidden", !s.host);
  if (s.host) c.append(avatarEl(s, s.host, "pic"), el("span", "pname", `Host: ${s.host}`));
}

function renderScores(s) {
  const list = $("score-list"); list.innerHTML = "";
  const names = ordered(s).sort((a, b) => s.players[b] - s.players[a]);
  let rank = 0, prev = null;
  names.forEach((n, i) => {
    if (s.players[n] !== prev) { rank = i + 1; prev = s.players[n]; }
    const li = el("li", me.name === n ? "me" : ""), who = el("span", "who");
    who.append(el("span", "rank", rank + "."), avatarEl(s, n), el("span", "", n));
    li.append(who, el("span", s.players[n] < 0 ? "neg" : "", s.players[n])); list.appendChild(li);
  });
}

function renderPagebar(s) {
  $("page-label").textContent = s.page === 0 ? "Seite 1 von 2" : s.page === 1 ? "Seite 2 von 2" : (s.current ? "Ultimate-Frage" : "Spiel beendet");
  $("page-label").classList.toggle("invisible", !isHost());   // nur der Host sieht die Seite
  const b = $("page-btn"), tie = topScorers(s).length >= 2;
  b.classList.toggle("hidden", !isHost() || s.page === 2 || !!s.current);
  b.textContent = s.page === 0 ? "Weiter zu Seite 2" : tie ? "Ultimate-Frage starten (Gleichstand)" : "Spiel beenden (kein Gleichstand)";
}
$("page-btn").onclick = () => update(s => {
  if (s.current) return;
  if (s.page === 0) { s.page = 1; return; }
  const top = topScorers(s);
  s.page = 2;
  if (top.length >= 2) s.current = { ultimate: true, stage: "read", eligible: top, buzzed: [], wrong: [], showAnswer: false, note: "", result: "" };
});

function renderTurn(s) {
  const names = ordered(s), t = $("turn");
  t.classList.toggle("hidden", s.page === 2 || !names.length);
  if (s.page === 2 || !names.length) return;
  const n = names[s.turn % names.length], w = $("turn-who"); w.innerHTML = "";
  w.append(avatarEl(s, n), el("span", "", `An der Reihe: ${n}`));
  $("skip-turn").classList.toggle("hidden", !isHost() || !!s.current);
}
$("skip-turn").onclick = () => update(s => advanceTurn(s));

/* ----- Musik-Fragen (Seite 2, Kategorie mit quiz:true, Zeilen 800 und 1000) ----- */
function quizInfo(c) {
  if (c.ultimate) return null;
  const cat = PAGES[c.page][c.col];
  if (!cat.quiz || c.row < 3) return null;
  const q = MUSIC_QUIZ[c.row - 3] || {};
  return { clip: q.clip || "", full: q.full || "", question: q.question, answer: q.answer, image: q.image };
}
let qAudio = null, qTrack = null, qId = null, qN = -1;
function stopMedia() { if (qAudio) { qAudio.pause(); } qAudio = null; qTrack = null; }
function syncMedia(cur) {                      // alle hören dasselbe: der Host steuert, jeder spielt lokal ab
  if (!cur || cur.id !== qId) { stopMedia(); qId = cur ? cur.id : null; qN = -1; }
  const qz = cur && quizInfo(cur), m = cur && cur.media;
  if (!qz || !m || m.n === qN) return;
  qN = m.n;
  const file = qz[m.track]; if (!file) return;
  if (!qAudio || qTrack !== m.track) {
    stopMedia(); qAudio = new Audio(file); qTrack = m.track;
    if (isHost()) qAudio.addEventListener("ended", () => update(st => {
      const c = st.current; if (c && c.media && c.media.playing) c.media = { n: c.media.n + 1, track: c.media.track, playing: false, offset: 0, at: Date.now() };
    }));
  }
  qAudio.volume = Math.min(1, sfxPct / 100);
  const pos = (m.offset || 0) + (m.playing ? (Date.now() - m.at) / 1000 : 0), a = qAudio;
  const seek = () => { try { a.currentTime = m.playing ? pos : (m.offset || 0); } catch {} };
  if (a.readyState >= 1) seek(); else a.addEventListener("loadedmetadata", seek, { once: true });
  if (m.playing) a.play().catch(() => {}); else a.pause();
}
function mediaToggle(track) {                  // Host: Start / Pause für Ausschnitt oder ganzes Lied
  update(st => {
    const c = st.current; if (!c) return;
    const m = c.media || { n: 0 }, playing = m.playing && m.track === track;
    const pos = qAudio && qTrack === track ? qAudio.currentTime : 0;
    c.media = { n: m.n + 1, track, playing: !playing, offset: pos, at: Date.now() };
  });
}
$("clip-btn").onclick = () => mediaToggle("clip");
$("full-btn").onclick = () => mediaToggle("full");

/* ----- Übergang zu Seite 2 ----- */
function pageTransition() {
  const t = $("page-trans"), f = PAGE_FACTOR[1] || 1;
  t.querySelector("small").textContent = "SEITE 2";
  t.querySelector("strong").textContent = f === 2 ? "Doppelte Punkte!" : f > 1 ? `${f}-fache Punkte!` : "Neue Runde!";
  t.classList.remove("hidden"); void t.offsetWidth; t.classList.add("run"); sfx("swoosh");
  setTimeout(() => { t.classList.add("hidden"); t.classList.remove("run"); }, 2500);
}

/* ----- Timer: der Host startet ihn, alle sehen den Countdown ----- */
$("timer-btn").onclick = () => update(st => {
  const c = st.current; if (!c) return;
  c.timerEnd = c.timerEnd && c.timerEnd > Date.now() ? 0 : Date.now() + TIMER_SECONDS * 1000;   // starten / stoppen
});
let lastEnd = 0, lastSec = null, endPlayed = 0;
function tickTimer() {
  if (!me) return;
  const cur = latest && latest.current, end = (cur && cur.timerEnd) || 0, left = end - Date.now();
  const show = !!end && left > -3000, box = $("q-timer");
  box.classList.toggle("hidden", !show);
  if (isHost()) $("timer-btn").textContent = end && left > 0 ? "Timer stoppen" : `${TIMER_SECONDS}-Sekunden-Timer`;
  if (!show) { lastSec = null; return; }
  if (end !== lastEnd) { lastEnd = end; lastSec = null; }
  const sec = Math.max(0, Math.ceil(left / 1000));
  $("q-timer-num").textContent = sec;
  box.style.setProperty("--p", Math.max(0, left) / (TIMER_SECONDS * 1000) * 100);
  box.classList.toggle("low", sec <= 3);
  if (left > 0 && sec <= 3 && sec !== lastSec) sfx("tick");
  lastSec = sec;
  if (left <= 0 && endPlayed !== end) { endPlayed = end; if (left > -1500) sfx("end"); }
}
setInterval(tickTimer, 100);

function judge(ok) {                    // Entscheidung des Hosts
  update(st => {
    const c = st.current; if (!c) return;
    const pts = c.ultimate ? ULTIMATE_POINTS : pointsOf(c), pen = Math.round(pts * WRONG_FACTOR);
    const done = result => Object.assign(c, { stage: "done", showAnswer: true, result });
    const target = c.stage === "turn" ? c.turnPlayer : activeBuzzer(c);
    if (!target) return;
    c.timerEnd = 0; st.sfx = { n: ((st.sfx && st.sfx.n) || 0) + 1, kind: ok ? "right" : "wrong" };
    if (c.stage === "turn") {
      if (ok) { st.players[c.turnPlayer] += pts; done(`${c.turnPlayer} hat richtig geantwortet: +${pts}`); }
      else { st.players[c.turnPlayer] -= pen; c.wrong.push(c.turnPlayer); c.stage = "buzz"; c.note = `${c.turnPlayer} lag falsch: −${pen}.`; }
      return;
    }
    const who = activeBuzzer(c); if (!who) return;
    if (c.ultimate) {
      if (ok) { st.players[who] += pts; done(`${who} gewinnt die Ultimate-Frage: +${pts}`); }
      else { st.players[who] -= pen; c.wrong.push(who); c.note = `${who} lag falsch: −${pen}.`; }
    } else if (ok) { const g = Math.round(pts * STEAL_FACTOR); st.players[who] += g; done(`${who} hat geklaut: +${g}`); }
    else { st.players[who] -= pen; done(`${who} lag auch falsch: −${pen}. Der Nächste ist an der Reihe.`); }
  });
}
const finishQ = msg => update(st => { Object.assign(st.current, { stage: "done", showAnswer: true, result: msg }); });

function renderQuestion(s) {
  const o = $("question"), cur = s.current;
  o.classList.toggle("hidden", !cur);
  musicHold(!!cur && !!quizInfo(cur));
  syncMedia(cur);
  if (!cur) return;
  $("q-card").classList.toggle("ultimate", !!cur.ultimate);
  let q, a, img, pts;
  if (cur.ultimate) { [q, a, img] = ULTIMATE; pts = ULTIMATE_POINTS; $("q-meta").textContent = "ULTIMATE-FRAGE"; }
  else { const cat = PAGES[cur.page][cur.col]; [q, a, img] = cat.questions[cur.row]; pts = pointsOf(cur); $("q-meta").textContent = `${cat.name} für ${pts} Punkte`; }
  const pen = Math.round(pts * WRONG_FACTOR), active = activeBuzzer(cur), qz = quizInfo(cur);
  if (qz) { if (qz.question) q = qz.question; if (qz.answer) a = qz.answer; if (qz.image) img = qz.image; }
  $("q-text").textContent = q; $("q-answer").textContent = a;
  const im = $("q-image");                      // optionales Bild zur Frage
  if (img) { if (im.dataset.src !== img) { im.dataset.src = img; im.src = img; } im.classList.remove("hidden"); }
  else { im.classList.add("hidden"); im.removeAttribute("src"); delete im.dataset.src; }
  im.onerror = () => im.classList.add("hidden");
  $("q-media").textContent = cur.media && cur.media.playing ? "♪ Musik läuft …" : (qz ? "♪ Musik-Frage" : "");
  $("q-answer").classList.toggle("hidden", !cur.showAnswer);

  // Statuszeile für alle
  let who = null, msg = "";
  if (cur.stage === "done") msg = cur.result;
  else if (cur.ultimate && cur.stage === "read") msg = `Es spielen: ${cur.eligible.join(" & ")}. Der Host gibt gleich den Buzzer frei.`;
  else if (cur.stage === "turn") { who = cur.turnPlayer; msg = `${who} ist an der Reihe.`; }
  else { who = active; msg = (cur.note ? cur.note + " " : "") + (active ? `${active} war am schnellsten.` : "Wer ist am schnellsten?"); }
  const st = $("q-status"); st.innerHTML = "";
  if (who) st.append(avatarEl(s, who));
  st.append(el("span", "", msg));

  // Reihenfolge der Buzzer
  const ol = $("buzz-order"); ol.innerHTML = "";
  ol.classList.toggle("hidden", !cur.buzzed.length);
  cur.buzzed.forEach(n => ol.appendChild(el("li", "", n + (cur.wrong.includes(n) ? " (falsch)" : ""))));

  // Button für die Spieler (nicht für den, der falsch lag)
  const sb = $("steal-btn");
  const buzzed = Array.isArray(cur.buzzed) ? cur.buzzed : [];
  const wrong = Array.isArray(cur.wrong) ? cur.wrong : [];
  const eligible = Array.isArray(cur.eligible) ? cur.eligible : [];
  const playerCanBuzz = !!me && me.role === "player" && cur.stage === "buzz"
    && !wrong.includes(me.name) && (!cur.ultimate || eligible.includes(me.name));
  const pressed = !!me && buzzed.includes(me.name);
  sb.classList.toggle("hidden", !playerCanBuzz);
  sb.textContent = pressed ? "Gebuzzert!" : cur.ultimate ? "BUZZ!" : "KLAUEN!";
  sb.disabled = pressed;
  sb.onclick = () => {
    const c = sharedState.current;
    if (!me || !c || c.stage !== "buzz") return;
    const alreadyBuzzed = Array.isArray(c.buzzed) ? c.buzzed : [];
    const alreadyWrong = Array.isArray(c.wrong) ? c.wrong : [];
    if (!alreadyWrong.includes(me.name) && !alreadyBuzzed.includes(me.name))
      set(ref(database, `${ROOM}/buzz/${me.uid}`), { name: me.name, at: Date.now() }).catch(err => {
        console.error("Buzzer konnte nicht gesendet werden:", err);
        alert("Dein Buzzer konnte nicht gesendet werden. Bitte prüfe die Firebase-Datenbankregeln.");
      });
  };

  // Host-Steuerung
  $("host-controls").classList.toggle("hidden", !isHost());
  if (!isHost()) return;
  const ha = $("host-answer"); ha.innerHTML = "";
  ha.append(el("small", "", "Antwort (nur für dich sichtbar)"), el("strong", "", a));
  const j = $("judge"); j.innerHTML = "";
  const btn = (label, cls, fn) => { const b = el("button", "btn " + cls, label); b.onclick = fn; j.appendChild(b); };
  if (cur.ultimate && cur.stage === "read") btn("Buzzer freigeben", "gold", () => update(st => { st.current.stage = "buzz"; }));
  else if (cur.stage === "turn") {
    btn(`Richtig +${pts}`, "plus", () => judge(true)); btn(`Falsch −${pen}`, "minus", () => judge(false));
  } else if (cur.stage === "buzz") {
    if (active) { const g = cur.ultimate ? pts : Math.round(pts * STEAL_FACTOR);
      btn(`${active}: Richtig +${g}`, "plus", () => judge(true)); btn(`${active}: Falsch −${pen}`, "minus", () => judge(false)); }
    else if (cur.ultimate && cur.eligible.every(n => cur.wrong.includes(n))) btn("Niemand mehr übrig – beenden", "ghost", () => finishQ("Niemand hat die Ultimate-Frage gelöst."));
    else { j.appendChild(el("p", "hint", "Warte auf den ersten Buzzer …")); if (!cur.ultimate) btn("Niemand klaut – beenden", "ghost", () => finishQ("Niemand hat gepunktet.")); }
  }
  const qc = $("quiz-controls"); qc.classList.toggle("hidden", !qz);
  if (qz) {
    const m = cur.media || {};
    const setBtn = (id, track, off, on) => { const b = $(id), playing = m.playing && m.track === track; b.textContent = playing ? on : off; b.disabled = !qz[track]; };
    setBtn("clip-btn", "clip", "▶ Ausschnitt abspielen", "⏸ Ausschnitt pausieren");
    setBtn("full-btn", "full", "▶ Ganzes Lied starten", "⏸ Ganzes Lied pausieren");
    $("quiz-note").classList.toggle("hidden", !!(qz.clip && qz.full));
  }
  $("show-answer").classList.toggle("hidden", cur.showAnswer);
  $("show-answer").onclick = () => update(st => { st.current.showAnswer = true; });
  $("close-q").onclick = () => update(st => { if (st.current && !st.current.ultimate) advanceTurn(st); st.current = null; });
}

$("reset-btn").onclick = () => {
  if (confirm("Alle Punkte und geöffneten Fragen zurücksetzen und zurück zu Seite 1?"))
    update(s => { Object.keys(s.players).forEach(n => s.players[n] = 0); s.used = {}; s.current = null; s.page = 0; s.turn = 0; });
};

$("lobby-btn").onclick = () => {
  if (confirm("Alle Spieler zurück in den Warteraum schicken?")) update(s => { s.phase = "lobby"; s.current = null; });
};

$("end-session-btn").onclick = async () => {
  if (!isHost()) return;
  if (!confirm("Sitzung wirklich beenden? Alle Spieler werden entfernt und Punkte, Fragen sowie Bereitschaftsdaten gelöscht.")) return;
  try {
    await remove(ref(database, ROOM));
    sessionStorage.removeItem("jpardy_me");
    location.reload();
  } catch (err) {
    console.error("Sitzung konnte nicht beendet werden:", err);
    alert("Die Sitzung konnte nicht beendet werden. Prüfe die Firebase-Datenbankregeln.");
  }
};

/* ============ Start-Übergang: epischer Sound + Rauch ============ */
function playIntro() {
  intro = true;
  const done = () => { intro = false; showView("game"); render(); };
  duck = 0; applyVol();                                  // Hintergrundmusik kurz leise
  setTimeout(() => { duck = 1; applyVol(1500); }, 6000);
  try { epicSound(); } catch {}
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
  smokeTransition(done);
}

function noiseSrc(a, dur) {
  const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; return s;
}

function sfx(kind) {                      // kurze, leise Töne
  const a = audio, k = sfxScale(); if (!a || a.state !== "running" || k <= 0) return;
  const t = a.currentTime + 0.02, out = a.createGain(); out.gain.value = k; out.connect(a.destination);
  const note = (f, at, dur, type, g) => {
    const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0.0001, t + at); e.gain.linearRampToValueAtTime(g, t + at + 0.01); e.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    o.connect(e); e.connect(out); o.start(t + at); o.stop(t + at + dur + 0.05);
  };
  if (kind === "right") { note(659.25, 0, 0.35, "sine", 0.14); note(880, 0.12, 0.5, "sine", 0.14); note(1318.5, 0.12, 0.5, "sine", 0.04); }   // zwei helle, aufsteigende Töne
  else if (kind === "wrong") { note(233, 0, 0.25, "triangle", 0.16); note(175, 0.18, 0.45, "triangle", 0.16); }                           // zwei tiefe, absteigende Töne
  else if (kind === "tick") note(1000, 0, 0.06, "square", 0.03);
  else if (kind === "swoosh") { const o = a.createOscillator(), e = a.createGain(); o.type = "triangle";
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.7);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.08, t + 0.3); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(e); e.connect(out); o.start(t); o.stop(t + 1); }
  else if (kind === "end") { note(330, 0, 0.5, "sawtooth", 0.06); note(220, 0, 0.55, "triangle", 0.1); }
}

function epicSound() {            // komplett per Web Audio erzeugt, keine Sounddatei nötig
  const a = audio; if (!a || a.state !== "running") return;
  const t0 = a.currentTime + 0.05, hit = t0 + 2;
  const comp = a.createDynamicsCompressor(), out = a.createGain();
  out.gain.value = 0.8 * sfxScale(); out.connect(comp); comp.connect(a.destination);

  // 1) Aufbau: steigender Sägezahn-Riser + Rauschen
  const lp = a.createBiquadFilter(), rg = a.createGain();
  lp.type = "lowpass"; lp.frequency.setValueAtTime(200, t0); lp.frequency.exponentialRampToValueAtTime(4000, hit);
  rg.gain.setValueAtTime(0.0001, t0); rg.gain.exponentialRampToValueAtTime(0.2, hit); rg.gain.linearRampToValueAtTime(0, hit + 0.05);
  lp.connect(rg); rg.connect(out);
  [-12, 0, 12].forEach(det => {
    const o = a.createOscillator(); o.type = "sawtooth"; o.detune.value = det;
    o.frequency.setValueAtTime(73.4, t0); o.frequency.exponentialRampToValueAtTime(146.8, hit);
    o.connect(lp); o.start(t0); o.stop(hit + 0.1);
  });
  const wn = noiseSrc(a, 3), bp = a.createBiquadFilter(), wg = a.createGain();
  bp.type = "bandpass"; bp.Q.value = 1.2; bp.frequency.setValueAtTime(300, t0); bp.frequency.exponentialRampToValueAtTime(7000, hit);
  wg.gain.setValueAtTime(0.0001, t0); wg.gain.exponentialRampToValueAtTime(0.5, hit); wg.gain.linearRampToValueAtTime(0, hit + 0.05);
  wn.connect(bp); bp.connect(wg); wg.connect(out); wn.start(t0); wn.stop(hit + 0.1);

  // 2) Einschlag: Sub-Boom + Becken
  const boom = a.createOscillator(), bg = a.createGain();
  boom.frequency.setValueAtTime(90, hit); boom.frequency.exponentialRampToValueAtTime(28, hit + 1.5);
  bg.gain.setValueAtTime(1.2, hit); bg.gain.exponentialRampToValueAtTime(0.0001, hit + 2.8);
  boom.connect(bg); bg.connect(out); boom.start(hit); boom.stop(hit + 3);
  const cr = noiseSrc(a, 3), hp = a.createBiquadFilter(), cg = a.createGain();
  hp.type = "highpass"; hp.frequency.value = 3500;
  cg.gain.setValueAtTime(0.5, hit); cg.gain.exponentialRampToValueAtTime(0.0001, hit + 2.5);
  cr.connect(hp); hp.connect(cg); cg.connect(out); cr.start(hit); cr.stop(hit + 3);

  // 3) Blech-Akkord (D-Moll)
  const bl = a.createBiquadFilter(), bgn = a.createGain();
  bl.type = "lowpass"; bl.frequency.value = 2200;
  bgn.gain.setValueAtTime(0.0001, hit); bgn.gain.linearRampToValueAtTime(0.05, hit + 0.06); bgn.gain.exponentialRampToValueAtTime(0.0001, hit + 3.5);
  bl.connect(bgn); bgn.connect(out);
  [73.42, 146.83, 220, 293.66, 349.23, 440, 587.33].forEach(f => [-8, 8].forEach(det => {
    const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det;
    o.connect(bl); o.start(hit); o.stop(hit + 3.6);
  }));
}

function smokeTransition(done) {  // Rauch wächst (0–2 s), Bildwechsel bei 2 s, Rauch löst sich auf (2–4 s)
  const c = $("smoke"), g = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight;
  const k = Math.max(W, H) / 1200;
  const puffs = Array.from({ length: 70 }, () => ({
    x: Math.random() * W, y: H * (0.2 + Math.random() * 0.95), r: (110 + Math.random() * 150) * k, gr: 0.5 + Math.random() * 0.6,
    vx: (Math.random() - 0.5) * 40, vy: -(30 + Math.random() * 50), d: Math.random() * 1.1, s: 150 + Math.floor(Math.random() * 70)
  }));
  c.classList.remove("hidden");
  const t0 = performance.now(); let covered = false;
  (function frame(now) {
    const t = (now - t0) / 1000, fade = t < 2.2 ? 1 : Math.max(0, 1 - (t - 2.2) / 1.9);
    g.clearRect(0, 0, W, H);
    g.fillStyle = `rgba(125,130,155,${Math.min(1, Math.max(0, t - 1)) * 0.9 * fade})`; g.fillRect(0, 0, W, H);
    puffs.forEach(p => {
      const a = t - p.d; if (a <= 0) return;
      const r = p.r * (1 + a * p.gr), x = p.x + p.vx * a, y = p.y + p.vy * a, al = Math.min(1, a / 0.9) * 0.6 * fade;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${p.s},${p.s},${p.s + 20},${al})`); gr.addColorStop(1, `rgba(${p.s},${p.s},${p.s + 20},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    });
    if (!covered && t >= 2) { covered = true; done(); }
    if (t < 4.1) requestAnimationFrame(frame); else { g.clearRect(0, 0, W, H); c.classList.add("hidden"); }
  })(t0);
}

/* ============ Hintergrundmusik (Lo-Fi-Loop, per Web Audio erzeugt) ============ */
let music = null, duck = 1, volPct = 15, quizMute = false;
try { const v = localStorage.getItem("jpardy_vol2"); if (v !== null) volPct = +v; } catch {}
$("volume").value = volPct; $("vol-pct").textContent = volPct + "%";
let sfxPct = 60;                         // Lautstärke der Effekte (Start, Richtig/Falsch, Timer) – jeder stellt sie selbst ein
try { const v = localStorage.getItem("jpardy_sfx"); if (v !== null) sfxPct = +v; } catch {}
$("sfx-volume").value = sfxPct; $("sfx-pct").textContent = sfxPct + "%";
$("sfx-volume").oninput = e => { sfxPct = +e.target.value; $("sfx-pct").textContent = sfxPct + "%"; try { localStorage.setItem("jpardy_sfx", sfxPct); } catch {} };
const sfxScale = () => (sfxPct / 100) / 0.6;
const musicLevel = () => Math.pow(volPct / 100, 2) * duck * (quizMute ? 0 : 1);
function setFileVol(f, v, ms = 150) {         // sanftes Ein-/Ausblenden
  clearInterval(f._fade);
  const from = f.volume, steps = Math.max(1, Math.round(ms / 40)); let i = 0;
  f._fade = setInterval(() => { i++; f.volume = Math.min(1, Math.max(0, from + (v - from) * i / steps)); if (i >= steps) clearInterval(f._fade); }, 40);
}
function applyVol(ms = 150) {
  if (!music) return;
  if (music.file) setFileVol(music.file, musicLevel(), ms);
  else if (music.master) music.master.gain.setTargetAtTime(musicLevel(), audio.currentTime, ms / 1000);
}
$("volume").oninput = e => { volPct = +e.target.value; $("vol-pct").textContent = volPct + "%"; try { localStorage.setItem("jpardy_vol2", volPct); } catch {} applyVol(); };

const PROG = [   // Cmaj7 – Am7 – Dm9 – G7
  { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88] },
  { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00] },
  { bass: 146.83, notes: [174.61, 220.00, 261.63, 329.63] },
  { bass: 98.00,  notes: [196.00, 246.94, 293.66, 349.23] }
];
const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];

const currentMode = () => view === "game" ? "game" : "lobby";

function playMusicTest(file) {
  if (!file) return;
  try {
    if (testAudio) { testAudio.pause(); testAudio.currentTime = 0; }
    testAudio = new Audio(file);
    testAudio.volume = Math.max(0, Math.min(1, volPct / 100));
    testAudio.play().catch(err => console.warn("[GERMPARDY] Musiktest konnte nicht automatisch starten:", err));
  } catch (err) { console.error("[GERMPARDY] Musiktest:", err); }
}
$("music-test-btn").onclick = () => {
  if (!isHost()) return;
  if (!MUSIC_TEST) return alert("Trage in config.js unter musicTest einen Dateinamen ein.");
  update(st => { st.musicTest = { n: Date.now(), file: MUSIC_TEST }; });
};

function musicStart() {
  if (music) {      // läuft schon: nur nach blockiertem Autoplay fortsetzen
    if (music.file) music.file.play().catch(() => {}); else if (!music.master) synthStart();
    return;
  }
  startMode(currentMode());
}
function startMode(mode) {
  const list = mode === "game" ? [...MUSIC_GAME] : (MUSIC_LOBBY ? [MUSIC_LOBBY] : []);
  music = { mode, list, i: 0 };
  if (list.length) playFile(); else synthStart();
}
function playFile() {
  const m = music, f = new Audio(m.list[m.i]);
  f.loop = m.list.length === 1; f.volume = 0; m.file = f;
  f.addEventListener("ended", () => { if (music === m && m.file === f) { m.i = (m.i + 1) % m.list.length; playFile(); } });
  f.addEventListener("error", () => {           // Datei fehlt oder Tippfehler im Namen: überspringen
    if (music !== m || m.file !== f) return;
    m.list.splice(m.i, 1); m.file = null;
    if (m.list.length) { m.i %= m.list.length; playFile(); } else synthStart();
  });
  f.play().catch(() => {});
  setFileVol(f, musicLevel(), 800);
}
function killMusic(m) {
  if (m.file) { const f = m.file; setFileVol(f, 0, 500); setTimeout(() => f.pause(), 600); return; }
  clearInterval(m.timer);
  if (m.master) { m.master.gain.setTargetAtTime(0, audio.currentTime, 0.2); setTimeout(() => m.master.disconnect(), 1200); }
}
function musicMode(mode) {                      // Warteraum-Musik ↔ Spiel-Playlist
  if (!music || music.mode === mode) return;
  const old = music; music = null; killMusic(old); startMode(mode);
}
function musicStop() { if (!music) return; const m = music; music = null; killMusic(m); }
function musicHold(on) {                          // Hintergrundmusik bei Musik-Fragen anhalten / danach fortsetzen
  if (quizMute === on) return; quizMute = on;
  applyVol(500);
  if (music && music.file) { const f = music.file; if (on) setTimeout(() => { if (quizMute) f.pause(); }, 600); else f.play().catch(() => {}); }
}

function synthStart() {
  if (!audio || (music && music.master)) return;
  const a = audio, BEAT = 60 / 72;
  const master = a.createGain(), lp = a.createBiquadFilter(), dl = a.createDelay(1), fb = a.createGain();
  master.gain.value = 0; lp.type = "lowpass"; lp.frequency.value = 1700;
  dl.delayTime.value = BEAT * 0.75; fb.gain.value = 0.35;
  lp.connect(master); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(master); master.connect(a.destination);
  const nb = a.createBuffer(1, a.sampleRate, a.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const tone = (t, f, dur, type, g) => {
    const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(lp); o.start(t); o.stop(t + dur + 0.05);
  };
  const burst = (t, type, f, dur, g) => {
    const s = a.createBufferSource(), flt = a.createBiquadFilter(), e = a.createGain();
    s.buffer = nb; flt.type = type; flt.frequency.value = f;
    e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(flt); flt.connect(e); e.connect(master); s.start(t); s.stop(t + dur);
  };
  const kick = t => {
    const o = a.createOscillator(), e = a.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    e.gain.setValueAtTime(0.4, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(e); e.connect(master); o.start(t); o.stop(t + 0.35);
  };
  const bar = (t, i) => {
    const ch = PROG[i % 4];
    ch.notes.forEach((f, k) => { tone(t + k * 0.035, f, 3.2, "triangle", 0.07); tone(t + k * 0.035, f * 2, 2, "sine", 0.015); });
    tone(t, ch.bass, 1.5, "sine", 0.25); tone(t + 2.5 * BEAT, ch.bass, 1.2, "sine", 0.18);
    [0, 2].forEach(b => kick(t + b * BEAT));
    for (let k = 0; k < 8; k++) burst(t + k * BEAT / 2 + (k % 2 ? 0.05 : 0), "highpass", 7000, 0.05, k % 2 ? 0.05 : 0.025);
    [1, 3].forEach(b => burst(t + b * BEAT, "bandpass", 1800, 0.18, 0.09));
    if (Math.random() < 0.85) [0.5, 1.5, 2, 3, 3.5].forEach(b => {
      if (Math.random() < 0.5) tone(t + b * BEAT, PENTA[Math.floor(Math.random() * PENTA.length)], 1.8, "sine", 0.06);
    });
  };
  let next = a.currentTime + 0.2, n = 0;
  const tick = () => { while (next < a.currentTime + 8) { bar(next, n++); next += BEAT * 4; } };
  tick();
  Object.assign(music, { master, timer: setInterval(tick, 500) });
  applyVol(1200);
}

/* ============ Logo ============ */
function applyLogo() {
  if (!LOGO_FILE) return;
  document.querySelectorAll(".logo").forEach(h => {
    const img = new Image(); img.className = "logo-img"; img.alt = h.textContent;
    img.onload = () => { h.textContent = ""; h.appendChild(img); h.classList.add("has-img"); };   // lädt das Bild nicht, bleibt der Schriftzug
    img.src = LOGO_FILE;
  });
}

/* ============ Facecam-Editor ============ */
const cv = $("draw"), ctx = cv.getContext("2d");
const COLORS = ["#1a1a1a", "#ffffff", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#f8bbd0", "#8d5a3b", "#ffcc99"];
let pen = COLORS[0], tool = "pen", drawing = false, last = null;

function clearCanvas() { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
function setTool(t) {
  tool = t;
  ["pen", "eraser", "fill"].forEach(k => $("tool-" + k).classList.toggle("active", k === t));
  buildPalette();
}
function setColor(col) { pen = col; if (tool === "eraser") tool = "pen"; setTool(tool); }
function buildPalette() {
  const pal = $("palette"); pal.innerHTML = "";
  COLORS.forEach(col => {
    const b = el("button", "swatch" + (col === pen && tool !== "eraser" ? " active" : ""));
    b.style.background = col; b.setAttribute("aria-label", "Farbe " + col); b.onclick = () => setColor(col);
    pal.appendChild(b);
  });
}
["pen", "eraser", "fill"].forEach(k => $("tool-" + k).onclick = () => setTool(k));
$("custom").oninput = e => setColor(e.target.value);

function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
function stroke(a, b) {
  ctx.strokeStyle = tool === "eraser" ? "#fff" : pen;
  ctx.lineWidth = +$("brush").value; ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function floodFill(sx, sy, hex) {   // Farbeimer: füllt die zusammenhängende Fläche
  const w = cv.width, h = cv.height, img = ctx.getImageData(0, 0, w, h), d = img.data;
  const fr = parseInt(hex.slice(1, 3), 16), fg = parseInt(hex.slice(3, 5), 16), fb = parseInt(hex.slice(5, 7), 16);
  const start = Math.floor(sy) * w + Math.floor(sx), i0 = start * 4, tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2];
  if (tr === fr && tg === fg && tb === fb) return;
  const seen = new Uint8Array(w * h), stack = [start];
  while (stack.length) {
    const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
    const i = p * 4;
    if (Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) > 90) continue;
    d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255;
    const x = p % w;
    if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w); if (p < w * (h - 1)) stack.push(p + w);
  }
  ctx.putImageData(img, 0, 0);
}
cv.addEventListener("pointerdown", e => {
  const p = pos(e);
  if (tool === "fill") return floodFill(p.x, p.y, pen);
  drawing = true; cv.setPointerCapture(e.pointerId); last = p; stroke(p, p);
});
cv.addEventListener("pointermove", e => { if (!drawing) return; const p = pos(e); stroke(last, p); last = p; });
["pointerup", "pointercancel"].forEach(ev => cv.addEventListener(ev, () => { drawing = false; }));

function openEditor() {
  clearCanvas(); setTool("pen");
  const old = load().avatars[me.name];
  if (old) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, cv.width, cv.height); img.src = old; }
  $("avatar-editor").classList.remove("hidden");
}
$("avatar-btn").onclick = openEditor;
$("clear-draw").onclick = clearCanvas;
$("cancel-avatar").onclick = () => $("avatar-editor").classList.add("hidden");
$("save-avatar").onclick = () => {
  const data = cv.toDataURL("image/png");
  $("avatar-editor").classList.add("hidden");
  set(ref(database, `${ROOM}/members/${me.uid}/avatar`), data).catch(err => { console.error(err); alert("Avatar konnte nicht gespeichert werden."); });
};

applyLogo();
if (me) {
  authReady.then(async user => {
    if (!user) return logout("Firebase-Anmeldung fehlgeschlagen. Bitte neu laden.");
    me.uid = user.uid;
    try {
      await startFirebaseSync();
      const member = await get(ref(database, `${ROOM}/members/${user.uid}`));
      if (!member.exists()) return logout("Deine Sitzung ist abgelaufen. Bitte erneut anmelden.");
      render();
    } catch (e) { console.error(e); logout("Firebase-Verbindung fehlgeschlagen: " + e.message); }
  });
}
