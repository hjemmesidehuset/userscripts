/*!
 * MECC Chatbot Widget v18
 * Selvstendig chatbot for MECC AS - byggesak / RIB / brann / ARK / totalentreprenør
 *
 * Bruk: <script src="mecc-chatbot.js"></script> nederst i <body> på nettsiden.
 *
 * Hovedstruktur (for redigering i VS Code):
 *   1. KONFIGURASJON       - farger, e-post, brand
 *   2. BAEREVEGG_SVAR      - dynamiske svar for bærevegg + boligtype
 *   3. MATRISE             - tiltak x boligtype -> svar-id
 *   4. SVAR                - svar-tekster brukt av MATRISE
 *   5. KB                  - kunnskapsbase for fritekstsøk
 *   6. TILTAK_OPTS         - knapper i veiviseren
 *   7. BOLIG_OPTS          - boligtype-valg
 *   8. CSS                 - utseende
 *   9. LOGIKK              - veiviser, fallback, kontekstgjenkjenning
 */
(function () {
  'use strict';

  // ============================================================
  // 1. KONFIGURASJON
  // ============================================================
  var CONFIG = {
    brandName: 'MECC AS',
    brandSubtitle: 'Totalentreprenør • Ansvarlig søker • RIB • Brann • ARK',
    email: 'post@mecc.no',
    primaryColor: '#1a3a5c',
    primaryHover: '#244c75',
    chatBgColor: '#f6f7f9',
    textColor: '#222'
  };

  // Backend-endepunkt (settes av WordPress-plugin via window.MECC_CHATBOT_CONFIG).
  // Når dette finnes, lagres samtaler på MECCs egen server (GDPR-vennlig) i stedet
  // for hos en tredjepart. Uten endepunkt (f.eks. lokal demo) logges ingenting.
  var BACKEND = (typeof window !== 'undefined' && window.MECC_CHATBOT_CONFIG) || {};

  // Ansvarsfraskrivelse + personvern – vises som første melding, krever bekreftelse.
  var DISCLAIMER = '<div style="background:#fff8e1;border-left:3px solid #d68f00;padding:10px 12px;border-radius:6px;font-size:13px">' +
    '<b>Før vi starter – kort og viktig:</b><br>' +
    'Svarene her er <b>veiledende</b> og basert på generelle regler (PBL, TEK17, SAK10). De er <b>ikke juridisk bindende</b> – endelig vurdering gjøres alltid av MECC etter befaring og gjennomgang av tegninger.<br><br>' +
    'For å hjelpe deg bedre <b>lagrer vi samtalen</b> slik at vi kan følge opp henvendelser. Du sender ikke personopplysninger med mindre du selv skriver dem.' +
    '</div>';

  var EMAIL_LINK = '<a href="mailto:' + CONFIG.email + '?subject=Prisforesp%C3%B8rsel%20byggesak" style="color:' + CONFIG.primaryColor + '"><b>' + CONFIG.email + '</b></a>';

  var CTA = '<hr style="border:none;border-top:1px solid #d3d8df;margin:10px 0">' +
    '<div style="background:#eef3f9;border-left:3px solid ' + CONFIG.primaryColor + ';padding:10px 12px;border-radius:6px">' +
    '<b>Ønsker du et konkret tilbud?</b><br>' +
    'Send oss en e-post med <b>info om tiltaket</b> og <b>adresse</b>, så sender vi deg tilbud <b>innen 1–2 dager</b>: ' + EMAIL_LINK +
    '</div>';

  var GRATIS = '<div style="background:#e8f5e9;border-left:3px solid #2e7d32;padding:8px 12px;border-radius:6px;margin-top:8px;font-size:13px">' +
    '🎁 <b>Tilbud:</b> Rapporten (3 500 kr) blir <b>gratis</b> hvis veggen er bærende og du bestiller søknadspakken hos oss.</div>';

  var IKKE_NABOVARSEL = '<br><i style="color:#555;font-size:13px">Innvendig endring av bærevegg krever ikke nabovarsel – kun fasadeendring og utvendige tiltak gjør det.</i>';

  // ============================================================
  // 2. BAEREVEGG_SVAR - tiltak: vegg-endring, kombinert med boligtype + tjenestetype
  // ============================================================
  var BAEREVEGG_SVAR = {
    'enebolig-rapport': '<b>Vurdering av bærevegg – rapport:</b><br>Befaring + skriftlig rapport om veggen er bærende.<br><br><b>Pris: 3 500 kr inkl. mva</b><br><b>Tid: 1–3 dager etter befaring</b>' + GRATIS,
    'enebolig-full': '<b>Full pakke – bærevegg i enebolig:</b><br>§ 20-3 med ansvarsrett. MECC tar rollen som <b>ansvarlig søker (SØK)</b> og <b>prosjekterende (PRO)</b> for konstruksjonssikkerhet, med statisk beregning iht. <b>NS-EN 1990-serien (Eurocodene)</b>.<br><br><b>Pris: 14 000 kr inkl. mva</b><br><b>Tid:</b> søknad innen 3 dager, behandling hos kommunen 3 uker.' + IKKE_NABOVARSEL,
    'enebolig-begge': '<b>Vurdering + full pakke – enebolig:</b><br>1. Rapport: 3 500 kr<br>2. Ansvarlig søker (SØK) + prosjekterende (PRO): 14 000 kr<hr style="border:none;border-top:1px solid #ddd;margin:8px 0"><b>Du betaler:</b><br>• Bærende: <b>14 000 kr</b> – rapport gratis 🎁<br>• Ikke bærende: <b>3 500 kr</b>' + IKKE_NABOVARSEL,
    'leilighet-rapport': '<b>Vurdering av bærevegg – rapport (leilighet):</b><br>Befaring + rapport. Brukes også for å informere sameiet.<br><br><b>Pris: 3 500 kr inkl. mva</b> | <b>Tid: 1–3 dager</b>' + GRATIS,
    'leilighet-full': '<b>Full pakke – bærevegg i leilighet:</b><br>• Samtykke fra sameie<br>• § 20-3<br>• Obligatorisk uavhengig kontroll (SAK10 § 14-2)<hr style="border:none;border-top:1px solid #ddd;margin:8px 0"><b>Pris:</b><br>• Ansvarlig søker (SØK) + prosjekterende (PRO): 14 000 kr<br>• Uavhengig kontroll (UK): 12 000 kr<br>• <b>Totalt: 26 000 kr inkl. mva</b>' + IKKE_NABOVARSEL,
    'leilighet-begge': '<b>Vurdering + full pakke – leilighet:</b><br>1. Rapport: 3 500 kr<br>2. Ansvarlig søker (SØK) + prosjekterende (PRO): 14 000 kr<br>3. Uavhengig kontroll (UK): 12 000 kr<hr style="border:none;border-top:1px solid #ddd;margin:8px 0"><b>Du betaler:</b><br>• Bærende: <b>26 000 kr</b> – rapport gratis 🎁<br>• Ikke bærende: <b>3 500 kr</b>' + IKKE_NABOVARSEL
  };

  // ============================================================
  // 3. MATRISE - velger riktig svar basert på tiltak + boligtype
  // ============================================================
  var MATRISE = {
    'fasade':            { 'enebolig':'fasade-enebolig',           'leilighet':'fasade-leilighet',     'næring':'fasade-leilighet',  'hytte':'fasade-enebolig' },
    'brannskille':       { 'enebolig':'brannskille-svar',          'leilighet':'brannskille-svar',     'næring':'brannskille-svar',  'hytte':'brannskille-svar' },
    'konstr-vurdering':  { 'enebolig':'konstr-vurdering-enebolig', 'leilighet':'konstr-vurdering-leilighet', 'næring':'konstr-vurdering-enebolig', 'hytte':'konstr-vurdering-enebolig' },
    'tilbygg':           { 'enebolig':'tilbygg-svar',              'leilighet':'tilbygg-leilighet',    'næring':'tilbygg-svar',      'hytte':'tilbygg-svar' },
    'garasje':           { 'enebolig':'garasje-svar',              'leilighet':'garasje-leilighet',    'næring':'garasje-svar',      'hytte':'garasje-svar' },
    'terrasse':          { 'enebolig':'terrasse-svar',             'leilighet':'terrasse-leilighet',   'næring':'terrasse-svar',     'hytte':'terrasse-svar' },
    'vatrom':            { 'enebolig':'vatrom-svar',               'leilighet':'vatrom-leilighet',     'næring':'vatrom-svar',       'hytte':'vatrom-svar' }
  };

  // ============================================================
  // 4. SVAR - tekster som matrisen peker på
  // ============================================================
  var SVAR = {
    'fasade-enebolig':         { priceCta:true, a:'<b>Fasadeendring i enebolig:</b><br>• Like-for-like vinduer/dører (samme størrelse/plassering) → ikke søknadspliktig<br>• <b>Endret størrelse eller nye utsparinger</b> → <b>§ 20-3 med nabovarsel</b><br>• <b>Utvendig etterisolering</b> = fasadeendring → § 20-3 med nabovarsel<br>• Innvendig etterisolering: ikke søknadspliktig' },
    'fasade-leilighet':        { priceCta:true, a:'<b>Fasadeendring i leilighet:</b><br>Fasaden er felleseiendom – samtykke fra sameie + § 20-3 + nabovarsel. Samme regler: like-for-like = OK, endret størrelse = søknadspliktig, utvendig etterisolering = fasadeendring.' },
    'brannskille-svar':        { priceCta:true, a:'<b>Brannskille / brannvegg:</b><br>Endring eller gjennombrudd er alltid søknadspliktig (§ 20-3). Krav til <b>brannmotstand</b>: f.eks. EI 30 / EI 60 for skiller og REI 60 for bærende skiller (E = integritet / tetthet, I = isolasjon, R = bæreevne). Krever ofte uavhengig kontroll (UK). Alle <b>gjennomføringer</b> (rør, kabler, ventilasjon) må <b>branntettes</b>.' + IKKE_NABOVARSEL },
    'konstr-vurdering-enebolig':{ priceCta:true, a:'<b>Vurdering av konstruksjonssikkerhet:</b><br>RIB-tjeneste for bæreevne. Krever ikke byggesøknad.<br><b>Pris:</b><br>• Enkel vurdering av bærevegg: <b>ca. 3 500 kr</b><br>• Vurdering av etasjeskille/dekke o.l.: <b>fra 5 000 – 10 000 kr</b><br><b>Tid:</b> rapport innen 1–3 dager.<br><br>🎁 <b>Rapporten gratis hvis det blir søknadspliktig tiltak og du bestiller hos oss.</b>' },
    'konstr-vurdering-leilighet':{ priceCta:true, a:'<b>Konstruksjonsvurdering i leilighet:</b><br>Bærende er felleseiendom – sameiet bør informeres.<br><b>Pris:</b><br>• Enkel vurdering av bærevegg: <b>ca. 3 500 kr</b><br>• Vurdering av etasjeskille/dekke o.l.: <b>fra 5 000 – 10 000 kr</b><br><b>Tid:</b> 1–3 dager.<br><br>🎁 <b>Rapporten gratis ved bestilling av søknadspakken.</b>' },
    'geoteknisk-vurdering':    { priceCta:true, a:'<b>Geoteknisk vurdering:</b><br>Vurdering av <b>grunnforhold, stabilitet og bæreevne for fundament</b>, utført av geotekniker (RIG) iht. <b>NS-EN 1997 (Eurocode 7)</b>.<br><br><b>Aktuelt ved:</b><br>• Kjellerutgraving / etablering av kjeller<br>• Bruksendring kjeller → boenhet (grunnforhold, setninger)<br>• Tilbygg / nybygg på løsmasser eller skrånende tomt<br>• Endring av laster på eksisterende fundament (loft → bolig, påbygg)<br>• Krevende grunnforhold (kvikkleire, fyllmasser, høy grunnvannstand)<br>• Der kommunen krever det iht. reguleringsplan<br><br><i>Fukt-, drenerings- og radonsikring prosjekteres normalt av RIB / bygningsfysiker, ikke RIG.</i><br><br><b>Pris:</b> typisk <b>8 000 – 25 000 kr inkl. mva</b>, avhengig av omfang og evt. grunnboring.<br><br>🎁 <b>Rapporten gratis ved bestilling av komplett søknadspakke hos oss.</b>' },
    'tilbygg-svar':            { priceCta:true, a:'<b>Tilbygg:</b><br>• ≤ 15 m² (1 etg., ikke beboelse/våtrom) → unntatt søknadsplikt<br>• ≤ 50 m² → § 20-4<br>• > 50 m² eller bærekonstruksjon → § 20-3<br>Nabovarsel når fasaden endres.' },
    'tilbygg-leilighet':       { priceCta:true, a:'<b>Tilbygg på leilighet:</b><br>Krever samtykke fra sameie + § 20-3 + nabovarsel.' },
    'garasje-svar':            { priceCta:true, a:'<b>Garasje / uthus / drivhus / lekestue:</b><br>• ≤ 50 m² BYA, mønehøyde ≤ 4 m, gesims ≤ 3 m → <b>unntatt søknadsplikt</b><br>• Mindre frittliggende ≤ 15 m² (drivhus, lekestue) → også unntatt, ikke til varig opphold<br>• Avstand til nabogrense ≥ 1 m<br>• Større / med boenhet → § 20-3<br><br><i>NB: Når bygget er ferdigstilt, må du sende <b>ferdigmelding til kommunen</b> (skjema 5188) slik at matrikkelen kan oppdateres.</i>' },
    'garasje-leilighet':       { priceCta:true, a:'<b>Garasje/bod ved leilighet:</b><br>Felles – samtykke fra sameiet + § 20-3.' },
    'terrasse-svar':           { priceCta:true, a:'<b>Terrasse / platting (SAK10 § 4-1, oppdatert 2021):</b><br>• <b>Høyde inntil 1,0 m over terreng</b> → <b>unntatt søknadsplikt</b>, forutsatt avstand ≥ 1,0 m fra nabogrense og at den ikke stikker mer enn 4 m ut fra fasaden<br>• <b>Høyde over 1,0 m</b> → oftest <b>§ 20-4</b> (uten ansvarsrett) eller <b>§ 20-3</b><br>• <b>Med tak eller rekkverk høyere enn 1,5 m</b> → behandles som fasadeendring → <b>§ 20-3</b>' },
    'terrasse-leilighet':      { priceCta:true, a:'<b>Terrasse/balkong i leilighet:</b><br>Endring → § 20-3 med nabovarsel + samtykke fra sameiet.' },
    'vatrom-svar':             { priceCta:true, a:'<b>Pusse opp bad / våtrom:</b><br>Innen samme boenhet er det <b>ikke søknadspliktig</b>. Utførelsen bør likevel følge <b>Byggebransjens våtromsnorm (BVN)</b> og <b>TEK17 § 13-15</b>.<br><br>Obligatorisk <b>uavhengig kontroll (UK)</b> kreves <i>kun</i> dersom badet inngår i et søknadspliktig tiltak (f.eks. tilbygg, etablering av ny boenhet eller gjennombrudd av brannskille), jf. SAK10 § 14-2.<br><br><b>MECC tilbyr UK av våtrom fra 8 000 kr + mva (10 000 kr inkl. mva).</b>' },
    'vatrom-leilighet':        { priceCta:true, a:'<b>Bad i leilighet:</b><br>Ikke søknadspliktig så lenge tiltaket holder seg innenfor egen boenhet, men sameiet skal informeres. Utførelsen bør følge <b>Byggebransjens våtromsnorm (BVN)</b> og <b>TEK17 § 13-15</b>.<br><br><b>UK av våtrom fra 10 000 kr inkl. mva</b> – kreves kun ved søknadspliktige tiltak.' }
  };

  // ============================================================
  // 5. KB - kunnskapsbase for fritekstsøk
  //    Hver oppføring har: id, k (keywords), a (svar) eller special/followup
  // ============================================================
  var KB = [
    { id:'pris-estimat', k:['prisestimat','tilbud','få tilbud','få pris','estimat','hva blir prisen','hva koster','pris','kostnad','gebyr'],
      a:'<b>Pris: fra 10 000 kr – varierer fra sak til sak.</b><br><br>Endelig pris avhenger av tiltakets omfang, kompleksitet, om det kreves uavhengig kontroll, dispensasjon osv.<br><br>For et konkret tilbud: send oss en e-post med <b>info om tiltaket</b> og <b>adresse</b> til ' + EMAIL_LINK + '. MECC AS sender tilbud <b>innen 1–2 dager</b>.' },

    // === TRIGGER-NØKLER for veiviser-flyter ===
    { id:'vegg-trigger', k:['rive vegg','rive en vegg','rive ut','endre vegg','endre en vegg','fjerne vegg','flytte vegg','åpning i vegg','bærevegg','bærende vegg','ny vegg','ta ned vegg','riving vegg'], special:'start-baerevegg' },
    { id:'konstr-vurdering-fritekst', k:['konstruksjonssikkerhet','bæreevne','statisk vurdering','rib-vurdering','tilstandsvurdering','statisk beregning','vurdering av dekke','etasjeskille','dekke'], special:'start-konstr-vurdering' },
    { id:'fasade-trigger', k:['fasade','vinduer','vindu','bytte vindu','etterisolering','etterisolere','isolere fasaden','kledning','utvendig isolering'], special:'start-fasade' },
    { id:'brann-trigger', k:['brannvegg','brannskille','branncelle','brannvurdering','brannprosjektering'], special:'start-brann' },
    { id:'tilbygg-trigger', k:['tilbygg','utvide','bygge på','utvidelse','bygge til'], special:'start-tilbygg' },
    { id:'garasje-trigger', k:['garasje','carport','uthus','drivhus','lekestue','hagestue'], special:'start-garasje' },
    { id:'terrasse-trigger', k:['terrasse','platting','veranda','altan','balkong'], special:'start-terrasse' },
    { id:'vatrom-trigger', k:['bad','våtrom','pusse opp badet','dusj','badrenovering'], special:'start-vatrom' },
    { id:'geoteknisk-trigger', k:['geoteknisk','geoteknikk','grunnforhold','grunnboring','grunnundersøkelse','fundament','kvikkleire','rig','radonsperre','drenering','kjellerutgraving'], special:'show-geoteknisk' },

    // === PROSESS-FAQ ===
    { id:'soknadsprosess', k:['prosess','hvordan fungerer','hvordan går','steg for steg','prosedyre','søknadsprosess','prosessen','hvordan starter','arbeidsflyt'],
      priceCta:true,
      a:'<b>Søknadsprosessen hos MECC:</b><br>' +
        '<b>1.</b> Send adresse + tegning + beskrivelse til ' + CONFIG.email + '<br>' +
        '<b>2.</b> Vi vurderer omfang, evt. befaring<br>' +
        '<b>3.</b> <b>Prisestimat innen 1–2 dager</b><br>' +
        '<b>4.</b> Du bekrefter bestilling<br>' +
        '<b>5.</b> Vi prosjekterer: tegninger, beregninger, brann<br>' +
        '<b>6.</b> Nabovarsel ved fasade/utvendig (2 ukers merknadsfrist)<br>' +
        '<b>7.</b> Komplett søknad til kommunen (innen 3 dager)<br>' +
        '<b>8.</b> Kommunal behandling: 3 uker for komplette søknader, inntil 12 uker ved dispensasjon/uavklarte merknader<br>' +
        '<b>9.</b> Tillatelse → <b>10.</b> Utførelse → <b>11.</b> Samsvarserklæringer → <b>12.</b> Ferdigattest' },

    { id:'hva-trengs-fra-kunde', k:['hva trenger dere','hva trenger jeg','hva må jeg','hva må jeg sende','dokumenter fra meg','hva fra meg','forberede','klargjøre'],
      a:'<b>Hva MECC trenger fra deg:</b><br>• Adresse (gnr/bnr)<br>• Tegninger – eksisterende + skisse til ny løsning<br>• Bilder<br>• Kort beskrivelse<br>• Evt. sameievedtekter<br><br>Send til ' + CONFIG.email + ' – tilbud innen 1–2 dager.' },

    { id:'rollefordeling', k:['hvem gjør hva','rollefordeling','hva gjør dere','hva gjør jeg','mecc rolle','min rolle','ansvarsfordeling'],
      a:'<b>Rollefordeling:</b><br><b>MECC:</b> prosjektering, SØK, innsendelse, dialog med kommune, nabovarsel, samsvarserklæringer, ferdigattest.<br><b>Du:</b> bestilling, tilgang ved befaring, sameiesamtykke (vi hjelper), betaling, utførelse.' },

    // === KOMMUNE-INFO ===
    { id:'kommune-krav', k:['kommunens krav','hva krever kommunen','dokumentasjon','vedlegg','krav til søknad','komplett søknad','byggesakskrav','byggekrav'],
      a:'<b>Kommunens krav til søknad (§ 20-3)</b><br><br>Søknaden krever grunnleggende dokumenter, ansvar/kontroll, nabo/dispensasjon, faglig dokumentasjon, eiendoms-/planforhold og ferdigstillelse. Velg en del under for detaljer.<br><br><b>Viktigst:</b> Endring av bærekonstruksjon i leilighet = tiltaksklasse 2 → kommunen krever <b>uavhengig kontroll av prosjektering og utførelse (UK)</b> iht. SAK10 § 14-2.' },

    // === UTVIDET BEHANDLINGSTID med mange synonymer ===
    { id:'beh-12-uker', k:['behandlingstid','12 uker','tolv uker','venter på kommunen','behandling kommune','tid hos kommunen','frist kommune','frister','kommunens frister','3 uker','5 uker','hvor lenge','hvor lang','hvor langt','lang tid','langt tid','tar det','tar tiden','tar søknaden','søknaden tar','søknad godkjent','søknaden godkjent','godkjent','godkjenning','godkjenne','få godkjent','få svar','svar fra kommunen','vente på','når får jeg','ferdig søknaden','klar søknaden','behandlet','saksbehandling','tidsfrist'],
      priceCta:true,
      a:'<b>Kommunens behandlingstid (§ 21-7):</b><br>• <b>3 uker</b> – komplette søknader uten dispensasjon, uten nabomerknader og uten uttalelse fra annen myndighet<br>• <b>12 uker</b> – ved dispensasjon, uavklarte nabomerknader eller uttalelse fra annen myndighet<br>• <b>3 uker</b> – igangsettingstillatelse og ferdigattest<br><br>MECC leverer komplett søknad <b>innen 3 dager</b> – så total tid fra bestilling til tillatelse er typisk <b>ca. 4 uker</b>.<br><br>Hvis kommunen overskrider fristen, reduseres byggesaksgebyret med 25 % per påbegynt uke.' },

    { id:'mangelbrev', k:['mangelbrev','supplering','kommunen ber om','tilleggsinformasjon','etterspør','mangler i søknad','kompletter'],
      a:'<b>Mangelbrev:</b><br>Behandlingsfristen pauses til svaret er sendt. MECC besvarer mangelbrev på dine vegne. Enkle suppleringer er inkludert.' },

    { id:'dispensasjon', k:['dispensasjon','dispens','avvik fra plan','utenfor plan','overskride','spesialgodkjenning'],
      a:'<b>Dispensasjon (§ 19-1):</b><br>Når tiltaket avviker fra reguleringsplan. Begrunnet søknad + nabovarsel. 12 ukers behandling. Tilleggsgebyr 15 000–30 000 kr.' },

    { id:'forhandsuttalelse', k:['forhåndsuttalelse','forhåndskonferanse','før-vurdering','avklaring kommune'],
      a:'<b>Forhåndskonferanse (§ 21-1):</b><br>Uformell vurdering før søknad. Gratis. MECC kan delta.' },

    { id:'klagesystem', k:['klage','avslag','påklage','klagerett','klage på vedtak','statsforvalter','klagefrist'],
      a:'<b>Klage på vedtak:</b><br>Klagefrist 3 uker. Sendes til kommunen først. Hvis avslag: videresendes Statsforvalteren (3–6 mnd).' },

    { id:'tillatelse-typer', k:['typer tillatelse','tillatelse typer','ramme','igangsetting','ett trinn','to trinn','vedtakstyper'],
      a:'<b>Tillatelse-typer:</b><br>• Tillatelse i ett trinn (§ 20-3)<br>• Rammetillatelse → Igangsettingstillatelse<br>• Midlertidig brukstillatelse (MBT)<br>• Ferdigattest' },

    { id:'altinn-byggsok', k:['altinn','byggøk','byggsøk','digital søknad','elektronisk søknad','dibk'],
      a:'<b>Digital søknad:</b><br>Via Altinn/ByggØk (DiBK). MECC bruker dette på dine vegne.' },

    // === BRUKSENDRING (med followup) ===
    { id:'bruksendring', k:['bruksendring','kjeller til bolig','loft til bolig','loftsutbygging','omgjøre','bygge om','anneks','utleieenhet','utleie','tilleggsdel','hoveddel','separat enhet','separat boenhet','ny boenhet','sekundærleilighet'],
      followup:{ q:'Hva slags bruksendring gjelder det?', opts:[
        { label:'Tilleggsdel → hoveddel (loft/kjeller/anneks/bod → bolig)', next:'bruksendr-tilleggsdel' },
        { label:'Bruksendring til separat enhet (ny boenhet / utleiedel)', next:'bruksendr-separat-enhet' }
      ]} },
    { id:'bruksendr-tilleggsdel', hidden:true, priceCta:true, a:'<b>Bruksendring tilleggsdel → hoveddel:</b><br>(loft, kjeller, anneks, bod → bolig)<br>§ 20-3. Romhøyde ≥ 2 400 mm, rømning, dagslys ≥ 10 %, brann EI 30, energi TEK17.<br>• <b>Geoteknisk vurdering</b> kan kreves – særlig ved kjeller/grunnkontakt eller ved økt last på fundamentet (loft → bolig).<br><br><i>NB: Dagslyskravet (TEK17 § 13-7) gjelder <b>ikke</b> for boliger som er <b>eldre enn 10 år</b> ved bruksendring av rom innenfor egen boenhet, jf. TEK17 § 1-2 (5).</i>' },
    { id:'bruksendr-separat-enhet', hidden:true, priceCta:true, a:'<b>Bruksendring til separat enhet (ny boenhet / utleiedel):</b><br>§ 20-3 med ansvarsrett. Ved <b>ny boenhet</b> (egen inngang, kjøkken, bad, oppholdsrom) gjelder fulle TEK17-krav:<br>• Romhøyde ≥ 2 400 mm, rømning, dagslys ≥ 10 %<br>• <b>Brannskille EI 60</b> mellom enhetene<br>• <b>Lydkrav R\'w ≥ 55 dB</b> mellom enhetene<br>• Egen inngang og parkering; energi iht. TEK17<br>• <b>Geoteknisk vurdering</b> – som regel ved kjeller/grunnkontakt og endrede laster på fundamentet<br>• Ofte <b>uavhengig kontroll (UK)</b> – brann og lyd<br><br><i>NB: 10-årsregelen i TEK17 § 1-2 (5) gjelder <b>ikke</b> ved ny boenhet – fulle TEK17-krav, inkl. dagslys.</i>' },

    // === GODKJENNING I ETTERTID (med followup) ===
    { id:'godkjenning-ettertid', k:['godkjenning i ettertid','ulovlig bygd','ulovlig tilbygg','i ettertid','etterhåndsgodkjenning','allerede utført','ferdigattest gamle bygg','gammel bygning','manglende ferdigattest'],
      followup:{ q:'Hva gjelder det?', opts:[
        { label:'Godkjenne ulovlig/utført tiltak', next:'godkj-tiltak' },
        { label:'Ferdigattest for gammelt bygg', next:'godkj-ferdigattest' }
      ]} },
    { id:'godkj-tiltak', hidden:true, priceCta:true, a:'<b>Godkjenning av allerede utført tiltak:</b><br>MECC kartlegger, lager tegninger og søker kommunen om godkjenning i ettertid. Aktuelt blant annet ved boligsalg.' },
    { id:'godkj-ferdigattest', hidden:true, priceCta:true, a:'<b>Ferdigattest for gamle bygg:</b><br>1. Kontakt kommunen først<br>2. Samsvarserklæringer<br>3. Foretak som er konkurs erstattes av et annet firma<br><br>MECC bistår med hele oppdraget.' },

    // === ANDRE FAQ ===
    { id:'pipe-peis', k:['pipe','peis','ildsted','vedovn','feier','feiing','skorstein'],
      a:'<b>Pipe og ildsted:</b><br>• Ny pipe → § 20-4<br>• Ildsted i eksisterende pipe → ikke søknadspliktig<br>• Feier skal varsles før bruk' },

    { id:'utnyttelsesgrad', k:['utnyttelsesgrad','bya','bra','prosent','%bya','hvor mye kan jeg bygge','tomteutnyttelse','utnyttelse'],
      a:'<b>Utnyttelsesgrad (BYA):</b><br>Varierer mellom områder. Oslo: 22–30 %. Sjekk reguleringsplanen for din eiendom.' },

    { id:'reguleringsplan', k:['reguleringsplan','plankart','planinnsyn','hvor finner jeg','kommuneplan','bestemmelser'],
      a:'<b>Reguleringsplan:</b><br>Finnes på kommunens nettside (planinnsyn / kartløsning). MECC bistår med tolkning.' },

    { id:'nabo-klager', k:['nabo klager','klager','nabomerknad','merknad fra nabo','nabo imot','nabo protest'],
      a:'<b>Hvis naboen klager (merknader, ikke vedtaksklage):</b><br>• Merknader som er løst (f.eks. via skriftlig avstandserklæring) → vanlig behandling, normalt <b>3 uker</b><br>• Uavklarte merknader → kommunen får utvidet frist på <b>12 uker</b><br><br>Merknader hindrer ikke at tiltaket kan godkjennes – kommunen vurderer dem som en del av saksbehandlingen.' },

    { id:'avstand-nabogrense', k:['avstand til nabogrense','avstand nabo','4 meter','fire meter','nabogrense','tomtegrense','nærmere','avstandserklæring','naboerklæring'],
      a:'<b>Avstand til nabogrense (§ 29-4):</b><br>4 m hovedregel. Nærmere krever skriftlig naboerklæring som tinglyses.' },

    { id:'tillatelse-gyldighet', k:['hvor lenge gjelder','utløper','3 år','tre år','gyldig','byggetillatelse gyldighet'],
      a:'<b>Byggetillatelsens gyldighet (§ 21-9):</b><br>3 år fra vedtaksdato.' },

    { id:'uavhengig-kontroll', k:['uavhengig kontroll','obligatorisk kontroll','sak10 14','kontroll pro','kontroll utf','tredjepartskontroll'],
      a:'<b>UK (SAK10 § 14):</b><br>Obligatorisk for bærende konstruksjoner i TK 2/3, lufttetthet, våtrom og brannskille.<br>MECC tilbyr UK gjennom samarbeidspartner: 12 000 kr inkl. mva (PRO + UTF). Våtrom fra 10 000 kr.' },

    { id:'sok-nabovarsel', k:['nabovarsel','varsle naboer'],
      a:'<b>Nabovarsel (§ 21-3):</b><br>Kreves ved <b>fasadeendring, tilbygg, bruksendring</b> og andre tiltak som berører nabo.<br><b>Innvendige tiltak</b> (f.eks. innvendige bærevegger) krever <b>ikke</b> nabovarsel.<br><br>2 ukers merknadsfrist. Via Altinn, e-post eller rekommandert.' },

    { id:'sok-ferdigattest', k:['ferdigattest','sluttattest'],
      a:'<b>Ferdigattest (§ 21-10):</b><br>Søknad + samsvarserklæringer + UK + «som bygget»-tegninger ved avvik. Kommunen bruker 3 uker.' },

    { id:'sok-ansvarsrett', k:['ansvarsrett','ansvarlig søker','ansvarlig foretak','sak10'],
      a:'<b>Ansvarsrett (SAK10):</b><br>SØK, PRO, UTF, KONTR. MECC har sentral godkjenning og tar SØK-rollen.' },

    { id:'om-mecc', k:['hvem er dere','hva gjør dere','om mecc','firma','selskap','tjenester'],
      a:'<b>MECC AS</b>: Ansvarlig søker, RIB, Brann, ARK, Totalentreprenør.<br>Kontakt: ' + CONFIG.email },

    // === UTFØRELSE / HÅNDVERK ===
    { id:'utforelse-handverk', k:['utføre','utførelse','gjøre jobben','ta jobben','bygge for meg','tømrer','tømrerarbeid','snekker','snekkerarbeid','rørlegger','rør','elektriker','elektro','mur','muring','flislegging','håndverker','håndverkere','totalentreprise','bygge selve','hvem bygger','kan dere bygge','kan dere utføre','gjøre selve arbeidet','grunnarbeid','riving utførelse'],
      priceCta:true,
      a:'<b>Ja – vi kan utføre selve jobben også.</b><br>Som <b>totalentreprenør</b> tar MECC AS hele leveransen, fra prosjektering og byggesøknad til ferdig utført arbeid: <b>tømrer, mur, rør, elektro, flis og grunnarbeid</b> – koordinert gjennom våre fagfolk og samarbeidspartnere.<br><br>Slik går vi fram:<br>• Vi <b>gjennomgår tegningene</b> dine<br>• Ved behov kommer vi på <b>befaring</b><br>• Du får et <b>uforpliktende tilbud</b> på arbeidet<br><br>Send oss adresse og en kort beskrivelse, så tar vi det videre.' },

    // === HYTTE / LNF / STRANDSONE ===
    { id:'hytte-lnf', k:['hytte','fritidsbolig','fritidshus','hyttebygging','lnf','lnf-område','landbruks- natur- og friluftsområde','utmark','hyttetomt','hytte søknad','tilbygg hytte','rive hytte','hytte 100-meter'],
      priceCta:true,
      a:'<b>Hytter og fritidsboliger – det spesielle:</b><br>Hyttetomter ligger ofte i områder med <b>spesielle restriksjoner</b>:<br><br><b>1. LNF-områder</b> (landbruks-, natur- og friluftsformål)<br>Regulert som LNF i kommuneplanen = generelt <b>byggeforbud</b>. Tiltak (tilbygg, anneks, uthus) krever <b>dispensasjon (§ 19-1)</b>. Behandling: <b>12 uker</b>. Tilleggsgebyr fra kommunen: 10 000 – 30 000 kr.<br><br><b>2. 100-metersbeltet langs sjø og vassdrag</b> (pbl § 1-8)<br>Byggeforbud nærmere enn 100 m fra sjø og verna vassdrag. Krever dispensasjon, høy terskel, 12 ukers behandling.<br><br><b>3. Verneområder</b> (nasjonalpark, landskapsvern, naturreservat)<br>Krever samtykke fra Statsforvalteren eller Miljødirektoratet i tillegg til kommunen.<br><br><b>4. Reindrift og kulturminner</b><br>Særlig nord: Sametinget og kulturminnemyndighetene må konsulteres.<br><br><i>MECC bistår med både dispensasjons- og byggesøknad. Send oss adresse og kort beskrivelse for individuell vurdering.</i>' },

    // === ØKONOMI / RISIKO VED AVSLAG ===
    { id:'avslag-risiko', k:['avslag','hva hvis avslag','får jeg refundert','refusjon','penger tilbake','risiko avslag','hvis kommunen sier nei','vilkår','betingelser','no cure no pay','garanti','dispensasjon risiko','økonomisk risiko'],
      priceCta:true,
      a:'<b>Hva skjer økonomisk hvis kommunen avslår søknaden?</b><br><br><b>MECCs honorar:</b> Vi tar betalt for <b>arbeidet som faktisk er utført</b> (prosjektering, tegninger, beregninger, søknad, dialog). Avslag refunderer normalt <b>ikke</b> honoraret – jobben er gjort uavhengig av vedtaket.<br><b>Kommunalt saksbehandlingsgebyr:</b> Betales av tiltakshaver direkte til kommunen og <b>refunderes normalt ikke</b> ved avslag – kommunen har gjort jobben med å vurdere saken.<br><br><b>Når MECC gjør grundige forhåndsvurderinger reduseres risikoen vesentlig:</b><br>• Sjekker reguleringsplan, kommuneplan og hensynssoner før start<br>• Anbefaler <b>forhåndskonferanse</b> (gratis) ved kompliserte saker<br>• Varsler tydelig om sannsynlighet for avslag <b>før</b> du bestiller<br>• Gir realistisk vurdering ved tydelig dispensasjonsbehov<br><br><b>Dispensasjonssaker</b> (§ 19-1) har høyere risiko. Vi anbefaler: 1) forhåndskonferanse, 2) skriftlig forhåndsuttalelse hvis mulig, 3) begrunnet og godt forberedt søknad.<br><br><i>Klagerett: Ved avslag kan du klage innen 3 uker. MECC bistår med klagebehandling.</i>' },

    // === ENOVA / ENERGIOPPGRADERING ===
    { id:'enova-stotte', k:['enova','støtte','støtteordninger','tilskudd','enova-tilskudd','energioppgradering','etterisolering','bytte vinduer støtte','energibesparelse','klimagjerne','grønn finansiering','grønt lån'],
      priceCta:true,
      a:'<b>Enova-støtte og energioppgradering:</b><br>Enova gir tilskudd til energi- og klimatiltak i bolig. Ordningene oppdateres årlig på <a href="https://www.enova.no/privat/" target="_blank">enova.no</a>.<br><br><b>Viktigst:</b> Søk <b>før</b> tiltaket starter. Du betaler først, får utbetalt etterpå mot dokumentasjon.<br><br><i>Se knappene for aktuelle tilskudd (2026), fremgangsmåte og andre ordninger.</i>' },

    // === LOVVERK – PBL-paragrafer ===
    { id:'pbl-20-1', k:['§ 20-1','pbl 20-1','plan og bygningsloven 20-1','hva er søknadspliktig','søknadsplikt liste','tiltak som krever søknad','hvilke tiltak'],
      priceCta:true,
      a:'<b>Søknadspliktige tiltak (pbl § 20-1):</b><br>• Oppføring, tilbygg, påbygg, underbygging<br>• Vesentlig endring / vesentlig reparasjon<br>• Fasadeendring<br>• Bruksendring<br>• Riving av bygning/del av bygning<br>• Oppføring/endring/reparasjon av varig konstruksjon<br>• Innhegning mot vei<br>• Plassering av skilt/reklame<br>• Vesentlig terrenginngrep<br>• Anlegg av vei/parkeringsplass<br>• Opprettelse av ny grunneiendom (deling/seksjonering)<br><br>Søknadsplikten kan deles i § 20-3 (med ansvarsrett), § 20-4 (uten ansvarsrett) og § 20-5 (unntak).' },

    { id:'pbl-20-3', k:['§ 20-3','pbl 20-3','tillatelse med ansvarsrett','full søknad','ansvarsrettssøknad'],
      priceCta:true,
      a:'<b>Søknad med ansvarsrett (pbl § 20-3):</b><br>Hovedregel for større tiltak. Krever:<br>• Ansvarlig søker (<b>SØK</b>)<br>• Ansvarlig prosjekterende (<b>PRO</b>)<br>• Ansvarlig utførende (<b>UTF</b>)<br>• Evt. ansvarlig kontrollerende (<b>KONTR</b>) – uavhengig kontroll<br>• Komplett dokumentasjon og nabovarsel ved utvendige tiltak<br>• Behandlingstid hos kommunen: <b>3 uker</b> for komplette søknader, inntil <b>12 uker</b> ved dispensasjon eller uavklarte merknader<br><br>MECC tar rollen som SØK og PRO – du trenger ikke gjøre dette selv.' },

    { id:'pbl-20-4', k:['§ 20-4','pbl 20-4','tiltak uten ansvarsrett','enklere søknad','småtiltak','søke selv'],
      priceCta:true,
      a:'<b>Søknad uten ansvarsrett (pbl § 20-4):</b><br>Tiltak du i prinsippet kan søke om selv:<br>• Mindre tilbygg ≤ <b>50 m² BRA</b>, 1 etasje<br>• Frittliggende bygning ≤ <b>70 m² BRA</b> på bebygd eiendom (ikke boenhet)<br>• Bruksendring tilleggsdel → hoveddel innen samme boenhet<br>• Mindre fasadeendringer<br>• Skilt/reklame opp til 3 m²<br>Behandlingstid: 3 uker. MECC kan likevel bistå hvis det er ønskelig.' },

    { id:'pbl-20-5', k:['§ 20-5','pbl 20-5','unntak søknadsplikt','fritak søknad','ikke søknadspliktig','sak10 4-1','byggesakforskrift'],
      priceCta:true,
      a:'<b>Tiltak unntatt søknadsplikt (pbl § 20-5 + SAK10 § 4-1):</b><br>• Frittliggende bygning ≤ <b>50 m² BYA</b>, ≤ 4 m mønehøyde, ≤ 3 m gesims, avstand til grense ≥ 1 m, ikke varig opphold/boenhet<br>• Mindre frittliggende ≤ <b>15 m²</b> (drivhus, lekestue)<br>• Mindre tilbygg ≤ <b>15 m²</b>, 1 etasje, ikke beboelse/våtrom<br>• Like-for-like vinduer/dører<br>• Mindre fasadeendring som ikke endrer bygningens karakter<br>• Innvendige fag-/installasjonsarbeider innen samme boenhet<br>• Reparasjon av tekniske installasjoner<br><br><i>NB: For unntatte tiltak skal <b>ferdigmelding</b> sendes kommunen (skjema 5188) når bygget er oppført, slik at matrikkelen oppdateres.</i>' },

    { id:'tiltaksklasse', k:['tiltaksklasse','tk 1','tk 2','tk 3','vanskegrad','klassifisering','sak10 9-4','konsekvensklasse'],
      a:'<b>Tiltaksklasse (SAK10 § 9-4):</b><br>• <b>TK 1</b> – enkle og oversiktlige tiltak (eneboliger, mindre tilbygg)<br>• <b>TK 2</b> – middels vanskelighet (leiligheter, næringsbygg ≤ 5 etg., bærende konstruksjoner i sammenbygde boenheter)<br>• <b>TK 3</b> – komplekse, store eller risikoutsatte tiltak (publikumsbygg, høyhus, kvikkleire)<br><br>Tiltaksklassen bestemmer krav til kompetanse, kontroll og dokumentasjon.<br><br><i>Endring av bærevegg i leilighet = <b>TK 2</b>. Kommunen krever uavhengig kontroll (UK).</i>' },

    // === TEK17 – tekniske krav ===
    { id:'tek17-rom-krav', k:['romhøyde','takhøyde','2 400','2400','2,4 meter','rømningsvindu','rømning','oppholdsrom','tek17 12','tek17 13-7','dagslyskrav'],
      a:'<b>TEK17 – krav til oppholdsrom (§ 12-7 + § 13-7):</b><br>• <b>Romhøyde</b>: ≥ 2 400 mm i bolig (2 200 mm i bod/mindre rom)<br>• <b>Rømning</b>: vindu/dør med åpning B × H = 0,6 × 0,5 m, lysning ≥ 0,5 m² – fra hvert oppholdsrom<br>• <b>Dagslys</b>: ≥ <b>10 % av gulvflaten</b><br>• <b>Utsyn</b> fra oppholdsrom<br>• <b>Ventilasjon</b> (TEK17 § 13-2/13-3)<br><br><i>Dagslyskravet gjelder <b>ikke</b> for boliger eldre enn 10 år ved bruksendring innen egen boenhet, jf. TEK17 § 1-2 (5).</i>' },

    { id:'tek17-lyd', k:['lydkrav','lyd','støy','akustikk','db','desibel','luftlyd','trinnlyd','ns 8175','tek17 13-6'],
      a:'<b>TEK17 – lyd (§ 13-6 + NS 8175):</b><br>• <b>Luftlydisolasjon</b> mellom boenheter: <b>R\'w ≥ 55 dB</b><br>• <b>Trinnlydnivå</b>: L\'nT,w ≤ 53 dB<br>• <b>Bakgrunnsstøy</b> fra tekniske installasjoner: ≤ 30 dB<br>• <b>Lydklasse C</b> er minimum for nybygg<br><br>Ved bruksendring til ny boenhet er lydkravene en av de mest krevende delene – krever ofte ekstra gips/isolasjon og uavhengig kontroll.' },

    { id:'tek17-energi', k:['energikrav','energi','u-verdi','isolasjon','varmetap','tek17 14','energirammer','energitiltak','lufttetthet','n50'],
      a:'<b>TEK17 – energi (kap. 14):</b><br>• <b>Energirammer</b> eller <b>energitiltak</b>-modell<br>• U-verdier (maks):<br>&nbsp;&nbsp;– Yttervegg: 0,18 W/m²K<br>&nbsp;&nbsp;– Tak: 0,13<br>&nbsp;&nbsp;– Gulv mot grunn: 0,10<br>&nbsp;&nbsp;– Vindu/dør: 0,80<br>• <b>Lufttetthet</b>: n50 ≤ 0,6 oms/t (§ 14-3)<br>• Balansert ventilasjon med varmegjenvinning ≥ 80 %<br><br>Ved tilbygg/påbygg: energikravene gjelder for den nye delen.' },

    { id:'tek17-brann', k:['brannkrav','brann','ei 30','ei 60','rei','branncelle','brannmotstand','tek17 11','brannprosjektering','rømningsavstand','røykvarsler'],
      a:'<b>TEK17 – brann (kap. 11):</b><br>• <b>Branncelle</b> = boenhet/leilighet<br>• Skille mellom boenheter: <b>EI 60</b><br>• Bærende konstruksjon i branncelle: <b>R 60</b> (REI 60 ved skille)<br>• Innvendige skiller i samme boenhet: ofte <b>EI 30</b><br>• Maks rømningsavstand 25 m<br>• Røykvarslere og slokkemiddel i alle boenheter<br>• Bygg ≥ 2 boenheter / ≥ 3 etasjer / risikoklasse 4: krever <b>brannkonsept</b>' },

    { id:'tek17-vatrom-tek', k:['våtromsnorm','våtromskrav','tek17 13-15','membran','sluk','fall mot sluk'],
      a:'<b>TEK17 – våtrom (§ 13-15):</b><br>• Vanntett gulv og vegger (membran iht. våtromsnormen)<br>• Sluk og fall mot sluk (typisk 1:50 / 1:100)<br>• Mekanisk avtrekk<br>• Røropplegg skal være synlig eller utbyttbart<br>• Krever <b>uavhengig kontroll (UK)</b> ved nye våtrom og omfattende rehabilitering' },

    { id:'tek17-radon', k:['radon','radonsperre','strålevern','radonkrav','tek17 13-5','radonmåling'],
      a:'<b>TEK17 – radon (§ 13-5):</b><br>• Bygninger med varig opphold skal ha <b>radonsperre + tilrettelegging for ventilasjon</b><br>• Tiltaksgrense: <b>100 Bq/m³</b> (årsgjennomsnitt)<br>• Gjelder nybygg og tilbygg med oppholdsrom<br>• Ved bruksendring kjeller → bolig: radonsperre kreves som regel<br><br>Måling før og etter er anbefalt.' },

    // === GEBYR + ØKONOMI ===
    { id:'gebyr-kommune', k:['kommunalt gebyr','byggesaksgebyr','saksgebyr','kommunens pris','gebyr kommune','hvor mye kommunen','byggegebyr'],
      priceCta:true,
      a:'<b>Kommunalt byggesaksgebyr (varierer per kommune):</b><br>• Mindre tiltak (§ 20-4): ca. <b>3 000 – 6 000 kr</b><br>• Enebolig / tilbygg (§ 20-3): ca. <b>10 000 – 25 000 kr</b><br>• Leilighetsbygg / næring: <b>30 000 – 100 000 kr+</b><br>• Dispensasjon: tilleggsgebyr <b>10 000 – 30 000 kr</b><br>• Nabosamtykke / matrikkelføring: egne mindre gebyrer<br><br>Eksakt beløp i kommunens gebyrregulativ. MECCs honorar kommer i tillegg.' },

    { id:'sentral-godkjenning', k:['sentral godkjenning','sg dibk','dibk godkjenning','foretak godkjent','godkjent foretak'],
      a:'<b>Sentral godkjenning (DiBK):</b><br>Frivillig kvalitetsstempel for foretak. <b>MECC har sentral godkjenning</b> – kommunen aksepterer dette uten ekstra kompetansedokumentasjon i hver søknad. Det reduserer behandlingstid og risiko for mangler.' },

    // === RIVING + AVFALL ===
    { id:'riving-rivetillatelse', k:['rive','rivetillatelse','riveplan','rive hus','rive bygning','demolering','sanere','rivearbeid'],
      priceCta:true,
      a:'<b>Riving (pbl § 20-1 e):</b><br>• Riving av hovedbygning eller del av bygning er <b>søknadspliktig (§ 20-3)</b><br>• Krever ansvarlig søker og <b>avfallsplan</b><br>• <b>Miljøkartlegging</b> ved bygg > 100 m² eller fra før 1970 (TEK17 § 9-7)<br>• Asbest, PCB, KFK og andre miljøgifter må kartlegges og leveres lovlig<br>• Nabovarsel kreves<br>• Riveplan skal dokumentere prosess og sikkerhet' },

    { id:'avfallsplan', k:['avfallsplan','avfallshåndtering','sortering avfall','miljøkartlegging','farlig avfall','tek17 9-7','sortering','restavfall'],
      a:'<b>Avfallsplan + miljøkartlegging (TEK17 § 9-6/9-7):</b><br>• Kreves for tiltak > <b>100 m²</b> eller rehabilitering > 100 m²<br>• Minimum <b>70 % materialgjenvinning</b><br>• Sluttrapport leveres med ferdigattest<br>• Miljøkartlegging før riving for bygg > 100 m² eller fra før 1970<br><br>MECC inkluderer avfallsplan i sine pakker for rive- og rehabiliteringsprosjekter.' },

    // === EIENDOM + INFRA ===
    { id:'va-tilkobling', k:['vann og avløp','va','va-tilkobling','vann avløp','kommunalt vann','septik','minirenseanlegg','sanitærabonnement'],
      priceCta:true,
      a:'<b>Vann- og avløpstilkobling:</b><br>• Tilkobling til offentlig nett: søknad til <b>kommunalteknikk</b><br>• Privat anlegg (septik/minirenseanlegg): krever <b>utslippstillatelse</b> (forurensningsloven kap. 12/13)<br>• Sanitærabonnement opprettes hos kommunen<br>• Ved nybygg / bruksendring til ny boenhet: ny VA-tilkobling ofte nødvendig<br>• Gebyr: tilknytningsavgift varierer (10 000 – 100 000 kr per enhet)' },

    { id:'avkjorsel', k:['avkjørsel','avkjørselstillatelse','adkomst','vei','statens vegvesen','riksvei','fylkesvei','siktlinje'],
      a:'<b>Avkjørselstillatelse:</b><br>• Til <b>kommunal vei</b>: kommunens byggesak<br>• Til <b>fylkesvei / riksvei</b>: <b>Statens vegvesen</b><br>• Krav til sikt, bredde (min. 3 m), hellingsgrad (maks 1:8)<br>• Egen søknad – kan tas samtidig med byggesøknaden<br>• Behandling: 4–8 uker (vegvesenet ofte lengre)' },

    { id:'strandsone', k:['strandsonen','100-meter','100-metersbeltet','strandsone','sjøen','byggeforbud strand','dispensasjon strand','byggeforbud sjø'],
      priceCta:true,
      a:'<b>100-metersbeltet (pbl § 1-8):</b><br>Generelt <b>byggeforbud</b> i 100 m fra sjøen. Tiltak krever:<br>• <b>Dispensasjon</b> fra forbudet (§ 19-1)<br>• Behandling typisk <b>12 uker</b><br>• Tilleggsgebyr (10 000 – 30 000 kr)<br>• Strenge krav til begrunnelse (samfunnshensyn må veie tyngre enn hensyn til friluftsliv og landskap)<br><br>Unntak: byggeområder regulert i kommuneplan eller reguleringsplan.' },

    { id:'kulturminne', k:['kulturminne','verneverdig','antikvarisk','riksantikvar','fredet','verneklasse','gul liste','vernet'],
      priceCta:true,
      a:'<b>Kulturminne og verneverdige bygg:</b><br>• <b>Fredet bygg</b> (kulturminneloven): tiltak krever samtykke fra <b>fylkeskommunen + Riksantikvaren</b><br>• <b>Verneverdig (gul liste)</b>: kommunen kan ha skjerpede krav til materialvalg, vinduer, kledning<br>• <b>Antikvariske bygg</b>: ofte krav om opprinnelig utseende ved fasadeendring<br>• Tilskudd: <b>Kulturminnefondet</b>, Riksantikvaren, fylkeskommunale ordninger<br><br>Sjekk kommunens kart for vernestatus før tiltak.' },

    { id:'reguleringsplan-bestemmelser', k:['planbestemmelser','reguleringsbestemmelser','byggelinje','byggegrense','høyde','etasjeantall','utnyttelsesgrad krav','gesimshøyde','mønehøyde'],
      a:'<b>Reguleringsplan-bestemmelser definerer:</b><br>• <b>Utnyttelsesgrad</b> (BYA/BRA i %)<br>• <b>Byggelinjer</b> og byggegrenser<br>• <b>Maks gesims- og mønehøyde</b><br>• Antall etasjer<br>• Takform, takvinkel<br>• Materialer, farger<br>• Parkering, lek- og uteoppholdsareal<br><br>Avvik krever dispensasjon (§ 19-1). Sjekkes via kommunens <b>planinnsyn</b>.' },

    { id:'energimerking', k:['energimerking','energiattest','energiklasse','energimerke','enova','energiklasse b'],
      a:'<b>Energimerking:</b><br>• Påkrevd ved <b>salg eller utleie</b> av bolig<br>• Boligeiers ansvar; utføres på <a href="https://www.energimerking.no">energimerking.no</a><br>• Bygningen klassifiseres A–G basert på beregnet og levert energi<br>• <b>Nybygg fra 2025</b>: krav til energiklasse B<br><br>Sertifisert energirådgiver kan kreves for større bygg.' },

    { id:'parkering-uteareal', k:['parkering','parkeringsplass','uteoppholdsareal','lekeareal','mua','minste uteoppholdsareal','sykkelparkering'],
      a:'<b>Parkering og uteareal:</b><br>• Krav følger <b>reguleringsplan eller kommuneplan</b><br>• Bolig: typisk <b>1–2 p-plasser per boenhet</b><br>• <b>Minste uteoppholdsareal (MUA)</b>: 25–50 m² per boenhet (varierer)<br>• <b>Lekeareal</b> for barn: krav når antall boenheter overstiger visse grenser<br>• <b>Sykkelparkering</b>: 2 plasser per boenhet i mange kommuner' },

    { id:'tinglysning', k:['tinglysning','tinglyse','heftelse','servitutt','grunnbok','kartverket','naboerklæring tinglyst'],
      a:'<b>Tinglysning (Kartverket):</b><br>Nødvendig for:<br>• <b>Naboerklæring</b> om kortere avstand til nabogrense<br>• Heftelser, servitutter og veirett<br>• Overdragelse av eiendom<br>• Pant<br><br>Gebyr: ca. <b>540 kr per dokument</b> (2026). MECC bistår ved utforming.' },

    // === SØKNADSDETALJER + PROSESS ===
    { id:'samsvarserklaering', k:['samsvarserklæring','samsvar','utf erklæring','pro erklæring','sluttdokumentasjon','sak10 12'],
      a:'<b>Samsvarserklæring (SAK10 § 12-2):</b><br>Hver ansvarlig (PRO, UTF, KONTR) erklærer at sitt fag er prosjektert/utført iht. krav.<br>Leveres samlet med <b>søknad om ferdigattest</b>.' },

    { id:'mbt-midlertidig', k:['midlertidig brukstillatelse','mbt','flytte inn før','bo før ferdigattest','brukstillatelse'],
      a:'<b>Midlertidig brukstillatelse (§ 21-10):</b><br>Kan utstedes når bygget er tilstrekkelig ferdig og sikker bruk er mulig. Gjenstående arbeider listes opp og må ferdigstilles innen frist (typisk 1 år) før ferdigattest.' },

    { id:'igangsetting', k:['igangsetting','igangsettingstillatelse','igs','starte bygging','rive før','grunnarbeid','rammetillatelse','to-trinn'],
      a:'<b>Igangsettingstillatelse / to-trinns søknad (§ 21-2):</b><br>• <b>Rammetillatelse</b>: avklarer ytre rammer (plassering, utforming, utnyttelsesgrad)<br>• <b>Igangsettingstillatelse (IGS)</b>: gis etter at prosjektering og ansvarlig utførende er på plass<br>• Kan deles i flere trinn (grunn, råbygg, innredning)<br>• Behandling: 3 uker per trinn' },

    // === BOLIGTYPE + SAMEIE ===
    { id:'sameie-samtykke', k:['sameie','sameiestyret','styret','sameiets samtykke','samtykke sameie','borettslag','styresamtykke','vedtekter sameie'],
      a:'<b>Samtykke fra sameie / borettslag:</b><br>Kreves ved tiltak som berører:<br>• <b>Bærekonstruksjon</b> (felleseiendom)<br>• <b>Fasade og vinduer</b> (felleseiendom)<br>• <b>Brannskille / lydskille</b> mot andre boenheter<br>• <b>Felles VVS, ventilasjon</b><br><br>Søk styret skriftlig <b>før</b> byggesøknad. MECC leverer mal og bistår med teknisk underlag.' },

    { id:'borettslag-vs-sameie', k:['borettslag forskjell','borettslag vs sameie','obos','andelsbolig','eierseksjon'],
      a:'<b>Borettslag vs sameie:</b><br>• <b>Borettslag</b>: laget eier bygningen; du eier en andel + bruksrett. Vedtekter ofte strengere. OBOS, USBL.<br>• <b>Sameie</b>: du eier <b>din seksjon</b> + andel i fellesarealer. Sameieavtale bestemmer.<br><br>Begge krever som regel styresamtykke ved tiltak. Søknadsplikten mot kommunen er den samme.' },

    // === SPESIFIKKE TILTAK ===
    { id:'utleieenhet', k:['utleieleilighet','hybel','sekundærleilighet','utleiedel','egen utleie','sokkelbolig','sokkelleilighet'],
      priceCta:true,
      a:'<b>Utleieenhet / sekundærleilighet:</b><br>Hvis enheten har egen <b>inngang, kjøkken, bad og oppholdsrom</b> = <b>ny boenhet</b>. Dette krever:<br>• <b>Bruksendring (§ 20-3)</b><br>• Fulle TEK17-krav<br>• <b>EI 60 + R\'w 55 dB</b> mellom enhetene<br>• Egen postkasse/adresse<br>• Ny VA-tilkobling ofte nødvendig<br>• <b>Seksjonering</b> hvis senere salg' },

    { id:'seksjonering', k:['seksjonering','seksjonere','eierseksjon','seksjon','dele opp bolig','to boliger','splitte bolig'],
      a:'<b>Seksjonering (eierseksjonsloven):</b><br>Splitter eiendommen i seksjoner som kan eies/selges hver for seg. Krever:<br>• Søknad til kommunen (separat fra byggesak)<br>• Hver seksjon må være lovlig boenhet<br>• Eierseksjonsbegjæring tinglyses<br>• Sameievedtekter utarbeides<br><br>Følger ofte etter bruksendring til ny boenhet.' },

    { id:'pipe-ildsted-detalj', k:['ny pipe','pipekanal','vedovn installasjon','feiermelding','ildsted installasjon','skorstein'],
      a:'<b>Pipe, ildsted og vedovn:</b><br>• <b>Ny pipe</b>: <b>§ 20-4</b> (søknad uten ansvarsrett)<br>• <b>Nytt ildsted i eksisterende pipe</b>: ikke søknadspliktig, men <b>feieren skal varsles</b> før bruk<br>• <b>Bytte av vedovn</b>: ikke søknadspliktig<br>• <b>Pipe gjennom tak</b>: brann- og tetningskrav (REI/EI)' },

    { id:'svommebasseng', k:['basseng','svømmebasseng','poolanlegg','utendørs basseng','spa','jacuzzi','boblebad'],
      a:'<b>Svømmebasseng (utendørs):</b><br>• <b>Nedgravd basseng</b> er søknadspliktig (terrenginngrep)<br>• Krav til sikring: <b>gjerde rundt bassenget dersom det er dypere enn 0,2 m</b><br>• Avstand til nabogrense ≥ 1 m<br>• Prefab boblebad / spa: oftest <b>ikke søknadspliktig</b><br>• Kommunen kan ha egne regler – sjekk lokalt' },

    { id:'solceller', k:['solceller','solcelleanlegg','solenergi','solpanel','solfangere','plusshus','solenergianlegg'],
      a:'<b>Solceller / solpanel:</b><br>• <b>Like-for-like på tak</b> (følger takform): <b>ikke søknadspliktig</b><br>• Endrer takets utseende vesentlig: <b>fasadeendring – § 20-3</b><br>• Frittstående / bakkemontert solanlegg: søknadspliktig<br>• Brannmelding til <b>DSB</b> ved anlegg > 12 kWp<br>• <b>Enova-tilskudd</b> kan være aktuelt' },

    { id:'varmepumpe', k:['varmepumpe','luft-vann','væske-vann','jordvarme','bergvarme','energibrønn','luft-luft'],
      a:'<b>Varmepumper:</b><br>• <b>Luft-luft / luft-vann</b>: <b>ikke søknadspliktig</b><br>• <b>Bergvarme</b> (energibrønn): krever <b>melding til kommunen</b> + registrering i <b>NVEs brønnregister</b><br>• <b>Jordvarme</b> (kollektor i bakken): kan kreve tillatelse ved omfattende graving<br>• Lydkrav til utedel (TEK17 / kommunen)<br>• <b>Enova-tilskudd</b> kan være aktuelt' },

    { id:'gjerder-mur', k:['gjerde','støttemur','levegg','natursteinsmur','hekk','støygjerde','mur mot vei'],
      a:'<b>Gjerder, levegger og støttemurer:</b><br>• <b>Gjerde mot vei</b> opp til 1,5 m høyde: <b>ikke søknadspliktig</b> (sikt må ivaretas)<br>• <b>Levegg</b> med høyde ≤ 1,8 m og lengde ≤ 10 m: <b>ikke søknadspliktig</b><br>• <b>Støttemur</b> ≤ 1 m mot vei eller ≤ 1,5 m ellers: <b>ikke søknadspliktig</b><br>• Større dimensjoner: <b>§ 20-4 eller § 20-3</b>' },

    { id:'tilbygg-detaljert', k:['tilbygg 15','tilbygg 50','utbygging','tilbygg loft','tilbygg etasje','arker','tilbygg påbygg','påbygg'],
      priceCta:true,
      a:'<b>Tilbygg – detaljerte grenser:</b><br>• <b>≤ 15 m² BYA</b>, 1 etasje, ikke varig opphold/våtrom: <b>unntatt søknadsplikt</b><br>• <b>≤ 50 m² BRA</b>, 1 etasje: <b>§ 20-4</b><br>• <b>> 50 m² eller bærekonstruksjon endres</b>: <b>§ 20-3</b><br>• Avstand til grense ≥ 4 m (eller naboerklæring)<br>• Tilbygget skal følge reguleringsplanen (BYA, byggelinjer, høyder)<br><br>Loftsutbygging / arker = ofte fasadeendring → § 20-3.' },

    { id:'frittliggende-bygg', k:['frittliggende bygning','anneks','bod','redskapsbod','utebod','70 m2','70 kvadrat'],
      priceCta:true,
      a:'<b>Frittliggende bygning (SAK10 § 4-1):</b><br>• <b>≤ 50 m² BYA</b>, ikke varig opphold, mønehøyde ≤ 4 m, gesims ≤ 3 m, avstand til nabogrense ≥ 1 m: <b>unntatt</b> søknadsplikt<br>• <b>≤ 70 m² BRA</b>, 1 etasje, ikke boenhet: <b>§ 20-4</b><br>• Over dette eller boenhet: <b>§ 20-3</b><br><br><i>NB: For unntatte tiltak skal <b>ferdigmelding</b> sendes kommunen (skjema 5188) når bygget er oppført, slik at matrikkelen oppdateres.</i>' },

    { id:'om-bya-bra', k:['bya','bra','bta','bruksareal','bebygd areal','arealmål','arealdefinisjon','ns 3940','p-rom','s-rom','beregne bya','regne ut bya','utnyttelse beregning','hvordan regne'],
      a:'<b>Arealbegreper (NS 3940):</b><br>• <b>BYA</b> – bebygd areal: fotavtrykk på bakken<br>• <b>BRA</b> – bruksareal: innenfor omsluttende vegger, alle etasjer<br>• <b>BTA</b> – bruttoareal: som BRA + ytterveggen<br>• <b>P-rom / S-rom</b> – primær- (varig opphold) vs. sekundærdel (boder, ganger)<br><br>Tillatt utnyttelse oppgis som <b>% BYA</b> i reguleringsplanen. Se knappene for utregning og fallgruver.' },

    { id:'sikkerhetsklasser', k:['sikkerhetsklasse','sikkerhetsklasse jord','s1','s2','s3','geoteknisk klasse','konsekvensklasse jord'],
      a:'<b>Sikkerhetsklasser for geoteknikk (Eurocode 7):</b><br>• <b>Sikkerhetsklasse 1</b>: små konsekvenser ved svikt (mindre tilbygg, garasjer)<br>• <b>Sikkerhetsklasse 2</b>: middels konsekvenser (eneboliger, mindre næringsbygg)<br>• <b>Sikkerhetsklasse 3</b>: store konsekvenser (publikumsbygg, høyhus)<br><br>Sammen med <b>tiltaksklasse</b> bestemmer dette omfanget av geoteknisk dokumentasjon og uavhengig kontroll.' },

    { id:'mecc-totalpakke', k:['totalpakke','alt inkludert','komplett pakke','hva inkluderer','hva er med','inkludert i pris'],
      priceCta:true,
      a:'<b>MECCs søknadspakker inkluderer:</b><br>• Befaring / digital gjennomgang<br>• Tegninger (situasjonsplan, plan, snitt, fasade)<br>• Redegjørelse + følgebrev<br>• Statisk beregning (RIB) ved behov<br>• Brannkonsept ved behov<br>• Nabovarsel + utsending<br>• Innsending til kommunen via Altinn/ByggØk<br>• Dialog med kommunen + mangelbrev<br>• Samsvarserklæringer + ferdigattest<br><br>Kommunalt gebyr og evt. UK kommer i tillegg.' }
  ];

  // ============================================================
  // 6. TILTAK_OPTS - knapper i veiviseren
  // ============================================================
  var TILTAK_OPTS = [
    { label:'Endring av bærevegg',                  key:'bærevegg' },
    { label:'Fasadeendring',                            key:'fasade' },
    { label:'Brannskille / brannvegg',                  key:'brannskille' },
    { label:'Vurdering av konstruksjonssikkerhet',      key:'konstr-vurdering' },
    { label:'Geoteknisk vurdering',                     key:'geoteknisk' },
    { label:'Bruksendring',                             key:'bruksendring' },
    { label:'Tilbygg / utvidelse',                      key:'tilbygg' },
    { label:'Garasje / uthus / drivhus',                key:'garasje' },
    { label:'Terrasse / balkong',                       key:'terrasse' },
    { label:'Bad / våtrom',                        key:'vatrom' },
    { label:'Godkjenning i ettertid',                   key:'godkjenning' },
    { label:'Slik fungerer prosessen',                  key:'prosess' },
    { label:'Annet',                                    key:'annet' }
  ];

  var BOLIG_OPTS = [
    { label:'Enebolig / tomannsbolig',                  key:'enebolig' },
    { label:'Leilighet (borettslag/sameie)',            key:'leilighet' },
    { label:'Næringsbygg',                         key:'næring' },
    { label:'Hytte / annet',                            key:'hytte' }
  ];

  // ============================================================
  // 8. CSS - utseende (injiseres i <head>)
  // ============================================================
  var CSS = [
    '.mecc-chat-launcher{position:fixed;bottom:24px;right:24px;width:60px;height:60px;border-radius:50%;background:' + CONFIG.primaryColor + ';color:#fff;border:none;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);z-index:999998;display:flex;align-items:center;justify-content:center;transition:transform .2s,background .2s;font-family:system-ui,sans-serif}',
    '.mecc-chat-launcher:hover{transform:scale(1.05);background:' + CONFIG.primaryHover + '}',
    '.mecc-chat-launcher svg{width:28px;height:28px;fill:#fff}',
    '.mecc-chat-window{position:fixed;bottom:90px;right:24px;width:420px;max-width:calc(100vw - 40px);height:660px;max-height:calc(100vh - 110px);background:#fff;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.28);z-index:999999;display:none;flex-direction:column;overflow:hidden;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:13.5px;color:' + CONFIG.textColor + '}',
    '.mecc-chat-window.open{display:flex;animation:meccpopout .42s cubic-bezier(.2,.9,.3,1.3)}',
    '@keyframes meccpopout{0%{opacity:0;transform:translateY(40px) scale(.6);transform-origin:bottom right}60%{opacity:1}100%{opacity:1;transform:translateY(0) scale(1);transform-origin:bottom right}}',
    '.mecc-chat-header{background:' + CONFIG.primaryColor + ';color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between}',
    '.mecc-chat-header h3{margin:0;font-size:15px;font-weight:600}',
    '.mecc-chat-header small{display:block;font-size:11px;opacity:.85;font-weight:400;margin-top:2px}',
    '.mecc-chat-close{background:none;border:none;color:#fff;font-size:22px;cursor:pointer;padding:0;line-height:1;width:28px;height:28px}',
    '.mecc-chat-body{flex:1;overflow-y:auto;padding:12px;background:' + CONFIG.chatBgColor + ';line-height:1.45}',
    '.mecc-chat-msg{margin-bottom:8px;max-width:93%;padding:9px 12px;border-radius:14px;line-height:1.45;word-wrap:break-word}',
    '.mecc-chat-msg.bot{background:#fff;border:1px solid #e3e6eb;border-bottom-left-radius:4px;color:' + CONFIG.textColor + '}',
    '.mecc-chat-msg.user{background:' + CONFIG.primaryColor + ';color:#fff;margin-left:auto;border-bottom-right-radius:4px}',
    '.mecc-chat-msg a{color:' + CONFIG.primaryColor + ';text-decoration:underline}',
    '.mecc-chat-msg.user a{color:#fff}',
    '.mecc-chat-quick{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}',
    '.mecc-chat-quick button{background:#fff;border:1px solid ' + CONFIG.primaryColor + ';color:' + CONFIG.primaryColor + ';padding:6px 12px;border-radius:14px;cursor:pointer;font-size:12px;font-family:inherit}',
    '.mecc-chat-quick button:hover{background:' + CONFIG.primaryColor + ';color:#fff}',
    '.mecc-chat-input{display:flex;border-top:1px solid #e3e6eb;background:#fff;padding:8px}',
    '.mecc-chat-input input{flex:1;border:1px solid #d3d8df;border-radius:20px;padding:8px 14px;font-size:14px;font-family:inherit;outline:none}',
    '.mecc-chat-input input:focus{border-color:' + CONFIG.primaryColor + '}',
    '.mecc-chat-input button{background:' + CONFIG.primaryColor + ';color:#fff;border:none;border-radius:50%;width:36px;height:36px;margin-left:6px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
    '.mecc-chat-input button:hover{background:' + CONFIG.primaryHover + '}',
    '.mecc-chat-input button svg{width:18px;height:18px;fill:#fff}',
    '.mecc-chat-attach{background:#fff !important;color:' + CONFIG.primaryColor + ' !important;border:1px solid ' + CONFIG.primaryColor + ' !important}',
    '.mecc-chat-attach:hover{background:' + CONFIG.primaryColor + ' !important;color:#fff !important}',
    '.mecc-chat-attach:hover svg{fill:#fff !important}',
    '.mecc-chat-attach svg{fill:' + CONFIG.primaryColor + ' !important}',
    '.mecc-file-chip{display:inline-block;background:#eef3f9;border:1px solid #c9d6e3;border-radius:12px;padding:4px 10px;margin:2px 4px 2px 0;font-size:12px;color:' + CONFIG.primaryColor + '}',
    '.mecc-chat-footer{font-size:10px;color:#888;text-align:center;padding:6px;background:#fff;border-top:1px solid #e3e6eb}',
    '.mecc-chat-teaser{position:fixed;bottom:36px;right:96px;max-width:260px;background:#fff;color:' + CONFIG.textColor + ';border:1px solid #e3e6eb;border-radius:14px;border-bottom-right-radius:4px;box-shadow:0 6px 20px rgba(0,0,0,.18);padding:12px 36px 12px 14px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:13px;line-height:1.45;z-index:999998;cursor:pointer;opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease;display:none}',
    '.mecc-chat-teaser.show{display:block;opacity:1;transform:translateY(0)}',
    '.mecc-chat-teaser:hover{border-color:' + CONFIG.primaryColor + '}',
    '.mecc-chat-teaser b{color:' + CONFIG.primaryColor + '}',
    '.mecc-chat-teaser-close{position:absolute;top:4px;right:6px;background:none;border:none;color:#888;font-size:18px;cursor:pointer;line-height:1;padding:2px 6px;border-radius:50%}',
    '.mecc-chat-teaser-close:hover{background:#f0f0f0;color:#222}',
    '.mecc-chat-launcher-pulse{position:absolute;top:-4px;right:-4px;width:14px;height:14px;border-radius:50%;background:#ef6c00;border:2px solid #fff;animation:meccpulse 1.6s infinite}',
    '@keyframes meccpulse{0%{box-shadow:0 0 0 0 rgba(239,108,0,.6)}70%{box-shadow:0 0 0 10px rgba(239,108,0,0)}100%{box-shadow:0 0 0 0 rgba(239,108,0,0)}}',
    '@media (max-width:480px){.mecc-chat-window{width:calc(100vw - 16px);right:8px;bottom:84px;height:calc(100vh - 100px)}.mecc-chat-launcher{right:16px;bottom:16px}.mecc-chat-teaser{right:88px;bottom:28px;max-width:220px}}'
  ].join('');

  // ============================================================
  // 9. LOGIKK
  // ============================================================
  function init() {
    if (document.getElementById('mecc-chatbot-root')) return;

    // Inject CSS
    var style = document.createElement('style');
    style.id = 'mecc-chatbot-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    // Launcher
    var launcher = document.createElement('button');
    launcher.className = 'mecc-chat-launcher';
    launcher.setAttribute('aria-label', 'Åpne chat');
    launcher.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg><span class="mecc-chat-launcher-pulse" id="mecc-launcher-pulse"></span>';
    document.body.appendChild(launcher);

    // Teaser-boble (auto-popup)
    var teaser = document.createElement('div');
    teaser.className = 'mecc-chat-teaser';
    teaser.id = 'mecc-chat-teaser';
    teaser.innerHTML =
      '<button class="mecc-chat-teaser-close" aria-label="Lukk">&times;</button>' +
      '👋 <b>Hei!</b> Har du spørsmål om <b>byggesaker, regler eller prisestimat</b>, så skal jeg prøve å hjelpe deg så godt jeg kan!';
    document.body.appendChild(teaser);

    var teaserClose = teaser.querySelector('.mecc-chat-teaser-close');
    var launcherPulse = launcher.querySelector('#mecc-launcher-pulse');

    function hideTeaser() {
      teaser.classList.remove('show');
      setTimeout(function(){ teaser.style.display = 'none'; }, 400);
      if (launcherPulse) launcherPulse.style.display = 'none';
      try { sessionStorage.setItem('meccTeaserDismissed', '1'); } catch(e){}
    }
    teaserClose.addEventListener('click', function(e){
      e.stopPropagation();
      hideTeaser();
    });
    teaser.addEventListener('click', function(){
      hideTeaser();
      win.classList.add('open');
      showWelcome();
      setTimeout(function(){ input.focus(); }, 50);
    });

    // Chat window
    var win = document.createElement('div');
    win.className = 'mecc-chat-window';
    win.id = 'mecc-chatbot-root';
    win.innerHTML =
      '<div class="mecc-chat-header">' +
        '<div><h3>' + CONFIG.brandName + '</h3><small>' + CONFIG.brandSubtitle + '</small></div>' +
        '<button class="mecc-chat-close" aria-label="Lukk">&times;</button>' +
      '</div>' +
      '<div class="mecc-chat-body" id="mecc-chat-body"></div>' +
      '<form class="mecc-chat-input" id="mecc-chat-form">' +
        '<button type="button" class="mecc-chat-attach" id="mecc-chat-attach-btn" aria-label="Legg ved fil"><svg viewBox="0 0 24 24"><path d="M16.5 6v11.5a4 4 0 1 1-8 0V5a2.5 2.5 0 1 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 1 0-8 0v12.5a5.5 5.5 0 1 0 11 0V6h-1.5z"/></svg></button>' +
        '<input type="file" id="mecc-chat-file-input" multiple accept="image/*,.pdf,.dwg,.doc,.docx" style="display:none">' +
        '<input type="text" id="mecc-chat-input" placeholder="Skriv et fritt spørsmål..." autocomplete="off">' +
        '<button type="submit" aria-label="Send"><svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg></button>' +
      '</form>' +
      '<div class="mecc-chat-footer">Veiledende svar · endelig pris etter befaring · samtaler lagres for oppfølging</div>';
    document.body.appendChild(win);

    var body = win.querySelector('#mecc-chat-body');
    var form = win.querySelector('#mecc-chat-form');
    var input = win.querySelector('#mecc-chat-input');
    var closeBtn = win.querySelector('.mecc-chat-close');

    // Tilstand for kontekstbevart samtale
    var wizardState = {
      tiltak: null,
      boligtype: null,
      turnCount: 0,
      recentTopics: [],
      lastAnswerId: null,
      endCtaShown: false,
      contextCtaShown: false
    };

    // === CHAT-LOGG ===
    // Logger samtalen lokalt, og sender én oppsummering til MECCs egen server
    // (REST-endepunkt via WordPress-plugin) når kunden lukker chatten eller
    // forlater siden – kun hvis 2+ kundemeldinger. Ingen tredjepart.
    var chatLog = [];
    var sessionStarted = new Date();

    function stripHtml(html) {
      return String(html).replace(/<br\s*\/?>(\n)?/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n').trim();
    }

    function sendChatLog() {
      try {
        // Krever et backend-endepunkt på MECCs egen server (settes av WordPress-plugin).
        // Uten dette (f.eks. lokal demo) lagres ingenting – ingen tredjepart involveres.
        if (!BACKEND.endpoint) return;
        if (sessionStorage.getItem('meccChatLogSent') === '1') return;
        var userMsgs = chatLog.filter(function(m){ return m.who === 'user'; });
        if (userMsgs.length < 2) return;  // Filtrer bort folk som bare åpner og lukker
        sessionStorage.setItem('meccChatLogSent', '1');

        var transcript = chatLog.map(function(m){
          var time = new Date(m.time).toLocaleTimeString('nb-NO', { hour:'2-digit', minute:'2-digit' });
          var label = m.who === 'user' ? 'KUNDE' : 'BOT';
          return '[' + time + '] ' + label + ': ' + stripHtml(m.text);
        }).join('\n');

        var payload = {
          nonce:       BACKEND.nonce || '',
          start:       sessionStarted.toLocaleString('nb-NO'),
          slutt:       new Date().toLocaleString('nb-NO'),
          kundemeldinger: userMsgs.length,
          tiltak:      wizardState.tiltak || '',
          boligtype:   wizardState.boligtype || '',
          emner:       wizardState.recentTopics.join(', '),
          side:        (typeof location !== 'undefined' ? location.href : ''),
          transkripsjon: transcript
        };

        var data = JSON.stringify(payload);
        // sendBeacon er mest pålitelig ved sidelukking
        if (navigator.sendBeacon) {
          var blob = new Blob([data], { type: 'application/json' });
          navigator.sendBeacon(BACKEND.endpoint, blob);
        } else {
          fetch(BACKEND.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: data,
            keepalive: true
          }).catch(function(){});
        }
      } catch (e) {}
    }

    function trackTopic(id) {
      if (!id) return;
      wizardState.lastAnswerId = id;
      wizardState.recentTopics = wizardState.recentTopics.filter(function(t){ return t !== id; });
      wizardState.recentTopics.unshift(id);
      if (wizardState.recentTopics.length > 6) wizardState.recentTopics.pop();
    }

    var END_CTA = '<div style="background:#fff3e0;border-left:3px solid #ef6c00;padding:10px 12px;border-radius:6px;margin-top:6px">' +
      '<b>Klar for et konkret prisestimat?</b><br>' +
      'Vi har vært innom flere temaer nå. For å gi deg et <b>presist tilbud</b> trenger vi:<br>' +
      '• Adresse (gnr/bnr)<br>' +
      '• Eksisterende tegninger + skisse til ønsket løsning<br>' +
      '• Kort beskrivelse av tiltaket<br>' +
      '• Evt. sameievedtekter / reguleringsplan<br><br>' +
      '📩 Send til ' + EMAIL_LINK + ' – du får svar <b>innen 1–2 dager</b>.</div>';

    function maybeShowEndCta() {
      if (wizardState.endCtaShown) return;
      if (wizardState.turnCount < 5) return;
      wizardState.endCtaShown = true;
      setTimeout(function(){ addMsg(END_CTA, 'bot'); }, 600);
    }

    function addMsg(html, who) {
      var d = document.createElement('div');
      d.className = 'mecc-chat-msg ' + (who || 'bot');
      d.innerHTML = html;
      body.appendChild(d);
      body.scrollTop = body.scrollHeight;
      chatLog.push({ who: who || 'bot', text: html, time: Date.now() });
      return d;
    }

    function addButtons(opts, onPick, persistent) {
      var w = document.createElement('div');
      w.className = 'mecc-chat-quick';
      opts.forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = o.label;
        b.addEventListener('click', function () {
          addMsg(esc(o.label), 'user');
          if (persistent) {
            // Behold knappe-raden så brukeren kan åpne flere deler; marker den valgte.
            b.disabled = true;
            b.style.opacity = '0.5';
            b.style.cursor = 'default';
          } else {
            w.remove();
          }
          onPick(o);
        });
        w.appendChild(b);
      });
      body.appendChild(w);
      body.scrollTop = body.scrollHeight;
    }

    function esc(s) {
      return s.replace(/[&<>"']/g, function (c) {
        return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
      });
    }

    // Kontekstbaserte neste-steg per tiltak / emne
    var NEXT_STEPS = {
      'bærevegg':         [ {label:'Trenger jeg nabovarsel?', id:'sok-nabovarsel'}, {label:'Hvor lang behandlingstid?', id:'beh-12-uker'}, {label:'Hva trenger dere fra meg?', id:'hva-trengs-fra-kunde'}, {label:'Uavhengig kontroll', id:'uavhengig-kontroll'} ],
      'fasade':           [ {label:'Trenger jeg nabovarsel?', id:'sok-nabovarsel'}, {label:'Kommunens krav', id:'kommune-krav'}, {label:'Behandlingstid?', id:'beh-12-uker'}, {label:'Sameiesamtykke', id:'sameie-samtykke'} ],
      'brannskille':      [ {label:'Brannmotstand-krav (EI/REI)', id:'tek17-brann'}, {label:'Uavhengig kontroll', id:'uavhengig-kontroll'}, {label:'Kommunens krav', id:'kommune-krav'} ],
      'konstr-vurdering': [ {label:'Geoteknisk vurdering', id:'geoteknisk-vurdering'}, {label:'Tiltaksklasse', id:'tiltaksklasse'}, {label:'Uavhengig kontroll', id:'uavhengig-kontroll'} ],
      'geoteknisk':       [ {label:'Sikkerhetsklasser', id:'sikkerhetsklasser'}, {label:'Radon-krav', id:'tek17-radon'}, {label:'Bruksendring kjeller', id:'bruksendr-tilleggsdel'} ],
      'bruksendring':     [ {label:'Rom- og dagslyskrav', id:'tek17-rom-krav'}, {label:'Lydkrav mellom enheter', id:'tek17-lyd'}, {label:'Brann mellom enheter', id:'tek17-brann'}, {label:'Seksjonering', id:'seksjonering'} ],
      'tilbygg':          [ {label:'Avstand til nabogrense', id:'avstand-nabogrense'}, {label:'Hva er BYA / BRA?', id:'om-bya-bra'}, {label:'Energikrav', id:'tek17-energi'} ],
      'garasje':          [ {label:'Frittliggende bygg-regler', id:'frittliggende-bygg'}, {label:'Avstand til nabogrense', id:'avstand-nabogrense'}, {label:'Reguleringsplan', id:'reguleringsplan'} ],
      'terrasse':         [ {label:'Avstand til nabogrense', id:'avstand-nabogrense'}, {label:'Nabovarsel', id:'sok-nabovarsel'}, {label:'Sameiesamtykke', id:'sameie-samtykke'} ],
      'vatrom':           [ {label:'Våtromskrav (TEK17 § 13-15)', id:'tek17-vatrom-tek'}, {label:'Uavhengig kontroll', id:'uavhengig-kontroll'} ],
      'godkjenning':      [ {label:'Hva trenger dere fra meg?', id:'hva-trengs-fra-kunde'}, {label:'Kommunens krav', id:'kommune-krav'}, {label:'Ferdigattest', id:'sok-ferdigattest'} ],
      'kommune-krav':     [ {label:'Behandlingstid', id:'beh-12-uker'}, {label:'Tiltaksklasse', id:'tiltaksklasse'}, {label:'Hva trenger dere fra meg?', id:'hva-trengs-fra-kunde'} ],
      'beh-12-uker':      [ {label:'Mangelbrev', id:'mangelbrev'}, {label:'Dispensasjon', id:'dispensasjon'}, {label:'Klage på vedtak', id:'klagesystem'} ]
    };

    var FALLBACK_NEXT = [
      {label:'Få prisestimat', id:'pris-estimat'},
      {label:'Slik fungerer prosessen', id:'soknadsprosess'},
      {label:'Hva trenger dere fra meg?', id:'hva-trengs-fra-kunde'},
      {label:'Velg annet tiltak', id:'restart'}
    ];

    function pickNextSteps(answerId) {
      var key = answerId;
      if (NEXT_STEPS[key]) return NEXT_STEPS[key];
      if (wizardState.tiltak && NEXT_STEPS[wizardState.tiltak]) return NEXT_STEPS[wizardState.tiltak];
      return FALLBACK_NEXT.slice(0,3);
    }

    // Lange sjekklister deles i en kort intro + knapper som åpner hver del.
    // Slik ser kunden alt uten å scrolle en vegg av tekst – ingenting går tapt.
    var SPLIT_ANSWERS = {
      'kommune-krav': [
        { label:'Dokumenter og kontroll', text:'<b>1. Grunnleggende dokumenter</b><br>• Søknadsskjema (Altinn / ByggSøk / DiBK)<br>• Situasjonsplan i målestokk (1:500)<br>• Plan-, fasade- og snittegninger – eksisterende og ny situasjon (1:50 / 1:100)<br>• Redegjørelse / følgebrev som beskriver tiltaket<br>• Gjennomføringsplan (GJF) iht. SAK10 § 5-3<br><br><b>2. Ansvar og kontroll</b><br>• Ansvarsrettserklæringer for SØK, PRO og UTF<br>• Uavhengig kontroll (UK) iht. SAK10 § 14 ved tiltaksklasse 2/3, bærekonstruksjon, brannskille, lufttetthet og våtrom<br>• Samsvarserklæringer (leveres ved ferdigattest)' },
        { label:'Nabo og dispensasjon', text:'<b>3. Nabo og dispensasjon</b><br>• Nabovarsel, kvittering og merknader iht. § 21-3 <i>(kun ved fasadeendring, tilbygg og andre utvendige tiltak – ikke ved innvendig endring av bærevegg)</i><br>• Dispensasjonssøknad (§ 19-1) ved avvik fra reguleringsplan, TEK17 eller pbl' },
        { label:'Faglig dokumentasjon', text:'<b>4. Faglig dokumentasjon (etter tiltakets art)</b><br>• Konstruksjonsteknisk beregning og statisk dokumentasjon (RIB) iht. <b>NS-EN 1990-serien (Eurocodene)</b><br>• Brannkonsept / branntegninger iht. TEK17 kap. 11<br>• Energiberegning iht. TEK17 kap. 14<br>• Lyd- og akustikkberegning (leilighet / sammensatt bygg)<br>• Geoteknisk vurdering (fundamentering og grunnforhold)<br>• VVS- og ventilasjonsdokumentasjon<br>• Radonsperredokumentasjon (nybygg / tilbygg med oppholdsrom)' },
        { label:'Eiendom, plan og ferdigstillelse', text:'<b>5. Eiendoms- og planforhold</b><br>• Matrikkel og tomtegrenser<br>• Regulerings- og kommuneplanbestemmelser<br>• Avkjørselstillatelse (Statens vegvesen / kommunen)<br>• Tilkobling til vann og avløp (kommunalteknikk)<br>• Samtykke fra sameie eller borettslag (leilighet – fellesareal og bærekonstruksjon)<br><br><b>6. Etter ferdigstillelse</b><br>• Søknad om ferdigattest (§ 21-10)<br>• «Som bygget»-tegninger ved avvik<br>• UK-rapport og samsvarserklæringer' }
      ],
      'enova-stotte': [
        { label:'Aktuelle tilskudd 2026', text:'<b>Aktuelle tilskudd (2026, omtrentlige beløp):</b><br>• <b>Etterisolering av yttervegg, tak, gulv</b>: opp til 25 % av kostnad<br>• <b>Energieffektive vinduer</b> (U-verdi ≤ 0,8): 1 500 – 2 000 kr per m² vindusareal<br>• <b>Balansert ventilasjon</b> med varmegjenvinning: opp til 10 000 kr<br>• <b>Luft-vann- / væske-vann-varmepumpe</b>: 10 000 – 25 000 kr<br>• <b>Solceller</b>: 7 500 kr + 1 250 kr per kWp (maks 47 500 kr)<br>• <b>Helhetlig energioppgradering</b> (flere tiltak samtidig): bonustilskudd og <b>energirådgivning dekket</b>' },
        { label:'Slik gjør du', text:'<b>Slik gjør du:</b><br>1. Søknad <b>før</b> tiltaket starter, via Enovas nettsider<br>2. Du betaler først, får utbetalt etterpå mot dokumentasjon (faktura + bilder)<br>3. For større prosjekter: bruk Enovas energirådgivere' },
        { label:'Andre ordninger', text:'<b>Andre ordninger:</b><br>• <b>Husbanken</b>: lån til energioppgradering<br>• <b>Grønt lån</b> fra mange banker (lavere rente)<br>• <b>Kommunale tilskudd</b> (varierer)<br><br><i>MECC kan koordinere helhetlig energioppgradering: fasade, vinduer, etterisolering, varmepumpe – og sørge for at tiltakene er korrekt prosjektert for å kvalifisere for Enova-støtte.</i>' }
      ],
      'om-bya-bra': [
        { label:'BYA – fallgruver', text:'<b>Slik regner du ut BYA:</b><br>BYA er <b>summen av alt som tar plass på bakken</b>. Dette teller også med:<br>• <b>Takutstikk/takoverbygg som stikker mer enn 1,0 m ut</b> fra fasaden<br>• <b>Åpne carporter</b> og overdekkede uteplasser (terrasser/balkonger over 0,5 m over terreng)<br>• <b>Biloppstillingsplasser</b> – også gruslagte/asfalterte ruter (18 m² per p-plass etter kommunens norm)<br>• <b>Frittliggende boder, garasjer og uthus</b> på tomten<br>• <b>Trapper og ramper</b> fast knyttet til bygget' },
        { label:'% BYA og eksempel', text:'Tillatt utnyttelse oppgis i reguleringsplanen som <b>% BYA</b> (f.eks. 25 %). Samlet bebygd areal kan ikke overstige 25 % av tomtearealet.<br><br><i>Eksempel: Tomt 500 m² × 25 % BYA = maks 125 m² samlet bebygd areal (inkl. garasje, p-plasser og takutstikk).</i>' }
      ]
    };

    function showSplitParts(id) {
      var parts = SPLIT_ANSWERS[id];
      if (!parts) return;
      addMsg('<i style="color:#555;font-size:13px">Trykk for detaljer:</i>', 'bot');
      addButtons(parts.map(function(p){ return { label:p.label, _text:p.text }; }), function(o){
        setTimeout(function(){ addMsg(o._text, 'bot'); }, 150);
      }, true); // persistent: behold knappene så alle deler kan åpnes
    }

    function deliverAnswer(html, withCta, answerId, suppressNextSteps) {
      addMsg(html + (withCta ? CTA : ''), 'bot');
      trackTopic(answerId);
      wizardState.turnCount++;
      // Oppdelt svar: vis del-knapper i stedet for vanlige neste-steg
      if (SPLIT_ANSWERS[answerId]) {
        setTimeout(function(){ showSplitParts(answerId); }, 200);
        maybeShowEndCta();
        return;
      }
      if (!suppressNextSteps) {
        var steps = pickNextSteps(answerId);
        var filtered = steps.filter(function(s){ return s.id !== answerId && wizardState.recentTopics.indexOf(s.id) === -1; });
        if (filtered.length > 0) {
          setTimeout(function(){
            addMsg('<i style="color:#555;font-size:13px">Vil du vite mer?</i>', 'bot');
            addButtons(filtered.slice(0,4), function(o){
              if (o.id === 'restart') { wizardState.tiltak = null; startWizard(); return; }
              showAnswerById(o.id);
            });
          }, 250);
        }
      }
      maybeShowEndCta();
    }

    function showAnswerById(id) {
      var s = SVAR[id];
      if (s) { deliverAnswer(s.a, !!s.priceCta, id); return; }
      var e = KB.filter(function(x){return x.id===id;})[0];
      if (e) {
        if (e.followup) {
          addMsg(e.followup.q, 'bot');
          addButtons(e.followup.opts, function(o){
            var nx = KB.filter(function(x){return x.id===o.next;})[0];
            if (nx) setTimeout(function(){ deliverAnswer(nx.a, !!nx.priceCta, nx.id); }, 200);
          });
        } else if (e.a) {
          deliverAnswer(e.a, !!e.priceCta, id);
        }
      }
    }

    function extractContext(text) {
      var n = ' ' + text.toLowerCase().replace(/[.,!?;:]/g,' ') + ' ';
      var boligtype = null;
      if (/leilighet|borettslag|sameie/.test(n)) boligtype = 'leilighet';
      else if (/enebolig|tomannsbolig|huset mitt|villa|rekkehus/.test(n)) boligtype = 'enebolig';
      else if (/hytte|fritidsbolig|fritidshus/.test(n)) boligtype = 'hytte';
      else if (/næring|kontorbygg|forretning|industri/.test(n)) boligtype = 'næring';
      return { boligtype:boligtype };
    }

    function askVeggValg(b) {
      wizardState.boligtype = b;
      if (b === 'næring' || b === 'hytte') {
        deliverAnswer('For næringsbygg/hytte varierer omfanget. Send oss en beskrivelse + tegning så lager vi et tilbud.', true, 'pris-estimat', true);
        return;
      }
      if (b === 'leilighet') {
        var leilighetProsess =
          '<b>Endring av bærevegg eller brannskille i leilighet:</b><br><br>' +
          'Et slikt tiltak ligger i <b>tiltaksklasse 2</b>. Det innebærer at kommunen krever <b>uavhengig kontroll (UK)</b> av både prosjekteringen og utførelsen.<br><br>' +
          '<b>Slik foregår prosessen hos MECC AS:</b><br>' +
          '<b>1.</b> Vi gjør først en faglig <b>vurdering av veggen</b> for å bekrefte om den er bærende og hvilke konstruksjonsmessige tiltak som er nødvendige.<br>' +
          '<b>2.</b> Ved bestilling overtar MECC AS rollen som <b>ansvarlig søker (SØK)</b> og <b>ansvarlig prosjekterende (PRO)</b> for konstruksjonssikkerhet – samt <b>arkitekt (ARK)</b> dersom det er behov.<br>' +
          '<b>3.</b> Vi utarbeider tegninger og statiske beregninger. Et <b>uavhengig kontrollfirma signerer ansvarsrett</b> for UK av prosjekteringen.<br>' +
          '<b>4.</b> Når underlaget er klart, sender vi deg som <b>tiltakshaver en lenke</b> der du går gjennom tegningene og signerer digitalt.<br>' +
          '<b>5.</b> Vi sender deretter <b>komplett søknad til kommunen</b>. Enklere saker leverer vi gjerne i løpet av <b>3 dager</b>.<br>' +
          '<b>6.</b> <b>Saksbehandlingsgebyret fra kommunen faktureres direkte til deg som tiltakshaver.</b><br><br>' +
          '<i>Behandlingstid hos kommunen: normalt 3 uker for komplette søknader uten merknader (opp til 12 uker ved dispensasjon eller uavklarte merknader).</i>';
        deliverAnswer(leilighetProsess, true, 'bærevegg', true);
        setTimeout(function(){
          addMsg('<i style="color:#555;font-size:13px">Vil du vite mer?</i>', 'bot');
          addButtons([
            { label:'Ja takk, send meg prisestimat', id:'pris-leilighet' },
            { label:'Hva er tiltaksklasse 2?', id:'tiltaksklasse' },
            { label:'Hva er uavhengig kontroll?', id:'uavhengig-kontroll' },
            { label:'Sameiesamtykke', id:'sameie-samtykke' }
          ], function(o){
            if (o.id === 'pris-leilighet') { showAnswerById('pris-estimat'); return; }
            showAnswerById(o.id);
          });
        }, 350);
        return;
      }
      // Enebolig: vis pris-meny som før
      addMsg('<b>Bærevegg i enebolig – ønsker du enkel bekreftelse eller full pakke?</b><br><br>' +
        '• <b>Vurdering med rapport (3 500 kr)</b><br>' +
        '• <b>Full pakke (fra 14 000 kr)</b><br>' +
        '• <b>Begge deler</b><br><br>' +
        '🎁 <b>Rapporten gratis hvis veggen er bærende og du bestiller søknadspakken.</b>', 'bot');
      addButtons([
        { label:'Vurdering med rapport', key:'rapport' },
        { label:'Full pakke', key:'full' },
        { label:'Begge deler', key:'begge' }
      ], function(o){
        var key = b + '-' + o.key;
        if (BAEREVEGG_SVAR[key]) deliverAnswer(BAEREVEGG_SVAR[key], true, 'bærevegg');
      });
    }

    function startBaerevegg(ctx) {
      wizardState.tiltak = 'bærevegg';
      var bt = (ctx && ctx.boligtype) || wizardState.boligtype;
      if (bt) { askVeggValg(bt); return; }
      addMsg('Gjelder det en <b>enebolig</b> eller <b>leilighet</b>?', 'bot');
      addButtons(BOLIG_OPTS, function(o){ askVeggValg(o.key); });
    }

    function startGeneric(tk, ctx) {
      wizardState.tiltak = tk;
      var bt = (ctx && ctx.boligtype) || wizardState.boligtype;
      if (bt) {
        wizardState.boligtype = bt;
        var id = MATRISE[tk] && MATRISE[tk][bt];
        if (id) showAnswerById(id);
        return;
      }
      addMsg('Gjelder det en <b>enebolig</b> eller <b>leilighet</b>?', 'bot');
      addButtons(BOLIG_OPTS, function(o){
        wizardState.boligtype = o.key;
        var id = MATRISE[tk] && MATRISE[tk][o.key];
        if (id) showAnswerById(id);
      });
    }

    function startKonstrVurdering(ctx){ startGeneric('konstr-vurdering', ctx); }
    function startFasade(ctx){ startGeneric('fasade', ctx); }
    function startBrann(){ deliverAnswer(SVAR['brannskille-svar'].a, true, 'brannskille'); }
    function startTilbygg(ctx){ startGeneric('tilbygg', ctx); }
    function startGarasje(ctx){ startGeneric('garasje', ctx); }
    function startTerrasse(ctx){ startGeneric('terrasse', ctx); }
    function startVatrom(ctx){ startGeneric('vatrom', ctx); }

    function startWizard() {
      addMsg('Hva gjelder tiltaket?', 'bot');
      addButtons(TILTAK_OPTS, function(o){
        wizardState.tiltak = o.key;
        var fakeCtx = { boligtype: wizardState.boligtype };
        if (o.key === 'bærevegg')        { startBaerevegg(fakeCtx); return; }
        if (o.key === 'konstr-vurdering')     { startKonstrVurdering(fakeCtx); return; }
        if (o.key === 'fasade')               { startFasade(fakeCtx); return; }
        if (o.key === 'brannskille')          { startBrann(); return; }
        if (o.key === 'tilbygg')              { startTilbygg(fakeCtx); return; }
        if (o.key === 'garasje')              { startGarasje(fakeCtx); return; }
        if (o.key === 'terrasse')             { startTerrasse(fakeCtx); return; }
        if (o.key === 'vatrom')               { startVatrom(fakeCtx); return; }
        if (o.key === 'geoteknisk')           { showAnswerById('geoteknisk-vurdering'); return; }
        if (o.key === 'bruksendring')         { showAnswerById('bruksendring'); return; }
        if (o.key === 'godkjenning')          { showAnswerById('godkjenning-ettertid'); return; }
        if (o.key === 'prosess')              { showAnswerById('soknadsprosess'); return; }
        if (o.key === 'annet')                { deliverAnswer('Beskriv tiltaket i skrivefeltet, eller send oss en e-post med adresse, tegninger og kort beskrivelse.', true, 'pris-estimat', true); return; }
      });
    }

    // Lesbare navn for tiltak og boligtyper
    var TILTAK_LABEL = {
      'bærevegg':'bærevegg', 'fasade':'fasadeendring', 'brannskille':'brannskille',
      'konstr-vurdering':'konstruksjonssikkerhet', 'geoteknisk':'geoteknisk vurdering',
      'bruksendring':'bruksendring', 'tilbygg':'tilbygg', 'garasje':'garasje',
      'terrasse':'terrasse', 'vatrom':'våtrom', 'godkjenning':'godkjenning i ettertid',
      'prosess':'søknadsprosessen'
    };
    var BOLIG_LABEL = {
      'enebolig':'enebolig', 'leilighet':'leilighet',
      'næring':'næringsbygg', 'hytte':'hytte'
    };

    // Kontekstbevart fallback – vis relaterte oppfølgingsvalg i stedet for å starte på nytt
    function contextualFallback() {
      if (wizardState.tiltak || wizardState.boligtype || wizardState.recentTopics.length > 0) {
        var ctxNote = '';
        if (wizardState.tiltak) {
          var t = TILTAK_LABEL[wizardState.tiltak] || wizardState.tiltak;
          var b = wizardState.boligtype ? ' i ' + (BOLIG_LABEL[wizardState.boligtype] || wizardState.boligtype) : '';
          ctxNote = '<br><i style="color:#555;font-size:12px">(Vi snakker fortsatt om <b>' + t + '</b>' + b + ')</i>';
        }
        addMsg('Jeg er ikke helt sikker på hva du mener.' + ctxNote + '<br>Vil du vite mer om noe av dette?', 'bot');
        var ctxButtons = pickNextSteps(wizardState.lastAnswerId);
        var generic = [
          { label:'Kommunens krav', id:'kommune-krav' },
          { label:'Behandlingstid', id:'beh-12-uker' },
          { label:'Pris og estimat', id:'pris-estimat' },
          { label:'Slik fungerer prosessen', id:'soknadsprosess' },
          { label:'Hva trenger dere fra meg?', id:'hva-trengs-fra-kunde' }
        ];
        var merged = ctxButtons.slice(0,3).concat(generic.filter(function(g){
          return !ctxButtons.some(function(c){ return c.id === g.id; });
        })).slice(0,5);
        merged.push({ label:'Velg annet tiltak', id:'restart' });
        addButtons(merged, function(o){
          if (o.id === 'restart') { wizardState.tiltak = null; wizardState.boligtype = null; startWizard(); return; }
          showAnswerById(o.id);
        });
      } else {
        addMsg('Jeg fant ikke et godt svar. La meg hjelpe deg:', 'bot');
        setTimeout(startWizard, 200);
      }
    }

    function norm(t) {
      return t.toLowerCase().replace(/[.,!?;:()\[\]"']/g,' ').replace(/\s+/g,' ').trim();
    }

    // Lenker til planinnsyn / kommunekart for de største kommunene
    var KOMMUNE_LINKS = {
      'oslo':       'https://od2.pbe.oslo.kommune.no/kart/',
      'bergen':     'https://kart.bergen.kommune.no/',
      'trondheim':  'https://kart.trondheim.kommune.no/',
      'stavanger':  'https://kart.stavanger.kommune.no/',
      'bærum':      'https://kart.baerum.kommune.no/',
      'baerum':     'https://kart.baerum.kommune.no/',
      'asker':      'https://geoinnsyn.no/asker/',
      'drammen':    'https://kommunekart.com/klient/drammen/',
      'kristiansand':'https://kommunekart.com/klient/kristiansand/',
      'fredrikstad':'https://kart.fredrikstad.kommune.no/',
      'sandnes':    'https://kommunekart.com/klient/sandnes/',
      'tromsø':     'https://kommunekart.com/klient/tromso/',
      'tromso':     'https://kommunekart.com/klient/tromso/',
      'sarpsborg':  'https://kommunekart.com/klient/sarpsborg/',
      'skien':      'https://kommunekart.com/klient/skien/',
      'ålesund':    'https://kommunekart.com/klient/aalesund/',
      'aalesund':   'https://kommunekart.com/klient/aalesund/',
      'bodø':       'https://kommunekart.com/klient/bodo/',
      'bodo':       'https://kommunekart.com/klient/bodo/',
      'arendal':    'https://kommunekart.com/klient/arendal/',
      'tønsberg':   'https://kommunekart.com/klient/tonsberg/',
      'tonsberg':   'https://kommunekart.com/klient/tonsberg/',
      'haugesund':  'https://kommunekart.com/klient/haugesund/',
      'porsgrunn':  'https://kommunekart.com/klient/porsgrunn/',
      'lillestrøm': 'https://kommunekart.com/klient/lillestrom/',
      'lillestrom': 'https://kommunekart.com/klient/lillestrom/',
      'nordre follo':'https://kommunekart.com/klient/nordrefollo/',
      'ullensaker': 'https://kommunekart.com/klient/ullensaker/'
    };
    var KOMMUNE_TRIGGER = /(reguleringsplan|kommuneplan|planinnsyn|plankart|hvor finn|hvordan finn|kartl[øo]sning|byggegrense|tomtegrense)/i;

    function detectKommuneLink(text) {
      var lower = text.toLowerCase();
      if (!KOMMUNE_TRIGGER.test(lower)) return null;
      for (var k in KOMMUNE_LINKS) {
        if (lower.indexOf(k) !== -1) {
          return { kommune: k.charAt(0).toUpperCase() + k.slice(1), url: KOMMUNE_LINKS[k] };
        }
      }
      // Ingen kjent kommune – generisk svar
      return { kommune: null, url: 'https://kommunekart.com/' };
    }

    function findAll(u) {
      var n = norm(u);
      var cw = ['kontakt oss','ring oss','telefon','epost','e-post','pristilbud','send melding'];
      for (var i = 0; i < cw.length; i++) if (n.indexOf(cw[i]) !== -1) return [{t:'contact'}];
      var matches = [];
      for (var j = 0; j < KB.length; j++) {
        var e = KB[j];
        if (e.hidden || !e.k) continue;
        var sc = 0;
        for (var k = 0; k < e.k.length; k++) if (n.indexOf(e.k[k]) !== -1) sc += e.k[k].split(' ').length;
        if (sc > 0) matches.push({ entry:e, score:sc });
      }
      matches.sort(function(a,b){ return b.score - a.score; });
      return matches.length ? matches : [{t:'fb'}];
    }

    function answer(entry, ctx) {
      if (entry.special === 'start-baerevegg')        { startBaerevegg(ctx); return; }
      if (entry.special === 'start-konstr-vurdering') { startKonstrVurdering(ctx); return; }
      if (entry.special === 'start-fasade')           { startFasade(ctx); return; }
      if (entry.special === 'start-brann')            { startBrann(); return; }
      if (entry.special === 'start-tilbygg')          { startTilbygg(ctx); return; }
      if (entry.special === 'start-garasje')          { startGarasje(ctx); return; }
      if (entry.special === 'start-terrasse')         { startTerrasse(ctx); return; }
      if (entry.special === 'start-vatrom')           { startVatrom(ctx); return; }
      if (entry.special === 'show-geoteknisk')        { showAnswerById('geoteknisk-vurdering'); return; }
      if (entry.followup) {
        addMsg(entry.followup.q, 'bot');
        addButtons(entry.followup.opts, function(o){
          var nx = KB.filter(function(x){return x.id===o.next;})[0];
          if (nx) setTimeout(function(){ deliverAnswer(nx.a, !!nx.priceCta, nx.id); }, 200);
        });
      } else if (entry.a) {
        deliverAnswer(entry.a, !!entry.priceCta, entry.id);
      }
    }

    function handle(t) {
      t = (t || '').trim();
      if (!t) return;
      addMsg(esc(t), 'user');

      // Spør brukeren om en kommune + planinnsyn / kart?
      var kl = detectKommuneLink(t);
      if (kl) {
        setTimeout(function(){
          var html;
          if (kl.kommune) {
            html = '<b>Planinnsyn / kart for ' + esc(kl.kommune) + ':</b><br>' +
              '<a href="' + kl.url + '" target="_blank" rel="noopener" style="color:' + CONFIG.primaryColor + '"><b>Åpne ' + esc(kl.kommune) + ' kommunes kartløsning</b></a><br><br>' +
              '<i>Her finner du reguleringsplanen, hensynssoner, byggegrenser, BYA-tillatelse og kommuneplanen for din adresse.</i>';
          } else {
            html = 'Jeg har en stor liste over kommuner, men gjenkjente ikke akkurat den. ' +
              'Du kan bruke <a href="' + kl.url + '" target="_blank" rel="noopener" style="color:' + CONFIG.primaryColor + '"><b>kommunekart.com</b></a> – en samleløsning som dekker de fleste norske kommuner. Søk på din adresse, så finner du reguleringsplan og kommuneplan.';
          }
          deliverAnswer(html, false, 'reguleringsplan');
        }, 200);
        return;
      }

      var ctx = extractContext(t);
      if (ctx.boligtype) wizardState.boligtype = ctx.boligtype;
      var mergedCtx = { boligtype: wizardState.boligtype };
      setTimeout(function(){
        var r = findAll(t);
        if (r[0].t === 'contact') { deliverAnswer('Selvfølgelig.', true, 'pris-estimat', true); return; }
        if (r[0].t === 'fb')      { contextualFallback(); return; }
        answer(r[0].entry, mergedCtx);
      }, 300);
    }

    function showWelcome() {
      if (body.children.length > 0) return;
      addMsg('Hei! Jeg er chatboten til <b>' + CONFIG.brandName + '</b>. Jeg kan svare på det meste rundt <b>byggesak, TEK17, plan- og bygningsloven, SAK10, tiltaksklasser, kommunale krav og priser</b>.<br><br>Send oss adresse og tegning til <a href="mailto:' + CONFIG.email + '" style="color:' + CONFIG.primaryColor + '">' + CONFIG.email + '</a> for prisestimat <b>innen 1–2 dager</b>.', 'bot');

      // Allerede bekreftet i denne sesjonen? Hopp rett til veiviseren.
      var acked = false;
      try { acked = sessionStorage.getItem('meccDisclaimerAck') === '1'; } catch(e){}
      if (acked) { setTimeout(startWizard, 300); return; }

      // Vis ansvarsfraskrivelse og krev «Jeg forstår» før resten starter.
      addMsg(DISCLAIMER, 'bot');
      setTimeout(function(){
        addButtons([{ label:'✓ Jeg forstår – fortsett', key:'ack' }], function(){
          try { sessionStorage.setItem('meccDisclaimerAck', '1'); } catch(e){}
          addMsg('<div style="background:#fff8e1;border-left:3px solid #d68f00;padding:8px 12px;border-radius:6px;font-size:13px"><b>Viktig å vite:</b><br>Endring av <b>bærevegger</b>, <b>fasaden</b>, <b>brannskille</b> og <b>utvendig isolering</b> er <b>søknadspliktig</b> (§ 20-3). <b>Nabovarsel</b> kreves bare for tiltak som synes utvendig – innvendige tiltak slipper nabovarsel.</div>', 'bot');
          setTimeout(startWizard, 300);
        });
      }, 400);
    }

    // Filopplasting – nettlesere kan ikke automatisk legge filer ved mailto,
    // så vi viser dem som "vedlegg" i chatten og åpner e-postklient med filnavn forhåndsutfylt.
    var attachBtn = win.querySelector('#mecc-chat-attach-btn');
    var fileInput = win.querySelector('#mecc-chat-file-input');
    attachBtn.addEventListener('click', function(){
      fileInput.click();
    });
    fileInput.addEventListener('change', function(){
      var files = Array.prototype.slice.call(fileInput.files);
      if (!files.length) return;
      var totalSize = files.reduce(function(s,f){ return s + f.size; }, 0);
      var sizeKb = Math.round(totalSize / 1024);
      var chips = files.map(function(f){
        return '<span class="mecc-file-chip">📎 ' + esc(f.name) + ' <i style="opacity:.7">(' + Math.round(f.size/1024) + ' kB)</i></span>';
      }).join('');
      addMsg(chips, 'user');
      var fileNames = files.map(function(f){ return f.name; }).join(', ');
      var subject = encodeURIComponent('Prisforespørsel – vedlegg fra chatboten');
      var bodyText =
        'Hei MECC,\n\n' +
        'Jeg har lastet opp følgende filer i chatboten på nettsiden deres:\n' +
        files.map(function(f){ return '• ' + f.name + ' (' + Math.round(f.size/1024) + ' kB)'; }).join('\n') +
        '\n\nVennligst legg ved filene fra nedlastingsmappen din i denne e-posten før du sender.\n\n' +
        'Kort beskrivelse av tiltaket (fyll ut):\n– Adresse:\n– Boligtype (enebolig / leilighet / hytte):\n– Hva ønsker du gjort:\n\nMvh';
      var mailto = 'mailto:' + CONFIG.email + '?subject=' + subject + '&body=' + encodeURIComponent(bodyText);
      var resp =
        '📨 Takk! Jeg har registrert <b>' + files.length + ' fil' + (files.length>1?'er':'') + '</b> (' + sizeKb + ' kB).<br><br>' +
        '<i>Nettleseren kan dessverre ikke sende filene automatisk. Klikk knappen under for å åpne e-postklienten med adresse og beskrivelse forhåndsutfylt – legg deretter ved filene (' + esc(fileNames) + ') før du sender.</i><br><br>' +
        '<a href="' + mailto + '" style="display:inline-block;background:' + CONFIG.primaryColor + ';color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none;font-weight:600">📩 Åpne e-post og send filene</a>';
      deliverAnswer(resp, false, 'pris-estimat', true);
      fileInput.value = '';
    });

    // Events
    launcher.addEventListener('click', function () {
      hideTeaser();
      win.classList.toggle('open');
      if (win.classList.contains('open')) {
        showWelcome();
        setTimeout(function(){ input.focus(); }, 50);
      }
    });

    // Auto-åpne chatten i sin helhet etter ~2,5 sekunder (én gang per sesjon)
    var dismissed = false;
    try { dismissed = sessionStorage.getItem('meccChatAutoOpened') === '1'; } catch(e){}
    if (!dismissed) {
      setTimeout(function(){
        if (!win.classList.contains('open')) {
          hideTeaser();
          win.classList.add('open');
          showWelcome();
          setTimeout(function(){ input.focus(); }, 50);
          try { sessionStorage.setItem('meccChatAutoOpened', '1'); } catch(e){}
        }
      }, 2500);
    } else if (launcherPulse) {
      launcherPulse.style.display = 'none';
    }
    closeBtn.addEventListener('click', function () {
      win.classList.remove('open');
      sendChatLog();
    });
    window.addEventListener('beforeunload', sendChatLog);
    window.addEventListener('pagehide', sendChatLog);
    document.addEventListener('visibilitychange', function(){
      if (document.visibilityState === 'hidden') sendChatLog();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = input.value;
      input.value = '';
      handle(v);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && win.classList.contains('open')) {
        win.classList.remove('open');
        sendChatLog();
      }
    });

    // Expose for debugging / external control
    window.MECCChatbot = {
      open:  function(){ win.classList.add('open'); showWelcome(); },
      close: function(){ win.classList.remove('open'); },
      send:  handle,
      KB:    KB
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
