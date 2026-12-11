/* BLok lesen – läuft auf der BLok-Seite "Berichtsheft – Woche" (Desktop-Version).
   Liest nur: Tätigkeiten, Stunden, Ort und Status je Tag. Ändert nichts, tippt nichts ein.
   blokLesen()             -> [woche]           nur die offene Woche
   blokLesen({alle:true})  -> [woche, woche…]   blättert bis zum 1. Nachweis zurück und danach wieder vor
   woche = {von:"07.12.2026", nr:15, tage:{mo:{ort,status,zeilen:[["Inspektion","2:00"]]}, …}} */
async function blokLesen(opt) {
  opt = opt || {};
  const TAGE = { mo: "monday", di: "tuesday", mi: "wednesday", do: "thursday", fr: "friday" };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const text = () => document.body.innerText;
  const von = () => (text().match(/vom\s*(\d\d\.\d\d\.\d{4})/) || [])[1];
  const nr = () => +((text().match(/Ausbildungsnachweis Nr\.\s*(\d+)/) || [])[1] || 0);
  const auswahl = name => { const s = document.querySelector(`select[name="${name}"]`); return s && s.selectedIndex >= 0 ? s.options[s.selectedIndex].text.trim() : ""; };
  const zeit = s => { const m = String(s || "").match(/(\d+)\s*h\s*:\s*(\d+)/); return m ? `${+m[1]}:${m[2].padStart(2, "0")}` : "0:00"; };

  if (!document.querySelector('select[name="tableComp:monday:trspaceplus:location"]'))
    throw new Error("In BLok ist die Wochenansicht nicht offen. Tippe in BLok auf „Berichtsheft“ und dann nochmal.");

  function woche() {
    const tage = {};
    for (const [k, t] of Object.entries(TAGE)) {
      const zeilen = [...document.querySelectorAll(`textarea[name^="tableComp:${t}:inputs:"][name$=":report"]`)]
        .map(ta => [ta.value.replace(/\s+/g, " ").trim(), zeit((document.querySelector(`input[name="${ta.name.replace(/:report$/, ":has")}"]`) || {}).value)])
        .filter(z => z[0]);
      tage[k] = { ort: auswahl(`tableComp:${t}:trspaceplus:location`), status: auswahl(`tableComp:${t}:trspaceplus:presence`) || "Anwesend", zeilen };
    }
    return { von: von(), nr: nr(), tage };
  }

  async function blaettern(richtung) {     // "Before" oder "After" – nur blättern, nichts speichern
    const alt = von();
    const link = document.querySelector(`a[href*="calSwitch-week${richtung}"]`);
    if (!link) return false;
    link.click();
    for (let i = 0; i < 120; i++) {
      await pause(150);
      if (von() && von() !== alt) { await pause(500); return true; }
    }
    return false;
  }

  const wochen = [woche()];
  if (opt.alle) {
    let zurueck = 0;
    while (nr() > 1 && zurueck < 80) {
      if (!(await blaettern("Before"))) break;
      zurueck++;
      wochen.push(woche());
    }
    for (let i = 0; i < zurueck; i++) if (!(await blaettern("After"))) break;   // wieder zur Ausgangswoche
  }
  return wochen;
}
