/* Schulthemen aus WebUntis holen – läuft auf einer WebUntis-Seite, auf der man angemeldet ist.
   Liest nur (Stundenplan + "Lehrstoff" jeder Stunde), ändert nichts.
   untisThemen("2026-12-07") -> {von:"07.12.2026", tage:{mo:[["Religionslehre: Thema","2:00"],...], ...}} */
async function untisThemen(montagISO) {
  const KURZ = ["mo", "di", "mi", "do", "fr"];
  const pad = n => String(n).padStart(2, "0");
  const basis = location.pathname.startsWith("/WebUntis") || location.host.includes("webuntis") ? "/WebUntis" : "";
  const tokenAntwort = await fetch(basis + "/api/token/new", { credentials: "include" });
  if (!tokenAntwort.ok) throw new Error("Nicht bei WebUntis angemeldet. Bitte erst anmelden.");
  const token = (await tokenAntwort.text()).trim();
  if (!token || /[\s<>"]/.test(token) || token.length > 4000) throw new Error("Nicht bei WebUntis angemeldet. Bitte erst anmelden.");
  const kopf = { Authorization: "Bearer " + token };
  const holen = async url => {
    const r = await fetch(basis + url, { headers: kopf, credentials: "include" });
    if (!r.ok) throw new Error("WebUntis antwortet nicht (" + r.status + ")");
    return r.json();
  };

  const appDaten = await holen("/api/rest/view/v1/app/data");
  const person = appDaten.user && appDaten.user.person;
  if (!person) throw new Error("Benutzer in WebUntis nicht gefunden. Bitte neu anmelden.");
  const rolle = (appDaten.user.roles || []).includes("STUDENT") ? "STUDENT" : "STUDENT";

  const m = String(montagISO).match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (!m) throw new Error("Falsches Datum");
  const montag = new Date(+m[1], +m[2] - 1, +m[3]);
  const freitag = new Date(montag); freitag.setDate(montag.getDate() + 4);
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

  const plan = await holen(`/api/rest/view/v1/timetable/entries?start=${iso(montag)}&end=${iso(freitag)}` +
    `&format=4&resourceType=${rolle}&resources=${person.id}&periodTypes=&timetableType=MY_TIMETABLE`);

  const tage = {};
  for (const tag of plan.days || []) {
    const d = new Date(tag.date + "T12:00:00");
    const k = KURZ[(d.getDay() + 6) % 7];
    if (!k) continue;
    for (const e of tag.gridEntries || []) {
      if (/CANCEL/i.test(e.status || "")) continue;            // ausgefallene Stunden nicht eintragen
      const pos = [e.position1, e.position2, e.position3, e.position4, e.position5].flat().filter(Boolean);
      const fachEl = pos.find(p => p.current && p.current.type === "SUBJECT");
      const fach = fachEl ? (fachEl.current.longName || fachEl.current.shortName) : (e.lessonText || "Unterricht");
      const start = e.duration && e.duration.start, ende = e.duration && e.duration.end;
      if (!start || !ende) continue;
      let thema = "";
      try {
        const det = await holen(`/api/rest/view/v2/calendar-entry/detail?elementId=${person.id}&elementType=5` +
          `&startDateTime=${start.slice(0, 16)}:00&endDateTime=${ende.slice(0, 16)}:00&homeworkOption=DUE`);
        const eintrag = (det.calendarEntries || []).find(c => c.subject && fach.includes(c.subject.longName || "")) || (det.calendarEntries || [])[0];
        thema = String((eintrag && eintrag.teachingContent) || "").replace(/\s+/g, " ").trim();
      } catch (x) { /* ohne Thema weiter */ }
      const minuten = (new Date(ende) - new Date(start)) / 60000;
      const stunden = Math.max(1, Math.round(minuten / 45));     // Doppelstunde (90 min) = 2 Stunden, wie im Berichtsheft
      const text = thema ? fach + ": " + thema : fach;
      const liste = (tage[k] = tage[k] || []);
      const letzte = liste[liste.length - 1];
      if (letzte && letzte[0] === text) letzte[1] = (parseInt(letzte[1], 10) + stunden) + ":00";  // gleiche Stunde direkt danach -> zusammenfassen
      else liste.push([text, stunden + ":00"]);
    }
  }
  return { von: pad(montag.getDate()) + "." + pad(montag.getMonth() + 1) + "." + montag.getFullYear(), tage };
}
