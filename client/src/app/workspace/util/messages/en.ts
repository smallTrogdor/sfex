import { countedFor } from './counted';

const counted = countedFor('en');

const KINDS = { servicePoint: 'Service Point', signal: 'Signal' };

/** A JourneyPoint type. The domain calls it JourneyPointKind. */
type Kind = keyof typeof KINDS;

/**
 * Every text of the workspace in English. Its shape is the shape of every other language. The
 * names of SFERA elements and attributes, such as JourneyProfile and TP_ID, are the XSD names in
 * every language.
 */
export const en = {
  common: {
    cancel: 'Cancel',
    createIt: 'Create it',
    noJourneyFileSetLoaded:
      'No Journey is loaded. Upload or create its files in the File explorer.',
    version: (version: string) => `Version ${version}`,
    errors: (count: number) => counted(count, 'error', 'errors'),
    warnings: (count: number) => counted(count, 'warning', 'warnings'),
  },

  terms: {
    journeyPointKinds: KINDS,
    stopSkipPass: { Stopping_Point: 'Stop', Skipped_Stopping_Point: 'Skip', Passing_Point: 'Pass' },
    /** By `SignalFunction` value of the XSD. A value without an entry shows as it is in the file. */
    signalFunctions: {} as Readonly<Partial<Record<string, string>>>,
    /** The four times of a ServicePoint, by the field of the domain. */
    times: {
      arrival: 'Arrival time',
      plannedArrival: 'Planned arrival time',
      departure: 'Departure time',
      plannedDeparture: 'Planned departure time',
    },
    /** By `teltsi_TrainActivityType` code, in our own wording. A code without one shows as it is. */
    stopActivities: {
      '0001': 'Commercial stop',
      '0002': 'Operational stop',
      '0003': 'Service stop',
      '0004': 'System change stop',
      '0005': 'Reversing stop',
      '0006': 'Reversing with a change of driving cab',
      '0007': 'Locomotive runs round the train',
      '0008': 'Technical check of coaches or wagons',
      '0009': 'Change of gauge',
      '0010': 'Attach an engine or unit',
      '0011': 'Detach an engine or unit',
      '0012': 'Change of engine',
      '0013': 'Attach coaches or wagons',
      '0014': 'Detach coaches or wagons',
      '0015': 'Attach and detach coaches or wagons',
      '0016': 'Join trains',
      '0017': 'Split the train',
      '0018': 'Park the vehicle',
      '0019': 'Mail or parcel service',
      '0020': 'Shunting',
      '0021': 'Shunting service',
      '0022': 'Service at the final destination',
      '0023': 'Driver change',
      '0024': 'Driver break',
      '0025': 'Crew change',
      '0026': 'Customs and passports',
      '0027': 'Other reason for the stop',
      '0028': 'Boarding only',
      '0029': 'Alighting only',
    } as Readonly<Partial<Record<string, string>>>,
  },

  shell: {
    language: 'Language',
    views: 'Views of the workspace',
    fileExplorer: 'File explorer',
    journeyView: 'Journey view',
    review: 'Review and export',
  },

  fileExplorer: {
    filesToUpload: 'Files to upload',
    editExistingJourneyFileSet: 'Edit an existing Journey',
    importInfoLabel: 'Which files you can import',
    importInfo: {
      lead: 'You can import two kinds of SFERA XML files:',
      kinds: [
        'A file with a single JourneyProfile, SegmentProfile, TrainCharacteristics, ' +
          'RelatedTrainInformation or G2B_EventPayload.',
        'A SFERA_G2B_ReplyMessage or a SFERA_G2B_EventMessage.',
      ],
      note:
        'Drop them anywhere on this view, or choose them. You see what each file does before ' +
        'it enters the Journey.',
    },
    chooseFiles: 'Choose files',
    newJourneyFileSet: 'New Journey',
    newJourneyFileSetText:
      'Start without files. Create a JourneyProfile, a TrainCharacteristics and the ' +
      'SegmentProfiles you need.',
    or: 'or',
    createNewJourneyFileSet: 'Create a new Journey',
    newJourneyFileSetInfoLabel: 'About a new Journey',
    createJourneyFileSet: 'Create a Journey',
    warnings: 'Warnings about the Journey',
    uploadFiles: 'Upload files',
    addJourneyFiles: 'Add Journey files',
    clearTitle: 'Clear the Journey?',
    clearText: 'This removes every Journey file and every edit. It cannot be undone.',
    clear: 'Clear',

    search: 'Search the Journey files',
    searchPlaceholder: 'Name of a Journey file or of its Source file',
    uploadMore: 'Upload more files',
    createMore: 'Create more files',
    clearJourneyFileSet: 'Clear Journey',

    missingSegmentProfiles: 'Missing SegmentProfiles',
    createMissing: (spId: string) => `Create the missing SegmentProfile ${spId}`,
    withProblems: (count: number) => `${count} with problems`,
    noFileMatches: 'No Journey file matches the search.',

    closeDetails: 'Close the details',
    type: 'Type',
    sourceFile: 'Source file',
    noSourceFile: 'None. You created this file.',
    replaced: 'Replaced',
    replacedFile: (fileName: string, edited: boolean) =>
      edited ? `${fileName}, which had edits` : fileName,
    problems: 'Problems that lint reports on this file',
    problemOnLine: (line: number, message: string) => `Line ${line}: ${message}`,
    noProblems: 'Lint reports nothing on this file.',
    notChecked: 'Lint could not check this file.',
    xml: 'XML of this file as exported now',
  },

  uploadPreview: {
    counts: 'Files of this upload by what happens to them',
    countNew: (count: number) => `${count} new`,
    countReplace: (count: number) => `${count} replace a Journey file`,
    countLost: (count: number) => `${count} replace a Journey file you edited`,
    countSkipped: (count: number) => `${count} skipped`,
    noFileLeft: 'No file is left in this upload.',
    files: 'Files of this upload',
    file: 'File',
    type: 'Type',
    size: 'Size',
    whatHappens: 'What happens',
    remove: 'Remove',
    from: (sourceFile: string) => `from ${sourceFile}`,
    removeFile: (sourceFile: string) => `Remove ${sourceFile} from this upload`,
    note:
      'Removing a row removes its Source file from this upload, with every Journey file it ' +
      'yields. Skipped files leave no record after you confirm.',
    confirm: (count: number) => `Add ${counted(count, 'file', 'files')} to the Journey`,

    isNew: 'New.',
    replaces: (fileName: string) => `Replaces ${fileName}.`,
    replacesEdited: (fileName: string) => `Replaces ${fileName}. Your edits to that file are lost.`,
    skippedNotWellFormed: 'Skipped. It is not well-formed XML.',
    skippedUnsupportedRoot: (root: string) => `Skipped. Its root ${root} is not supported.`,
    skippedNoJourneyFiles: 'Skipped. It carries no Journey files.',
    skippedErrorReply: (code: string | undefined) =>
      code === undefined
        ? 'Skipped. The reply reports an error.'
        : `Skipped. The reply reports error ${code}.`,
    skippedStatus: (status: string) => `Skipped. Its status is ${status}.`,
    skippedReplacedBy: (fileName: string) => `Skipped. ${fileName} of this upload replaces it.`,
    renamed: (fileName: string, renamedFrom: string) =>
      `It enters as ${fileName}, because another Journey file has the name ${renamedFrom}.`,
    dropped: (elements: string) => `The message dropped ${elements}.`,
    incompatibleVersion: (stated: string, followed: string) =>
      `The message states SFERA version ${stated}. Sfera Explorer follows SFERA ${followed}. ` +
      'A version with another major number is not compatible.',
  },

  addJourneyFiles: {
    journeyProfileAndTrainCharacteristics: 'JourneyProfile and TrainCharacteristics',
    hasJourneyProfile: 'The Journey has a JourneyProfile, and it holds one.',
    referencesExisting: (count: number) =>
      `It references the ${count} SegmentProfiles of the Journey in upload order, then the new ones.`,
    hasTrainCharacteristics: 'The Journey has a TrainCharacteristics.',
    length: 'SP_Length in m',
    removeSegmentProfile: (spId: string) => `Remove SegmentProfile ${spId}`,
    referenceAtEnd: 'The JourneyProfile gets a reference to each at its end.',
    addSegmentProfile: 'Add a SegmentProfile',
    companies: 'Companies',
    imId: 'IM_ID of the SP_Zone',
    filesCreated: 'Files this creates',
    nothingYet: 'Nothing yet. Choose one file or more.',
    create: (count: number) => `Create ${counted(count, 'file', 'files')}`,
    refusedIncomplete: 'Fill in every SP_Length and every ID.',
    refusedJourneyProfileExists: 'The Journey already has a JourneyProfile.',
    refusedTrainCharacteristicsExists: 'The Journey already has a TrainCharacteristics.',
    refusedSegmentProfileExists: (spIds: string) =>
      `A SegmentProfile with the SP_ID ${spIds} and this version already exists. ` +
      'Change the SP_ID, so that the new file replaces none.',
  },

  review: {
    checking: 'Checking files with lint…',
    lintFailed: 'Lint could not check the files.',
    errorsInFiles: (errors: number, files: number) =>
      `${counted(errors, 'error', 'errors')} in ${counted(files, 'file', 'files')}.`,
    noErrors: 'Lint found no errors.',
    noChangesAtAll: 'No changes at all.',
    filesChanged: (changed: number, all: number) => `${changed} of ${all} files changed.`,
    exportZip: 'Export zip file',
    lintFailedNote: 'Lint failed to run, so the files are not checked. You can still export them.',
    files: 'Files of the Journey',
    search: 'Search files',
    searchPlaceholder: 'File name',
    filter: 'Filter files',
    all: 'All',
    changed: 'Changed',
    errors: 'Errors',
    noFileMatches: 'No file matches.',
    file: 'File',
    previousChange: 'Previous change',
    nextChange: 'Next change',
    previousProblem: 'Previous problem',
    nextProblem: 'Next problem',
    changesOf: (fileName: string) => `Changes of ${fileName}`,
    noLines: 'No lines to show.',
    noChanges: 'No changes.',
    show: (fileName: string) => `Show ${fileName}`,
    showUnchanged: (count: number) => `Show ${counted(count, 'unchanged line', 'unchanged lines')}`,
    errorOnLine: (line: number) => `Error on line ${line}`,
    warningOnLine: (line: number) => `Warning on line ${line}`,
    hint: 'Hint:',
  },

  journeyView: {
    noJourneyFileSetTitle: 'No Journey loaded',
    noJourneyFileSetText:
      'Upload the files of a Journey or create a new one in the File explorer. The Journey shows here once it is loaded.',
    openFileExplorer: 'Open the File explorer',
    search: 'Search Service Points and Signals',
    searchPlaceholder: 'Name, abbreviation, location code, TP_ID or Signal name',
    add: 'Add',
    settings: 'Settings of the Journey view',
    plannedTimeDeviations: 'Display Planned Time Deviations',
    count: (servicePoints: number, signals: number) =>
      `${servicePoints} Service Points · ${signals} Signals`,
    segments: 'Segments',
    empty: 'The Journey has no Service Points or Signals to show.',
    list: 'Journey view',
    rangeBoundary: (segmentProfileId: string) => `Segment boundary ${segmentProfileId}`,
    noJourneyPoints: 'no JourneyPoints',
    notUploaded: 'not uploaded',
    ghost: 'New JourneyPoint. Up and down move it, Enter inserts it, Escape aborts.',
    landsIn: (segmentProfileId: string) => `Lands in ${segmentProfileId}`,
    moveUp: 'Move up',
    moveDown: 'Move down',
    insert: 'Insert',
    otherType: 'Other JourneyPoint type',
    noSegmentProfile: 'The Journey has no uploaded SegmentProfile to add to.',
    place: 'Place in the Journey view',
    placeHint:
      'Drag the dashed row, or focus it and press the up and down arrow keys. Enter inserts ' +
      'it, Escape aborts.',
    abort: 'Abort',
    cannotBeUndone: 'This cannot be undone.',
    delete: 'Delete',
    tabBasic: 'Basic',
    tabType: 'Type',
    tabTimes: 'Times',

    addJourneyPoint: 'Add a JourneyPoint',
    newKind: (kind: Kind) => `New ${KINDS[kind]}`,
    noSignalName: '(no Signal name)',
    noSignalFunction: '(no function)',
    unnamedServicePoint: 'Unnamed Service Point',
    deleteQuestion: (kind: Kind, label: string) => `Delete ${KINDS[kind]} ${label}?`,
    deleted: (kind: Kind, label: string) => `Deleted ${KINDS[kind]} ${label}`,
    keptLocation: (locationCode: string, timingPointId: string, segmentProfileId: string) =>
      `The location ${locationCode} stays, because ${timingPointId} in ${segmentProfileId} still uses it.`,

    notMovedTimingPointId: (segmentProfileId: string, timingPointId: string) =>
      `Not moved: the SegmentProfile ${segmentProfileId} already has a TimingPoint with the TP_ID ${timingPointId}.`,
    notMovedLocationCode: (segmentProfileId: string, locationCode: string) =>
      `Not moved: the SegmentProfile ${segmentProfileId} already has the location code ${locationCode}.`,
    notMovedSignalId: (segmentProfileId: string, signalId: string) =>
      `Not moved: the SegmentProfile ${segmentProfileId} already has a Signal with the physical signal id ${signalId}.`,
    timingPointIdBlank: 'A TP_ID cannot be blank.',
    timingPointIdInUse: (segmentProfileId: string) =>
      `The SegmentProfile ${segmentProfileId} already uses this TP_ID.`,
    locationCodeIncomplete: 'A location code needs a country code and a primary location code.',
    locationCodeInUse: (locationCode: string, usedBy: string) =>
      `${locationCode} is already the location code of ${usedBy}.`,

    edit: (label: string) => `Edit ${label}`,
    kilometres: (values: readonly string[]) => `Kilometre ${values.join(' and ')}`,

    searchTypes: 'Search JourneyPoint types',
    addKind: (kind: Kind) => `Add a ${KINDS[kind]}`,
    noTypeMatches: (query: string) => `No JourneyPoint type matches "${query}".`,
    kindDescriptions: {
      servicePoint:
        'A TimingPoint and TAF_TAP_Location in a SegmentProfile, with stop, skip or pass',
      signal: 'A Signal in a SegmentProfile',
    },
  },

  journeyPointForm: {
    timingPointIdGenerated: 'The TP_ID is generated when you insert the Service Point.',
    signalIdGenerated: 'The physical signal id is generated when you insert the Signal.',
    name: 'Name',
    abbreviation: 'Abbreviation',
    country: 'Country',
    primaryLocationCode: 'Primary location code',
    stopSkipPass: 'Stop, skip or pass',
    signalName: 'Signal name',
    functions: 'Functions',
    addFunction: 'Add a function',
    kilometreReference: 'Kilometre reference',
    kilometreInterpolated: 'Optional. Left empty, the kilometre is interpolated.',
    kilometreReferences: 'Kilometre references',
    addKilometre: 'Add a kilometre',
    kilometreHint: 'Press Enter to add a value. Click a value to edit it.',
    occurs: (count: number) => `Occurs ${count} times in this Journey.`,
    noTafTapLocation: (segmentProfileId: string) =>
      `The SegmentProfile ${segmentProfileId} has no TAF_TAP_Location with this location code, ` +
      'so the name and abbreviation cannot be edited.',
    location: 'Location (m)',
    locationHint: 'Metres from the start of the SegmentProfile. Orders the Journey.',
    noReferencePointAtServicePoint: (segmentProfileId: string) =>
      `${segmentProfileId} has no reference point at this Service Point.`,
    noReferencePointAtSignal: (segmentProfileId: string) =>
      `${segmentProfileId} has no reference point at this Signal.`,
  },

  timesForm: {
    writtenInUtc: 'Times are written in UTC',
    date: 'Date',
    timeOfDay: 'Time',
    clear: (term: string) => `Clear the ${term}`,
    needsDeparture: 'Needs a Departure time.',
  },

  stopTypeForm: {
    stopType: 'Stop type',
    add: 'Add',
    remove: 'Remove',
    onlyStop: 'Only a stop has a Stop type.',
    activity: 'Activity',
    activityHint: 'Type a code or a word.',
    mandatoryStop: 'Mandatory stop',
    plannedStop: 'Planned stop',
    notStated: 'Not stated',
    yes: 'Yes',
    no: 'No',
  },
  trainCharacteristics: {
    title: 'Train Characteristics',
    flap: 'Train Characteristics',
    /** What a screen reader announces for a RangeLine, without a TC_ID on a dashed one. */
    lineLabel: (id?: string) => `Train Characteristics ${id ?? 'none'}`,
    version: 'Version',
    referencedIn: (count: number) =>
      `Train Characteristics referenced in ${counted(count, 'segment', 'segments')}.`,
    missingFile: 'No matching file in the Journey.',
    uncoveredTitle: 'No Train Characteristics',
    uncoveredRows:
      'No TrainCharacteristics applies to these Rows. Upload one or create one. It applies from the first of these Rows on.',
    uncoveredJourney:
      'The Journey has no TrainCharacteristics. Upload one or create one. It applies to the whole Journey.',
    upload: 'Upload',
    create: 'Create',
    notSet: 'Not set',
    addValue: 'Add a value',
    durationHint: 'For example 45 s, 2 min 30 s or 1 h 15 min.',
    tabs: {
      train: 'Train',
      general: 'General',
    },
    sections: {
      basics: 'Basics',
      brakes: 'Brakes',
      traction: 'Traction',
      resistance: 'Resistance',
      etcs: 'ETCS',
    },
    /** By `TC_Features` attribute, and `ruId` for the `TC_RU_ID`. */
    fields: {
      trainCategoryCode: 'Train category',
      displayName: 'Name shown to the driver',
      trainLength: 'Train length',
      trainWeight: 'Train weight',
      trainMaxSpeed: 'Maximum speed',
      rollingStockType: 'Rolling stock',
      engines: 'Engines',
      wagons: 'Wagons',
      positionOfLastPantograph: 'Position of the last pantograph',
      brakedWeightPercentage: 'Braked weight percentage',
      brakingReactionTime: 'Braking reaction time',
      comfortableBraking: 'Comfortable braking',
      maximumRegenerativeForce: 'Maximum regenerative force',
      maximumRegenerativeBraking: 'Maximum regenerative power',
      comfortableAcceleration: 'Comfortable acceleration',
      tractionReactionTime: 'Traction reaction time',
      departureProcedureDuration: 'Departure procedure',
      rotatingMassFactor: 'Rotating mass factor',
      rolloutCoefficientA: 'Running resistance A',
      rolloutCoefficientB: 'Running resistance B',
      rolloutCoefficientC: 'Running resistance C',
      trp_ae: 'Tunnel coefficient a, engines',
      trp_be: 'Tunnel coefficient b, engines',
      trp_aw: 'Tunnel coefficient a, wagons',
      trp_bw: 'Tunnel coefficient b, wagons',
      NC_Train: 'Train category (NC_TRAIN)',
      NC_CDTrain: 'Cant deficiency (NC_CDTRAIN)',
      axleLoadCategory: 'Axle load category',
      ruId: 'Railway undertaking (TC_RU_ID)',
    },
    refusals: {
      integer: 'Enter a whole number.',
      number: 'Enter a number.',
      duration: 'Enter a duration, for example 45 s, 2 min 30 s or 1 h 15 min.',
      length: (max: number) => `At most ${max} characters.`,
      range: (min?: number, max?: number) => `Allowed: ${min ?? '…'}–${max ?? '…'}.`,
      choice: 'Choose a value of the list.',
    },
  },
};

export type Messages = typeof en;
