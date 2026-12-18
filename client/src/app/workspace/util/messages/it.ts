import { countedFor } from './counted';
import type { Messages } from './en';

const counted = countedFor('it');

/** The JourneyPoint types as they stand at the start of a label and inside a sentence. */
const KINDS = { servicePoint: 'Punto d’esercizio', signal: 'Segnale' };
const KINDS_IN_SENTENCE = { servicePoint: 'punto d’esercizio', signal: 'segnale' };

/**
 * Every text of the workspace in Italian. Orario di marcia and the Signal functions are the
 * words of das_client.
 */
export const it: Messages = {
  common: {
    cancel: 'Annulla',
    createIt: 'Crea',
    noJourneyFileSetLoaded:
      'Nessun orario di marcia caricato. Carica o crea i suoi file in Esplora file.',
    version: (version) => `Versione ${version}`,
    errors: (count) => counted(count, 'errore', 'errori'),
    warnings: (count) => counted(count, 'avviso', 'avvisi'),
  },

  terms: {
    journeyPointKinds: KINDS,
    stopSkipPass: {
      Stopping_Point: 'Fermata',
      Skipped_Stopping_Point: 'Fermata soppressa',
      Passing_Point: 'Transito',
    },
    signalFunctions: {
      entry: 'Segnale d’entrata',
      exit: 'Segnale d’uscita',
      intermediate: 'Segnale di settore',
      block: 'Blocco',
      protection: 'Segnale di protezione',
      laneChange: 'Cambio di binario',
    },
    times: {
      arrival: 'Orario di arrivo',
      plannedArrival: 'Orario di arrivo previsto',
      departure: 'Orario di partenza',
      plannedDeparture: 'Orario di partenza previsto',
    },
    stopActivities: {
      '0001': 'Fermata commerciale',
      '0002': 'Fermata d’esercizio',
      '0003': 'Fermata di servizio',
      '0004': 'Fermata per cambio di sistema',
      '0005': 'Fermata per inversione di marcia',
      '0006': 'Inversione di marcia con cambio di cabina',
      '0007': 'La locomotiva gira attorno al treno',
      '0008': 'Controllo tecnico di carrozze o carri',
      '0009': 'Cambio di scartamento',
      '0010': 'Agganciare una locomotiva o un’unità',
      '0011': 'Sganciare una locomotiva o un’unità',
      '0012': 'Cambio di locomotiva',
      '0013': 'Agganciare carrozze o carri',
      '0014': 'Sganciare carrozze o carri',
      '0015': 'Agganciare e sganciare carrozze o carri',
      '0016': 'Unire treni',
      '0017': 'Dividere il treno',
      '0018': 'Ricoverare il veicolo',
      '0019': 'Servizio postale o pacchi',
      '0020': 'Manovra',
      '0021': 'Servizio di manovra',
      '0022': 'Servizio alla destinazione finale',
      '0023': 'Cambio di macchinista',
      '0024': 'Pausa del macchinista',
      '0025': 'Cambio di personale',
      '0026': 'Dogana e passaporti',
      '0027': 'Altro motivo di fermata',
      '0028': 'Solo salita',
      '0029': 'Solo discesa',
    },
  },

  shell: {
    language: 'Lingua',
    views: 'Viste dell’area di lavoro',
    fileExplorer: 'Esplora file',
    journeyView: 'Vista dell’orario di marcia',
    review: 'Verifica ed esporta',
  },

  fileExplorer: {
    filesToUpload: 'File da caricare',
    editExistingJourneyFileSet: 'Modifica un orario di marcia esistente',
    importInfoLabel: 'Quali file puoi importare',
    importInfo: {
      lead: 'Puoi importare due tipi di file XML SFERA:',
      kinds: [
        'Un file con un solo JourneyProfile, SegmentProfile, TrainCharacteristics, ' +
          'RelatedTrainInformation o G2B_EventPayload.',
        'Un SFERA_G2B_ReplyMessage o un SFERA_G2B_EventMessage.',
      ],
      note:
        'Rilasciali in un punto qualsiasi di questa vista oppure sceglili. Vedi che cosa fa ' +
        'ogni file prima che entri nell’orario di marcia.',
    },
    chooseFiles: 'Scegli file',
    newJourneyFileSet: 'Nuovo orario di marcia',
    newJourneyFileSetText:
      'Parti senza file. Crea un JourneyProfile, un TrainCharacteristics e i SegmentProfile ' +
      'che ti servono.',
    or: 'oppure',
    createNewJourneyFileSet: 'Crea un nuovo orario di marcia',
    newJourneyFileSetInfoLabel: 'Informazioni sul nuovo orario di marcia',
    createJourneyFileSet: 'Crea un orario di marcia',
    warnings: 'Avvisi sull’orario di marcia',
    uploadFiles: 'Carica file',
    addJourneyFiles: 'Aggiungi file dell’orario di marcia',
    clearTitle: 'Svuotare l’orario di marcia?',
    clearText:
      'Questo rimuove ogni file dell’orario di marcia e ogni modifica. Non si può annullare.',
    clear: 'Svuota',

    search: 'Cerca nei file dell’orario di marcia',
    searchPlaceholder: 'Nome di un file dell’orario di marcia o del suo file sorgente',
    uploadMore: 'Carica altri file',
    createMore: 'Crea altri file',
    clearJourneyFileSet: 'Svuota l’orario di marcia',

    missingSegmentProfiles: 'SegmentProfile mancanti',
    createMissing: (spId) => `Crea il SegmentProfile mancante ${spId}`,
    withProblems: (count) => `${count} con problemi`,
    noFileMatches: 'Nessun file dell’orario di marcia corrisponde alla ricerca.',

    closeDetails: 'Chiudi i dettagli',
    type: 'Tipo',
    sourceFile: 'File sorgente',
    noSourceFile: 'Nessuno. Hai creato tu questo file.',
    replaced: 'Sostituito',
    replacedFile: (fileName, edited) => (edited ? `${fileName}, che aveva modifiche` : fileName),
    problems: 'Problemi che Lint segnala in questo file',
    problemOnLine: (line, message) => `Riga ${line}: ${message}`,
    noProblems: 'Lint non segnala nulla in questo file.',
    notChecked: 'Lint non ha potuto verificare questo file.',
    xml: 'XML di questo file come viene esportato ora',
  },

  uploadPreview: {
    counts: 'File di questo caricamento secondo ciò che succede loro',
    countNew: (count) => counted(count, 'nuovo', 'nuovi'),
    countReplace: (count) =>
      `${count} ${count === 1 ? 'sostituisce' : 'sostituiscono'} un file dell’orario di marcia`,
    countLost: (count) =>
      `${count} ${count === 1 ? 'sostituisce' : 'sostituiscono'} un file dell’orario di marcia che hai modificato`,
    countSkipped: (count) => counted(count, 'ignorato', 'ignorati'),
    noFileLeft: 'In questo caricamento non resta alcun file.',
    files: 'File di questo caricamento',
    file: 'File',
    type: 'Tipo',
    size: 'Dimensione',
    whatHappens: 'Che cosa succede',
    remove: 'Rimuovi',
    from: (sourceFile) => `da ${sourceFile}`,
    removeFile: (sourceFile) => `Rimuovi ${sourceFile} da questo caricamento`,
    note:
      'Rimuovere una riga rimuove il suo file sorgente da questo caricamento, con ogni file ' +
      'dell’orario di marcia che produce. I file ignorati non lasciano traccia dopo la conferma.',
    confirm: (count) => `Aggiungi ${counted(count, 'file', 'file')} all’orario di marcia`,

    isNew: 'Nuovo.',
    replaces: (fileName) => `Sostituisce ${fileName}.`,
    replacesEdited: (fileName) =>
      `Sostituisce ${fileName}. Le tue modifiche a quel file vanno perse.`,
    skippedNotWellFormed: 'Ignorato. Non è XML ben formato.',
    skippedUnsupportedRoot: (root) => `Ignorato. La sua radice ${root} non è supportata.`,
    skippedNoJourneyFiles: 'Ignorato. Non contiene file dell’orario di marcia.',
    skippedErrorReply: (code) =>
      code === undefined
        ? 'Ignorato. La risposta segnala un errore.'
        : `Ignorato. La risposta segnala l’errore ${code}.`,
    skippedStatus: (status) => `Ignorato. Il suo stato è ${status}.`,
    skippedReplacedBy: (fileName) => `Ignorato. ${fileName} di questo caricamento lo sostituisce.`,
    renamed: (fileName, renamedFrom) =>
      `Entra con il nome ${fileName}, perché un altro file dell’orario di marcia ha il nome ${renamedFrom}.`,
    dropped: (elements) => `Elementi del messaggio tralasciati: ${elements}.`,
    incompatibleVersion: (stated, followed) =>
      `Il messaggio indica la versione SFERA ${stated}. Sfera Explorer segue SFERA ${followed}. ` +
      'Una versione con un altro numero principale non è compatibile.',
  },

  addJourneyFiles: {
    journeyProfileAndTrainCharacteristics: 'JourneyProfile e TrainCharacteristics',
    hasJourneyProfile: 'L’orario di marcia ha un JourneyProfile, e ne contiene uno solo.',
    referencesExisting: (count) =>
      `Fa riferimento ai ${count} SegmentProfile dell’orario di marcia nell’ordine di caricamento, poi a quelli nuovi.`,
    hasTrainCharacteristics: 'L’orario di marcia ha un TrainCharacteristics.',
    length: 'SP_Length in m',
    removeSegmentProfile: (spId) => `Rimuovi il SegmentProfile ${spId}`,
    referenceAtEnd: 'Il JourneyProfile riceve alla fine un riferimento a ciascuno.',
    addSegmentProfile: 'Aggiungi un SegmentProfile',
    companies: 'Imprese',
    imId: 'IM_ID della SP_Zone',
    filesCreated: 'File che vengono creati',
    nothingYet: 'Ancora niente. Scegli uno o più file.',
    create: (count) => `Crea ${counted(count, 'file', 'file')}`,
    refusedIncomplete: 'Compila ogni SP_Length e ogni ID.',
    refusedJourneyProfileExists: 'L’orario di marcia ha già un JourneyProfile.',
    refusedTrainCharacteristicsExists: 'L’orario di marcia ha già un TrainCharacteristics.',
    refusedSegmentProfileExists: (spIds) =>
      `Un SegmentProfile con la SP_ID ${spIds} e questa versione esiste già. ` +
      'Cambia la SP_ID, così il nuovo file non ne sostituisce nessuno.',
  },

  review: {
    checking: 'Lint verifica i file…',
    lintFailed: 'Lint non ha potuto verificare i file.',
    errorsInFiles: (errors, files) =>
      `${counted(errors, 'errore', 'errori')} in ${counted(files, 'file', 'file')}.`,
    noErrors: 'Lint non ha trovato errori.',
    noChangesAtAll: 'Nessuna modifica.',
    filesChanged: (changed, all) =>
      `${changed} di ${all} file ${changed === 1 ? 'modificato' : 'modificati'}.`,
    exportZip: 'Esporta file zip',
    lintFailedNote:
      'Lint non è stato eseguito, quindi i file non sono verificati. Puoi esportarli lo stesso.',
    files: 'File dell’orario di marcia',
    search: 'Cerca file',
    searchPlaceholder: 'Nome del file',
    filter: 'Filtra i file',
    all: 'Tutti',
    changed: 'Modificato',
    errors: 'Errori',
    noFileMatches: 'Nessun file corrisponde.',
    file: 'File',
    previousChange: 'Modifica precedente',
    nextChange: 'Modifica successiva',
    previousProblem: 'Problema precedente',
    nextProblem: 'Problema successivo',
    changesOf: (fileName) => `Modifiche di ${fileName}`,
    noLines: 'Nessuna riga da mostrare.',
    noChanges: 'Nessuna modifica.',
    show: (fileName) => `Mostra ${fileName}`,
    showUnchanged: (count) => `Mostra ${counted(count, 'riga invariata', 'righe invariate')}`,
    errorOnLine: (line) => `Errore alla riga ${line}`,
    warningOnLine: (line) => `Avviso alla riga ${line}`,
    hint: 'Suggerimento:',
  },

  journeyView: {
    noJourneyFileSetTitle: 'Nessun orario di marcia caricato',
    noJourneyFileSetText:
      'Carica i file di un orario di marcia o creane uno nuovo in Esplora file. L’orario di marcia compare poi qui.',
    openFileExplorer: 'Apri Esplora file',
    search: 'Cerca punti d’esercizio e segnali',
    searchPlaceholder:
      'Nome, abbreviazione, codice di localizzazione, TP_ID o designazione del segnale',
    add: 'Aggiungi',
    settings: 'Impostazioni della vista dell’orario di marcia',
    plannedTimeDeviations: 'Mostra gli scostamenti dagli orari previsti',
    count: (servicePoints, signals) =>
      `${counted(servicePoints, 'punto d’esercizio', 'punti d’esercizio')} · ${counted(signals, 'segnale', 'segnali')}`,
    segments: 'Segmenti',
    empty: 'L’orario di marcia non ha punti d’esercizio né segnali da mostrare.',
    list: 'Vista dell’orario di marcia',
    rangeBoundary: (segmentProfileId) => `Limite di segmento ${segmentProfileId}`,
    noJourneyPoints: 'nessun JourneyPoint',
    notUploaded: 'non caricato',
    ghost:
      'Nuovo JourneyPoint. Le frecce su e giù lo spostano, Invio lo inserisce, Esc interrompe.',
    landsIn: (segmentProfileId) => `Finisce in ${segmentProfileId}`,
    moveUp: 'Sposta su',
    moveDown: 'Sposta giù',
    insert: 'Inserisci',
    otherType: 'Altro tipo di JourneyPoint',
    noSegmentProfile: 'L’orario di marcia non ha alcun SegmentProfile caricato a cui aggiungere.',
    place: 'Posiziona nella vista dell’orario di marcia',
    placeHint:
      'Trascina la riga tratteggiata, oppure mettila a fuoco e premi le frecce su e giù. ' +
      'Invio la inserisce, Esc interrompe.',
    abort: 'Interrompi',
    cannotBeUndone: 'Non si può annullare.',
    delete: 'Elimina',
    tabBasic: 'Base',
    tabType: 'Tipo',
    tabTimes: 'Orari',

    addJourneyPoint: 'Aggiungi un JourneyPoint',
    newKind: (kind) => `Nuovo ${KINDS_IN_SENTENCE[kind]}`,
    noSignalName: '(senza designazione del segnale)',
    noSignalFunction: '(senza funzione)',
    unnamedServicePoint: 'Punto d’esercizio senza nome',
    deleteQuestion: (kind, label) => `Eliminare il ${KINDS_IN_SENTENCE[kind]} ${label}?`,
    deleted: (kind, label) => `${KINDS[kind]} ${label} eliminato`,
    keptLocation: (locationCode, timingPointId, segmentProfileId) =>
      `La località ${locationCode} resta, perché ${timingPointId} in ${segmentProfileId} la usa ancora.`,

    notMovedTimingPointId: (segmentProfileId, timingPointId) =>
      `Non spostato: il SegmentProfile ${segmentProfileId} ha già un TimingPoint con la TP_ID ${timingPointId}.`,
    notMovedLocationCode: (segmentProfileId, locationCode) =>
      `Non spostato: il SegmentProfile ${segmentProfileId} ha già il codice di localizzazione ${locationCode}.`,
    notMovedSignalId: (segmentProfileId, signalId) =>
      `Non spostato: il SegmentProfile ${segmentProfileId} ha già un Signal con l’ID fisico del segnale ${signalId}.`,
    timingPointIdBlank: 'Una TP_ID non può essere vuota.',
    timingPointIdInUse: (segmentProfileId) =>
      `Il SegmentProfile ${segmentProfileId} usa già questa TP_ID.`,
    locationCodeIncomplete:
      'Un codice di localizzazione richiede un codice paese e un codice di localizzazione primario.',
    locationCodeInUse: (locationCode, usedBy) =>
      `${locationCode} è già il codice di localizzazione di ${usedBy}.`,

    edit: (label) => `Modifica ${label}`,
    kilometres: (values) => `Chilometro ${values.join(' e ')}`,

    searchTypes: 'Cerca tipi di JourneyPoint',
    addKind: (kind) => `Aggiungi un ${KINDS_IN_SENTENCE[kind]}`,
    noTypeMatches: (query) => `Nessun tipo di JourneyPoint corrisponde a «${query}».`,
    kindDescriptions: {
      servicePoint:
        'Un TimingPoint e una TAF_TAP_Location in un SegmentProfile, con fermata, fermata soppressa o transito',
      signal: 'Un Signal in un SegmentProfile',
    },
  },

  journeyPointForm: {
    timingPointIdGenerated: 'La TP_ID viene generata quando inserisci il punto d’esercizio.',
    signalIdGenerated: 'L’ID fisico del segnale viene generato quando inserisci il segnale.',
    name: 'Nome',
    abbreviation: 'Abbreviazione',
    country: 'Paese',
    primaryLocationCode: 'Codice di localizzazione primario',
    stopSkipPass: 'Fermata, fermata soppressa o transito',
    signalName: 'Designazione del segnale',
    functions: 'Funzioni',
    addFunction: 'Aggiungi una funzione',
    kilometreReference: 'Chilometraggio',
    kilometreInterpolated: 'Facoltativo. Se il campo resta vuoto, il chilometro viene interpolato.',
    kilometreReferences: 'Chilometraggi',
    addKilometre: 'Aggiungi un chilometro',
    kilometreHint: 'Premi Invio per aggiungere un valore. Fai clic su un valore per modificarlo.',
    occurs: (count) => `Compare ${count} volte in questo orario di marcia.`,
    noTafTapLocation: (segmentProfileId) =>
      `Il SegmentProfile ${segmentProfileId} non ha alcuna TAF_TAP_Location con questo codice ` +
      'di localizzazione, quindi il nome e l’abbreviazione non si possono modificare.',
    location: 'Posizione (m)',
    locationHint: 'Metri dall’inizio del SegmentProfile. Determina l’ordine dell’orario di marcia.',
    noReferencePointAtServicePoint: (segmentProfileId) =>
      `${segmentProfileId} non ha alcun punto di riferimento in questo punto d’esercizio.`,
    noReferencePointAtSignal: (segmentProfileId) =>
      `${segmentProfileId} non ha alcun punto di riferimento in questo segnale.`,
  },

  timesForm: {
    writtenInUtc: 'Gli orari sono scritti in UTC',
    date: 'Data',
    timeOfDay: 'Ora',
    clear: (term) => `Cancella: ${term}`,
    needsDeparture: 'Richiede un orario di partenza.',
  },

  stopTypeForm: {
    stopType: 'Tipo di fermata',
    add: 'Aggiungi',
    remove: 'Rimuovi',
    onlyStop: 'Solo una fermata ha un tipo di fermata.',
    activity: 'Attività',
    activityHint: 'Digita un codice o una parola.',
    mandatoryStop: 'Fermata obbligatoria',
    plannedStop: 'Fermata prevista',
    notStated: 'Non indicato',
    yes: 'Sì',
    no: 'No',
  },
  trainCharacteristics: {
    title: 'Caratteristiche del treno',
    flap: 'Caratteristiche del treno',
    /** What a screen reader announces for a RangeLine, without a TC_ID on a dashed one. */
    lineLabel: (id?: string) => `Caratteristiche del treno ${id ?? 'nessuna'}`,
    version: 'Versione',
    referencedIn: (count: number) =>
      `Caratteristiche del treno referenziate in ${counted(count, 'segmento', 'segmenti')}.`,
    missingFile: 'Il file corrispondente non è presente nell’orario di marcia.',
    uncoveredTitle: 'Nessuna caratteristica del treno',
    uncoveredRows:
      'Nessun TrainCharacteristics vale per queste righe. Caricane uno o creane uno. Vale dalla prima di queste righe.',
    uncoveredJourney:
      'L’orario di marcia non ha TrainCharacteristics. Caricane uno o creane uno. Vale per tutto l’orario di marcia.',
    upload: 'Carica',
    create: 'Crea',
    notSet: 'Non impostato',
    addValue: 'Aggiungi un valore',
    durationHint: 'Per esempio 45 s, 2 min 30 s o 1 h 15 min.',
    tabs: {
      train: 'Treno',
      general: 'Generale',
    },
    sections: {
      basics: 'Dati di base',
      brakes: 'Freni',
      traction: 'Trazione',
      resistance: 'Resistenza',
      etcs: 'ETCS',
    },
    /** By `TC_Features` attribute, and `ruId` for the `TC_RU_ID`. */
    fields: {
      trainCategoryCode: 'Categoria del treno',
      displayName: 'Nome mostrato al macchinista',
      trainLength: 'Lunghezza del treno',
      trainWeight: 'Peso del treno',
      trainMaxSpeed: 'Velocità massima',
      rollingStockType: 'Materiale rotabile',
      engines: 'Mezzi di trazione',
      wagons: 'Carri e carrozze',
      positionOfLastPantograph: 'Posizione dell’ultimo pantografo',
      brakedWeightPercentage: 'Percentuale di peso frenato',
      brakingReactionTime: 'Tempo di risposta del freno',
      comfortableBraking: 'Frenatura confortevole',
      maximumRegenerativeForce: 'Forza di recupero massima',
      maximumRegenerativeBraking: 'Potenza di recupero massima',
      comfortableAcceleration: 'Accelerazione confortevole',
      tractionReactionTime: 'Tempo di risposta della trazione',
      departureProcedureDuration: 'Durata della procedura di partenza',
      rotatingMassFactor: 'Fattore delle masse rotanti',
      rolloutCoefficientA: 'Resistenza all’avanzamento A',
      rolloutCoefficientB: 'Resistenza all’avanzamento B',
      rolloutCoefficientC: 'Resistenza all’avanzamento C',
      trp_ae: 'Coefficiente galleria a, mezzi di trazione',
      trp_be: 'Coefficiente galleria b, mezzi di trazione',
      trp_aw: 'Coefficiente galleria a, carri',
      trp_bw: 'Coefficiente galleria b, carri',
      NC_Train: 'Categoria del treno (NC_TRAIN)',
      NC_CDTrain: 'Insufficienza di sopraelevazione (NC_CDTRAIN)',
      axleLoadCategory: 'Categoria di carico per asse',
      ruId: 'Impresa ferroviaria (TC_RU_ID)',
    },
    refusals: {
      integer: 'Inserisci un numero intero.',
      number: 'Inserisci un numero.',
      duration: 'Inserisci una durata, per esempio 45 s, 2 min 30 s o 1 h 15 min.',
      length: (max: number) => `Al massimo ${max} caratteri.`,
      range: (min?: number, max?: number) => `Consentito: ${min ?? '…'}–${max ?? '…'}.`,
      choice: 'Scegli un valore della lista.',
    },
  },
};
