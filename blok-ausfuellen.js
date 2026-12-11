/* BLok ausfüllen – läuft auf der BLok-Seite "Berichtsheft – Woche" (Desktop-Version).
   Bekommt die Woche aus der Berichtsheft-App (JSON) und trägt sie Feld für Feld ein.
   Sicherheit: drückt nie Enter, klickt nie "Freigeben", schickt das Formular nie ab.
   Normal: füllt nur LEERE Tage (oder macht einen angefangenen Tag fertig). Kann gefahrlos mehrmals laufen.
   daten.aendern = ["mo","di"] (oder opt.aendern): diese Tage werden so geändert, dass sie genau wie in der App
   aussehen – auch wenn in BLok schon etwas steht (Zeilen ändern, hinzufügen, überzählige löschen).
   Blättert selbst zur richtigen Woche (nur Wochen-Pfeile, nichts speichern).
   Aufruf: blokAusfuellen(daten, {probe:true}) zeigt nur, was passieren würde. */
async function blokAusfuellen(daten, opt) {
  opt = opt || {};
  const TAGE = { mo: "monday", di: "tuesday", mi: "wednesday", do: "thursday", fr: "friday" };
  const NAME = { mo: "Mo", di: "Di", mi: "Mi", do: "Do", fr: "Fr" };
  const aendern = new Set(opt.aendern || daten.aendern || []);
  const log = [];
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || "").replace(/\s+/g, " ").trim();

  // Wartet, bis BLok die Speicherung (Wicket-AJAX) bestätigt hat
  if (!window.__blokZaehler) {
    window.__blokZaehler = { n: 0 };
    try { Wicket.Event.subscribe("/ajax/call/complete", () => window.__blokZaehler.n++); } catch (e) {}
  }
  function warteAufBlok(max) {
    const start = window.__blokZaehler.n, bis = Date.now() + (max || 6000);
    return new Promise(res => {
      const pruefe = () => (window.__blokZaehler.n > start || Date.now() > bis) ? res() : setTimeout(pruefe, 100);
      pruefe();
    });
  }
  async function tippen(el, wert) {
    el.focus();
    el.value = wert;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    const warten = warteAufBlok();
    el.dispatchEvent(new FocusEvent("blur"));       // BLok speichert beim Verlassen des Feldes
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await warten;
    await pause(150);
  }
  async function auswaehlen(sel, text) {
    const opt = [...sel.options].find(o => norm(o.text) === norm(text));
    if (!opt || sel.value === opt.value) return false;
    sel.value = opt.value;
    const warten = warteAufBlok();
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await warten;
    await pause(300);
    return true;
  }
  const auswahlText = name => { const s = document.querySelector(`select[name="${name}"]`); return s && s.selectedIndex >= 0 ? norm(s.options[s.selectedIndex].text) : ""; };
  const zeilen = tag => {
    const t = [...document.querySelectorAll(`textarea[name^="tableComp:${tag}:inputs:"][name$=":report"]`)];
    return t.map(ta => ({ text: ta, std: document.querySelector(`input[name="${ta.name.replace(/:report$/, ":has")}"]`) }));
  };
  const zeitFuerBlok = z => { const m = String(z).match(/^(\d+):(\d{2})$/); return m ? `${m[1]}h:${m[2]}min` : z; };
  const zeitAusBlok = s => { const m = String(s || "").match(/(\d+)\s*h\s*:\s*(\d+)/); return m ? `${+m[1]}:${m[2].padStart(2, "0")}` : "0:00"; };
  async function zeileLoeschen(z) {
    const tr = z.text.closest("tr");
    const knopf = tr && tr.querySelector("a.new_activity_delete");
    if (!knopf) return false;
    window.removalInProgress = false;
    const warten = warteAufBlok(8000);
    knopf.click();
    await warten;
    await pause(500);
    window.removalInProgress = false;
    return true;
  }
  async function zeileAnlegen(tag) {
    const plus = document.querySelector(`a[name="tableComp:${tag}:addRow"]`);
    if (!plus) return false;
    const warten = warteAufBlok();
    plus.click();
    await warten;
    await pause(400);
    return true;
  }

  // --- Richtige Seite? ---
  if (!document.querySelector('select[name="tableComp:monday:trspaceplus:location"]')) {
    return "Das ist nicht die Wochenansicht von BLok. Öffne in BLok „Berichtsheft“ (Desktop-Version) und starte nochmal.";
  }
  // --- Zur richtigen Woche blättern (nur die Pfeile, nichts wird gespeichert) ---
  const vonSeite = () => (document.body.innerText.match(/vom\s*(\d\d\.\d\d\.\d{4})/) || [])[1];
  const alsDatum = s => { const t = String(s || "").match(/(\d\d)\.(\d\d)\.(\d{4})/); return t ? new Date(+t[3], +t[2] - 1, +t[1]) : null; };
  if (daten.von && vonSeite() !== daten.von) {
    const ziel = alsDatum(daten.von);
    for (let schritt = 0; schritt < 60 && ziel && vonSeite() !== daten.von; schritt++) {
      const jetzt = alsDatum(vonSeite());
      if (!jetzt) break;
      const link = document.querySelector(`a[href*="calSwitch-week${ziel < jetzt ? "Before" : "After"}"]`);
      if (!link) break;
      const alt = vonSeite();
      link.click();
      for (let i = 0; i < 120 && vonSeite() === alt; i++) await pause(150);
      await pause(500);
    }
    if (vonSeite() !== daten.von) {
      return `Falsche Woche: Ich habe die Woche ab ${daten.von} in BLok nicht gefunden. Blättere in BLok zur richtigen Woche und starte nochmal.`;
    }
  }

  for (const k of ["mo", "di", "mi", "do", "fr"]) {
    const soll = daten.tage && daten.tage[k];
    if (!soll) continue;
    const tag = TAGE[k], n = NAME[k];
    const status = soll.status || "Anwesend";
    const wunsch = status === "Anwesend" ? (soll.zeilen || []).filter(z => norm(z[0])) : [];
    let ist = zeilen(tag);
    const gefuellt = ist.filter(z => norm(z.text.value));

    if (aendern.has(k)) {
      // ---------- Tag genau so machen wie in der App ----------
      if (soll.vorschlag) { log.push(`${n}: noch ein Vorschlag – erst in der App prüfen und „Passt ✓“ tippen`); continue; }
      if (status === "Anwesend" && !wunsch.length) { log.push(`${n}: in der App leer – in BLok nicht verändert`); continue; }
      const istText = gefuellt.map(z => norm(z.text.value) + " " + zeitAusBlok(z.std && z.std.value));
      const sollText = wunsch.map(z => norm(z[0]) + " " + z[1]);
      const gleich = istText.length === sollText.length && istText.every((t, i) => t === sollText[i])
        && auswahlText(`tableComp:${tag}:trspaceplus:presence`) === norm(status)
        && (!soll.ort || auswahlText(`tableComp:${tag}:trspaceplus:location`) === norm(soll.ort));
      if (gleich) { log.push(`${n}: schon genau so in BLok`); continue; }
      if (opt.probe) {
        log.push(status !== "Anwesend" ? `${n}: würde ändern auf ${status}`
          : `${n}: würde ändern (${gefuellt.length} → ${wunsch.length} Zeilen): ${wunsch.map(z => z[0] + " " + z[1]).join(", ")} (${soll.ort})`);
        continue;
      }
      const presence = document.querySelector(`select[name="tableComp:${tag}:trspaceplus:presence"]`);
      if (presence) await auswaehlen(presence, status);
      const ort = document.querySelector(`select[name="tableComp:${tag}:trspaceplus:location"]`);
      if (ort && soll.ort) await auswaehlen(ort, soll.ort);
      if (status !== "Anwesend") { log.push(`${n}: geändert auf ${status}`); continue; }
      // überzählige Zeilen von hinten löschen
      for (let versuch = 0; zeilen(tag).length > Math.max(1, wunsch.length) && versuch < 15; versuch++) {
        const alle = zeilen(tag);
        if (!(await zeileLoeschen(alle[alle.length - 1]))) { log.push(`${n}: „Eintrag löschen“ nicht gefunden`); break; }
      }
      for (let versuch = 0; zeilen(tag).length < wunsch.length && versuch < 12; versuch++) {
        if (!(await zeileAnlegen(tag))) { log.push(`${n}: „Zeile hinzufügen“ nicht gefunden`); break; }
      }
      ist = zeilen(tag);
      for (let i = 0; i < wunsch.length && i < ist.length; i++) {
        if (norm(ist[i].text.value) !== norm(wunsch[i][0])) await tippen(ist[i].text, wunsch[i][0]);
        ist = zeilen(tag);
        if (ist[i].std && norm(ist[i].std.value) !== zeitFuerBlok(wunsch[i][1])) await tippen(ist[i].std, wunsch[i][1]);
        ist = zeilen(tag);
      }
      log.push(`${n}: geändert (${wunsch.length} Zeilen)`);
      continue;
    }

    // ---------- Normal: nur leere Tage ausfüllen ----------
    if (status === "Anwesend" && !wunsch.length) continue;
    // Schon (anders) ausgefüllt? Dann nicht anfassen.
    const passtAnfang = gefuellt.every((z, i) => wunsch[i] && norm(z.text.value) === norm(wunsch[i][0]));
    if (gefuellt.length && (!passtAnfang || gefuellt.length >= wunsch.length)) {
      log.push(`${n}: ${passtAnfang ? "schon fertig" : "war schon ausgefüllt – nicht verändert"}`);
      continue;
    }
    // In BLok noch leer, aber in der App nur ein Vorschlag und nicht bestätigt -> nicht eintragen
    if (soll.vorschlag) { log.push(`${n}: noch ein Vorschlag – erst in der App prüfen und „Passt ✓“ tippen`); continue; }
    if (opt.probe) { log.push(`${n}: würde eintragen: ${wunsch.map(z => z[0] + " " + z[1]).join(", ")} (${soll.ort}, ${status})`); continue; }

    const presence = document.querySelector(`select[name="tableComp:${tag}:trspaceplus:presence"]`);
    if (presence) await auswaehlen(presence, status);
    const ort = document.querySelector(`select[name="tableComp:${tag}:trspaceplus:location"]`);
    if (ort && soll.ort) await auswaehlen(ort, soll.ort);
    if (status !== "Anwesend") { log.push(`${n}: ${status}`); continue; }

    // Fehlende Zeilen anlegen
    for (let versuch = 0; zeilen(tag).length < wunsch.length && versuch < 12; versuch++) {
      if (!(await zeileAnlegen(tag))) { log.push(`${n}: „Zeile hinzufügen“ nicht gefunden`); break; }
    }
    ist = zeilen(tag);
    for (let i = 0; i < wunsch.length && i < ist.length; i++) {
      if (norm(ist[i].text.value) !== norm(wunsch[i][0])) await tippen(ist[i].text, wunsch[i][0]);
      ist = zeilen(tag);
      if (ist[i].std && norm(ist[i].std.value) !== zeitFuerBlok(wunsch[i][1])) await tippen(ist[i].std, wunsch[i][1]);
      ist = zeilen(tag);
    }
    log.push(`${n}: eingetragen (${wunsch.length} Zeilen)`);
  }
  return log.join("\n") + (opt.probe ? "" : "\n\nBitte kurz prüfen. Freigeben machst du selbst.");
}
