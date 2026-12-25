/**
 * 範例元件的介面文字（只有繁體中文）。
 *
 * 範例沿用組件庫的語系（code、共用文字），再加上自己的群組。複製到專案後可以改成專案自己的 i18n。
 */
import { computed } from 'vue'
import { useLocale } from '@/components/library/shared/config'

export interface ExampleLocale {
  equipment: {
    status: { run: string; idle: string; maintenance: string; down: string; offline: string }
    filterLabel: string
    search: string
    avgUtilization: string
    empty: string
    ungrouped: string
    since: (status: string, duration: string) => string
    duration: (d: number, h: number, m: number) => string
    workOrder: string
    utilization: string
    changed: (name: string, status: string, alarm: string) => string
    separator: string
  }
  downtime: {
    title: string
    running: string
    down: string
    startDown: string
    stopDown: string
    elapsed: string
    noReason: string
    chooseReason: string
    chooseFor: (time: string) => string
    back: string
    reasonPath: (labels: string[]) => string
    total: string
    count: (n: number) => string
    unassigned: (n: number) => string
    longest: string
    byCategory: string
    events: string
    empty: string
    backfill: string
    start: string
    end: string
    ongoing: string
    note: string
    remove: string
    done: string
    /** 停機列按鈕名稱的前綴（名稱其餘取按鈕上的文字） */
    edit: string
    errors: { order: string; overlap: (time: string) => string; future: string }
    started: string
    stopped: (duration: string) => string
    assigned: (reason: string) => string
    removed: string
  }
  valueStream: {
    title: string
    empty: string
    supplier: string
    customer: string
    control: string
    demand: (n: string) => string
    takt: string
    leadTime: string
    valueAdded: string
    pce: string
    cycleTime: string
    changeover: string
    uptime: string
    scrap: string
    operators: (n: number) => string
    seconds: (v: string) => string
    minutes: (v: string) => string
    days: (v: string) => string
    percent: (v: string) => string
    pieces: (n: string) => string
    rawMaterial: string
    wip: string
    finishedGoods: string
    shipping: string
    flows: { push: string; pull: string; fifo: string }
    flowLabel: string
    timeline: string
    load: (pct: number) => string
    overTakt: string
    overTaktCount: (n: number) => string
    bottleneck: string
    selected: (name: string) => string
    labeled: (label: string, value: string) => string
    note: (text: string) => string
  }
  fmea: {
    title: string
    empty: string
    search: string
    all: string
    priorityFilter: string
    sortBy: string
    sorts: { none: string; ap: string; rpn: string; severity: string }
    add: string
    exportCsv: string
    columns: {
      item: string
      failureMode: string
      effect: string
      severity: string
      cause: string
      prevention: string
      occurrence: string
      detectionControl: string
      detection: string
      rpn: string
      ap: string
      actions: string
      revised: string
    }
    ratingNames: { severity: string; occurrence: string; detection: string }
    priorities: { H: string; M: string; L: string }
    apBadge: (p: string, name: string) => string
    special: { CC: string; SC: string }
    specialLabel: string
    specialNone: string
    countByPriority: (p: string, n: number) => string
    overThreshold: (n: number, threshold: number) => string
    openActions: (n: number) => string
    overdueActions: (n: number) => string
    highWithoutAction: (n: number) => string
    reduction: (before: number, after: number, pct: number) => string
    actionStates: { none: string; open: string; overdue: string; done: string }
    actionProgress: (done: number, total: number) => string
    details: string
    expand: (name: string) => string
    collapse: (name: string) => string
    ratingLabel: (row: string, field: string) => string
    untitled: string
    sameItem: (item: string) => string
    highSeverity: string
    rpnOver: (threshold: number) => string
    actionText: string
    owner: string
    due: string
    done: string
    addAction: string
    removeAction: (text: string) => string
    noActions: string
    removeRow: string
    revisedTitle: string
    revise: string
    clearRevised: string
    revisedSummary: (before: number, after: number) => string
    notRevised: string
    changed: (row: string, field: string, value: string) => string
    rowAdded: string
    rowRemoved: (row: string) => string
    note: (text: string) => string
    labeled: (label: string, value: string) => string
    csv: { revisedSeverity: string; revisedOccurrence: string; revisedDetection: string; revisedRpn: string; revisedAp: string; special: string }
  }
  labelDesigner: {
    label: string
    toolbar: string
    add: (type: string) => string
    types: { text: string; barcode: string; qrcode: string; line: string; rect: string; image: string }
    align: { left: string; hcenter: string; right: string; top: string; vcenter: string; bottom: string }
    undo: string
    redo: string
    undone: string
    redone: string
    zoomIn: string
    zoomOut: string
    fit: string
    preview: string
    exportPng: string
    print: string
    duplicate: string
    front: string
    back: string
    remove: string
    geom: { x: string; y: string; w: string; h: string }
    rotation: string
    locked: string
    text: string
    fontSize: string
    textAlign: string
    textAligns: { left: string; center: string; right: string }
    bold: string
    value: string
    invalidCode: string
    format: string
    showText: string
    level: string
    thickness: string
    radius: string
    fill: string
    src: string
    insertField: string
    chooseField: string
    selectedCount: (n: number) => string
    labelSettings: string
    labelWidth: string
    labelHeight: string
    usedFields: (list: string) => string
    layers: string
    empty: string
    newText: string
    added: (type: string) => string
    removed: (n: number) => string
    position: (x: number, y: number) => string
    layerName: (type: string, content: string) => string
    hint: string
    hintReadonly: string
  }
  bom: {
    title: string
    search: string
    buildQty: string
    shortOnly: string
    expandAll: string
    collapseAll: string
    exportCsv: string
    partCount: (n: number) => string
    shortCount: (n: number) => string
    noShortage: string
    criticalShort: (n: number) => string
    nettingNote: string
    added: (n: number) => string
    removed: (n: number) => string
    qtyChanged: (n: number) => string
    found: (n: number) => string
    usedIn: string
    perUnitShort: (n: string) => string
    level: string
    partNo: string
    name: string
    ref: string
    qty: string
    unit: string
    perUnit: string
    required: (qty: string) => string
    stock: string
    shortage: string
    change: string
    critical: string
    fromStock: (n: string) => string
    expand: (partNo: string) => string
    collapse: (partNo: string) => string
    changes: { added: string; removed: string; qty: (from: string, to: string) => string }
  }
  aql: {
    title: string
    lotSize: string
    level: string
    levelName: (level: string) => string
    letter: (letter: string) => string
    severity: string
    severities: { normal: string; tightened: string; reduced: string }
    enterLot: string
    plans: string
    class: string
    classes: { critical: string; major: string; minor: string }
    aqlFor: (cls: string) => string
    sampleSize: string
    defects: string
    verdict: string
    verdicts: { pending: string; accept: string; reject: string }
    arrow: (letter: string, dir: string) => string
    full: string
    increase: (cls: string) => string
    decrease: (cls: string) => string
    inspected: string
    inspectedPlus: string
    inspectedMinus: string
    reset: string
    overall: { pending: string; accept: string; reject: string }
    pendingDetail: (left: number) => string
    acceptDetail: (n: number) => string
    rejectDetail: (classes: string) => string
    advice: { toTightened: string; toNormal: string; toReduced: string; discontinue: string }
  }
  skillMatrix: {
    title: string
    empty: string
    search: string
    team: string
    allTeams: string
    brush: string
    cycle: string
    levels: [string, string, string, string, string]
    legend: string
    covered: (ok: number, total: number) => string
    multiSkilled: (n: number, total: number) => string
    soonCount: (n: number) => string
    expiredCount: (n: number) => string
    person: string
    qualifiedCol: string
    coverage: string
    coverageTitle: (qualified: number, required: number) => string
    hint: string
    cellLabel: (person: string, skill: string, state: string) => string
    changed: (person: string, skill: string, level: string) => string
    expiry: { ok: (date: string) => string; soon: (date: string) => string; expired: (date: string) => string }
  }
  hourlyBoard: {
    title: string
    empty: string
    slot: string
    plan: string
    actual: string
    diff: string
    cumPlan: string
    cumActual: string
    cumDiff: string
    achievement: string
    reason: string
    note: string
    total: string
    now: string
    breakMin: (n: number) => string
    planToNow: string
    actualToNow: string
    gap: string
    achievementLabel: string
    forecast: string
    ofTotal: (total: string) => string
    forecastGap: (gap: string) => string
    missing: (n: number) => string
    needReason: string
    noReason: string
    exportCsv: string
    actualLabel: (slot: string) => string
    reasonLabel: (slot: string) => string
    noteLabel: (slot: string) => string
  }
  storage: {
    search: string
    searchPlaceholder: string
    found: (n: number) => string
    prevHit: string
    nextHit: string
    colorBy: string
    modes: { utilization: string; item: string; expiry: string }
    used: (used: number, total: number) => string
    utilization: (pct: string) => string
    expiredCount: (n: number) => string
    soonCount: (n: number, days: number) => string
    blockedCount: (n: number) => string
    legend: string
    empty: string
    filled: string
    over: string
    others: string
    expiryState: { ok: string; soon: string; expired: string }
    mixed: (n: number) => string
    daysShort: (days: number) => string
    levelShort: (level: number) => string
    cellLabel: (parts: string[]) => string
    noBins: string
    detail: string
    pickBin: string
    where: (zone: string, rack: string, level: number, position: number) => string
    blocked: string
    capacity: string
    capacityUsage: (qty: string, capacity: string, pct: string) => string
    lot: (lot: string) => string
    expiredAgo: (days: number) => string
    expiresIn: (days: number) => string
    emptyBin: string
    move: string
    moveOne: (item: string) => string
    moveAll: string
    pickTarget: (what: string) => string
    cancel: string
    moved: (to: string) => string
    reject: { blocked: (to: string) => string; overCapacity: (to: string) => string; unknown: (to: string) => string }
  }
  feeder: {
    ready: string
    notReady: string
    loaded: (loaded: number, total: number) => string
    unloaded: string
    ok: string
    low: string
    empty: string
    wrong: string
    minBoards: (n: string) => string
    boards: (n: string) => string
    qty: (n: string) => string
    mute: string
    unmute: string
    exportCsv: string
    steps: string
    step1: string
    step2: string
    needs: (partNo: string) => string
    cancel: string
    scanSlot: string
    scanReel: (slot: string) => string
    placeholder: string
    selected: (slot: string, partNo: string) => string
    okTitle: string
    okDetail: (slot: string, partNo: string, qty: string) => string
    ngTitle: string
    ngDetail: (slot: string, expected: string, actual: string) => string
    acknowledge: string
    reject: {
      needSlot: string
      unknownCode: (code: string) => string
      badReel: (code: string) => string
      reelInUse: (reel: string, slot: string) => string
      locked: string
    }
    attentionOnly: string
    allGood: string
    noSlots: string
    log: (n: number) => string
    logEmpty: string
    resultOk: string
    resultNg: string
    cols: { time: string; slot: string; result: string; expected: string; partNo: string; reelId: string; qty: string; lot: string; operator: string }
    slotLabel: (slot: string, partNo: string, status: string, qty: string, boards: string, extra?: string[]) => string
  }
  workInstruction: {
    label: string
    progress: (n: number, total: number) => string
    progressLabel: string
    stepsLabel: string
    total: (time: string) => string
    stepTime: (time: string) => string
    stepButton: (n: number, title: string, done: boolean) => string
    caution: string
    pass: string
    fail: string
    range: (lo: string, hi: string) => string
    min: (lo: string) => string
    max: (hi: string) => string
    prev: string
    next: string
    finish: string
    finished: string
    doneTitle: (time: string) => string
    restart: string
    block: { confirm: string; measure: string; outOfSpec: string; wait: (seconds: number) => string }
    sep: string
    announceStep: (n: number, title: string) => string
    hint: string
  }
  andon: {
    type: Record<'maintenance' | 'material' | 'quality' | 'supervisor', string>
    normal: string
    calling: string
    handling: string
    waiting: (by: string) => string
    responding: (who: string) => string
    respond: string
    resolve: string
    raise: (station: string, type: string) => string
    raiseFor: (station: string) => string
    stationNormal: (station: string) => string
    stationCalls: (station: string, calls: string[]) => string
    callLabel: (type: string, state: string, time: string) => string
    newCall: (station: string, type: string) => string
    escalated: (station: string, type: string) => string
    mute: string
    unmute: string
    fullscreen: string
    exitFullscreen: string
  }
  pm: {
    title: string
    viewLabel: string
    views: { equipment: string; month: string }
    status: { overdue: string; due: string; ok: string; unscheduled: string }
    summary: { overdue: (n: number) => string; due: (n: number) => string; ok: (n: number) => string }
    compliance: string
    complianceDetail: (onTime: number, total: number) => string
    complianceNone: string
    every: (days: number | null, usage: string | null) => string
    owner: (name: string) => string
    lastDone: string
    never: string
    nextDue: string
    daysLeft: (n: number) => string
    usage: (current: string, due: string) => string
    usageLeft: (left: string) => string
    usageOver: (over: string) => string
    complete: string
    completeFor: (title: string) => string
    date: string
    usageReading: (unit: string) => string
    by: string
    note: string
    result: string
    results: { ok: string; issue: string }
    save: string
    cancel: string
    history: (n: number) => string
    noHistory: string
    onTime: string
    late: (days: number) => string
    lateUsage: string
    errors: { future: string; beforeLast: string; usageBack: string }
    prevMonth: string
    nextMonth: string
    monthTitle: (year: number, month: number) => string
    weekdayShort: [string, string, string, string, string, string, string]
    planned: string
    estimated: string
    done: string
    dayItems: (date: string, n: number) => string
    emptyMonth: string
    empty: string
    completed: (title: string) => string
  }
  recipe: {
    title: string
    search: string
    onlyChanged: string
    onlyOff: string
    summary: { changed: (n: number) => string; errors: (n: number) => string; off: (n: number) => string }
    ungrouped: string
    groupToggle: (group: string) => string
    groupChanged: (n: number) => string
    critical: string
    criticalHint: string
    range: (min: string | null, max: string | null) => string
    golden: string
    goldenState: { match: string; within: string; off: string }
    delta: (d: string) => string
    applyGolden: (label: string) => string
    applyAllGolden: string
    was: (v: string) => string
    undo: (label: string) => string
    on: string
    off: string
    empty: string
    issues: { required: string; type: string; min: (v: string) => string; max: (v: string) => string; option: string }
    changes: string
    noChanges: string
    reason: (label: string) => string
    reasonPlaceholder: string
    reasonNote: (label: string, reason: string) => string
    note: string
    notePlaceholder: string
    missingReasons: (n: number) => string
    fixErrors: (n: number) => string
    reset: string
    save: string
    saved: (n: number) => string
    applied: (n: number) => string
  }
  approval: {
    label: string
    flow: Record<'approved' | 'rejected' | 'in-progress', string>
    submitted: (who: string, time: string) => string
    elapsed: (duration: string) => string
    total: (duration: string) => string
    mode: Record<'single' | 'all' | 'any', string>
    step: Record<'approved' | 'rejected' | 'current' | 'upcoming' | 'cancelled', string>
    waiting: (duration: string) => string
    took: (duration: string) => string
    overdue: (hours: number) => string
    delegatedTo: (name: string) => string
    approver: Record<'approved' | 'rejected' | 'pending' | 'waiting' | 'skipped', string>
    yourTurn: string
    actOnBehalf: (name: string) => string
    comment: string
    commentPlaceholder: string
    approve: string
    reject: string
    delegate: string
    delegatePick: string
    rejectNeedsComment: string
    approvedAnnounce: string
    rejectedAnnounce: string
    delegatedAnnounce: (name: string) => string
  }
  handover: {
    title: string
    shift: string
    prev: string
    next: string
    outgoing: (name: string) => string
    acked: (name: string, time: string) => string
    pending: string
    current: string
    categories: { equipment: string; quality: string; material: string; safety: string; other: string }
    all: string
    filter: string
    high: string
    sections: { carried: string; added: string; closed: string }
    sectionEmpty: string
    age: (n: number) => string
    createdBy: (name: string) => string
    closedBy: (name: string) => string
    close: string
    reopen: string
    resolution: string
    confirmClose: string
    cancel: string
    addTitle: string
    category: string
    itemTitle: string
    itemDetail: string
    highPriority: string
    add: string
    note: string
    notePlaceholder: string
    openAtEnd: (n: number) => string
    ackTitle: string
    ackName: string
    ack: string
    ackWarn: (titles: string) => string
    lockedHint: string
    announce: { added: (t: string) => string; closed: (t: string) => string; reopened: (t: string) => string; acked: (name: string) => string }
    listSep: string
  }
  alarm: {
    label: string
    filterLabel: string
    viewLabel: string
    view: Record<'open' | 'unacked' | 'shelved' | 'all', string>
    severity: Record<'critical' | 'major' | 'minor' | 'info', string>
    state: Record<'unacked' | 'acked' | 'shelved' | 'closed', string>
    search: string
    empty: string
    noMatch: string
    ack: string
    ackAll: (n: number) => string
    shelve: string
    shelveFor: (minutes: number) => string
    cancel: string
    unshelve: string
    escalate: string
    escalatedN: (n: number) => string
    cleared: string
    mute: string
    unmute: string
    since: (duration: string) => string
    raisedAt: (time: string) => string
    ackedBy: (who: string, time: string) => string
    clearedAt: (time: string) => string
    shelvedUntil: (time: string) => string
    ackedN: (n: number) => string
    shelvedN: (n: number, minutes: number) => string
    escalatedAnnounce: (n: number) => string
    newAlarm: (severity: string, source: string, title: string, n: number) => string
    hint: string
  }
  shiftRoster: {
    label: string
    mode: string
    fill: string
    swap: string
    brush: string
    clear: string
    person: string
    stats: string
    none: string
    workDays: (n: number) => string
    coverageLabel: (date: string, shift: string, have: number, need: number) => string
    restWarning: (name: string, date: string, hours: number) => string
    consecutiveWarning: (name: string, date: string, days: number) => string
    allGood: string
    summary: (short: number, warn: number) => string
    more: (n: number) => string
    hintFill: string
    hintSwap: string
    assigned: (name: string, date: string, shift: string) => string
    filled: (name: string, from: string, to: string, shift: string) => string
    swapped: (a: string, b: string, date: string) => string
    picked: (name: string, date: string) => string
    cancelled: string
  }
  floorPlan: {
    label: string
    hint: string
    zoomIn: string
    zoomOut: string
    fit: string
    close: string
  }
  pickList: {
    title: string
    scanLabel: string
    scanPlaceholder: string
    progress: (done: number, total: number) => string
    qtyProgress: (picked: string, required: string) => string
    shortCount: (n: number) => string
    complete: string
    status: { done: string; partial: string; pending: string; short: string }
    location: string
    partNo: string
    qty: string
    onHand: (n: string) => string
    substitutes: (list: string) => string
    lotList: (list: string) => string
    viaSubstitute: (partNo: string) => string
    sort: { location: string; order: string }
    sortLabel: string
    hideDone: string
    undo: string
    results: {
      ok: (partNo: string, qty: string, location: string) => string
      substitute: (scanned: string, original: string) => string
      over: (partNo: string, remaining: string) => string
      done: (partNo: string) => string
      unknown: (partNo: string) => string
      invalid: string
      undone: (partNo: string, qty: string) => string
    }
    confirmSubstitute: string
    cancel: string
    next: (partNo: string, location: string) => string
    empty: string
    listSep: string
  }
  routeCard: {
    title: string
    orderQty: (n: string) => string
    completed: string
    cumulativeYield: string
    rty: string
    rtyHint: string
    scrap: string
    wip: string
    progress: (done: number, total: number) => string
    status: { done: string; running: string; waiting: string; pending: string }
    received: string
    good: string
    yield: string
    over: (n: string) => string
    loss: (n: string) => string
    operator: (name: string) => string
    report: string
    reportFor: (name: string) => string
    available: (n: string) => string
    submit: string
    cancel: string
    errors: { over: (n: string) => string; invalid: string }
    reported: (name: string, good: string, scrap: string) => string
    current: string
    empty: string
  }
  lotTrace: {
    direction: string
    backward: string
    both: string
    forward: string
    view: string
    graph: string
    list: string
    search: string
    upstream: string
    downstream: string
    legend: string
    hold: string
    suspect: string
    repeat: string
    root: string
    upLevel: (n: number) => string
    downLevel: (n: number) => string
    graphLabel: (root: string) => string
    summary: (up: number, down: number, hold: number) => string
  }
  checklist: {
    status: { ok: string; ng: string; na: string }
    progress: (done: number, total: number) => string
    progressLabel: string
    ngCount: (n: number) => string
    naCount: (n: number) => string
    filterLabel: string
    filterAll: string
    filterTodo: string
    filterNg: string
    required: string
    requiredSr: string
    value: string
    spec: (range: string) => string
    specWithTarget: (range: string, target: string) => string
    inSpec: string
    outOfSpec: string
    numpadFor: (label: string) => string
    ngReason: string
    note: string
    notePlaceholder: string
    addPhoto: string
    photoAlt: (label: string, n: number) => string
    removePhoto: (label: string, n: number) => string
    missing: string
    noteRequired: string
    allDone: string
    noNg: string
    issues: (n: number) => string
  }
  measure: {
    title: string
    balloon: string
    char: string
    spec: string
    sample: (n: number) => string
    result: string
    range: string
    classes: { CC: string; SC: string }
    classHints: { CC: string; SC: string }
    judgements: { ok: string; ng: string; invalid: string }
    verdicts: { pass: string; fail: string; incomplete: string }
    progress: (filled: number, total: number) => string
    ngCount: (n: number) => string
    invalidCount: (n: number) => string
    ngSamples: (list: string) => string
    specTol: (nominal: string, upper: string, lower: string) => string
    specRange: (lsl: string, usl: string) => string
    specMin: (v: string) => string
    specMax: (v: string) => string
    attribute: string
    noSpec: string
    cellLabel: (char: string, sample: number) => string
    entered: (char: string, sample: number, value: string, judgement: string) => string
    hint: string
    empty: string
    listSep: string
  }
  defect: {
    regionLabel: string
    regionWithAlt: (alt: string) => string
    hint: string
    hintRect: string
    tool: string
    toolPoint: string
    toolRect: string
    typeLabel: string
    defaultType: string
    mark: (n: number, type: string, note: string) => string
    added: (n: number, type: string) => string
    removed: (n: number) => string
    remove: string
    removeN: (n: number) => string
    listLabel: string
    count: (n: number) => string
    empty: string
    notePlaceholder: string
    noteLabel: (n: number) => string
  }
  capacityLoad: {
    title: string
    empty: string
    workCenter: string
    load: string
    capacity: string
    overload: string
    peak: string
    overloadedPeriods: (n: number) => string
    hours: (v: string, unit: string) => string
    periodLabel: (period: string, load: string, capacity: string, util: string, orders: string) => string
    orderPart: (order: string, hours: string) => string
    suggestions: string
    noSuggestions: string
    unresolved: (n: number) => string
    move: (order: string, hours: string, from: string, to: string) => string
    apply: string
    applyAll: string
    applied: (n: number) => string
    legendCapacity: string
    legendOverload: string
    listSep: string
  }
  energyLoad: {
    title: string
    empty: string
    energy: string
    kwh: (v: string) => string
    kw: (v: string) => string
    maxDemand: string
    maxAt: (kw: string, time: string) => string
    loadFactor: string
    cost: string
    overContract: string
    overSummary: (count: string, maxKw: string, excess: string) => string
    noOver: string
    viewLabel: string
    views: Record<'timeline' | 'overlay', string>
    periods: Record<string, string>
    periodLine: (kwh: string, cost: string, share: string) => string
    contractLabel: (kw: string) => string
    daysLabel: string
    readout: (time: string, kw: string, period: string) => string
    chartLabel: (title: string, kwh: string, maxKw: string, over: string) => string
  }
  ncr: {
    title: string
    part: string
    lot: string
    ngQty: string
    unitCost: string
    types: { rework: string; scrap: string; uai: string; rtv: string; sort: string }
    roles: Record<string, string>
    lines: string
    lineTitle: (n: number, type: string) => string
    type: string
    qty: string
    costPerUnit: string
    supplier: string
    note: string
    reason: string
    empty: string
    add: string
    allocated: (done: string, total: string) => string
    remaining: (n: string) => string
    over: (n: string) => string
    balanced: string
    fillRemaining: (n: string) => string
    remove: (n: number) => string
    lineCost: (v: string) => string
    lineRecoverable: (v: string) => string
    typeQty: (type: string, qty: string) => string
    costTitle: string
    totalLoss: string
    recoverable: string
    approvers: string
    noApprovers: string
    overThreshold: (v: string) => string
    badQty: string
    needNote: string
    needSupplier: string
    issueEmpty: string
    lineIssue: (n: number, msg: string) => string
    submit: string
    submitted: string
    added: (type: string) => string
    removed: (type: string) => string
    listSep: string
  }
  eightD: {
    title: string
    number: string
    subject: string
    steps: { d0: string; d1: string; d2: string; d3: string; d4: string; d5: string; d6: string; d7: string; d8: string }
    hints: { d0: string; d1: string; d2: string; d3: string; d4: string; d5: string; d6: string; d7: string; d8: string }
    fiveW2H: { what: string; where: string; when: string; who: string; why: string; how: string; howMany: string }
    prevention: { fmea: string; controlPlan: string; sop: string; training: string; horizontal: string }
    missing: {
      text: string
      members: string
      leader: string
      what: string
      howMany: string
      actions: string
      actionsDone: string
      occurrenceRoot: string
      escapeRoot: string
      verified: string
      prevention: string
    }
    states: { done: string; inProgress: string; empty: string }
    overdue: string
    progress: (done: number, total: number) => string
    closed: string
    owner: string
    due: string
    text: string
    member: string
    role: string
    leader: string
    addMember: string
    removeMember: (name: string) => string
    action: string
    addAction: string
    removeAction: (text: string) => string
    actionDone: string
    occurrence: string
    escape: string
    why: (n: number) => string
    rootCause: string
    verified: string
    complete: string
    reopen: string
    prev: string
    next: string
    completedOn: (date: string) => string
    cannotComplete: string
    exportText: string
    print: string
    stepsNav: string
    untitled: string
    done: string
    stepCompleted: (step: string) => string
    stepReopened: (step: string) => string
    labeled: (label: string, value: string) => string
  }
  toolLife: {
    title: string
    empty: string
    noMatch: string
    unit: string
    status: { ok: string; warn: string; expired: string }
    count: (status: string, n: number) => string
    filter: string
    filters: { all: string; attention: string }
    sort: string
    sorts: { remaining: string; station: string; name: string }
    locked: string
    usage: (name: string) => string
    used: (used: string, life: string, unit: string, pct: string) => string
    remaining: (n: string, unit: string, hours: string | null) => string
    over: (n: string, unit: string) => string
    replace: string
    reason: string
    reasons: string[]
    note: string
    cancel: string
    confirmReplace: string
    replaced: (name: string) => string
    history: (n: number) => string
    stats: (avg: string, unit: string, ratio: string, early: number, changes: number) => string
    changedAt: (used: string, pct: string) => string
    listSep: string
  }
  calibration: {
    title: string
    empty: string
    noMatch: string
    filter: string
    all: string
    search: string
    searchPlaceholder: string
    status: { overdue: string; due: string; ok: string; never: string; retired: string }
    cols: { id: string; name: string; owner: string; last: string; due: string; status: string }
    overdueDays: (n: number) => string
    daysLeft: (n: number) => string
    outOfTolerance: string
    results: string
    interval: (days: number) => string
    noResults: string
    asFound: string
    asLeft: string
    verdict: { pass: string; fail: string }
    impactTitle: string
    impactSummary: (date: string, since: string | null, lots: number) => string
    record: string
    date: string
    badDate: string
    certNo: string
    failWarn: string
    save: string
    recorded: (id: string, verdict: string) => string
    listSep: string
  }
  heijunka: {
    title: string
    empty: string
    total: string
    perSlot: string
    deviation: string
    autoLevel: string
    sequence: string
    product: string
    demand: (n: number) => string
    card: (product: string, slot: string, n: number) => string
    slotTotal: string
    hint: string
    overCapacity: (slots: string) => string
    moved: (product: string, from: string, to: string) => string
    leveled: string
    listSep: string
  }
  mrp: {
    title: string
    empty: string
    caption: (part: string) => string
    onHand: string
    safetyStock: string
    leadTime: string
    periods: (n: number) => string
    lotRule: string
    ruleLfl: string
    ruleFixed: (qty: string) => string
    ruleMin: (min: string, multiple: string | null) => string
    rulePoq: (periods: number) => string
    period: string
    rows: { gross: string; scheduled: string; projected: string; net: string; plannedReceipt: string; plannedRelease: string }
    cellLabel: (row: string, period: string) => string
    pastDue: (qty: string, periods: string) => string
    actions: string
    noActions: string
    action: (release: string, qty: string, receipt: string) => string
    actionPastDue: (qty: string, receipt: string, late: number) => string
    listSep: string
  }
  smed: {
    title: string
    empty: string
    unit: string
    downtime: string
    reduction: (pct: string) => string
    increase: (pct: string) => string
    totalWork: string
    internalShare: string
    downtimeLabel: (d: string) => string
    chartLabel: (title: string, downtime: string) => string
    axis: (unit: string) => string
    crew: (n: number) => string
    internal: string
    external: string
    fixed: string
    hint: string
    duration: (v: string, unit: string) => string
    itemLabel: (name: string, type: string, duration: string, crew: string, action: string) => string
    toExternal: string
    toInternal: string
    toggled: (name: string, type: string, downtime: string) => string
  }
  controlPlan: {
    title: string
    empty: string
    phases: { prototype: string; prelaunch: string; production: string }
    issueCount: (n: number) => string
    noIssues: string
    cols: { process: string; characteristic: string; kind: string; special: string; spec: string; method: string; sampleSize: string; frequency: string; control: string; reaction: string }
    actions: string
    kinds: { product: string; process: string }
    cellLabel: (col: string, characteristic: string) => string
    addCharacteristic: string
    addProcess: string
    newProcess: (n: number) => string
    fromFmea: string
    moveUp: (name: string) => string
    moveDown: (name: string) => string
    remove: (name: string) => string
    issue: (process: string, characteristic: string, msg: string) => string
    codes: { noCharacteristic: string; noMethod: string; noFrequency: string; noReaction: string; noSpec: string }
    moreIssues: (n: number) => string
    coverageTitle: string
    coverage: (covered: number, total: number) => string
    importFmea: string
    allCovered: string
    added: (process: string) => string
    removed: (name: string) => string
    imported: (mode: string) => string
  }
  supplierScore: {
    title: string
    empty: string
    period: (p: string) => string
    gradeCount: (grade: string, n: number) => string
    weights: string
    keys: { quality: string; delivery: string; cost: string; service: string }
    weightSum: (n: number) => string
    cols: { rank: string; supplier: string; total: string; delta: string; trend: string; status: string; period: string }
    deltaLabel: (v: string) => string
    trend: (list: string) => string
    needsImprovement: string
    detailTitle: (name: string) => string
    raw: { quality: string; delivery: string }
    ppm: (v: string) => string
    reject: (v: string) => string
    legend: (a: number, b: number, c: number) => string
    listSep: string
  }
  ecnCutIn: {
    title: string
    to: string
    oldStock: (part: string) => string
    cols: { location: string; kind: string; qty: string; action: string; period: string }
    kinds: { stock: string; wip: string; transit: string }
    actions: { useUp: string; scrap: string; rework: string; return: string }
    actionFor: (location: string) => string
    mandatory: string
    noMandatory: string
    cutIn: string
    noCutIn: string
    forced: string
    useUp: string
    carryOver: string
    leftover: string
    costs: { scrap: string; rework: string; return: string; total: string }
    leftoverWarn: (qty: string, period: string) => string
    timeline: string
    cutInMarker: string
    rows: { demand: string; oldUsed: string; newUsed: string; oldLeft: string }
    changed: (location: string, action: string) => string
  }
  serialRange: {
    title: string
    empty: string
    allocated: string
    used: string
    gaps: string
    issueCount: (n: number) => string
    noIssues: string
    overlap: (a: string, b: string, range: string) => string
    invalid: (prefix: string, start: number, end: number) => string
    duplicates: (n: number, list: string) => string
    outOfRange: (n: number, list: string) => string
    unparsable: (n: number, list: string) => string
    range: (from: string, to: string) => string
    stat: (used: string, allocated: string, gaps: string, remaining: string) => string
    gapList: (list: string) => string
    prefix: string
    size: string
    workOrder: string
    preview: (range: string) => string
    allocate: string
    allocated2: (range: string) => string
    more: string
    listSep: string
  }
}

