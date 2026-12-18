import { countedFor } from './counted';
import type { Messages } from './en';

const counted = countedFor('de');

const KINDS = { servicePoint: 'Betriebspunkt', signal: 'Signal' };

/**
 * Every text of the workspace in German, in Swiss spelling. Fahrordnung, Betriebspunkt and the
 * Signal functions are the words of das_client and its glossary.
 */
export const de: Messages = {
  common: {
    cancel: 'Abbrechen',
    createIt: 'Erstellen',
    noJourneyFileSetLoaded:
      'Keine Fahrordnung geladen. Lade ihre Dateien im Datei-Explorer hoch oder erstelle sie dort.',
    version: (version) => `Version ${version}`,
    errors: (count) => counted(count, 'Fehler', 'Fehler'),
    warnings: (count) => counted(count, 'Warnung', 'Warnungen'),
  },

  terms: {
    journeyPointKinds: KINDS,
    stopSkipPass: {
      Stopping_Point: 'Halt',
      Skipped_Stopping_Point: 'Halt entfällt',
      Passing_Point: 'Durchfahrt',
    },
    signalFunctions: {
      entry: 'Einfahrsignal',
      exit: 'Ausfahrsignal',
      intermediate: 'Abschnittsignal',
      block: 'Block',
      protection: 'Deckungssignal',
      laneChange: 'Spurwechsel',
    },
    times: {
      arrival: 'Ankunftszeit',
      plannedArrival: 'Geplante Ankunftszeit',
      departure: 'Abfahrtszeit',
      plannedDeparture: 'Geplante Abfahrtszeit',
    },
    stopActivities: {
      '0001': 'Kommerzieller Halt',
      '0002': 'Betrieblicher Halt',
      '0003': 'Dienstlicher Halt',
      '0004': 'Halt für Systemwechsel',
      '0005': 'Halt für Richtungswechsel',
      '0006': 'Richtungswechsel mit Führerstandwechsel',
      '0007': 'Lokomotive umfährt den Zug',
      '0008': 'Technische Kontrolle der Wagen',
      '0009': 'Spurweitenwechsel',
      '0010': 'Triebfahrzeug oder Einheit anhängen',
      '0011': 'Triebfahrzeug oder Einheit abhängen',
      '0012': 'Triebfahrzeugwechsel',
      '0013': 'Wagen anhängen',
      '0014': 'Wagen abhängen',
      '0015': 'Wagen anhängen und abhängen',
      '0016': 'Züge vereinigen',
      '0017': 'Zug trennen',
      '0018': 'Fahrzeug abstellen',
      '0019': 'Post- oder Paketdienst',
      '0020': 'Rangieren',
      '0021': 'Rangierdienst',
      '0022': 'Dienst am Zielort',
      '0023': 'Lokführerwechsel',
      '0024': 'Pause des Lokführers',
      '0025': 'Personalwechsel',
      '0026': 'Zoll und Passkontrolle',
      '0027': 'Anderer Grund für den Halt',
      '0028': 'Nur Einsteigen',
      '0029': 'Nur Aussteigen',
    },
  },

  shell: {
    language: 'Sprache',
    views: 'Ansichten des Arbeitsbereichs',
    fileExplorer: 'Datei-Explorer',
    journeyView: 'Fahrordnungsansicht',
    review: 'Prüfen und exportieren',
  },

  fileExplorer: {
    filesToUpload: 'Dateien zum Hochladen',
    editExistingJourneyFileSet: 'Bestehende Fahrordnung bearbeiten',
    importInfoLabel: 'Welche Dateien du importieren kannst',
    importInfo: {
      lead: 'Du kannst zwei Arten von SFERA-XML-Dateien importieren:',
      kinds: [
        'Eine Datei mit einem einzelnen JourneyProfile, SegmentProfile, TrainCharacteristics, ' +
          'RelatedTrainInformation oder G2B_EventPayload.',
        'Eine SFERA_G2B_ReplyMessage oder eine SFERA_G2B_EventMessage.',
      ],
      note:
        'Lege sie irgendwo auf dieser Ansicht ab oder wähle sie aus. Du siehst, was jede Datei ' +
        'bewirkt, bevor sie in die Fahrordnung kommt.',
    },
    chooseFiles: 'Dateien auswählen',
    newJourneyFileSet: 'Neue Fahrordnung',
    newJourneyFileSetText:
      'Beginne ohne Dateien. Erstelle ein JourneyProfile, ein TrainCharacteristics und die ' +
      'SegmentProfiles, die du brauchst.',
    or: 'oder',
    createNewJourneyFileSet: 'Neue Fahrordnung erstellen',
    newJourneyFileSetInfoLabel: 'Mehr zur neuen Fahrordnung',
    createJourneyFileSet: 'Fahrordnung erstellen',
    warnings: 'Warnungen zur Fahrordnung',
    uploadFiles: 'Dateien hochladen',
    addJourneyFiles: 'Fahrordnungsdateien hinzufügen',
    clearTitle: 'Fahrordnung leeren?',
    clearText:
      'Das entfernt jede Fahrordnungsdatei und jede Änderung. Es lässt sich nicht rückgängig machen.',
    clear: 'Leeren',

    search: 'Fahrordnungsdateien durchsuchen',
    searchPlaceholder: 'Name einer Fahrordnungsdatei oder ihrer Quelldatei',
    uploadMore: 'Weitere Dateien hochladen',
    createMore: 'Weitere Dateien erstellen',
    clearJourneyFileSet: 'Fahrordnung leeren',

    missingSegmentProfiles: 'Fehlende SegmentProfiles',
    createMissing: (spId) => `Das fehlende SegmentProfile ${spId} erstellen`,
    withProblems: (count) => `${count} mit Problemen`,
    noFileMatches: 'Keine Fahrordnungsdatei passt zur Suche.',

    closeDetails: 'Details schliessen',
    type: 'Typ',
    sourceFile: 'Quelldatei',
    noSourceFile: 'Keine. Du hast diese Datei erstellt.',
    replaced: 'Ersetzt',
    replacedFile: (fileName, edited) => (edited ? `${fileName}, die Änderungen hatte` : fileName),
    problems: 'Probleme, die Lint zu dieser Datei meldet',
    problemOnLine: (line, message) => `Zeile ${line}: ${message}`,
    noProblems: 'Lint meldet nichts zu dieser Datei.',
    notChecked: 'Lint konnte diese Datei nicht prüfen.',
    xml: 'XML dieser Datei, wie sie jetzt exportiert wird',
  },

  uploadPreview: {
    counts: 'Dateien dieses Uploads nach dem, was mit ihnen geschieht',
    countNew: (count) => `${count} neu`,
    countReplace: (count) =>
      `${count} ${count === 1 ? 'ersetzt' : 'ersetzen'} eine Fahrordnungsdatei`,
    countLost: (count) =>
      `${count} ${count === 1 ? 'ersetzt' : 'ersetzen'} eine Fahrordnungsdatei, die du geändert hast`,
    countSkipped: (count) => `${count} übersprungen`,
    noFileLeft: 'In diesem Upload ist keine Datei mehr.',
    files: 'Dateien dieses Uploads',
    file: 'Datei',
    type: 'Typ',
    size: 'Grösse',
    whatHappens: 'Was geschieht',
    remove: 'Entfernen',
    from: (sourceFile) => `aus ${sourceFile}`,
    removeFile: (sourceFile) => `${sourceFile} aus diesem Upload entfernen`,
    note:
      'Wer eine Zeile entfernt, entfernt ihre Quelldatei aus diesem Upload, mit jeder ' +
      'Fahrordnungsdatei, die sie ergibt. Übersprungene Dateien hinterlassen nach dem ' +
      'Bestätigen keine Spur.',
    confirm: (count) => `${counted(count, 'Datei', 'Dateien')} zur Fahrordnung hinzufügen`,

    isNew: 'Neu.',
    replaces: (fileName) => `Ersetzt ${fileName}.`,
    replacesEdited: (fileName) =>
      `Ersetzt ${fileName}. Deine Änderungen an dieser Datei gehen verloren.`,
    skippedNotWellFormed: 'Übersprungen. Sie ist kein wohlgeformtes XML.',
    skippedUnsupportedRoot: (root) =>
      `Übersprungen. Ihr Wurzelelement ${root} wird nicht unterstützt.`,
    skippedNoJourneyFiles: 'Übersprungen. Sie enthält keine Fahrordnungsdateien.',
    skippedErrorReply: (code) =>
      code === undefined
        ? 'Übersprungen. Die Antwort meldet einen Fehler.'
        : `Übersprungen. Die Antwort meldet den Fehler ${code}.`,
    skippedStatus: (status) => `Übersprungen. Ihr Status ist ${status}.`,
    skippedReplacedBy: (fileName) => `Übersprungen. ${fileName} aus diesem Upload ersetzt sie.`,
    renamed: (fileName, renamedFrom) =>
      `Sie kommt als ${fileName} in die Fahrordnung, weil eine andere Fahrordnungsdatei den Namen ${renamedFrom} hat.`,
    dropped: (elements) => `Aus der Meldung fielen weg: ${elements}.`,
    incompatibleVersion: (stated, followed) =>
      `Die Meldung nennt die SFERA-Version ${stated}. Sfera Explorer folgt SFERA ${followed}. ` +
      'Eine Version mit einer anderen Hauptnummer ist nicht kompatibel.',
  },

  addJourneyFiles: {
    journeyProfileAndTrainCharacteristics: 'JourneyProfile und TrainCharacteristics',
    hasJourneyProfile: 'Die Fahrordnung hat ein JourneyProfile, und sie enthält nur eines.',
    referencesExisting: (count) =>
      `Es referenziert die ${count} SegmentProfiles der Fahrordnung in der Reihenfolge des Uploads, danach die neuen.`,
    hasTrainCharacteristics: 'Die Fahrordnung hat ein TrainCharacteristics.',
    length: 'SP_Length in m',
    removeSegmentProfile: (spId) => `SegmentProfile ${spId} entfernen`,
    referenceAtEnd: 'Das JourneyProfile erhält an seinem Ende eine Referenz auf jedes.',
    addSegmentProfile: 'SegmentProfile hinzufügen',
    companies: 'Unternehmen',
    imId: 'IM_ID der SP_Zone',
    filesCreated: 'Dateien, die dabei entstehen',
    nothingYet: 'Noch nichts. Wähle eine oder mehrere Dateien.',
    create: (count) => `${counted(count, 'Datei', 'Dateien')} erstellen`,
    refusedIncomplete: 'Fülle jede SP_Length und jede ID aus.',
    refusedJourneyProfileExists: 'Die Fahrordnung hat bereits ein JourneyProfile.',
    refusedTrainCharacteristicsExists: 'Die Fahrordnung hat bereits ein TrainCharacteristics.',
    refusedSegmentProfileExists: (spIds) =>
      `Ein SegmentProfile mit der SP_ID ${spIds} und dieser Version existiert bereits. ` +
      'Ändere die SP_ID, damit die neue Datei keine ersetzt.',
  },

  review: {
    checking: 'Lint prüft die Dateien…',
    lintFailed: 'Lint konnte die Dateien nicht prüfen.',
    errorsInFiles: (errors, files) =>
      `${counted(errors, 'Fehler', 'Fehler')} in ${counted(files, 'Datei', 'Dateien')}.`,
    noErrors: 'Lint hat keine Fehler gefunden.',
    noChangesAtAll: 'Gar keine Änderungen.',
    filesChanged: (changed, all) => `${changed} von ${all} Dateien geändert.`,
    exportZip: 'Zip-Datei exportieren',
    lintFailedNote:
      'Lint ist nicht gelaufen, die Dateien sind also nicht geprüft. Du kannst sie trotzdem exportieren.',
    files: 'Dateien der Fahrordnung',
    search: 'Dateien durchsuchen',
    searchPlaceholder: 'Dateiname',
    filter: 'Dateien filtern',
    all: 'Alle',
    changed: 'Geändert',
    errors: 'Fehler',
    noFileMatches: 'Keine Datei passt.',
    file: 'Datei',
    previousChange: 'Vorherige Änderung',
    nextChange: 'Nächste Änderung',
    previousProblem: 'Vorheriges Problem',
    nextProblem: 'Nächstes Problem',
    changesOf: (fileName) => `Änderungen von ${fileName}`,
    noLines: 'Keine Zeilen anzuzeigen.',
    noChanges: 'Keine Änderungen.',
    show: (fileName) => `${fileName} anzeigen`,
    showUnchanged: (count) =>
      `${counted(count, 'unveränderte Zeile', 'unveränderte Zeilen')} anzeigen`,
    errorOnLine: (line) => `Fehler in Zeile ${line}`,
    warningOnLine: (line) => `Warnung in Zeile ${line}`,
    hint: 'Hinweis:',
  },

  journeyView: {
    noJourneyFileSetTitle: 'Keine Fahrordnung geladen',
    noJourneyFileSetText:
      'Lade die Dateien einer Fahrordnung im Datei-Explorer hoch oder erstelle dort eine neue. Danach erscheint die Fahrordnung hier.',
    openFileExplorer: 'Datei-Explorer öffnen',
    search: 'Betriebspunkte und Signale suchen',
    searchPlaceholder: 'Name, Abkürzung, Ortscode, TP_ID oder Signalbezeichnung',
    add: 'Hinzufügen',
    settings: 'Einstellungen der Fahrordnungsansicht',
    plannedTimeDeviations: 'Abweichungen von geplanten Zeiten anzeigen',
    count: (servicePoints, signals) =>
      `${counted(servicePoints, 'Betriebspunkt', 'Betriebspunkte')} · ${counted(signals, 'Signal', 'Signale')}`,
    segments: 'Segmente',
    empty: 'Die Fahrordnung hat keine Betriebspunkte oder Signale zum Anzeigen.',
    list: 'Fahrordnungsansicht',
    rangeBoundary: (segmentProfileId) => `Segmentgrenze ${segmentProfileId}`,
    noJourneyPoints: 'keine JourneyPoints',
    notUploaded: 'nicht hochgeladen',
    ghost:
      'Neuer JourneyPoint. Die Pfeiltasten nach oben und nach unten verschieben ihn, Enter fügt ihn ein, Escape bricht ab.',
    landsIn: (segmentProfileId) => `Kommt in ${segmentProfileId}`,
    moveUp: 'Nach oben',
    moveDown: 'Nach unten',
    insert: 'Einfügen',
    otherType: 'Anderer JourneyPoint-Typ',
    noSegmentProfile:
      'Die Fahrordnung hat kein hochgeladenes SegmentProfile, in das sich etwas einfügen lässt.',
    place: 'In der Fahrordnungsansicht platzieren',
    placeHint:
      'Ziehe die gestrichelte Zeile, oder fokussiere sie und drücke die Pfeiltasten nach oben ' +
      'und nach unten. Enter fügt sie ein, Escape bricht ab.',
    abort: 'Abbrechen',
    cannotBeUndone: 'Das lässt sich nicht rückgängig machen.',
    delete: 'Löschen',
    tabBasic: 'Grunddaten',
    tabType: 'Typ',
    tabTimes: 'Zeiten',

    addJourneyPoint: 'JourneyPoint hinzufügen',
    newKind: (kind) => (kind === 'servicePoint' ? 'Neuer Betriebspunkt' : 'Neues Signal'),
    noSignalName: '(keine Signalbezeichnung)',
    noSignalFunction: '(keine Funktion)',
    unnamedServicePoint: 'Unbenannter Betriebspunkt',
    deleteQuestion: (kind, label) => `${KINDS[kind]} ${label} löschen?`,
    deleted: (kind, label) => `${KINDS[kind]} ${label} gelöscht`,
    keptLocation: (locationCode, timingPointId, segmentProfileId) =>
      `Der Ort ${locationCode} bleibt, weil ${timingPointId} in ${segmentProfileId} ihn noch verwendet.`,

    notMovedTimingPointId: (segmentProfileId, timingPointId) =>
      `Nicht verschoben: Das SegmentProfile ${segmentProfileId} hat bereits einen TimingPoint mit der TP_ID ${timingPointId}.`,
    notMovedLocationCode: (segmentProfileId, locationCode) =>
      `Nicht verschoben: Das SegmentProfile ${segmentProfileId} hat bereits den Ortscode ${locationCode}.`,
    notMovedSignalId: (segmentProfileId, signalId) =>
      `Nicht verschoben: Das SegmentProfile ${segmentProfileId} hat bereits ein Signal mit der physischen Signal-ID ${signalId}.`,
    timingPointIdBlank: 'Eine TP_ID darf nicht leer sein.',
    timingPointIdInUse: (segmentProfileId) =>
      `Das SegmentProfile ${segmentProfileId} verwendet diese TP_ID bereits.`,
    locationCodeIncomplete: 'Ein Ortscode braucht einen Ländercode und einen primären Ortscode.',
    locationCodeInUse: (locationCode, usedBy) =>
      `${locationCode} ist bereits der Ortscode von ${usedBy}.`,

    edit: (label) => `${label} bearbeiten`,
    kilometres: (values) => `Kilometer ${values.join(' und ')}`,

    searchTypes: 'JourneyPoint-Typen suchen',
    addKind: (kind) => `${KINDS[kind]} hinzufügen`,
    noTypeMatches: (query) => `Kein JourneyPoint-Typ passt zu «${query}».`,
    kindDescriptions: {
      servicePoint:
        'Ein TimingPoint und eine TAF_TAP_Location in einem SegmentProfile, mit Halt, Halt entfällt oder Durchfahrt',
      signal: 'Ein Signal in einem SegmentProfile',
    },
  },

  journeyPointForm: {
    timingPointIdGenerated: 'Die TP_ID wird erzeugt, wenn du den Betriebspunkt einfügst.',
    signalIdGenerated: 'Die physische Signal-ID wird erzeugt, wenn du das Signal einfügst.',
    name: 'Name',
    abbreviation: 'Abkürzung',
    country: 'Land',
    primaryLocationCode: 'Primärer Ortscode',
    stopSkipPass: 'Halt, Halt entfällt oder Durchfahrt',
    signalName: 'Signalbezeichnung',
    functions: 'Funktionen',
    addFunction: 'Funktion hinzufügen',
    kilometreReference: 'Kilometrierung',
    kilometreInterpolated: 'Optional. Bleibt das Feld leer, wird der Kilometer interpoliert.',
    kilometreReferences: 'Kilometrierungen',
    addKilometre: 'Kilometer hinzufügen',
    kilometreHint:
      'Drücke Enter, um einen Wert hinzuzufügen. Klicke auf einen Wert, um ihn zu bearbeiten.',
    occurs: (count) => `Kommt ${count}-mal in dieser Fahrordnung vor.`,
    noTafTapLocation: (segmentProfileId) =>
      `Das SegmentProfile ${segmentProfileId} hat keine TAF_TAP_Location mit diesem Ortscode, ` +
      'deshalb lassen sich Name und Abkürzung nicht bearbeiten.',
    location: 'Position (m)',
    locationHint:
      'Meter ab dem Anfang des SegmentProfile. Bestimmt die Reihenfolge der Fahrordnung.',
    noReferencePointAtServicePoint: (segmentProfileId) =>
      `${segmentProfileId} hat keinen Referenzpunkt an diesem Betriebspunkt.`,
    noReferencePointAtSignal: (segmentProfileId) =>
      `${segmentProfileId} hat keinen Referenzpunkt an diesem Signal.`,
  },

  timesForm: {
    writtenInUtc: 'Zeiten werden in UTC geschrieben',
    date: 'Datum',
    timeOfDay: 'Uhrzeit',
    clear: (term) => `${term} löschen`,
    needsDeparture: 'Braucht eine Abfahrtszeit.',
  },

  stopTypeForm: {
    stopType: 'Halteart',
    add: 'Hinzufügen',
    remove: 'Entfernen',
    onlyStop: 'Nur ein Halt hat eine Halteart.',
    activity: 'Tätigkeit',
    activityHint: 'Tippe einen Code oder ein Wort.',
    mandatoryStop: 'Pflichthalt',
    plannedStop: 'Geplanter Halt',
    notStated: 'Nicht angegeben',
    yes: 'Ja',
    no: 'Nein',
  },
  trainCharacteristics: {
    title: 'Zugeigenschaften',
    flap: 'Zugeigenschaften',
    /** What a screen reader announces for a RangeLine, without a TC_ID on a dashed one. */
    lineLabel: (id?: string) => `Zugeigenschaften ${id ?? 'keine'}`,
    version: 'Version',
    referencedIn: (count: number) =>
      `Zugeigenschaft wird in ${counted(count, 'Segment', 'Segmenten')} referenziert.`,
    missingFile: 'Entsprechende Datei nicht in der Fahrordnung vorhanden.',
    uncoveredTitle: 'Keine Zugeigenschaften',
    uncoveredRows:
      'Für diese Zeilen gelten keine TrainCharacteristics. Lade welche hoch oder erstelle sie. Sie gelten ab der ersten dieser Zeilen.',
    uncoveredJourney:
      'Die Fahrordnung hat keine TrainCharacteristics. Lade welche hoch oder erstelle sie. Sie gelten für die ganze Fahrordnung.',
    upload: 'Hochladen',
    create: 'Erstellen',
    notSet: 'Nicht gesetzt',
    addValue: 'Wert hinzufügen',
    durationHint: 'Zum Beispiel 45 s, 2 min 30 s oder 1 h 15 min.',
    tabs: {
      train: 'Zug',
      general: 'Allgemein',
    },
    sections: {
      basics: 'Grunddaten',
      brakes: 'Bremsen',
      traction: 'Traktion',
      resistance: 'Widerstand',
      etcs: 'ETCS',
    },
    /** By `TC_Features` attribute, and `ruId` for the `TC_RU_ID`. */
    fields: {
      trainCategoryCode: 'Zugkategorie',
      displayName: 'Anzeigename für Lokpersonal',
      trainLength: 'Zuglänge',
      trainWeight: 'Zuggewicht',
      trainMaxSpeed: 'Höchstgeschwindigkeit',
      rollingStockType: 'Rollmaterial',
      engines: 'Triebfahrzeuge',
      wagons: 'Wagen',
      positionOfLastPantograph: 'Position des letzten Stromabnehmers',
      brakedWeightPercentage: 'Bremsgewichtsprozente',
      brakingReactionTime: 'Bremsansprechzeit',
      comfortableBraking: 'Komfortbremsung',
      maximumRegenerativeForce: 'Maximale Rekuperationskraft',
      maximumRegenerativeBraking: 'Maximale Rekuperationsleistung',
      comfortableAcceleration: 'Komfortbeschleunigung',
      tractionReactionTime: 'Zugkraftansprechzeit',
      departureProcedureDuration: 'Dauer der Abfahrprozedur',
      rotatingMassFactor: 'Massenfaktor',
      rolloutCoefficientA: 'Fahrwiderstand A',
      rolloutCoefficientB: 'Fahrwiderstand B',
      rolloutCoefficientC: 'Fahrwiderstand C',
      trp_ae: 'Tunnelkoeffizient a, Triebfahrzeuge',
      trp_be: 'Tunnelkoeffizient b, Triebfahrzeuge',
      trp_aw: 'Tunnelkoeffizient a, Wagen',
      trp_bw: 'Tunnelkoeffizient b, Wagen',
      NC_Train: 'Zugkategorie (NC_TRAIN)',
      NC_CDTrain: 'Überhöhungsfehlbetrag (NC_CDTRAIN)',
      axleLoadCategory: 'Achslastkategorie',
      ruId: 'Eisenbahnverkehrsunternehmen (TC_RU_ID)',
    },
    refusals: {
      integer: 'Gib eine ganze Zahl ein.',
      number: 'Gib eine Zahl ein.',
      duration: 'Gib eine Dauer ein, zum Beispiel 45 s, 2 min 30 s oder 1 h 15 min.',
      length: (max: number) => `Höchstens ${max} Zeichen.`,
      range: (min?: number, max?: number) => `Erlaubt: ${min ?? '…'}–${max ?? '…'}.`,
      choice: 'Wähle einen Wert der Liste.',
    },
  },
};
