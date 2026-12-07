/* ============================================================
   EINSTELLUNGEN FÜR LOGO, MUSIK UND MUSIK-FRAGEN
   Hier trägst du nur Dateinamen ein. Die Dateien liegen im selben Ordner
   wie index.html (Unterordner gehen auch, z. B. "musik/lied1.mp3").

   WICHTIG: Dateinamen immer in Anführungszeichen "..." schreiben, Einträge
   mit Komma trennen (nicht mit Semikolon). Bleibt ein Feld leer, wird es ignoriert.
   ============================================================ */
window.GERMPARDY_CONFIG = {

  // Logo-Bild (erscheint im Login, im Warteraum und oben im Spiel)
  logo: "GERMPARDY.png",

  // Warteraum: genau EIN Song (läuft in Schleife)
  musicLobby: "LobbyMusik.mp3",

  // Spiel: mehrere Songs – sie laufen nacheinander und fangen danach wieder von vorn an
  musicGame: [
    "GameMusik1.mp3",
    "GameMusik2.mp3",
    "GameMusik3.mp3",
    "GameMusik4.mp3",
    "GameMusik5.mp3",
    "GameMusik6.mp3",
    "GameMusik7.mp3",
    "GameMusik8.mp3",
    "GameMusik9.mp3",
    "GameMusik10.mp3",
    "GameMusik11.mp3",
    "GameMusik12.mp3"// "lied3.mp3",
  ],

  // Testmusik: Diese Datei wird beim Klick auf "Musik testen" auf ALLEN Geräten abgespielt.
  musicTest: "Testsound.mp3",

  // Musik-Fragen (Seite 2, Kategorie "Musik"): das Feld mit 800 und das Feld mit 1000 Punkten.
  //   clip     = die KURZE Datei (Ausschnitt)
  //   full     = die GANZE Musik
  //   question = Fragetext, answer = Antwort (nur der Host sieht sie vorher), image = optionales Bild
  // Beim Öffnen dieser Fragen wird die Hintergrundmusik angehalten.
  musicQuiz: [
    { clip: "POWER5.mp3", full: "POWER.mp3", question: "Wer ist der Künstler und wie heißt die Musik?", answer: "Kanye West - Power", image: "" },   // 800 Punkte
    { clip: "SomewhereIbelong5.mp3", full: "SomewhereIbelong.mp3", question: "Wer ist der Künstler und wie heißt die Musik?", answer: "Linkin Park - Somewhere I Belong", image: "" },   // 1000 Punkte
  ],

};