export const exampleZhTW: ExampleLocale = {
  equipment: {
    status: { run: '運轉', idle: '待機', maintenance: '保養', down: '停機', offline: '離線' },
    filterLabel: '依狀態篩選',
    search: '搜尋機台、工單、料號',
    avgUtilization: '平均稼動率',
    empty: '沒有符合條件的機台',
    ungrouped: '未分組',
    since: (status, duration) => `已${status} ${duration}`,
    duration: (d, h, m) => (d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : m ? `${m} 分` : '不到 1 分'),
    workOrder: '工單',
    utilization: '稼動率',
    changed: (name, status, alarm) => `${name} ${status}${alarm ? `：${alarm}` : ''}`,
    separator: '；',
  },
  downtime: {
    title: '停機登錄',
    running: '運轉中',
    down: '停機中',
    startDown: '開始停機',
    stopDown: '復機',
    elapsed: '已停機',
    noReason: '尚未選擇原因',
    chooseReason: '選擇停機原因',
    chooseFor: (time) => `為 ${time} 的停機選擇原因`,
    back: '返回上一層',
    reasonPath: (labels) => labels.join(' › '),
    total: '停機合計',
    count: (n) => `${n} 次`,
    unassigned: (n) => `${n} 筆未選原因`,
    longest: '最長一次',
    byCategory: '依原因',
    events: '停機紀錄',
    empty: '這段時間沒有停機',
    backfill: '補登停機',
    start: '開始',
    end: '結束',
    ongoing: '進行中',
    note: '備註',
    remove: '刪除這筆',
    done: '完成',
    edit: '編輯',
    errors: { order: '結束時間要晚於開始時間', overlap: (time) => `與 ${time} 的停機重疊`, future: '開始時間不能晚於現在' },
    started: '已開始停機計時',
    stopped: (duration) => `已復機，停機 ${duration}`,
    assigned: (reason) => `原因：${reason}`,
    removed: '已刪除停機紀錄',
  },
  valueStream: {
    title: '價值流圖',
    empty: '沒有工站',
    supplier: '供應商',
    customer: '客戶',
    control: '生產管理',
    demand: (n) => `需求 ${n} 件/天`,
    takt: '節拍時間',
    leadTime: '前置時間',
    valueAdded: '加值時間',
    pce: '流程效率',
    cycleTime: 'C/T',
    changeover: 'C/O',
    uptime: '稼動率',
    scrap: '不良率',
    operators: (n) => `${n} 人`,
    seconds: (v) => `${v} 秒`,
    minutes: (v) => `${v} 分`,
    days: (v) => `${v} 天`,
    percent: (v) => `${v}%`,
    pieces: (n) => `${n} 件`,
    rawMaterial: '原料',
    wip: '在製品',
    finishedGoods: '成品',
    shipping: '出貨',
    flows: { push: '推式', pull: '拉式', fifo: '先進先出' },
    flowLabel: '物流：庫存與工站',
    timeline: '時間梯：庫存天數與週期時間',
    load: (pct) => `負荷 ${pct}%`,
    overTakt: '超過節拍',
    overTaktCount: (n) => `${n} 站超過節拍`,
    bottleneck: '瓶頸',
    selected: (name) => `已選取 ${name}`,
    labeled: (label, value) => `${label}：${value}`,
    note: (text) => `（${text}）`,
  },
  fmea: {
    title: 'FMEA 分析表',
    empty: '沒有符合的項目',
    search: '搜尋步驟、失效模式、原因、對策',
    all: '全部',
    priorityFilter: '依處置優先等級篩選',
    sortBy: '排序',
    sorts: { none: '原始順序', ap: '依 AP', rpn: '依 RPN', severity: '依嚴重度' },
    add: '新增項目',
    exportCsv: '匯出 CSV',
    columns: {
      item: '製程步驟',
      failureMode: '失效模式',
      effect: '失效影響',
      severity: 'S',
      cause: '失效原因',
      prevention: '預防管制',
      occurrence: 'O',
      detectionControl: '偵測管制',
      detection: 'D',
      rpn: 'RPN',
      ap: 'AP',
      actions: '改善對策',
      revised: '改善後',
    },
    ratingNames: { severity: '嚴重度', occurrence: '發生度', detection: '偵測度' },
    priorities: { H: '高', M: '中', L: '低' },
    apBadge: (p, name) => `處置優先等級 ${p}（${name}）`,
    special: { CC: '關鍵特性（安全 / 法規）', SC: '重要特性' },
    specialLabel: '特殊特性',
    specialNone: '無',
    countByPriority: (p, n) => `AP ${p}：${n}`,
    overThreshold: (n, threshold) => `RPN ≥ ${threshold}：${n} 項`,
    openActions: (n) => `未完成對策 ${n}`,
    overdueActions: (n) => `逾期 ${n}`,
    highWithoutAction: (n) => `${n} 項高優先尚無對策`,
    reduction: (before, after, pct) => `已改善項目 RPN ${before} → ${after}（降低 ${pct}%）`,
    actionStates: { none: '尚無對策', open: '進行中', overdue: '有逾期', done: '已完成' },
    actionProgress: (done, total) => `${done}/${total}`,
    details: '詳細內容',
    expand: (name) => `展開「${name}」的詳細內容`,
    collapse: (name) => `收合「${name}」的詳細內容`,
    ratingLabel: (row, field) => `${row}：${field}`,
    untitled: '（未命名）',
    sameItem: (item) => `同上：${item}`,
    highSeverity: '嚴重度 9–10：涉及安全或法規',
    rpnOver: (threshold) => `RPN 達門檻 ${threshold}`,
    actionText: '對策內容',
    owner: '負責人',
    due: '期限',
    done: '完成',
    addAction: '新增對策',
    removeAction: (text) => `刪除對策「${text}」`,
    noActions: '尚無對策',
    removeRow: '刪除此項目',
    revisedTitle: '改善後重新評分',
    revise: '重新評分',
    clearRevised: '清除重新評分',
    revisedSummary: (before, after) => `RPN ${before} → ${after}`,
    notRevised: '尚未重新評分',
    changed: (row, field, value) => `${row}：${field}改為 ${value}`,
    rowAdded: '已新增項目',
    rowRemoved: (row) => `已刪除「${row}」`,
    note: (text) => `（${text}）`,
    labeled: (label, value) => `${label}：${value}`,
    csv: { revisedSeverity: '改善後 S', revisedOccurrence: '改善後 O', revisedDetection: '改善後 D', revisedRpn: '改善後 RPN', revisedAp: '改善後 AP', special: '特殊特性' },
  },
  labelDesigner: {
    label: '標籤設計器',
    toolbar: '標籤工具',
    add: (type) => `新增${type}`,
    types: { text: '文字', barcode: '條碼', qrcode: 'QR code', line: '線條', rect: '方框', image: '圖片' },
    align: { left: '靠左對齊', hcenter: '水平置中', right: '靠右對齊', top: '靠上對齊', vcenter: '垂直置中', bottom: '靠下對齊' },
    undo: '復原',
    redo: '重做',
    undone: '已復原',
    redone: '已重做',
    zoomIn: '放大',
    zoomOut: '縮小',
    fit: '符合畫面',
    preview: '預覽',
    exportPng: '下載 PNG',
    print: '列印',
    duplicate: '複製',
    front: '移到最上層',
    back: '移到最下層',
    remove: '刪除',
    geom: { x: 'X（mm）', y: 'Y（mm）', w: '寬（mm）', h: '高（mm）' },
    rotation: '旋轉',
    locked: '鎖定',
    text: '內容',
    fontSize: '字級（pt）',
    textAlign: '對齊',
    textAligns: { left: '靠左', center: '置中', right: '靠右' },
    bold: '粗體',
    value: '內容',
    invalidCode: '這個內容無法編碼（Code 39 只能用大寫英數與 - . 空白 $ / + %）',
    format: '格式',
    showText: '顯示文字',
    level: '容錯等級',
    thickness: '線寬（mm）',
    radius: '圓角（mm）',
    fill: '填滿',
    src: '圖片網址',
    insertField: '插入欄位',
    chooseField: '選擇欄位…',
    selectedCount: (n) => `已選取 ${n} 個元素`,
    labelSettings: '標籤設定',
    labelWidth: '寬（mm）',
    labelHeight: '高（mm）',
    usedFields: (list) => `使用的欄位：${list}`,
    layers: '圖層',
    empty: '還沒有元素，從上方工具列新增',
    newText: '文字',
    added: (type) => `已新增${type}`,
    removed: (n) => `已刪除 ${n} 個元素`,
    position: (x, y) => `位置 ${x}, ${y} mm`,
    layerName: (type, content) => `${type}：${content}`,
    hint: '點選元素後拖曳移動、拖曳控制點改大小；方向鍵移動（Shift 一次 10 格、Alt 0.1 mm），Delete 刪除，Ctrl + D 複製，Ctrl + Z 復原，Ctrl + A 全選，Esc 取消選取',
    hintReadonly: '唯讀的標籤版面',
  },
  bom: {
    title: 'BOM 結構',
    search: '搜尋料號 / 品名 / 位置號',
    buildQty: '生產數量',
    shortOnly: '只看缺料',
    expandAll: '全部展開',
    collapseAll: '全部收合',
    exportCsv: '匯出',
    partCount: (n) => `採購件 ${n} 種`,
    shortCount: (n) => `缺料 ${n} 種`,
    noShortage: '不缺料',
    criticalShort: (n) => `其中關鍵料 ${n} 種`,
    nettingNote: '（已扣抵半成品庫存）',
    added: (n) => `新增 ${n}`,
    removed: (n) => `刪除 ${n}`,
    qtyChanged: (n) => `用量變更 ${n}`,
    found: (n) => (Number(n) ? `找到 ${n} 筆` : '找不到'),
    usedIn: '用在',
    perUnitShort: (n) => `（每台 ${n}）`,
    level: '階',
    partNo: '料號',
    name: '品名',
    ref: '位置號',
    qty: '單位用量',
    unit: '單位',
    perUnit: '每台用量',
    required: (qty) => `需求（${qty} 台）`,
    stock: '庫存',
    shortage: '缺料',
    change: '變更',
    critical: '關鍵料',
    fromStock: (n) => `用庫存 ${n}`,
    expand: (partNo) => `展開 ${partNo}`,
    collapse: (partNo) => `收合 ${partNo}`,
    changes: { added: '新增', removed: '刪除', qty: (from, to) => `用量 ${from} → ${to}` },
  },
  aql: {
    title: '抽樣檢驗',
    lotSize: '批量',
    level: '檢驗水準',
    levelName: (level) => (String(level).startsWith('S') ? `特殊 ${level}` : `一般 ${level}`),
    letter: (letter) => `樣本代字 ${letter}`,
    severity: '檢驗',
    severities: { normal: '正常', tightened: '加嚴', reduced: '減量' },
    enterLot: '輸入批量（至少 2）後顯示抽樣方案',
    plans: '各缺點等級的抽樣方案',
    class: '缺點等級',
    classes: { critical: '嚴重', major: '主要', minor: '次要' },
    aqlFor: (cls) => `${cls} 的 AQL`,
    sampleSize: '樣本數',
    defects: '不良數',
    verdict: '判定',
    verdicts: { pending: '檢驗中', accept: '允收', reject: '拒收' },
    arrow: (letter, dir) => `依箭頭${dir === 'up' ? '往上' : '往下'}用代字 ${letter}`,
    full: '樣本數 ≥ 批量：全數檢驗',
    increase: (cls) => `${cls} 不良數加一`,
    decrease: (cls) => `${cls} 不良數減一`,
    inspected: '已檢數量',
    inspectedPlus: '已檢數量加一',
    inspectedMinus: '已檢數量減一',
    reset: '重新開始',
    overall: { pending: '檢驗中', accept: '整批允收', reject: '整批拒收' },
    pendingDetail: (left) => (Number(left) > 0 ? `還要檢 ${left} 個` : '已檢完樣本'),
    acceptDetail: (n) => `已檢 ${n} 個，各等級不良數都在允收數以內`,
    rejectDetail: (classes) => `${classes} 已達拒收數，可以停止檢驗`,
    advice: {
      toTightened: '最近 5 批內有 2 批拒收：依轉換規則改為加嚴檢驗',
      toNormal: '依轉換規則可回到正常檢驗',
      toReduced: '連續 10 批允收：生產穩定且主管同意時，可改為減量檢驗',
      discontinue: '加嚴檢驗期間已累計 5 批拒收：停止檢驗，待供應商改善後再恢復',
    },
  },
  skillMatrix: {
    title: '技能矩陣',
    empty: '沒有符合的人員或技能',
    search: '搜尋人員',
    team: '班別',
    allTeams: '全部',
    brush: '點格子設為',
    cycle: '依序循環（Shift 往回）',
    levels: ['未訓練', '訓練中', '指導下作業', '可獨立作業', '可教導他人'],
    legend: '圖例',
    covered: (ok, total) => `人力足夠的技能 ${ok} / ${total}`,
    multiSkilled: (n, total) => `多能工 ${n} / ${total} 人`,
    soonCount: (n) => `${n} 張證照即將到期`,
    expiredCount: (n) => `${n} 張證照已過期`,
    person: '人員',
    qualifiedCol: '合格數',
    coverage: '合格人數',
    coverageTitle: (qualified, required) => `合格 ${qualified} 人，需要 ${required} 人`,
    hint: '點格子調整等級（上方可選要設成的等級）；鍵盤：方向鍵移動、數字鍵 0–4 直接設定。合格 = 可獨立作業以上且證照未過期。',
    cellLabel: (person, skill, state) => `${person}，${skill}：${state}`,
    changed: (person, skill, level) => `${person} 的 ${skill} 改為 ${level}`,
    expiry: {
      ok: (date) => `證照到 ${date}`,
      soon: (date) => `證照 ${date} 到期`,
      expired: (date) => `證照已於 ${date} 過期`,
    },
  },
  hourlyBoard: {
    title: '逐時產出',
    empty: '沒有時段',
    slot: '時段',
    plan: '計畫',
    actual: '實際',
    diff: '差異',
    cumPlan: '累計計畫',
    cumActual: '累計實際',
    cumDiff: '累計差異',
    achievement: '達成',
    reason: '落後原因',
    note: '備註',
    total: '合計',
    now: '現在',
    breakMin: (n) => `含休息 ${n} 分`,
    planToNow: '目前應做',
    actualToNow: '目前實際',
    gap: '差異',
    achievementLabel: '達成率',
    forecast: '班別預估',
    ofTotal: (total) => `整班計畫 ${total}`,
    forecastGap: (gap) => `對計畫 ${gap}`,
    missing: (n) => `${n} 個時段待填原因`,
    needReason: '請選原因',
    noReason: '—',
    exportCsv: '匯出',
    actualLabel: (slot) => `${slot} 實際數量`,
    reasonLabel: (slot) => `${slot} 落後原因`,
    noteLabel: (slot) => `${slot} 備註`,
  },
  storage: {
    search: '搜尋儲位、料號、批號',
    searchPlaceholder: '搜尋儲位 / 料號 / 品名 / 批號',
    found: (n) => (Number(n) ? `找到 ${n} 個儲位` : '找不到'),
    prevHit: '上一個',
    nextHit: '下一個',
    colorBy: '上色方式',
    modes: { utilization: '使用率', item: '料號', expiry: '效期' },
    used: (used, total) => `使用中 ${used} / ${total} 格`,
    utilization: (pct) => `使用率 ${pct}`,
    expiredCount: (n) => `已過期 ${n} 筆`,
    soonCount: (n, days) => `${days} 天內到期 ${n} 筆`,
    blockedCount: (n) => `停用 ${n} 格`,
    legend: '圖例',
    empty: '空',
    filled: '使用中（高度 = 使用率）',
    over: '超過容量',
    others: '其他',
    expiryState: { ok: '效期正常', soon: '快到期', expired: '已過期' },
    mixed: (n) => `${n} 種`,
    daysShort: (days) => (Number(days) <= 0 ? '過期' : `${days} 天`),
    levelShort: (level) => `${level}F`,
    cellLabel: (parts) => parts.join('，'),
    noBins: '沒有儲位',
    detail: '儲位明細',
    pickBin: '點選儲位查看庫存',
    where: (zone, rack, level, position) => `${zone} · ${rack} · 第 ${level} 層第 ${position} 格`,
    blocked: '停用',
    capacity: '容量',
    capacityUsage: (qty, capacity, pct) => `${qty} / ${capacity}（${pct}）`,
    lot: (lot) => `批號 ${lot}`,
    expiredAgo: (days) => (Number(days) <= 0 ? '今天到期' : `已過期 ${days} 天`),
    expiresIn: (days) => `${days} 天後到期`,
    emptyBin: '空儲位',
    move: '移動',
    moveOne: (item) => `移動 ${item}`,
    moveAll: '整格移動',
    pickTarget: (what) => `移動 ${what}：請點選目的儲位（Esc 取消），也可以直接拖曳`,
    cancel: '取消',
    moved: (to) => `已移到 ${to}`,
    reject: {
      blocked: (to) => `${to} 已停用，不能移入`,
      overCapacity: (to) => `${to} 容量不足`,
      unknown: (to) => `找不到儲位 ${to}`,
    },
  },
  feeder: {
    ready: '可以生產',
    notReady: '尚未備齊',
    loaded: (loaded, total) => `已上料 ${loaded} / ${total}`,
    unloaded: '未上料',
    ok: '正常',
    low: '低料',
    empty: '用完',
    wrong: '錯料',
    minBoards: (n) => `最少可生產 ${n} 片`,
    boards: (n) => `約 ${n} 片`,
    qty: (n) => `剩 ${n}`,
    mute: '靜音',
    unmute: '開啟聲音',
    exportCsv: '匯出紀錄',
    steps: '上料步驟',
    step1: '掃描站位',
    step2: '掃描料盤',
    needs: (partNo) => `需要 ${partNo}`,
    cancel: '取消',
    scanSlot: '請掃描站位條碼（或點選下方站位）',
    scanReel: (slot) => `請掃描要裝在 ${slot} 的料盤`,
    placeholder: '掃描條碼',
    selected: (slot, partNo) => `已選站位 ${slot}，需要 ${partNo}，請掃描料盤`,
    okTitle: '上料正確',
    okDetail: (slot, partNo, qty) => `${slot} 已裝上 ${partNo} × ${qty}`,
    ngTitle: '料號錯誤，不可上料！',
    ngDetail: (slot, expected, actual) => `${slot} 需要 ${expected}，掃到的是 ${actual}`,
    acknowledge: '已確認，取下錯料',
    reject: {
      needSlot: '請先掃描站位',
      unknownCode: (code) => `無法辨識的條碼：${code}`,
      badReel: (code) => `料盤條碼格式不符：${code}`,
      reelInUse: (reel, slot) => `料盤 ${reel} 已裝在 ${slot}`,
      locked: '請先確認錯料',
    },
    attentionOnly: '只看需要處理的',
    allGood: '所有站位都正常',
    noSlots: '沒有站位',
    log: (n) => `上料紀錄（${n}）`,
    logEmpty: '尚無紀錄',
    resultOk: '正確',
    resultNg: '錯料',
    cols: { time: '時間', slot: '站位', result: '結果', expected: 'BOM 料號', partNo: '掃到料號', reelId: '料盤', qty: '數量', lot: '批號', operator: '操作員' },
    // 照站位卡上的順序（站位、料號、說明、料盤、剩餘、片數），狀態只有圖示所以放最後（WCAG 2.5.3）
    slotLabel: (slot, partNo, status, qty, boards, extra = []) =>
      [`站位 ${slot}`, partNo, ...extra, qty ? `剩 ${qty}` : '', boards ? `約 ${boards} 片` : '', status].filter(Boolean).join('，'),
  },
  workInstruction: {
    label: '作業指導書',
    progress: (n, total) => `步驟 ${n} / ${total}`,
    progressLabel: '完成進度',
    stepsLabel: '步驟',
    total: (time) => `總計 ${time}`,
    stepTime: (time) => `本步驟 ${time}`,
    stepButton: (n, title, done) => `第 ${n} 步：${title}${done ? '（已完成）' : ''}`,
    caution: '注意',
    pass: '合格',
    fail: '超出規格',
    range: (lo, hi) => `規格 ${lo} ～ ${hi}`,
    min: (lo) => `至少 ${lo}`,
    max: (hi) => `最多 ${hi}`,
    prev: '上一步',
    next: '下一步',
    finish: '完成',
    finished: '全部完成',
    doneTitle: (time) => `全部完成，共 ${time}`,
    restart: '重新開始',
    block: { confirm: '請先勾選確認', measure: '請輸入量測值', outOfSpec: '量測值超出規格', wait: (s) => `請再看 ${s} 秒` },
    sep: '；',
    announceStep: (n, title) => `第 ${n} 步：${title}`,
    hint: '平板上左右滑動切換步驟；鍵盤 ← → 或 PageUp / PageDown',
  },
  andon: {
    type: { maintenance: '維修', material: '缺料', quality: '品質', supervisor: '主管' },
    normal: '正常',
    calling: '呼叫中',
    handling: '處理中',
    waiting: (by) => `等待回應${by ? `（${by} 呼叫）` : ''}`,
    responding: (who) => `${who || '已回應'}處理中`,
    respond: '回應',
    resolve: '完成',
    raise: (station, type) => `${station}：呼叫${type}`,
    raiseFor: (station) => `${station}的呼叫按鈕`,
    stationNormal: (station) => `${station}：正常`,
    stationCalls: (station, calls) => `${station}：${calls.join('；')}`,
    callLabel: (type, state, time) => `${type}${state} ${time}`,
    newCall: (station, type) => `${station} 呼叫${type}`,
    escalated: (station, type) => `${station} 的${type}呼叫等太久了`,
    mute: '靜音',
    unmute: '取消靜音',
    fullscreen: '全螢幕',
    exitFullscreen: '離開全螢幕',
  },
  pm: {
    title: '保養計畫',
    viewLabel: '檢視方式',
    views: { equipment: '依設備', month: '月曆' },
    status: { overdue: '逾期', due: '即將到期', ok: '正常', unscheduled: '未排程' },
    summary: { overdue: (n) => `逾期 ${n}`, due: (n) => `即將到期 ${n}`, ok: (n) => `正常 ${n}` },
    compliance: '準時達成率',
    complianceDetail: (onTime, total) => `${onTime} / ${total} 次準時`,
    complianceNone: '尚無可評估的保養',
    every: (days, usage) => (days !== null && usage ? `每 ${days} 天或 ${usage}（先到者）` : days !== null ? `每 ${days} 天` : usage ? `每 ${usage}` : '未設定週期'),
    owner: (name) => `負責：${name}`,
    lastDone: '上次保養',
    never: '尚未保養',
    nextDue: '下次到期',
    daysLeft: (n) => (n === 0 ? '今天到期' : n > 0 ? `剩 ${n} 天` : `逾期 ${-n} 天`),
    usage: (current, due) => `${current} / ${due}`,
    usageLeft: (left) => `剩 ${left}`,
    usageOver: (over) => `超過 ${over}`,
    complete: '完成保養',
    completeFor: (title) => `登錄「${title}」完成`,
    date: '完成日期',
    usageReading: (unit) => (unit ? `用量讀值（${unit}）` : '用量讀值'),
    by: '執行人',
    note: '備註',
    result: '結果',
    results: { ok: '正常', issue: '發現異常' },
    save: '登錄',
    cancel: '取消',
    history: (n) => `紀錄（${n}）`,
    noHistory: '還沒有保養紀錄',
    onTime: '準時',
    late: (days) => `晚 ${days} 天`,
    lateUsage: '超過用量',
    errors: { future: '完成日期不能在未來', beforeLast: '完成日期不能早於上一次保養', usageBack: '用量讀值不能小於上一次保養' },
    prevMonth: '上個月',
    nextMonth: '下個月',
    monthTitle: (year, month) => `${year} 年 ${month} 月`,
    weekdayShort: ['日', '一', '二', '三', '四', '五', '六'],
    planned: '預定',
    estimated: '推估（依用量）',
    done: '已完成',
    dayItems: (date, n) => `${date}，${n} 項`,
    emptyMonth: '這個月沒有預定或完成的保養',
    empty: '沒有保養項目',
    completed: (title) => `已登錄「${title}」完成`,
  },
  recipe: {
    title: '配方參數',
    search: '搜尋參數',
    onlyChanged: '只看變更',
    onlyOff: '只看與標準不同',
    summary: { changed: (n) => `${n} 項變更`, errors: (n) => `${n} 項錯誤`, off: (n) => `${n} 項偏離標準` },
    ungrouped: '其他',
    groupToggle: (group) => `展開或收合「${group}」`,
    groupChanged: (n) => `${n} 項變更`,
    critical: '關鍵',
    criticalHint: '關鍵參數：修改時要填原因',
    range: (min, max) => (min !== null && max !== null ? `範圍 ${min} ~ ${max}` : min !== null ? `≥ ${min}` : max !== null ? `≤ ${max}` : ''),
    golden: '標準',
    goldenState: { match: '與標準相同', within: '容許範圍內', off: '偏離標準' },
    delta: (d) => `差 ${d}`,
    applyGolden: (label) => `「${label}」套用標準值`,
    applyAllGolden: '全部套用標準值',
    was: (v) => `原 ${v}`,
    undo: (label) => `「${label}」還原`,
    on: '開',
    off: '關',
    empty: '沒有符合的參數',
    issues: { required: '必填', type: '請輸入數字', min: (v) => `不能小於 ${v}`, max: (v) => `不能大於 ${v}`, option: '請從選項中選擇' },
    changes: '變更內容',
    noChanges: '尚未修改任何參數',
    reason: (label) => `「${label}」的修改原因`,
    reasonPlaceholder: '必填：為什麼要改？',
    reasonNote: (label, reason) => `${label}：${reason}`,
    note: '說明',
    notePlaceholder: '選填：這次變更的整體說明',
    missingReasons: (n) => `還有 ${n} 項關鍵參數沒填原因`,
    fixErrors: (n) => `還有 ${n} 項參數不合法`,
    reset: '全部還原',
    save: '儲存變更',
    saved: (n) => `已儲存 ${n} 項變更`,
    applied: (n) => `已套用 ${n} 項標準值`,
  },
  approval: {
    label: '簽核流程',
    flow: { approved: '已核准', rejected: '已退回', 'in-progress': '簽核中' },
    submitted: (who, time) => `${who ? `${who} ` : ''}送出於 ${time}`,
    elapsed: (d) => `已進行 ${d}`,
    total: (d) => `共花了 ${d}`,
    mode: { single: '單人', all: '會簽（全部同意）', any: '或簽（一人同意即可）' },
    step: { approved: '已通過', rejected: '已退回', current: '簽核中', upcoming: '未開始', cancelled: '不需簽核' },
    waiting: (d) => `已等 ${d}`,
    took: (d) => `花了 ${d}`,
    overdue: (h) => `逾時（時限 ${h} 小時）`,
    delegatedTo: (name) => `${name}（代理）`,
    approver: { approved: '同意', rejected: '退回', pending: '待簽', waiting: '尚未輪到', skipped: '不需簽' },
    yourTurn: '輪到你簽核',
    actOnBehalf: (name) => `代理 ${name} 簽核`,
    comment: '意見',
    commentPlaceholder: '同意可以不寫；退回請寫原因',
    approve: '同意',
    reject: '退回',
    delegate: '委託',
    delegatePick: '委託給：',
    rejectNeedsComment: '退回請寫原因',
    approvedAnnounce: '已同意',
    rejectedAnnounce: '已退回',
    delegatedAnnounce: (name) => `已委託給 ${name}`,
  },
  handover: {
    title: '交接班紀錄',
    shift: '班次',
    prev: '上一班',
    next: '下一班',
    outgoing: (name) => `交班：${name}`,
    acked: (name, time) => `已由 ${name} 簽收（${time}）`,
    pending: '待接班人簽收',
    current: '（本班）',
    categories: { equipment: '設備', quality: '品質', material: '物料', safety: '安全', other: '其他' },
    all: '全部',
    filter: '依分類篩選',
    high: '重要',
    sections: { carried: '上一班帶入（未結）', added: '本班新增', closed: '本班結案' },
    sectionEmpty: '沒有事項',
    age: (n) => `已跨 ${n} 班`,
    createdBy: (name) => `由 ${name} 登錄`,
    closedBy: (name) => `由 ${name} 結案`,
    close: '結案',
    reopen: '重新開啟',
    resolution: '處理結果',
    confirmClose: '確認結案',
    cancel: '取消',
    addTitle: '新增交接事項',
    category: '分類',
    itemTitle: '事項',
    itemDetail: '說明（選填）',
    highPriority: '重要（接班人要特別注意）',
    add: '新增',
    note: '交班說明',
    notePlaceholder: '本班整體狀況：產量、異常、待辦…',
    openAtEnd: (n) => `交給下一班 ${n} 項未結`,
    ackTitle: '接班簽收',
    ackName: '接班人',
    ack: '簽收',
    ackWarn: (titles) => `請確認重要事項：${titles}`,
    lockedHint: '這一班已簽收，交接內容不能再修改；未結事項可以在之後的班次結案',
    announce: { added: (t) => `已新增「${t}」`, closed: (t) => `「${t}」已結案`, reopened: (t) => `「${t}」已重新開啟`, acked: (name) => `已由 ${name} 簽收` },
    listSep: '、',
  },
  alarm: {
    label: '警報',
    filterLabel: '依嚴重度篩選',
    viewLabel: '顯示',
    view: { open: '未處理', unacked: '未確認', shelved: '暫停', all: '全部' },
    severity: { critical: '嚴重', major: '重要', minor: '次要', info: '提示' },
    state: { unacked: '未確認', acked: '已確認', shelved: '暫停中', closed: '已結束' },
    search: '搜尋訊息、代碼、來源',
    empty: '目前沒有警報',
    noMatch: '沒有符合條件的警報',
    ack: '確認',
    ackAll: (n) => (n ? `全部確認（${n}）` : '全部確認'),
    shelve: '暫停',
    shelveFor: (m) => (m >= 60 && m % 60 === 0 ? `暫停 ${m / 60} 小時` : `暫停 ${m} 分鐘`),
    cancel: '取消',
    unshelve: '恢復提醒',
    escalate: '升級',
    escalatedN: (n) => (n > 1 ? `已升級 ${n} 次` : '已升級'),
    cleared: '已恢復',
    mute: '靜音',
    unmute: '取消靜音',
    since: (d) => `${d}前`,
    raisedAt: (time) => `發生：${time}`,
    ackedBy: (who, time) => `確認：${who ? `${who}，` : ''}${time}`,
    clearedAt: (time) => `恢復：${time}`,
    shelvedUntil: (time) => `暫停到：${time}`,
    ackedN: (n) => `已確認 ${n} 筆警報`,
    shelvedN: (n, m) => `已暫停 ${n} 筆警報 ${m} 分鐘`,
    escalatedAnnounce: (n) => `已升級 ${n} 筆警報`,
    newAlarm: (sev, src, title, n) => `新${sev}警報：${src ? `${src} ` : ''}${title}${n > 1 ? `，另有 ${n - 1} 筆` : ''}`,
    hint: '↑↓ 移動、A 確認、S 暫停、E 升級、Enter 展開說明',
  },
  shiftRoster: {
    label: '排班表',
    mode: '操作方式',
    fill: '填入',
    swap: '交換',
    brush: '要填入的班別',
    clear: '清除',
    person: '人員',
    stats: '統計',
    none: '未排班',
    workDays: (n) => `上班 ${n} 天`,
    coverageLabel: (date, shift, have, need) => (need ? `${date} ${shift}：${have} / ${need} 人${have < need ? '，不足' : ''}` : `${date} ${shift}：${have} 人`),
    restWarning: (name, date, hours) => `${name} ${date}：與前一班只隔 ${hours} 小時`,
    consecutiveWarning: (name, date, days) => `${name} ${date}：已連續上班 ${days} 天`,
    allGood: '人力足夠，沒有規則提醒',
    summary: (short, warn) => [short ? `人力不足 ${short} 格` : '', warn ? `規則提醒 ${warn} 項` : ''].filter(Boolean).join(' · '),
    more: (n) => `還有 ${n} 項`,
    hintFill: '選好班別後點格子；按住再拖填一整段，Shift + 點填到上一次點的位置。鍵盤：方向鍵移動、按班別快捷鍵或空白鍵填入、Shift + 左右填一整段、Delete 清除',
    hintSwap: '把一格拖到同一天另一個人身上互換班別（手指按住再拖，或先點一格再點要換的人）。鍵盤：空白鍵拿起、上下移動、空白鍵放下，Esc 取消',
    assigned: (name, date, shift) => `${name} ${date}：${shift}`,
    filled: (name, from, to, shift) => `${name} ${from} 到 ${to}：${shift}`,
    swapped: (a, b, date) => `${date} ${a} 與 ${b} 已互換`,
    picked: (name, date) => `已拿起 ${name} ${date}，上下移到要交換的人再按空白鍵，或點要交換的人`,
    cancelled: '已取消',
  },
  floorPlan: {
    label: '廠區配置圖',
    hint: 'Ctrl + 滾輪或兩指縮放、拖曳平移；Tab 進入後方向鍵移動、Enter 看明細',
    zoomIn: '放大',
    zoomOut: '縮小',
    fit: '顯示整張',
    close: '關閉明細',
  },
  pickList: {
    title: '揀料清單',
    scanLabel: '掃描料號',
    scanPlaceholder: '料號，或 料號*數量*批號',
    progress: (done, total) => `${done} / ${total} 項完成`,
    qtyProgress: (picked, required) => `${picked} / ${required}`,
    shortCount: (n) => `${n} 項缺料`,
    complete: '揀料完成',
    status: { done: '完成', partial: '揀料中', pending: '待揀', short: '缺料' },
    location: '儲位',
    partNo: '料號',
    qty: '已揀 / 需求',
    onHand: (n) => `庫存 ${n}`,
    substitutes: (list) => `替代料：${list}`,
    lotList: (list) => `批號：${list}`,
    viaSubstitute: (partNo) => `以替代料 ${partNo}`,
    sort: { location: '依儲位', order: '依需求順序' },
    sortLabel: '排序',
    hideDone: '隱藏已完成',
    undo: '撤銷上一筆',
    results: {
      ok: (partNo, qty, location) => `${partNo} +${qty}${location ? `（${location}）` : ''}`,
      substitute: (scanned, original) => `${scanned} 是 ${original} 的替代料，確認使用？`,
      over: (partNo, rem) => `${partNo} 超過需求，只差 ${rem}`,
      done: (partNo) => `${partNo} 已經揀完`,
      unknown: (partNo) => `${partNo} 不在這張揀料單上`,
      invalid: '無法解析的條碼',
      undone: (partNo, qty) => `已撤銷 ${partNo} ${qty}`,
    },
    confirmSubstitute: '使用替代料',
    cancel: '取消',
    next: (partNo, location) => `下一項：${partNo}${location ? ` @ ${location}` : ''}`,
    empty: '沒有揀料項目',
    listSep: '、',
  },
  routeCard: {
    title: '製程途程卡',
    orderQty: (n) => `工單 ${n} pcs`,
    completed: '完成',
    cumulativeYield: '累計良率',
    rty: '直通率',
    rtyHint: '各站良率相乘（RTY）',
    scrap: '不良',
    wip: '在製',
    progress: (done, total) => `${done} / ${total} 站完成`,
    status: { done: '完成', running: '進行中', waiting: '待開工', pending: '未到站' },
    received: '投入',
    good: '良品',
    yield: '良率',
    over: (n) => `報工超過投入 ${n}`,
    loss: (n) => `不良 ${n}`,
    operator: (name) => `作業員：${name}`,
    report: '報工',
    reportFor: (name) => `「${name}」報工`,
    available: (n) => `可報工 ${n}`,
    submit: '送出',
    cancel: '取消',
    errors: { over: (n) => `超過可報工數量（${n}）`, invalid: '請輸入 0 以上的整數，良品與不良不能都是 0' },
    reported: (name, good, scrap) => `${name} 報工：良品 ${good}、不良 ${scrap}`,
    current: '目前站',
    empty: '沒有工序',
  },
  lotTrace: {
    direction: '追溯方向',
    backward: '上游',
    both: '雙向',
    forward: '下游',
    view: '檢視方式',
    graph: '圖形',
    list: '清單',
    search: '搜尋批號',
    upstream: '上游（用了哪些料）',
    downstream: '下游（做成了什麼）',
    legend: '種類',
    hold: '隔離',
    suspect: '可疑',
    repeat: '（循環，已在上層出現）',
    root: '查詢的批號',
    upLevel: (n) => `上游第 ${n} 層`,
    downLevel: (n) => `下游第 ${n} 層`,
    graphLabel: (root) => `${root} 的追溯圖`,
    summary: (up, down, hold) => `上游 ${up} 個、下游 ${down} 個批號${hold ? `，隔離 ${hold} 個` : ''}`,
  },
  checklist: {
    status: { ok: '合格', ng: '不合格', na: '不適用' },
    progress: (done, total) => `已完成 ${done} / ${total}`,
    progressLabel: '點檢進度',
    ngCount: (n) => `不合格 ${n}`,
    naCount: (n) => `不適用 ${n}`,
    filterLabel: '顯示項目',
    filterAll: '全部',
    filterTodo: '待處理',
    filterNg: '不合格',
    required: '必填',
    requiredSr: '（必填）',
    value: '量測值',
    spec: (range) => `規格 ${range}`,
    specWithTarget: (range, target) => `規格 ${range}（目標 ${target}）`,
    inSpec: '規格內',
    outOfSpec: '超出規格',
    numpadFor: (label) => `用數字鍵盤輸入：${label}`,
    ngReason: '不合格原因 / 處置',
    note: '備註',
    notePlaceholder: '例如：皮帶磨損，已通知保養',
    addPhoto: '拍照 / 加入照片',
    photoAlt: (label, n) => `${label} 的照片 ${n}`,
    removePhoto: (label, n) => `移除 ${label} 的照片 ${n}`,
    missing: '尚未填寫',
    noteRequired: '不合格需要填寫原因',
    allDone: '全部完成',
    noNg: '沒有不合格的項目',
    issues: (n) => `還有 ${n} 項需要處理`,
  },
  measure: {
    title: '量測記錄表',
    balloon: '球號',
    char: '量測項目',
    spec: '規格',
    sample: (n) => `#${n}`,
    result: '判定',
    range: '最小 / 最大',
    classes: { CC: 'CC', SC: 'SC' },
    classHints: { CC: '關鍵特性', SC: '重要特性' },
    judgements: { ok: '合格', ng: '不合格', invalid: '無法判讀' },
    verdicts: { pass: '合格', fail: '不合格', incomplete: '未完成' },
    progress: (filled, total) => `已量 ${filled} / ${total}`,
    ngCount: (n) => `${n} 處不合格`,
    invalidCount: (n) => `${n} 處無法判讀`,
    ngSamples: (list) => `不合格樣品：${list}`,
    specTol: (nominal, upper, lower) => `${nominal} ${upper} / ${lower}`,
    specRange: (lsl, usl) => `${lsl} ~ ${usl}`,
    specMin: (v) => `≥ ${v}`,
    specMax: (v) => `≤ ${v}`,
    attribute: 'OK / NG',
    noSpec: '無規格',
    cellLabel: (char, sample) => `${char}，樣品 ${sample}`,
    entered: (char, sample, value, judgement) => `${char} 樣品 ${sample}：${value}，${judgement}`,
    hint: '輸入後按 Enter 跳到下一格（可直接接數位量具）；計數值輸入 OK 或 NG',
    empty: '沒有量測項目',
    listSep: '、',
  },
  defect: {
    regionLabel: '缺陷標註區',
    regionWithAlt: (alt) => `缺陷標註區：${alt}`,
    hint: '點一下新增標記，拖曳標記可移動（手指按住再拖）。鍵盤：在標註區按 Enter 於中央新增，選取標記後方向鍵微調（Shift 加大）、Delete 刪除',
    hintRect: '拖曳拉出範圍新增框，拖曳編號可移動（手指按住再拖）。鍵盤：在標註區按 Enter 於中央新增，選取標記後方向鍵微調（Shift 加大）、Alt + 方向鍵改大小、Delete 刪除',
    tool: '標記方式',
    toolPoint: '點',
    toolRect: '框',
    typeLabel: '缺陷類型',
    defaultType: '缺陷',
    mark: (n, type, note) => `第 ${n} 處：${type}${note ? `，${note}` : ''}`,
    added: (n, type) => `已新增第 ${n} 處：${type}`,
    removed: (n) => `已刪除第 ${n} 處`,
    remove: '刪除',
    removeN: (n) => `刪除第 ${n} 處`,
    listLabel: '標記清單',
    count: (n) => `共 ${n} 處`,
    empty: '尚未標記',
    notePlaceholder: '備註',
    noteLabel: (n) => `第 ${n} 處的備註`,
  },
  capacityLoad: {
    title: '產能負荷',
    empty: '沒有負荷資料',
    workCenter: '工作中心',
    load: '總負荷',
    capacity: '總產能',
    overload: '超載',
    peak: '最高利用率',
    overloadedPeriods: (n) => `${n} 期超載`,
    hours: (v, unit) => `${v} ${unit}`,
    periodLabel: (period, load, capacity, util, orders) => `${period}：負荷 ${load}、產能 ${capacity}、利用率 ${util}。${orders}`,
    orderPart: (order, hours) => `${order} ${hours}`,
    suggestions: '平準化建議',
    noSuggestions: '沒有超載，不需要移動',
    unresolved: (n) => `還有 ${n} 期無法消除超載（其他期間放不下，或工作不可移動 / 超過交期）`,
    move: (order, hours, from, to) => `${order}（${hours}）：${from} → ${to}`,
    apply: '套用',
    applyAll: '全部套用',
    applied: (n) => `已套用 ${n} 項移動`,
    legendCapacity: '產能',
    legendOverload: '超出產能',
    listSep: '、',
  },
  energyLoad: {
    title: '用電負載',
    empty: '沒有用電資料',
    energy: '用電量',
    kwh: (v) => `${v} 度`,
    kw: (v) => `${v} kW`,
    maxDemand: '最高需量',
    maxAt: (kw, time) => `${kw}（${time}）`,
    loadFactor: '負載率',
    cost: '電費',
    overContract: '超約',
    overSummary: (count, maxKw, excess) => `${count} 個區間，最高 ${maxKw}（超出 ${excess}）`,
    noOver: '沒有超約',
    viewLabel: '檢視方式',
    views: { timeline: '時間軸', overlay: '每日疊圖' },
    periods: { peak: '尖峰', mid: '半尖峰', off: '離峰' },
    periodLine: (kwh, cost, share) => `${kwh}（${share}）· ${cost}`,
    contractLabel: (kw) => `契約容量 ${kw}`,
    daysLabel: '選擇要強調的日期',
    readout: (time, kw, period) => `${time} · ${kw}${period ? ` · ${period}` : ''}`,
    chartLabel: (title, kwh, maxKw, over) => `${title}：用電 ${kwh}，最高需量 ${maxKw}，超約 ${over} 個區間`,
  },
  ncr: {
    title: '不合格品處置',
    part: '料號',
    lot: '批號',
    ngQty: '不良數',
    unitCost: '單位成本',
    types: { rework: '重工', scrap: '報廢', uai: '特採', rtv: '退供應商', sort: '全檢挑選' },
    roles: { production: '生產主管', qa: '品保', customer: '客戶', purchasing: '採購', plantManager: '廠長', engineering: '製程工程' },
    lines: '處置明細',
    lineTitle: (n, type) => `第 ${n} 項：${type}`,
    type: '處置',
    qty: '數量',
    costPerUnit: '每件處理成本',
    supplier: '供應商',
    note: '備註',
    reason: '特採理由',
    empty: '還沒有處置，從下方選擇處置方式',
    add: '新增處置',
    allocated: (done, total) => `已分配 ${done} / ${total}`,
    remaining: (n) => `還差 ${n} 件未分配`,
    over: (n) => `超過不良數 ${n} 件`,
    balanced: '數量相符',
    fillRemaining: (n) => `剩下的 ${n} 件都給這項`,
    remove: (n) => `刪除第 ${n} 項處置`,
    lineCost: (v) => `損失 ${v}`,
    lineRecoverable: (v) => `可求償 ${v}`,
    typeQty: (type, qty) => `${type} ${qty} 件`,
    costTitle: '損失金額',
    totalLoss: '總損失',
    recoverable: '可向供應商求償',
    approvers: '需要簽核',
    noApprovers: '選了處置方式後列出需要的簽核',
    overThreshold: (v) => `損失達 ${v}`,
    badQty: '數量要是正整數',
    needNote: '特採要填理由',
    needSupplier: '要指定供應商',
    issueEmpty: '至少要有一項處置',
    lineIssue: (n, msg) => `第 ${n} 項：${msg}`,
    submit: '送出簽核',
    submitted: '已送出簽核',
    added: (type) => `已新增處置：${type}`,
    removed: (type) => `已刪除處置：${type}`,
    listSep: '、',
  },
  eightD: {
    title: '8D 報告',
    number: '8D 編號',
    subject: '問題主旨',
    steps: { d0: 'D0 準備', d1: 'D1 成立團隊', d2: 'D2 問題描述', d3: 'D3 暫時對策', d4: 'D4 根本原因', d5: 'D5 永久對策', d6: 'D6 執行與確認', d7: 'D7 預防再發', d8: 'D8 結案' },
    hints: {
      d0: '評估是否需要 8D，記錄緊急應變措施',
      d1: '跨部門小組，至少 2 人並指定組長',
      d2: '用 5W2H 描述問題，量化影響範圍',
      d3: '找到根本原因之前，先隔離與圍堵不良品',
      d4: '發生原因與流出原因各問 5 次為什麼，並驗證',
      d5: '針對根本原因的永久對策',
      d6: '執行永久對策並確認效果',
      d7: '修訂文件、教育訓練並水平展開',
      d8: '總結成果並肯定團隊',
    },
    fiveW2H: { what: 'What 什麼問題', where: 'Where 在哪裡發現', when: 'When 何時發生', who: 'Who 誰發現', why: 'Why 為何是問題', how: 'How 如何發現', howMany: 'How many 數量與影響' },
    prevention: { fmea: '更新 FMEA', controlPlan: '更新管制計畫', sop: '修訂作業標準書', training: '教育訓練', horizontal: '水平展開到類似產品 / 製程' },
    missing: {
      text: '請填寫說明',
      members: '至少要有 2 位成員',
      leader: '請指定組長',
      what: '請填寫 What',
      howMany: '請填寫數量與影響',
      actions: '至少要有 1 項對策',
      actionsDone: '對策尚未全部完成',
      occurrenceRoot: '請填寫發生的根本原因',
      escapeRoot: '請填寫流出的根本原因',
      verified: '根本原因尚未驗證',
      prevention: '至少勾選 1 項預防再發措施',
    },
    states: { done: '已完成', inProgress: '進行中', empty: '未開始' },
    overdue: '逾期',
    progress: (done, total) => `${done}/${total} 步完成`,
    closed: '已結案',
    owner: '負責人',
    due: '期限',
    text: '說明',
    member: '成員姓名',
    role: '職務 / 部門',
    leader: '組長',
    addMember: '新增成員',
    removeMember: (name) => `移除成員「${name}」`,
    action: '對策內容',
    addAction: '新增對策',
    removeAction: (text) => `刪除對策「${text}」`,
    actionDone: '完成',
    occurrence: '發生原因（為什麼會產生不良）',
    escape: '流出原因（為什麼沒被攔下）',
    why: (n) => `為什麼 ${n}`,
    rootCause: '根本原因',
    verified: '已驗證根本原因（重現或對策後不再發生）',
    complete: '標記完成',
    reopen: '取消完成',
    prev: '上一步',
    next: '下一步',
    completedOn: (date) => `完成於 ${date}`,
    cannotComplete: '還不能標記完成',
    exportText: '匯出文字',
    print: '列印',
    stepsNav: '8D 步驟',
    untitled: '（未命名）',
    done: '完成',
    stepCompleted: (step) => `${step} 已完成`,
    stepReopened: (step) => `${step} 已取消完成`,
    labeled: (label, value) => `${label}：${value}`,
  },
  toolLife: {
    title: '刀具壽命',
    empty: '沒有刀具資料',
    noMatch: '沒有需要注意的刀具',
    unit: '次',
    status: { ok: '正常', warn: '警戒', expired: '超過壽命' },
    count: (status, n) => `${status} ${n}`,
    filter: '篩選',
    filters: { all: '全部', attention: '需要注意' },
    sort: '排序',
    sorts: { remaining: '剩餘壽命', station: '工站', name: '名稱' },
    locked: '已鎖定',
    usage: (name) => `${name} 的用量`,
    used: (used, life, unit, pct) => `${used} / ${life} ${unit}（${pct}）`,
    remaining: (n, unit, hours) => (hours === null ? `剩 ${n} ${unit}` : `剩 ${n} ${unit}，約 ${hours} 小時`),
    over: (n, unit) => `超過壽命 ${n} ${unit}`,
    replace: '換刀',
    reason: '換刀原因',
    reasons: ['到壽命', '崩刃', '磨耗', '尺寸異常', '換線'],
    note: '備註',
    cancel: '取消',
    confirmReplace: '確認換刀',
    replaced: (name) => `${name} 已換刀，用量歸零`,
    history: (n) => `換刀紀錄（${n}）`,
    stats: (avg, unit, ratio, early, changes) => `平均實際壽命 ${avg} ${unit}（壽命的 ${ratio}），${changes} 次中有 ${early} 次提早換刀`,
    changedAt: (used, pct) => `換下時 ${used}（${pct}）`,
    listSep: '，',
  },
  calibration: {
    title: '量具校驗',
    empty: '沒有量具資料',
    noMatch: '沒有符合條件的量具',
    filter: '依狀態篩選',
    all: '全部',
    search: '搜尋',
    searchPlaceholder: '編號、名稱、單位',
    status: { overdue: '逾期', due: '即將到期', ok: '正常', never: '未校驗', retired: '停用' },
    cols: { id: '編號', name: '名稱', owner: '保管單位', last: '上次校驗', due: '下次到期', status: '狀態' },
    overdueDays: (n) => `逾期 ${n} 天`,
    daysLeft: (n) => (n === 0 ? '今天到期' : `剩 ${n} 天`),
    outOfTolerance: '曾超差',
    results: '校驗紀錄',
    interval: (days) => `校驗週期 ${days} 天`,
    noResults: '還沒有校驗紀錄',
    asFound: '校驗前',
    asLeft: '調整後',
    verdict: { pass: '合格', fail: '超差' },
    impactTitle: '超差影響評估',
    impactSummary: (date, since, lots) =>
      `${date} 校驗前超差：${since ? `自上次合格（${since}）之後` : '在此之前'}用這支量具量過 ${lots} 批，需要重新評估`,
    record: '登錄校驗結果',
    date: '校驗日',
    badDate: '日期格式 YYYY-MM-DD',
    certNo: '證書編號',
    failWarn: '校驗前超差會列出上次合格以來量過的批號，請通知品保評估',
    save: '登錄',
    recorded: (id, verdict) => `已登錄 ${id} 的校驗結果：${verdict}`,
    listSep: '，',
  },
  heijunka: {
    title: '平準化箱',
    empty: '沒有需求',
    total: '總張數',
    perSlot: '每時段平均',
    deviation: '與理想比例最大偏差',
    autoLevel: '自動平準化',
    sequence: '生產順序',
    product: '產品',
    demand: (n) => `需求 ${n}`,
    card: (product, slot, n) => `${product}，${slot} 時段第 ${n} 張`,
    slotTotal: '時段合計',
    hint: '拖曳看板卡，或聚焦後按 ← → 移到相鄰時段',
    overCapacity: (slots) => `超過容量的時段：${slots}`,
    moved: (product, from, to) => `${product} 一張從 ${from} 移到 ${to}`,
    leveled: '已依需求重新平準化',
    listSep: '、',
  },
  mrp: {
    title: '物料需求計畫',
    empty: '沒有期間資料',
    caption: (part) => `${part} 的物料需求計畫`,
    onHand: '期初在庫',
    safetyStock: '安全庫存',
    leadTime: '前置時間',
    periods: (n) => `${n} 期`,
    lotRule: '批量規則',
    ruleLfl: '逐批（缺多少開多少）',
    ruleFixed: (qty) => `固定批量 ${qty}`,
    ruleMin: (min, multiple) => (multiple ? `最小批量 ${min}，以 ${multiple} 為倍數` : `最小批量 ${min}`),
    rulePoq: (periods) => `期間訂購量（一次開 ${periods} 期）`,
    period: '期間',
    rows: { gross: '毛需求', scheduled: '預計到貨', projected: '預計在庫', net: '淨需求', plannedReceipt: '計畫收料', plannedRelease: '計畫下單' },
    cellLabel: (row, period) => `${period} ${row}`,
    pastDue: (qty, periods) => `照前置時間已經來不及下單：${periods} 的需求共 ${qty}，需要催料或趕工`,
    actions: '下單建議',
    noActions: '在庫與預計到貨足夠，不需要下單',
    action: (release, qty, receipt) => `${release} 下單 ${qty}（${receipt} 收料）`,
    actionPastDue: (qty, receipt, late) => `${receipt} 收料的 ${qty} 應該在第一期之前 ${late} 期下單——已逾期`,
    listSep: '、',
  },
  smed: {
    title: '換線時間分析',
    empty: '沒有換線作業',
    unit: '分',
    downtime: '停機時間',
    reduction: (pct) => `縮短 ${pct}`,
    increase: (pct) => `增加 ${pct}`,
    totalWork: '總作業時間',
    internalShare: '內部作業比例',
    downtimeLabel: (d) => `停機 ${d}`,
    chartLabel: (title, downtime) => `${title}：停機 ${downtime}`,
    axis: (unit) => `時間（${unit}，0 = 停機開始）`,
    crew: (n) => `人員 ${n}`,
    internal: '內部作業（要停機）',
    external: '外部作業（不停機）',
    fixed: '無法轉成外部',
    hint: '點選或按 Enter 在內部 / 外部之間切換',
    duration: (v, unit) => `${v} ${unit}`,
    itemLabel: (name, type, duration, crew, action) => `${name}，${type}，${duration}，${crew}${action ? `。${action}` : ''}`,
    toExternal: '按 Enter 轉成外部作業',
    toInternal: '按 Enter 改回內部作業',
    toggled: (name, type, downtime) => `${name} 改為${type}，停機時間 ${downtime}`,
  },
  controlPlan: {
    title: '控制計畫',
    empty: '還沒有管制項目，從下方新增工序',
    phases: { prototype: '原型', prelaunch: '試產', production: '量產' },
    issueCount: (n) => `${n} 個欄位待補`,
    noIssues: '必填欄位都已填寫',
    cols: { process: '工序', characteristic: '特性', kind: '類別', special: '特殊特性', spec: '規格 / 公差', method: '量測方法 / 量具', sampleSize: '樣本數', frequency: '頻率', control: '管制方法', reaction: '反應計畫' },
    actions: '操作',
    kinds: { product: '產品', process: '製程' },
    cellLabel: (col, characteristic) => (characteristic ? `${characteristic} 的${col}` : col),
    addCharacteristic: '新增特性',
    addProcess: '新增工序',
    newProcess: (n) => `${n * 10} 新工序`,
    fromFmea: '由 FMEA 帶入',
    moveUp: (name) => `把「${name || '這一列'}」往上移`,
    moveDown: (name) => `把「${name || '這一列'}」往下移`,
    remove: (name) => `刪除「${name || '這一列'}」`,
    issue: (process, characteristic, msg) => `${process} / ${characteristic}：${msg}`,
    codes: { noCharacteristic: '沒有填特性', noMethod: '沒有量測方法', noFrequency: '沒有頻率', noReaction: '特殊特性要有反應計畫', noSpec: '產品特性要有規格' },
    moreIssues: (n) => `還有 ${n} 項…`,
    coverageTitle: 'FMEA 高風險項目涵蓋',
    coverage: (covered, total) => `${covered} / ${total} 已有管制`,
    importFmea: '帶入管制列',
    allCovered: '高風險的失效模式都已有對應的管制列',
    added: (process) => `已在 ${process} 新增一列`,
    removed: (name) => `已刪除 ${name}`,
    imported: (mode) => `已由 FMEA 帶入：${mode}`,
  },
  supplierScore: {
    title: '供應商評鑑',
    empty: '沒有供應商資料',
    period: (p) => `評鑑期間：${p}`,
    gradeCount: (grade, n) => `${grade} 級 ${n}`,
    weights: '權重',
    keys: { quality: '品質', delivery: '交期', cost: '成本', service: '服務' },
    weightSum: (n) => (n === 100 ? '合計 100%' : `合計 ${n}%（依比例換算）`),
    cols: { rank: '排名', supplier: '供應商', total: '總分', delta: '與上期比', trend: '趨勢', status: '狀態', period: '期間' },
    deltaLabel: (v) => `與上期相比 ${v} 分`,
    trend: (list) => `各期總分：${list}`,
    needsImprovement: '需要改善',
    detailTitle: (name) => `${name} 各期明細`,
    raw: { quality: '品質（PPM / 批退率）', delivery: '準交率' },
    ppm: (v) => `${v} PPM`,
    reject: (v) => `批退 ${v}`,
    legend: (a, b, c) => `分級：A ≥ ${a}、B ≥ ${b}、C ≥ ${c}、其餘 D。最近兩期都在 C 級以下時標示「需要改善」。`,
    listSep: '、',
  },
  ecnCutIn: {
    title: '工程變更切換',
    to: '改為',
    oldStock: (part) => `舊料 ${part} 處置`,
    cols: { location: '庫位 / 製程', kind: '類型', qty: '數量', action: '處置', period: '期間' },
    kinds: { stock: '在庫', wip: '在製', transit: '在途' },
    actions: { useUp: '用完', scrap: '報廢', rework: '重工', return: '退回' },
    actionFor: (location) => `${location} 的處置`,
    mandatory: '強制切換期',
    noMandatory: '沒有（用完再切）',
    cutIn: '切換點',
    noCutIn: '期間內舊料都夠用',
    forced: '（強制）',
    useUp: '用完的舊料',
    carryOver: '期間後繼續使用',
    leftover: '用不完轉報廢',
    costs: { scrap: '報廢損失', rework: '重工成本', return: '退回損失', total: '總損失' },
    leftoverWarn: (qty, period) => `${period} 強制切換時還有 ${qty} 舊料用不完，會轉成報廢；可以考慮提前減少舊料進貨或改為重工。`,
    timeline: '各期新舊料使用',
    cutInMarker: '切換',
    rows: { demand: '需求', oldUsed: '用舊料', newUsed: '用新料', oldLeft: '舊料剩餘' },
    changed: (location, action) => `${location} 改為${action}`,
  },
  serialRange: {
    title: '序號區間',
    empty: '還沒有配發序號區間',
    allocated: '已配發',
    used: '已使用',
    gaps: '跳號',
    issueCount: (n) => `${n} 個問題`,
    noIssues: '沒有重疊或重複',
    overlap: (a, b, range) => `${a} 與 ${b} 重疊：${range}`,
    invalid: (prefix, start, end) => `區間 ${prefix} 的起號 ${start} 大於訖號 ${end}`,
    duplicates: (n, list) => `${n} 個序號重複使用：${list}`,
    outOfRange: (n, list) => `${n} 個序號不在任何配發區間內：${list}`,
    unparsable: (n, list) => `${n} 個序號無法解析（結尾不是數字）：${list}`,
    range: (from, to) => `${from} – ${to}`,
    stat: (used, allocated, gaps, remaining) => `已用 ${used} / ${allocated}，跳號 ${gaps}，剩 ${remaining}`,
    gapList: (list) => `跳號：${list}`,
    prefix: '前綴',
    size: '數量',
    workOrder: '工單',
    preview: (range) => `將配發 ${range}`,
    allocate: '配發下一段',
    allocated2: (range) => `已配發 ${range}`,
    more: '…',
    listSep: '、',
  },
}

/** 組件庫語系 + 範例文字 */
export function useExampleLocale() {
  const lib = useLocale()
  return computed(() => ({ ...lib.value, ...exampleZhTW }))
}
