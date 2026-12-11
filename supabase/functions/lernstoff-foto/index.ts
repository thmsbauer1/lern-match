/* lernstoff-foto – macht aus Fotos von Schulbuch- oder Heftseiten (oder nur aus einem Thema) Übungsaufgaben für Lern-Match.
   Fächer: deutsch (Auswahlfragen, Lückenwörter, Fehlerwörter, Groß/klein, Lesetexte mit Fragen),
   englisch mit art "vokabeln" (Vokabeln mit Beispielsatz und Merkhilfe) oder art "aufgaben" (Lesetexte mit Fragen, Grammatik),
   mathe (Aufgaben mit Zahl als Antwort oder Auswahl). "fokus" = Wunsch der Eltern zu Schwerpunkt und Übungsform, hat Vorrang.
   Die Antwort ist nur ein Vorschlag: Im Lernweg prüft ein Familienmitglied jede Aufgabe, bevor sie gespeichert wird.
   Aufruf nur für angemeldete Familienmitglieder (eigene Prüfung unten, deshalb verify_jwt = false).
   Der Anthropic-Schlüssel liegt als Secret ANTHROPIC_API_KEY in Supabase, nie im Code. */

const MODEL = "claude-sonnet-5-5";
const MAX_PER_DAY = 30; /* Schutz gegen versehentliche Dauerschleifen, gezählt werden nur erfolgreiche Lesungen */
const MAX_IMAGES = 8;
const MAX_TOTAL_CHARS = 14_000_000;
const MAX_IMAGE_CHARS = 2_800_000;
const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const FAECHER = ["deutsch", "englisch", "mathe"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const KIND = `Philip ist zehn Jahre alt und geht in die 5. Klasse einer Gesamtschule in NRW (Montessori-Schule, Ziel gymnasialer Zweig).
Schulbücher: Deutschbuch Gymnasium G9 (Cornelsen), Dreifach Mathe 5 (Cornelsen), Englisch Orange Line 1 (Klett).
Er übt täglich mit der App „Lern-Match“ im Tennis-Look (die Tennisbälle Ace und Lobbi). Er liebt Tennis.`;

const ALLGEMEIN = `Du hilfst einer Familie, neuen Schulstoff in Lern-Match zu übernehmen. ${KIND}

Du bekommst Fotos von Schulbuch-, Arbeitsheft- oder Heftseiten, manchmal auch nur ein Thema und eine Notiz der Eltern.
Erstelle daraus Übungsaufgaben im vorgegebenen JSON-Format. Ein Elternteil prüft jede Aufgabe, bevor Philip sie bekommt.

Grundsätze:
- Halte dich an den Stoff auf den Fotos (Regeln, Beispiele, Wörter, Aufgabentypen). Wenn nur ein Thema ohne Foto kommt, bleib beim üblichen Stoff der 5. Klasse zu diesem Thema.
- Jede Aufgabe muss eindeutig genau EINE richtige Lösung haben. Prüfe jede Lösung zweimal. Lieber weniger Aufgaben als eine falsche.
- Kindgerechte, kurze Sätze. Beispiele dürfen ab und zu aus Philips Welt kommen (Tennis, Schule, Familie, Freunde), müssen aber nicht.
- Falsche Antwortmöglichkeiten sollen typische Fehler von Kindern sein, keine Quatsch-Antworten.
- "tipp" erklärt kurz die Regel oder den Lösungsweg (ein bis zwei Sätze), so dass Philip daraus lernt. Nicht einfach die Lösung wiederholen.
- "titel": kurzer Name für das Lernpaket, z. B. „Satzglieder: Subjekt und Prädikat (S. 112–113)“. Seitenzahlen nur, wenn sie auf den Fotos zu sehen sind.
- "erkannt": ein Satz, was auf den Fotos zu sehen ist (für die Eltern).
- "hinweis": was unlesbar war, was du weggelassen hast oder worauf die Eltern achten sollten. Leer, wenn nichts.
- Wenn die Fotos nichts mit dem Fach zu tun haben oder nichts zu erkennen ist: leere Aufgabenliste und Erklärung im "hinweis".`;

const DEUTSCH = `Fach: Deutsch. Mische passend zum Stoff diese Aufgabentypen:
- "frage": Auswahlfrage mit 2 bis 4 Antworten in "optionen"; "richtig" ist die Position der richtigen Antwort (0 = erste). Für Grammatik, Satzglieder, Wortarten, Zeitformen, Satzzeichen, Kommasetzung, Wortfelder, Textsorten, Fachbegriffe usw. Die Frage steht in "frage". Bei Lücken in einem Satz schreibe ___ für die Lücke.
- "luecke": Rechtschreibwort mit fehlenden Buchstaben. "wort" = das ganze, richtig geschriebene Wort, "buchstaben" = der fehlende Teil (muss genau so im Wort vorkommen, z. B. Wort „Fahrrad“, Buchstaben „hr“), "optionen" = 2 oder 3 Schreibweisen für die Lücke inklusive der richtigen (z. B. ["h","hr","r"]), "richtig" = Position der richtigen.
- "fehlerwort": "optionen" = drei Wörter, genau eines ist falsch geschrieben (ein typischer Kinderfehler). "richtig" = Position des FALSCHEN Wortes, "korrektur" = wie es richtig geschrieben wird.
- "gross": "frage" = ein Satz, in dem genau ein Wort fälschlich kleingeschrieben ist. "optionen" = drei kleingeschriebene Wörter aus dem Satz, eines davon ist das, das man großschreiben muss. "richtig" = dessen Position.
- "geschichte": Lesetext mit Verständnisfragen – nur wenn auf den Fotos ein Lesetext steht oder die Eltern es im Fokus wünschen. "frage" = kurzer Titel, "text" = der Text (Absätze mit Zeilenumbruch), "fragen" = 3 bis 5 Fragen, je mit 3 Antworten in "optionen", "richtig" und "tipp" (wo im Text die Antwort steht).
- "bereich": kurzer Name des Themas, z. B. „Kommasetzung“, „Satzglieder“, „Wörter mit h“, „Lesen“. Gleiche Themen bekommen genau denselben Namen.
Felder, die ein Typ nicht braucht, bleiben leer ("" bzw. []).`;

const ENGLISCH = `Fach: Englisch. Es geht um Vokabeln (Abfrage Deutsch → Englisch).
- Übernimm ALLE Vokabeln der Vokabelseiten in der Reihenfolge des Buchs. Bei anderen Seiten (Texte, Übungen): die neuen, wichtigen Wörter.
- "de": die deutsche Bedeutung so wie im Buch. Wenn das englische Wort sonst nicht eindeutig ist, eine kleine Hilfe in Klammern, z. B. „spielen (Spiel, Sport)“ oder „ein / eine (vor Mitlaut: ___ book)“.
- "en": die englische Lösung; weitere richtige Schreibweisen als weitere Einträge (z. B. ["it's","it is"]). Verben mit „to“ wie im Buch.
- "notiz": nur bei Besonderheiten (Aussprache, unregelmäßige Mehrzahl), sonst leer.
- "satz_de" und "satz_en": ein kurzer Beispielsatz auf Deutsch und Englisch; das Wort in beiden Sätzen mit Sternchen markieren, z. B. „Ich spiele *jeden Tag* Tennis.“ / „I play tennis *every day*.“ Nur Wörter und Grammatik, die ein Kind nach einem halben Jahr Englisch versteht.
- "merkhilfe": eine kurze Eselsbrücke oder Besonderheit (Ähnlichkeit zum Deutschen, Aussprache, Schreibfalle).
Die Felder für Deutsch- und Matheaufgaben bleiben leer.`;

const ENGLISCH_AUFGABEN = `Fach: Englisch – Aufgaben (KEINE Vokabelabfrage, die gibt es extra). Philip soll Englisch anwenden: Texte verstehen, Fragen beantworten, Grammatik und Satzbau üben.
- "geschichte": ein kurzer englischer Text – kleine Geschichte, Dialog, Nachricht, Steckbrief oder Beschreibung, 50 bis 150 Wörter.
  Steht auf den Fotos ein Lesetext, nimm genau diesen Text (abschreiben, bei sehr langen Texten einen zusammenhängenden Teil) und stelle Fragen dazu wie im Buch.
  Sonst schreibe einen neuen Text zum Stoff der Seiten, gern mit den Figuren aus dem Buch oder aus Philips Welt (Tennis, Schule, Familie).
  Nur Wörter und Grammatik, die bis zu diesen Seiten im Buch vorkamen. "frage" = kurzer Titel, "text" = der Text (Absätze mit Zeilenumbruch).
  "fragen" = 3 bis 5 Verständnisfragen auf Englisch, je mit 3 Antworten in "optionen" und "richtig" (Position). Abwechslungsreich: Who/What/Where/When/Why, „True, false or not in the text?“ (Antworten genau "True", "False", "Not in the text"), Bedeutung eines Wortes im Text. "tipp" auf Deutsch: wo im Text die Antwort steht bzw. warum.
- "frage": eine einzelne Aufgabe zu Grammatik oder Satzbau vom Stoff der Seiten, z. B. Lückensatz „Katie ___ in her room.“ mit ___ für die Lücke und den Antworten ["is","are","am"], „Which question is right?“, richtige Wortstellung. Frage auf Englisch, 2 bis 4 Antworten, "tipp" auf Deutsch mit der Regel.
- "bereich": z. B. „Lesen“, „Simple present“, „Fragen bilden“, „Possessive pronouns“.
- Wenn die Eltern nichts anderes wünschen: etwa die Hälfte als Texte mit Fragen, der Rest einzelne Aufgaben.
Die Felder für Vokabeln, Deutsch- und Matheaufgaben bleiben leer.`;

const MATHE = `Fach: Mathe. Erstelle Aufgaben zum Stoff der Seiten, ähnlich wie die Übungen im Buch, aber mit neuen Zahlen.
- "zahl": Die Antwort ist eine ganze Zahl ab 0 (keine Kommazahlen, keine negativen Zahlen – Philip tippt sie auf einem Ziffernblock). "loesung" = die Zahl, "einheit" = Einheit oder leer (z. B. „cm“, „€“, „min“).
- "frage": Auswahl mit 2 bis 4 Antworten (für Begriffe, Regeln, „Welche Rechnung passt?“, Kommazahlen, Brüche usw.). "richtig" = Position der richtigen Antwort.
- "frage" enthält die Aufgabe (bei Textaufgaben die ganze Geschichte). "tipp" = kurzer Rechenweg, z. B. „Erst die Klammer: 12 − 4 = 8, dann 8 · 5 = 40.“
- "bereich": kurzer Name des Themas, z. B. „Runden“, „Punkt vor Strich“.
- Rechne jede Lösung sorgfältig nach.
Die Felder für Deutsch- und Englischaufgaben bleiben leer.`;

const SCHEMA = {
  type: "object",
  properties: {
    titel: { type: "string" },
    erkannt: { type: "string" },
    hinweis: { type: "string" },
    aufgaben: {
      type: "array",
      items: {
        type: "object",
        properties: {
          typ: { type: "string", enum: ["frage", "luecke", "fehlerwort", "gross", "zahl", "vokabel", "geschichte"] },
          bereich: { type: "string" },
          frage: { type: "string" },
          optionen: { type: "array", items: { type: "string" } },
          richtig: { type: "integer" },
          tipp: { type: "string" },
          wort: { type: "string" },
          buchstaben: { type: "string" },
          korrektur: { type: "string" },
          loesung: { type: "number" },
          einheit: { type: "string" },
          de: { type: "string" },
          en: { type: "array", items: { type: "string" } },
          notiz: { type: "string" },
          satz_de: { type: "string" },
          satz_en: { type: "string" },
          merkhilfe: { type: "string" },
          text: { type: "string" },
          fragen: {
            type: "array",
            items: {
              type: "object",
              properties: { frage: { type: "string" }, optionen: { type: "array", items: { type: "string" } }, richtig: { type: "integer" }, tipp: { type: "string" } },
              required: ["frage", "optionen", "richtig", "tipp"],
              additionalProperties: false,
            },
          },
        },
        required: ["typ", "bereich", "frage", "optionen", "richtig", "tipp", "wort", "buchstaben", "korrektur", "loesung", "einheit", "de", "en", "notiz", "satz_de", "satz_en", "merkhilfe", "text", "fragen"],
        additionalProperties: false,
      },
    },
  },
  required: ["titel", "erkannt", "hinweis", "aufgaben"],
  additionalProperties: false,
};

const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const list = (v: unknown, k: number, n: number) => (Array.isArray(v) ? v : []).map((x) => s(x, n)).filter(Boolean).slice(0, k);

/* Ergebnis prüfen und aufräumen: nur Aufgaben, die in Lern-Match auch funktionieren */
function mc(a: Record<string, unknown>, qMax = 600) {
  const q = s(a.frage, qMax), opt = list(a.optionen, 4, 120), r = Number(a.richtig);
  if (!q || opt.length < 2 || !Number.isInteger(r) || r < 0 || r >= opt.length || new Set(opt).size !== opt.length) return null;
  return { frage: q, optionen: opt, richtig: r, tipp: s(a.tipp, 300) };
}
function clean(fach: string, art: string, a: Record<string, unknown>) {
  const typ = String(a.typ || "");
  const bereich = s(a.bereich, 50) || "Neuer Stoff";
  const tipp = s(a.tipp, 300);
  const opt = list(a.optionen, 4, 120);
  const r = Number(a.richtig);
  const okIdx = Number.isInteger(r) && r >= 0 && r < opt.length && new Set(opt).size === opt.length;
  if (typ === "geschichte" && (fach === "deutsch" || art === "aufgaben")) {
    const text = String(a.text ?? "").trim().slice(0, 2500);
    const fragen = (Array.isArray(a.fragen) ? a.fragen : []).map((f) => mc(f as Record<string, unknown>, 300)).filter(Boolean).slice(0, 8);
    if (text.length < 40 || !fragen.length) return null;
    return { typ, bereich: s(a.bereich, 50) || "Lesen", frage: s(a.frage, 100), text, fragen };
  }
  if (fach === "englisch" && art === "aufgaben") {
    if (typ !== "frage") return null;
    const m = mc(a);
    return m ? { typ, bereich, ...m } : null;
  }
  if (fach === "englisch") {
    const de = s(a.de, 120), en = list(a.en, 4, 80);
    if (!de || !en.length) return null;
    return { typ: "vokabel", de, en, notiz: s(a.notiz, 160), satz_de: s(a.satz_de, 200), satz_en: s(a.satz_en, 200), merkhilfe: s(a.merkhilfe, 200) };
  }
  if (typ === "zahl" && fach === "mathe") {
    const l = Number(a.loesung), q = s(a.frage, 600);
    if (!q || !Number.isFinite(l)) return null;
    if (l < 0 || !Number.isInteger(l)) return null;
    return { typ, bereich, frage: q, loesung: l, einheit: s(a.einheit, 12), tipp };
  }
  if (typ === "frage") {
    const q = s(a.frage, 600);
    if (!q || opt.length < 2 || !okIdx) return null;
    return { typ, bereich, frage: q, optionen: opt, richtig: r, tipp };
  }
  if (fach !== "deutsch") return null;
  if (typ === "luecke") {
    const w = s(a.wort, 40), b = s(a.buchstaben, 10);
    if (!w || !b || !w.includes(b) || opt.length < 2 || !okIdx || opt[r] !== b) return null;
    return { typ, bereich, wort: w, buchstaben: b, optionen: opt, richtig: r, tipp };
  }
  if (typ === "fehlerwort") {
    const k = s(a.korrektur, 40);
    if (opt.length !== 3 || !okIdx || !k || k === opt[r]) return null;
    return { typ, bereich, optionen: opt, richtig: r, korrektur: k, tipp };
  }
  if (typ === "gross") {
    const q = s(a.frage, 300);
    if (!q || opt.length < 2 || !okIdx || !q.split(/[\s.,!?;:„“"]+/).includes(opt[r])) return null;
    return { typ, bereich, frage: q, optionen: opt, richtig: r, tipp };
  }
  return null;
}

/* Abgeschnittenes JSON: bis zur letzten vollständigen Aufgabe kürzen und die Klammern schließen */
function salvage(raw: string): Record<string, unknown> {
  const start = raw.indexOf('"aufgaben"');
  if (start < 0) return {};
  for (let i = raw.lastIndexOf("}"); i > start; i = raw.lastIndexOf("}", i - 1)) {
    try { return JSON.parse(raw.slice(0, i + 1) + "]}"); } catch { /* weiter vorne versuchen */ }
  }
  return {};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Nur POST" }, 405);

  const SB = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("authorization") || "";
  const apikey = req.headers.get("apikey") || "";
  if (!auth.startsWith("Bearer ") || !apikey) return json({ error: "Bitte zuerst anmelden." }, 401);
  const H = { apikey, Authorization: auth, "Content-Type": "application/json" };

  /* 1. Nur angemeldete Familienmitglieder */
  const u = await fetch(`${SB}/auth/v1/user`, { headers: H });
  if (!u.ok) return json({ error: "Anmeldung abgelaufen. Bitte neu anmelden." }, 401);
  const user = await u.json();
  const mr = await fetch(`${SB}/rest/v1/members?select=id&user_id=eq.${user.id}`, { headers: H });
  const members = mr.ok ? await mr.json() : [];
  if (!members.length) return json({ error: "Dieses Konto gehört zu keiner Familie." }, 403);
  const memberId = members[0].id;

  /* 2. Eingabe prüfen */
  let body: { fach?: unknown; art?: unknown; thema?: unknown; notiz?: unknown; fokus?: unknown; test?: unknown; bilder?: unknown; teil?: unknown; teile?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Ungültige Anfrage" }, 400); }
  const fach = FAECHER.includes(String(body.fach)) ? String(body.fach) : "";
  if (!fach) return json({ error: "Bitte ein Fach wählen." }, 400);
  const art = fach === "englisch" && body.art === "aufgaben" ? "aufgaben" : fach === "englisch" ? "vokabeln" : "";
  const thema = s(body.thema, 150), notiz = s(body.notiz, 500), fokus = s(body.fokus, 1000), test = !!body.test;
  /* Viele Fotos schickt der Lernweg in Teilen (je 2–3 Fotos), damit die Antwort nicht zu lang wird */
  const teile = Math.max(1, Math.min(10, Number(body.teile) || 1)), teil = Math.max(1, Math.min(teile, Number(body.teil) || 1));
  const bilder = (Array.isArray(body.bilder) ? body.bilder : [])
    .map((b: { typ?: unknown; daten?: unknown }) => ({ typ: String(b?.typ || ""), daten: String(b?.daten || "") }))
    .filter((b) => MEDIA.includes(b.typ) && b.daten.length > 100 && b.daten.length <= MAX_IMAGE_CHARS && /^[A-Za-z0-9+/=]+$/.test(b.daten.slice(0, 200)));
  if (!bilder.length && !thema && !notiz && !fokus) return json({ error: "Bitte ein Foto aufnehmen oder ein Thema eintragen." }, 400);
  if (bilder.length > MAX_IMAGES) return json({ error: `Höchstens ${MAX_IMAGES} Fotos auf einmal.` }, 400);
  if (bilder.reduce((a, b) => a + b.daten.length, 0) > MAX_TOTAL_CHARS) return json({ error: "Die Fotos sind zusammen zu groß. Bitte weniger Fotos auf einmal." }, 400);

  /* 3. Tageslimit */
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const lr = await fetch(`${SB}/rest/v1/activity_log?select=id&member_id=eq.${memberId}&kind=eq.lernstoff-foto&occurred_at=gte.${start.toISOString()}`, { headers: H });
  const used = lr.ok ? (await lr.json()).length : 0;
  if (used >= MAX_PER_DAY) return json({ error: `Heute wurde schon ${MAX_PER_DAY}-mal Stoff gelesen. Morgen geht's weiter!` }, 429);

  /* 4. KI fragen */
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "Das Foto-Lesen ist noch nicht eingerichtet." }, 500);
  const system = ALLGEMEIN + "\n\n" + (art === "aufgaben" ? ENGLISCH_AUFGABEN : ({ deutsch: DEUTSCH, englisch: ENGLISCH, mathe: MATHE } as Record<string, string>)[fach]);
  const menge = art === "vokabeln"
    ? "Menge: alle Vokabeln dieser Seiten (höchstens 40). Beispielsätze und Merkhilfen kurz halten."
    : art === "aufgaben"
    ? `Menge: ${teile > 1 ? "1 bis 2 Texte mit Fragen und 4 bis 8 einzelne Aufgaben" : test ? "3 bis 4 Texte mit Fragen und 8 bis 12 einzelne Aufgaben" : "2 bis 3 Texte mit Fragen und 6 bis 10 einzelne Aufgaben"} zu diesen Seiten. Tipps kurz halten.`
    : test
      ? `Es steht ein Test an. Decke ALLES ab, was auf diesen Seiten vorkommt (jede Regel, jeden Aufgabentyp), mit ${teile > 1 ? "12 bis 20" : "20 bis 30"} Aufgaben. Tipps kurz halten.`
      : "Menge: 12 bis 20 Aufgaben, je nach Umfang des Stoffs. Tipps kurz halten.";
  const text = [
    thema ? `Thema laut Eltern: ${thema}` : "",
    fokus ? `WICHTIG – Fokus und Übungsform laut Eltern (hat Vorrang vor den Vorgaben zu Mischung und Menge): ${fokus}` : "",
    notiz ? `Notiz der Eltern: ${notiz}` : "",
    bilder.length ? `${bilder.length} Foto(s) anbei.${teile > 1 ? ` Das ist Teil ${teil} von ${teile} eines Stapels Fotos zum selben Thema – erstelle Aufgaben nur zu DIESEN Fotos.` : ""}` : "Kein Foto – erstelle die Aufgaben zum genannten Thema.",
    menge,
  ].filter(Boolean).join("\n");
  const content = [
    ...bilder.map((b) => ({ type: "image", source: { type: "base64", media_type: b.typ, data: b.daten } })),
    { type: "text", text },
  ];
  const ar = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL, max_tokens: 16000, system,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content }],
    }),
  });
  if (!ar.ok) {
    console.error("anthropic", ar.status, await ar.text());
    return json({ error: ar.status === 401 ? "Der KI-Schlüssel ist abgelaufen oder ungültig." : ar.status === 400 ? "Das Lesen geht gerade nicht (Guthaben oder Foto zu groß?)." : "Das Lesen geht gerade nicht. Bitte gleich nochmal versuchen." }, 502);
  }
  const data = await ar.json();
  let out: Record<string, unknown>;
  const raw: string = (data.content || []).find((c: { type: string }) => c.type === "text")?.text || "{}";
  let gekappt = false;
  try {
    out = JSON.parse(raw);
  } catch (e) {
    /* Antwort zu lang und abgeschnitten: alle vollständigen Aufgaben retten */
    out = salvage(raw);
    gekappt = true;
    console.error("parse", data.stop_reason, String(e), "gerettet:", Array.isArray(out.aufgaben) ? out.aufgaben.length : 0);
    if (!Array.isArray(out.aufgaben) || !out.aufgaben.length) return json({ error: "Das Lesen hat nicht geklappt. Bitte nochmal mit weniger Fotos auf einmal versuchen." }, 502);
  }
  const roh = (Array.isArray(out.aufgaben) ? out.aufgaben : []) as Record<string, unknown>[];
  const aufgaben = roh.map((a) => clean(fach, art, a)).filter(Boolean).slice(0, 60);
  await fetch(`${SB}/rest/v1/activity_log`, {
    method: "POST", headers: { ...H, Prefer: "return=minimal" },
    body: JSON.stringify({ member_id: memberId, app: "lernweg", kind: "lernstoff-foto", value: { fach, art, fotos: bilder.length, aufgaben: aufgaben.length, verworfen: roh.length - aufgaben.length, test } }),
  });
  const hinweis = [s(out.hinweis, 600), gekappt ? "Die KI hat nicht alle Aufgaben zu diesen Fotos geschafft. Fehlt etwas, die letzten Seiten bitte nochmal einzeln mit „Seite dazu“ einlesen." : ""].filter(Boolean).join(" ");
  return json({
    fach, art, titel: s(out.titel, 120), erkannt: s(out.erkannt, 400), hinweis, gekappt,
    aufgaben, verworfen: roh.length - aufgaben.length, left: MAX_PER_DAY - used - 1,
  });
});
