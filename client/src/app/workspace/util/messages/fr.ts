import { countedFor } from './counted';
import type { Messages } from './en';

const counted = countedFor('fr');

/** The JourneyPoint types as they stand at the start of a label and inside a sentence. */
const KINDS = { servicePoint: 'Point d’exploitation', signal: 'Signal' };
const KINDS_IN_SENTENCE = { servicePoint: 'point d’exploitation', signal: 'signal' };

/**
 * Every text of the workspace in French. Marche and the Signal functions are the words of
 * das_client.
 */
export const fr: Messages = {
  common: {
    cancel: 'Annuler',
    createIt: 'Créer',
    noJourneyFileSetLoaded:
      'Aucune marche n’est chargée. Téléverse ou crée ses fichiers dans l’explorateur de fichiers.',
    version: (version) => `Version ${version}`,
    errors: (count) => counted(count, 'erreur', 'erreurs'),
    warnings: (count) => counted(count, 'avertissement', 'avertissements'),
  },

  terms: {
    journeyPointKinds: KINDS,
    stopSkipPass: {
      Stopping_Point: 'Arrêt',
      Skipped_Stopping_Point: 'Arrêt supprimé',
      Passing_Point: 'Passage',
    },
    signalFunctions: {
      entry: 'Signal d’entrée',
      exit: 'Signal de sortie',
      intermediate: 'Signal de tronçon',
      block: 'Block',
      protection: 'Signal de protection',
      laneChange: 'Diagonale d’échange',
    },
    times: {
      arrival: 'Heure d’arrivée',
      plannedArrival: 'Heure d’arrivée prévue',
      departure: 'Heure de départ',
      plannedDeparture: 'Heure de départ prévue',
    },
    stopActivities: {
      '0001': 'Arrêt commercial',
      '0002': 'Arrêt d’exploitation',
      '0003': 'Arrêt de service',
      '0004': 'Arrêt pour changement de système',
      '0005': 'Arrêt de rebroussement',
      '0006': 'Rebroussement avec changement de cabine',
      '0007': 'La locomotive contourne le train',
      '0008': 'Contrôle technique des voitures ou wagons',
      '0009': 'Changement d’écartement',
      '0010': 'Ajouter un engin moteur ou une rame',
      '0011': 'Retirer un engin moteur ou une rame',
      '0012': 'Changement d’engin moteur',
      '0013': 'Ajouter des voitures ou wagons',
      '0014': 'Retirer des voitures ou wagons',
      '0015': 'Ajouter et retirer des voitures ou wagons',
      '0016': 'Réunir des trains',
      '0017': 'Séparer le train',
      '0018': 'Garer le véhicule',
      '0019': 'Service postal ou de colis',
      '0020': 'Manœuvre',
      '0021': 'Service de manœuvre',
      '0022': 'Service à la destination finale',
      '0023': 'Changement de mécanicien',
      '0024': 'Pause du mécanicien',
      '0025': 'Changement d’équipe',
      '0026': 'Douane et passeports',
      '0027': 'Autre motif d’arrêt',
      '0028': 'Montée seulement',
      '0029': 'Descente seulement',
    },
  },

  shell: {
    language: 'Langue',
    views: 'Vues de l’espace de travail',
    fileExplorer: 'Explorateur de fichiers',
    journeyView: 'Vue de la marche',
    review: 'Vérifier et exporter',
  },

  fileExplorer: {
    filesToUpload: 'Fichiers à téléverser',
    editExistingJourneyFileSet: 'Modifier une marche existante',
    importInfoLabel: 'Quels fichiers tu peux importer',
    importInfo: {
      lead: 'Tu peux importer deux sortes de fichiers XML SFERA :',
      kinds: [
        'Un fichier avec un seul JourneyProfile, SegmentProfile, TrainCharacteristics, ' +
          'RelatedTrainInformation ou G2B_EventPayload.',
        'Un SFERA_G2B_ReplyMessage ou un SFERA_G2B_EventMessage.',
      ],
      note:
        'Dépose-les n’importe où sur cette vue ou choisis-les. Tu vois ce que fait chaque ' +
        'fichier avant qu’il entre dans la marche.',
    },
    chooseFiles: 'Choisir des fichiers',
    newJourneyFileSet: 'Nouvelle marche',
    newJourneyFileSetText:
      'Pars sans fichiers. Crée un JourneyProfile, un TrainCharacteristics et les ' +
      'SegmentProfiles dont tu as besoin.',
    or: 'ou',
    createNewJourneyFileSet: 'Créer une nouvelle marche',
    newJourneyFileSetInfoLabel: 'À propos d’une nouvelle marche',
    createJourneyFileSet: 'Créer une marche',
    warnings: 'Avertissements sur la marche',
    uploadFiles: 'Téléverser des fichiers',
    addJourneyFiles: 'Ajouter des fichiers de la marche',
    clearTitle: 'Vider la marche ?',
    clearText:
      'Cela supprime chaque fichier de la marche et chaque modification. Cette action est irréversible.',
    clear: 'Vider',

    search: 'Rechercher dans les fichiers de la marche',
    searchPlaceholder: 'Nom d’un fichier de la marche ou de son fichier source',
    uploadMore: 'Téléverser d’autres fichiers',
    createMore: 'Créer d’autres fichiers',
    clearJourneyFileSet: 'Vider la marche',

    missingSegmentProfiles: 'SegmentProfiles manquants',
    createMissing: (spId) => `Créer le SegmentProfile manquant ${spId}`,
    withProblems: (count) => `${count} avec des problèmes`,
    noFileMatches: 'Aucun fichier de la marche ne correspond à la recherche.',

    closeDetails: 'Fermer les détails',
    type: 'Type',
    sourceFile: 'Fichier source',
    noSourceFile: 'Aucun. Tu as créé ce fichier.',
    replaced: 'Remplacé',
    replacedFile: (fileName, edited) =>
      edited ? `${fileName}, qui avait des modifications` : fileName,
    problems: 'Problèmes que Lint signale dans ce fichier',
    problemOnLine: (line, message) => `Ligne ${line} : ${message}`,
    noProblems: 'Lint ne signale rien dans ce fichier.',
    notChecked: 'Lint n’a pas pu vérifier ce fichier.',
    xml: 'XML de ce fichier tel qu’il est exporté maintenant',
  },

  uploadPreview: {
    counts: 'Fichiers de ce téléversement selon ce qui leur arrive',
    countNew: (count) => counted(count, 'nouveau', 'nouveaux'),
    countReplace: (count) =>
      `${count} ${count < 2 ? 'remplace' : 'remplacent'} un fichier de la marche`,
    countLost: (count) =>
      `${count} ${count < 2 ? 'remplace' : 'remplacent'} un fichier de la marche que tu as modifié`,
    countSkipped: (count) => counted(count, 'ignoré', 'ignorés'),
    noFileLeft: 'Il ne reste aucun fichier dans ce téléversement.',
    files: 'Fichiers de ce téléversement',
    file: 'Fichier',
    type: 'Type',
    size: 'Taille',
    whatHappens: 'Ce qui arrive',
    remove: 'Retirer',
    from: (sourceFile) => `de ${sourceFile}`,
    removeFile: (sourceFile) => `Retirer ${sourceFile} de ce téléversement`,
    note:
      'Retirer une ligne retire son fichier source de ce téléversement, avec chaque fichier de ' +
      'la marche qu’il produit. Les fichiers ignorés ne laissent aucune trace après la ' +
      'confirmation.',
    confirm: (count) => `Ajouter ${counted(count, 'fichier', 'fichiers')} à la marche`,

    isNew: 'Nouveau.',
    replaces: (fileName) => `Remplace ${fileName}.`,
    replacesEdited: (fileName) =>
      `Remplace ${fileName}. Tes modifications de ce fichier sont perdues.`,
    skippedNotWellFormed: 'Ignoré. Ce n’est pas du XML bien formé.',
    skippedUnsupportedRoot: (root) => `Ignoré. Sa racine ${root} n’est pas prise en charge.`,
    skippedNoJourneyFiles: 'Ignoré. Il ne contient aucun fichier de la marche.',
    skippedErrorReply: (code) =>
      code === undefined
        ? 'Ignoré. La réponse signale une erreur.'
        : `Ignoré. La réponse signale l’erreur ${code}.`,
    skippedStatus: (status) => `Ignoré. Son statut est ${status}.`,
    skippedReplacedBy: (fileName) => `Ignoré. ${fileName} de ce téléversement le remplace.`,
    renamed: (fileName, renamedFrom) =>
      `Il entre sous le nom ${fileName}, car un autre fichier de la marche porte le nom ${renamedFrom}.`,
    dropped: (elements) => `Éléments du message laissés de côté : ${elements}.`,
    incompatibleVersion: (stated, followed) =>
      `Le message indique la version SFERA ${stated}. Sfera Explorer suit SFERA ${followed}. ` +
      'Une version avec un autre numéro majeur n’est pas compatible.',
  },

  addJourneyFiles: {
    journeyProfileAndTrainCharacteristics: 'JourneyProfile et TrainCharacteristics',
    hasJourneyProfile: 'La marche a un JourneyProfile, et elle n’en contient qu’un.',
    referencesExisting: (count) =>
      `Il référence les ${count} SegmentProfiles de la marche dans l’ordre du téléversement, puis les nouveaux.`,
    hasTrainCharacteristics: 'La marche a un TrainCharacteristics.',
    length: 'SP_Length en m',
    removeSegmentProfile: (spId) => `Retirer le SegmentProfile ${spId}`,
    referenceAtEnd: 'Le JourneyProfile reçoit à sa fin une référence à chacun.',
    addSegmentProfile: 'Ajouter un SegmentProfile',
    companies: 'Entreprises',
    imId: 'IM_ID de la SP_Zone',
    filesCreated: 'Fichiers créés',
    nothingYet: 'Rien pour l’instant. Choisis un ou plusieurs fichiers.',
    create: (count) => `Créer ${counted(count, 'fichier', 'fichiers')}`,
    refusedIncomplete: 'Remplis chaque SP_Length et chaque ID.',
    refusedJourneyProfileExists: 'La marche a déjà un JourneyProfile.',
    refusedTrainCharacteristicsExists: 'La marche a déjà un TrainCharacteristics.',
    refusedSegmentProfileExists: (spIds) =>
      `Un SegmentProfile avec la SP_ID ${spIds} et cette version existe déjà. ` +
      'Change la SP_ID pour que le nouveau fichier n’en remplace aucun.',
  },

  review: {
    checking: 'Lint vérifie les fichiers…',
    lintFailed: 'Lint n’a pas pu vérifier les fichiers.',
    errorsInFiles: (errors, files) =>
      `${counted(errors, 'erreur', 'erreurs')} dans ${counted(files, 'fichier', 'fichiers')}.`,
    noErrors: 'Lint n’a trouvé aucune erreur.',
    noChangesAtAll: 'Aucune modification.',
    filesChanged: (changed, all) =>
      `${changed} sur ${all} fichiers ${changed < 2 ? 'modifié' : 'modifiés'}.`,
    exportZip: 'Exporter le fichier zip',
    lintFailedNote:
      'Lint n’a pas pu s’exécuter, les fichiers ne sont donc pas vérifiés. Tu peux quand même les exporter.',
    files: 'Fichiers de la marche',
    search: 'Rechercher des fichiers',
    searchPlaceholder: 'Nom du fichier',
    filter: 'Filtrer les fichiers',
    all: 'Tous',
    changed: 'Modifié',
    errors: 'Erreurs',
    noFileMatches: 'Aucun fichier ne correspond.',
    file: 'Fichier',
    previousChange: 'Modification précédente',
    nextChange: 'Modification suivante',
    previousProblem: 'Problème précédent',
    nextProblem: 'Problème suivant',
    changesOf: (fileName) => `Modifications de ${fileName}`,
    noLines: 'Aucune ligne à afficher.',
    noChanges: 'Aucune modification.',
    show: (fileName) => `Afficher ${fileName}`,
    showUnchanged: (count) => `Afficher ${counted(count, 'ligne inchangée', 'lignes inchangées')}`,
    errorOnLine: (line) => `Erreur à la ligne ${line}`,
    warningOnLine: (line) => `Avertissement à la ligne ${line}`,
    hint: 'Indication :',
  },

  journeyView: {
    noJourneyFileSetTitle: 'Aucune marche chargée',
    noJourneyFileSetText:
      'Téléverse les fichiers d’une marche ou crée-en une nouvelle dans l’explorateur de fichiers. La marche s’affiche ici ensuite.',
    openFileExplorer: 'Ouvrir l’explorateur de fichiers',
    search: 'Rechercher des points d’exploitation et des signaux',
    searchPlaceholder: 'Nom, abréviation, code d’emplacement, TP_ID ou désignation du signal',
    add: 'Ajouter',
    settings: 'Réglages de la vue de la marche',
    plannedTimeDeviations: 'Afficher les écarts par rapport aux heures prévues',
    count: (servicePoints, signals) =>
      `${counted(servicePoints, 'point d’exploitation', 'points d’exploitation')} · ${counted(signals, 'signal', 'signaux')}`,
    segments: 'Segments',
    empty: 'La marche n’a aucun point d’exploitation ni signal à afficher.',
    list: 'Vue de la marche',
    rangeBoundary: (segmentProfileId) => `Limite de segment ${segmentProfileId}`,
    noJourneyPoints: 'aucun JourneyPoint',
    notUploaded: 'non téléversé',
    ghost:
      'Nouveau JourneyPoint. Les flèches haut et bas le déplacent, Entrée l’insère, Échap abandonne.',
    landsIn: (segmentProfileId) => `Arrive dans ${segmentProfileId}`,
    moveUp: 'Monter',
    moveDown: 'Descendre',
    insert: 'Insérer',
    otherType: 'Autre type de JourneyPoint',
    noSegmentProfile: 'La marche n’a aucun SegmentProfile téléversé où ajouter.',
    place: 'Placer dans la vue de la marche',
    placeHint:
      'Fais glisser la ligne en pointillé, ou donne-lui le focus et appuie sur les flèches haut ' +
      'et bas. Entrée l’insère, Échap abandonne.',
    abort: 'Abandonner',
    cannotBeUndone: 'Cette action est irréversible.',
    delete: 'Supprimer',
    tabBasic: 'Base',
    tabType: 'Type',
    tabTimes: 'Heures',

    addJourneyPoint: 'Ajouter un JourneyPoint',
    newKind: (kind) => `Nouveau ${KINDS_IN_SENTENCE[kind]}`,
    noSignalName: '(sans désignation du signal)',
    noSignalFunction: '(sans fonction)',
    unnamedServicePoint: 'Point d’exploitation sans nom',
    deleteQuestion: (kind, label) => `Supprimer le ${KINDS_IN_SENTENCE[kind]} ${label} ?`,
    deleted: (kind, label) => `${KINDS[kind]} ${label} supprimé`,
    keptLocation: (locationCode, timingPointId, segmentProfileId) =>
      `L’emplacement ${locationCode} reste, car ${timingPointId} dans ${segmentProfileId} l’utilise encore.`,

    notMovedTimingPointId: (segmentProfileId, timingPointId) =>
      `Non déplacé : le SegmentProfile ${segmentProfileId} a déjà un TimingPoint avec la TP_ID ${timingPointId}.`,
    notMovedLocationCode: (segmentProfileId, locationCode) =>
      `Non déplacé : le SegmentProfile ${segmentProfileId} a déjà le code d’emplacement ${locationCode}.`,
    notMovedSignalId: (segmentProfileId, signalId) =>
      `Non déplacé : le SegmentProfile ${segmentProfileId} a déjà un Signal avec l’identifiant physique du signal ${signalId}.`,
    timingPointIdBlank: 'Une TP_ID ne peut pas être vide.',
    timingPointIdInUse: (segmentProfileId) =>
      `Le SegmentProfile ${segmentProfileId} utilise déjà cette TP_ID.`,
    locationCodeIncomplete:
      'Un code d’emplacement a besoin d’un code pays et d’un code d’emplacement principal.',
    locationCodeInUse: (locationCode, usedBy) =>
      `${locationCode} est déjà le code d’emplacement de ${usedBy}.`,

    edit: (label) => `Modifier ${label}`,
    kilometres: (values) => `Kilomètre ${values.join(' et ')}`,

    searchTypes: 'Rechercher des types de JourneyPoint',
    addKind: (kind) => `Ajouter un ${KINDS_IN_SENTENCE[kind]}`,
    noTypeMatches: (query) => `Aucun type de JourneyPoint ne correspond à «${query}».`,
    kindDescriptions: {
      servicePoint:
        'Un TimingPoint et une TAF_TAP_Location dans un SegmentProfile, avec arrêt, arrêt supprimé ou passage',
      signal: 'Un Signal dans un SegmentProfile',
    },
  },

  journeyPointForm: {
    timingPointIdGenerated: 'La TP_ID est générée quand tu insères le point d’exploitation.',
    signalIdGenerated: 'L’identifiant physique du signal est généré quand tu insères le signal.',
    name: 'Nom',
    abbreviation: 'Abréviation',
    country: 'Pays',
    primaryLocationCode: 'Code d’emplacement principal',
    stopSkipPass: 'Arrêt, arrêt supprimé ou passage',
    signalName: 'Désignation du signal',
    functions: 'Fonctions',
    addFunction: 'Ajouter une fonction',
    kilometreReference: 'Kilométrage',
    kilometreInterpolated: 'Facultatif. Si le champ reste vide, le kilomètre est interpolé.',
    kilometreReferences: 'Kilométrages',
    addKilometre: 'Ajouter un kilomètre',
    kilometreHint:
      'Appuie sur Entrée pour ajouter une valeur. Clique sur une valeur pour la modifier.',
    occurs: (count) => `Apparaît ${count} fois dans cette marche.`,
    noTafTapLocation: (segmentProfileId) =>
      `Le SegmentProfile ${segmentProfileId} n’a aucune TAF_TAP_Location avec ce code ` +
      'd’emplacement, le nom et l’abréviation ne peuvent donc pas être modifiés.',
    location: 'Position (m)',
    locationHint: 'Mètres depuis le début du SegmentProfile. Détermine l’ordre de la marche.',
    noReferencePointAtServicePoint: (segmentProfileId) =>
      `${segmentProfileId} n’a aucun point de référence à ce point d’exploitation.`,
    noReferencePointAtSignal: (segmentProfileId) =>
      `${segmentProfileId} n’a aucun point de référence à ce signal.`,
  },

  timesForm: {
    writtenInUtc: 'Les heures sont écrites en UTC',
    date: 'Date',
    timeOfDay: 'Heure',
    clear: (term) => `Effacer : ${term}`,
    needsDeparture: 'Demande une heure de départ.',
  },

  stopTypeForm: {
    stopType: 'Type d’arrêt',
    add: 'Ajouter',
    remove: 'Retirer',
    onlyStop: 'Seul un arrêt a un type d’arrêt.',
    activity: 'Activité',
    activityHint: 'Saisis un code ou un mot.',
    mandatoryStop: 'Arrêt obligatoire',
    plannedStop: 'Arrêt prévu',
    notStated: 'Non indiqué',
    yes: 'Oui',
    no: 'Non',
  },
  trainCharacteristics: {
    title: 'Caractéristiques du train',
    flap: 'Caractéristiques du train',
    /** What a screen reader announces for a RangeLine, without a TC_ID on a dashed one. */
    lineLabel: (id?: string) => `Caractéristiques du train ${id ?? 'aucune'}`,
    version: 'Version',
    referencedIn: (count: number) =>
      `Caractéristiques du train référencées dans ${counted(count, 'segment', 'segments')}.`,
    missingFile: 'Le fichier correspondant n’est pas dans la marche.',
    uncoveredTitle: 'Aucune caractéristique du train',
    uncoveredRows:
      'Aucun TrainCharacteristics ne s’applique à ces lignes. Téléverses-en un ou crées-en un. Il s’applique dès la première de ces lignes.',
    uncoveredJourney:
      'La marche n’a pas de TrainCharacteristics. Téléverses-en un ou crées-en un. Il s’applique à toute la marche.',
    upload: 'Téléverser',
    create: 'Créer',
    notSet: 'Non défini',
    addValue: 'Ajouter une valeur',
    durationHint: 'Par exemple 45 s, 2 min 30 s ou 1 h 15 min.',
    tabs: {
      train: 'Train',
      general: 'Général',
    },
    sections: {
      basics: 'Données de base',
      brakes: 'Freins',
      traction: 'Traction',
      resistance: 'Résistance',
      etcs: 'ETCS',
    },
    /** By `TC_Features` attribute, and `ruId` for the `TC_RU_ID`. */
    fields: {
      trainCategoryCode: 'Catégorie de train',
      displayName: 'Nom affiché au mécanicien',
      trainLength: 'Longueur du train',
      trainWeight: 'Masse du train',
      trainMaxSpeed: 'Vitesse maximale',
      rollingStockType: 'Matériel roulant',
      engines: 'Engins moteurs',
      wagons: 'Voitures et wagons',
      positionOfLastPantograph: 'Position du dernier pantographe',
      brakedWeightPercentage: 'Pourcentage de masse freinée',
      brakingReactionTime: 'Temps de réponse du frein',
      comfortableBraking: 'Freinage confortable',
      maximumRegenerativeForce: 'Force de récupération maximale',
      maximumRegenerativeBraking: 'Puissance de récupération maximale',
      comfortableAcceleration: 'Accélération confortable',
      tractionReactionTime: 'Temps de réponse de la traction',
      departureProcedureDuration: 'Durée de la procédure de départ',
      rotatingMassFactor: 'Facteur de masses tournantes',
      rolloutCoefficientA: 'Résistance à l’avancement A',
      rolloutCoefficientB: 'Résistance à l’avancement B',
      rolloutCoefficientC: 'Résistance à l’avancement C',
      trp_ae: 'Coefficient tunnel a, engins',
      trp_be: 'Coefficient tunnel b, engins',
      trp_aw: 'Coefficient tunnel a, wagons',
      trp_bw: 'Coefficient tunnel b, wagons',
      NC_Train: 'Catégorie de train (NC_TRAIN)',
      NC_CDTrain: 'Insuffisance de dévers (NC_CDTRAIN)',
      axleLoadCategory: 'Catégorie de charge à l’essieu',
      ruId: 'Entreprise ferroviaire (TC_RU_ID)',
    },
    refusals: {
      integer: 'Saisis un nombre entier.',
      number: 'Saisis un nombre.',
      duration: 'Saisis une durée, par exemple 45 s, 2 min 30 s ou 1 h 15 min.',
      length: (max: number) => `${max} caractères au plus.`,
      range: (min?: number, max?: number) => `Autorisé : ${min ?? '…'}–${max ?? '…'}.`,
      choice: 'Choisis une valeur de la liste.',
    },
  },
};
