/* Berichtsheft-Helfer – wird per Lesezeichen auf der BLok-Seite gestartet (iPhone/Safari oder PC-Browser).
   Zeigt ein kleines Fenster mit zwei Möglichkeiten:
   - "Woche eintragen": nimmt die in der App kopierte Woche aus der Zwischenablage und trägt sie ein
     (erst Probelauf + Rückfrage; nie Enter, nie "Freigeben").
   - "In App holen": liest Wochen aus BLok (nur lesen) und legt sie zum Einfügen in der App in die Zwischenablage. */
(function () {
  const BASIS = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const ALT = document.getElementById("bh-helfer");
  if (ALT) ALT.remove();

  // ---------- Fenster ----------
  const box = document.createElement("div");
  box.id = "bh-helfer";
  box.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;max-width:480px;margin:0 auto;background:#1c1c1f;color:#fff;" +
    "border-radius:14px;padding:14px;font:15px/1.45 -apple-system,system-ui,sans-serif;box-shadow:0 6px 30px rgba(0,0,0,.45);max-height:80vh;overflow:auto";
  document.body.appendChild(box);
  const knopfStil = "display:block;width:100%;margin:8px 0 0;padding:12px;border-radius:10px;border:0;font:600 15px -apple-system,system-ui,sans-serif;cursor:pointer;";
  const ROT = knopfStil + "background:#e8352b;color:#fff;", GRAU = knopfStil + "background:#3a3a3f;color:#fff;";

  function zeige(titel, text, knoepfe) {
    box.textContent = "";
    const kopf = document.createElement("div");
    kopf.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px";
    const h = document.createElement("b"); h.textContent = titel; h.style.fontSize = "16px";
    const zu = document.createElement("button"); zu.textContent = "✕"; zu.setAttribute("aria-label", "Schließen");
    zu.style.cssText = "background:none;border:0;color:#aaa;font-size:20px;cursor:pointer;padding:0 4px";
    zu.onclick = () => box.remove();
    kopf.append(h, zu); box.append(kopf);
    if (text) { const p = document.createElement("div"); p.style.cssText = "white-space:pre-wrap;margin-top:8px;color:#ddd"; p.textContent = text; box.append(p); }
    (knoepfe || []).forEach(([name, rot, aktion]) => {
      const b = document.createElement("button"); b.textContent = name; b.style.cssText = rot ? ROT : GRAU; b.onclick = aktion; box.append(b);
    });
  }
  const warte = text => zeige("Berichtsheft-Helfer", text, []);

  // ---------- Hilfsskripte nachladen ----------
  function laden(name, test) {
    if (test()) return Promise.resolve();
    return new Promise((ok, fehler) => {
      const s = document.createElement("script");
      s.src = BASIS + name + "?t=" + Date.now();
      s.onload = () => ok(); s.onerror = () => fehler(new Error(name + " konnte nicht geladen werden"));
      document.body.appendChild(s);
    });
  }

  // ---------- Richtige Seite? ----------
  const wochenAnsicht = () => !!document.querySelector('select[name="tableComp:monday:trspaceplus:location"]');
  function seitePruefen() {
    if (wochenAnsicht()) return true;
    const links = [...document.querySelectorAll("a")];
    const desktop = links.find(a => /guiSwitch/.test(a.href || "") && /desktop|klassisch|vollversion/i.test(a.textContent));
    const heft = links.find(a => /level1lv-1-id-link/.test(a.href || ""));
    if (/login/.test(location.pathname) || document.querySelector('input[type="password"]')) {
      zeige("Berichtsheft-Helfer", "Melde dich zuerst bei BLok an. Danach öffne „Berichtsheft“ und tippe nochmal auf das Lesezeichen.");
    } else if (desktop) {
      zeige("Berichtsheft-Helfer", "BLok zeigt gerade die Handy-Ansicht. Der Helfer braucht die normale Ansicht. Danach bitte nochmal auf das Lesezeichen tippen.",
        [["Zur normalen Ansicht wechseln", true, () => { box.remove(); desktop.click(); }]]);
    } else if (heft) {
      zeige("Berichtsheft-Helfer", "Öffne zuerst die Wochenansicht. Danach bitte nochmal auf das Lesezeichen tippen.",
        [["Berichtsheft öffnen", true, () => { box.remove(); heft.click(); }]]);
    } else if (!/online-ausbildungsnachweis|blok/i.test(location.host + location.pathname)) {
      zeige("Berichtsheft-Helfer", "Das ist nicht BLok. Öffne BLok in Safari, geh auf „Berichtsheft“ und tippe dort auf das Lesezeichen.");
    } else {
      zeige("Berichtsheft-Helfer", "Öffne in BLok oben „Berichtsheft“ (Wochenansicht). Danach bitte nochmal auf das Lesezeichen tippen.");
    }
    return false;
  }

  // ---------- Zwischenablage ----------
  async function lesenAblage() { try { return await navigator.clipboard.readText(); } catch (e) { return ""; } }
  async function schreibenAblage(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;left:-9999px;top:0"; document.body.appendChild(t);
    t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} t.remove(); return ok;
  }
  function wocheAusText(text) {
    if (!/BERICHTSHEFT-WOCHE/.test(text || "")) return null;
    try { const d = JSON.parse(text.slice(text.indexOf("{"))); return d && d.tage ? d : null; } catch (e) { return null; }
  }

  // ---------- Woche eintragen ----------
  async function eintragenStart() {
    let daten = wocheAusText(await lesenAblage());
    if (!daten) return einfuegenFeld();
    probelauf(daten);
  }
  function einfuegenFeld() {
    zeige("Woche eintragen", "Tippe lange ins Feld und dann auf „Einsetzen“. Vorher in der App auf „📋 Woche für BLok kopieren“ tippen.");
    const t = document.createElement("textarea");
    t.style.cssText = "width:100%;box-sizing:border-box;min-height:70px;margin-top:8px;border-radius:8px;border:0;padding:8px;font:14px -apple-system,system-ui,sans-serif;color:#000;background:#fff";
    box.append(t);
    const b = document.createElement("button"); b.textContent = "Weiter"; b.style.cssText = ROT;
    b.onclick = () => { const d = wocheAusText(t.value); if (d) probelauf(d); else { t.value = ""; t.placeholder = "Das ist keine Woche aus der App. Bitte nochmal kopieren."; } };
    box.append(b);
    t.focus();
  }
  function alleTageAendern(daten) {
    return ["mo", "di", "mi", "do", "fr"].filter(k => {
      const t = daten.tage[k];
      return t && !t.vorschlag && (t.status !== "Anwesend" || (t.zeilen || []).length);
    });
  }
  async function probelauf(daten) {
    if (daten.fragen && !daten.aendern) {
      delete daten.fragen;
      return zeige("Woche ab " + daten.von, "Was soll mit Tagen passieren, die in BLok schon ausgefüllt sind?", [
        ["Nur leere Tage eintragen", true, () => probelauf(daten)],
        ["Alle Tage so ändern wie in der App", false, () => { daten.aendern = alleTageAendern(daten); probelauf(daten); }],
      ]);
    }
    warte("Prüfe die Woche ab " + daten.von + " …");
    try {
      await laden("blok-ausfuellen.js", () => typeof window.blokAusfuellen === "function");
      const probe = await window.blokAusfuellen(daten, { probe: true });
      if (/^(Falsche Woche|Das ist nicht)/.test(probe)) return zeige("Woche eintragen", probe, [["Schließen", false, () => box.remove()]]);
      const machtWas = /würde (eintragen|ändern)/.test(probe), aendert = /würde ändern/.test(probe);
      zeige(aendert ? "In BLok ändern?" : "In BLok eintragen?",
        probe + (machtWas ? (aendert ? "\n\nWas in BLok an diesen Tagen steht, wird ersetzt. " : "\n\n") + "Es wird nicht freigegeben." : "\n\nEs gibt nichts zu tun."),
        machtWas ? [[aendert ? "Ja, ändern" : "Ja, eintragen", true, () => eintragen(daten)], ["Abbrechen", false, () => box.remove()]] : [["Schließen", false, () => box.remove()]]);
    } catch (e) { zeige("Fehler", e.message, [["Schließen", false, () => box.remove()]]); }
  }
  async function eintragen(daten) {
    warte("Trage ein … bitte nichts antippen.");
    try {
      const ergebnis = await window.blokAusfuellen(daten, {});
      zeige("Fertig", ergebnis, [["Schließen", false, () => box.remove()]]);
    } catch (e) { zeige("Fehler", e.message, [["Schließen", false, () => box.remove()]]); }
  }

  // ---------- In App holen ----------
  async function holen(alle) {
    warte(alle ? "Lese alle Wochen aus BLok … das dauert etwa eine halbe Minute. Bitte nichts antippen." : "Lese die Woche aus BLok …");
    try {
      await laden("blok-lesen.js", () => typeof window.blokLesen === "function");
      const wochen = await window.blokLesen({ alle: alle });
      const text = "BERICHTSHEFT-BLOK " + JSON.stringify(wochen);
      // Kopieren braucht ein Antippen (Safari erlaubt es sonst nicht)
      zeige("Gelesen: " + wochen.length + (wochen.length === 1 ? " Woche" : " Wochen"),
        "Tippe auf „Kopieren“. Dann öffne die Berichtsheft-App und tippe dort auf „📥 Aus BLok einfügen“.",
        [["Kopieren", true, async () => {
          const ok = await schreibenAblage(text);
          zeige(ok ? "Kopiert ✓" : "Kopieren ging nicht", ok ? "Jetzt in der Berichtsheft-App auf „📥 Aus BLok einfügen“ tippen." : "Bitte nochmal versuchen.",
            [["Schließen", false, () => box.remove()]]);
        }]]);
    } catch (e) { zeige("Fehler", e.message, [["Schließen", false, () => box.remove()]]); }
  }

  // ---------- WebUntis: Schulthemen holen (nur lesen) ----------
  function montagISO(wochenZurueck) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * wochenZurueck);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  // ab = wie viele Wochen zurück die neueste Woche ist, anzahl = wie viele Wochen (älteste zuerst)
  function themenHolen(ab, anzahl) {
    const liste = [];
    for (let i = ab + (anzahl || 1) - 1; i >= ab; i--) liste.push(montagISO(i));
    return themenHolenListe(liste);
  }
  // Die App hat beim Tippen auf „🏫 Schulthemen holen“ die fehlenden Wochen in die Zwischenablage gelegt
  async function fehlendeHolen() {
    const text = await lesenAblage();
    let wunsch = null;
    if (/BERICHTSHEFT-UNTISWUNSCH/.test(text || "")) { try { wunsch = JSON.parse(text.slice(text.indexOf("{"))); } catch (e) {} }
    const liste = wunsch && Array.isArray(wunsch.wochen) ? wunsch.wochen.filter(w => /^\d{4}-\d\d-\d\d$/.test(w)).slice(-20) : [];
    if (!liste.length) {
      return zeige("Welche Wochen?", "Ich weiß nicht, welche Wochen in der App fehlen. Tippe zuerst in der Berichtsheft-App auf „🏫 Schulthemen holen“ – oder wähle hier selbst:", [
        ["Diese Woche", false, () => themenHolen(0, 1)],
        ["Letzte 4 Wochen", false, () => themenHolen(0, 4)],
        ["Letzte 12 Wochen", false, () => themenHolen(0, 12)],
      ]);
    }
    themenHolenListe(liste);
  }
  async function themenHolenListe(liste) {
    const anzahl = liste.length;
    warte("Hole die Schulthemen aus WebUntis …");
    try {
      await laden("untis-themen.js", () => typeof window.untisThemen === "function");
      const wochen = [];
      for (let i = 0; i < anzahl; i++) {
        if (anzahl > 1) warte("Hole die Schulthemen aus WebUntis … Woche " + (i + 1) + " von " + anzahl + ". Bitte nichts antippen.");
        const w = await window.untisThemen(liste[i]);
        if (Object.keys(w.tage || {}).length) wochen.push(w);
      }
      if (!wochen.length) return zeige("Keine Schulstunden", "In " + (anzahl > 1 ? "diesen Wochen" : "dieser Woche") + " habe ich keinen Unterricht gefunden.", [["Schließen", false, () => box.remove()]]);
      const NAMEN = { mo: "Mo", di: "Di", mi: "Mi", do: "Do", fr: "Fr" };
      const daten = wochen.length === 1 ? wochen[0] : wochen;
      const uebersicht = wochen.length === 1
        ? Object.keys(wochen[0].tage).map(k => NAMEN[k] + ": " + wochen[0].tage[k].map(z => z[0] + " (" + z[1] + ")").join(", ")).join("\n")
        : wochen.map(w => "Woche ab " + w.von + ": " + Object.keys(w.tage).map(k => NAMEN[k]).join(", ")).join("\n");
      const text = "BERICHTSHEFT-UNTIS " + JSON.stringify(daten);
      zeige(wochen.length === 1 ? "Schulthemen ab " + wochen[0].von : "Schulthemen aus " + wochen.length + " Wochen",
        uebersicht + "\n\nTippe auf „Kopieren“. Dann zurück in die Berichtsheft-App und dort auf „📥 Themen einfügen“ (oder „📥 Aus BLok einfügen“) tippen.",
        [["Kopieren", true, async () => {
          const ok = await schreibenAblage(text);
          zeige(ok ? "Kopiert ✓" : "Kopieren ging nicht", ok ? "Jetzt in der Berichtsheft-App auf „📥 Aus BLok einfügen“ tippen." : "Bitte nochmal versuchen.",
            [["Schließen", false, () => box.remove()]]);
        }]]);
    } catch (e) {
      zeige("Hat nicht geklappt", /angemeldet/.test(e.message) ? "Du bist in WebUntis nicht angemeldet. Melde dich an und tippe dann nochmal auf das Lesezeichen."
        : e.message + "\n\nMelde dich in WebUntis neu an und tippe dann nochmal auf das Lesezeichen.", [["Schließen", false, () => box.remove()]]);
    }
  }

  // ---------- Start ----------
  if (/webuntis/i.test(location.host)) {
    zeige("Berichtsheft-Helfer (WebUntis)", "Welche Schulthemen soll ich holen?", [
      ["Fehlende Wochen holen (aus der App)", true, fehlendeHolen],
      ["Diese Woche", false, () => themenHolen(0, 1)],
      ["Letzte Woche", false, () => themenHolen(1, 1)],
      ["Mehrere Wochen …", false, () => zeige("Mehrere Wochen", "Wie weit zurück? (Die aktuelle Woche ist dabei.)", [
        ["Letzte 2 Wochen", false, () => themenHolen(0, 2)],
        ["Letzte 4 Wochen", false, () => themenHolen(0, 4)],
        ["Letzte 8 Wochen", false, () => themenHolen(0, 8)],
        ["Letzte 12 Wochen", false, () => themenHolen(0, 12)],
      ])],
    ]);
    return;
  }
  if (!seitePruefen()) return;
  zeige("Berichtsheft-Helfer", "Was möchtest du machen?", [
    ["Woche eintragen (App → BLok)", true, eintragenStart],
    ["Diese Woche in App holen", false, () => holen(false)],
    ["Alle Wochen in App holen", false, () => holen(true)],
  ]);
})();
