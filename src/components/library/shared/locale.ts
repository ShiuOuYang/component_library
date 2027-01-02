/**
 * 組件庫內建文字（語系檔）
 *
 * 元件裡所有使用者看得到、或螢幕閱讀器會念出來的文字都從這裡來：
 * 按鈕文字、預設 placeholder、aria-label、title 提示、即時播報（aria-live）、錯誤訊息…
 * 透過 <ChptConfigProvider :locale="enUS"> 切換；也可以只覆寫部分欄位：
 *
 * ```vue
 * <ChptConfigProvider :locale="{ modal: { close: '關閉視窗' } }">
 * ```
 *
 * 規則
 *   - 元件的 prop 有傳值時一律以 prop 為準，沒傳才用這裡的文字（原本的預設值都搬到這裡）
 *   - 新增文字時 zhTW 與 enUS（在 locales/enUS.ts）都要補（型別會擋），並且不要在元件裡寫死中文 ——
 *     `npm run check:i18n` 會掃出來
 *   - 帶參數的文字寫成函式，語序交給各語系自己決定（中文「共 3 筆」、英文「3 items」）
 *   - 日期、數字格式一律用 Intl 搭配 `code`，不要自己拼「年 / 月」
 */

/** BCP 47 語系代碼 + 元件內建文字 */
export interface ChptLocale {
  /** BCP 47 語系代碼，給 Intl / lang 屬性用 */
  code: string

  // ===== 通用（早期就有的平面欄位，保留原名以相容既有的覆寫寫法） =====
  empty: string
  loading: string
  searchPlaceholder: string
  noData: string
  selectedCount: (n: number) => string
  clear: string
  selectPage: string
  select: string
  expandRow: string
  collapseRow: string
  pagination: {
    nav: string
    /** 同一個頁面上下各一個分頁時的名稱（landmark 名稱要唯一） */
    navTop: string
    navBottom: string
    prev: string
    next: string
    first: string
    last: string
    page: (n: number) => string
    current: string
    perPageBefore: string
    perPageAfter: string
    perPageLabel: string
    pageSizeOption: (n: number) => string
    total: (n: number) => string
    range: (start: number, end: number, total: number) => string
  }

  /** 各元件共用的短字 */
  common: {
    close: string
    confirm: string
    cancel: string
    search: string
    searchEllipsis: string
    pleaseSelect: string
    /** 清單類元件沒有資料時 */
    noData: string
    /** 帶刪節號的「載入中…」 */
    loadingEllipsis: string
    selectAll: string
    all: string
    prev: string
    next: string
    /** 數量 + 單位：「3 筆」/「3 items」 */
    count: (n: number) => string
    noMatch: string
    pleaseSelectEllipsis: string
  }

  validation: {
    /** 沒有 label 時，必填訊息裡的欄位名稱 */
    field: string
    required: (label: string) => string
    failed: string
    email: string
    url: string
    number: string
    integer: string
    minItems: (n: number) => string
    minLength: (n: number) => string
    minValue: (n: number) => string
    maxItems: (n: number) => string
    maxLength: (n: number) => string
    maxValue: (n: number) => string
    pattern: string
  }

  confirm: {
    ok: string
    /** requireText：「請輸入 X 以確認」—— X 會用粗體另外顯示，所以拆成前後兩段 */
    requireBefore: string
    requireAfter: string
  }

  alert: { close: string }
  anchor: { label: string }
  selectBox: {
    listLabel: string
    clear: string
    removeTag: (label: string) => string
    more: (n: number) => string
    empty: string
    noMatch: string
    selected: (label: string) => string
    deselected: (label: string) => string
    selectedMany: (n: number) => string
    deselectedMany: (n: number) => string
    cleared: string
    results: (n: number) => string
    maxReached: (n: number) => string
    listSep: string
  }
  stepForm: {
    navLabel: string
    prev: string
    next: string
    submit: string
    stepOf: (i: number, n: number, title: string) => string
    status: Record<'pending' | 'current' | 'done' | 'error', string>
    hasErrors: (n: number) => string
  }
  contextMenu: {
    label: string
  }
  autocomplete: {
    empty: string
    count: (n: number) => string
    label: string
  }
  tabs: {
    close: (label: string) => string
    add: string
  }
  avatar: { fallback: string }
  checkbox: {
    checkAll: string
    maxReached: (n: number) => string
  }
  backTop: { label: string }
  calendar: {
    today: string
    prevYear: string
    prevMonth: string
    nextMonth: string
    nextYear: string
    weekdaysShort: string[]
    weekdaysLong: string[]
    monthTitle: (year: number, month: number) => string
    fullDate: (year: number, month: number, day: number, weekday: string) => string
  }
  carousel: { prev: string; next: string; pause: string; play: string; slide: (n: number) => string }
  cascader: {
    hasChildren: string
    level: (n: number) => string
    choose: (label: string) => string
    chooseItem: string
  }
  codeBlock: { tipTitle: string; label: string; labelWithLang: (lang: string) => string; colon: string }
  colorPicker: {
    custom: string
    hex: string
    presets: string
    clearColor: string
    invalidHex: string
    choose: (label: string) => string
    chooseColor: string
    unset: string
  }
  copy: { copy: string; copied: string; copySubject: (subject: string) => string; copiedSubject: (subject: string) => string; failed: string }
  fullscreen: { enter: string; exit: string }
  soundToggle: { label: string; on: string; off: string; volume: string }
  /** 七段顯示器（ChptSevenSegment）的無障礙名稱 */
  sevenSegment: { noValue: string; overflow: string }
  /** 判定大字（ChptVerdict）：ok / ng / warn / pending / idle 是畫面上的大字，*Name 是報讀用的名稱 */
  verdict: {
    ok: string
    ng: string
    warn: string
    pending: string
    idle: string
    okName: string
    ngName: string
    warnName: string
    acknowledge: string
  }
  countdown: {
    finished: string
    days: (n: number) => string
    hours: (n: number) => string
    minutes: (n: number) => string
    seconds: (n: number) => string
    remaining: (parts: string) => string
    titled: (title: string, spoken: string) => string
  }
  taktTimer: {
    region: string
    takt: string
    start: string
    complete: string
    completeAria: (n: number) => string
    pause: string
    resume: string
    reset: string
    done: string
    pace: string
    ahead: (n: number) => string
    behind: (n: number) => string
    onPace: string
    last: string
    average: string
    over: string
    paused: string
    overAnnounce: (n: number) => string
    completed: (n: number, time: string) => string
    targetReached: (n: number) => string
  }
  shiftClock: {
    region: string
    productionDate: string
    elapsed: string
    remaining: string
    next: string
    offShift: string
    startsIn: (name: string, time: string, wait: string) => string
    progress: (percent: number, remaining: string) => string
    changed: (name: string) => string
    ended: string
    weekdays: string[]
    date: (month: number, day: number, weekday: string) => string
  }
  stopwatch: {
    region: string
    start: string
    lap: string
    pause: string
    resume: string
    reset: string
    copy: string
    copied: string
    laps: string
    no: string
    duration: string
    total: string
    remove: (n: number) => string
    actions: string
    current: (n: number, time: string) => string
    empty: string
    count: string
    mean: string
    stdDev: string
    min: string
    max: string
    target: string
    overTarget: (n: number) => string
    lapRecorded: (n: number, time: string) => string
    complete: (n: number) => string
  }
  darkMode: {
    toLight: string
    toDark: string
    followSystem: string
  }
  dataTooltip: { clickToClose: string }
  datePicker: { placeholder: string; presets: { today: string; yesterday: string; thisWeek: string; lastWeek: string; last7Days: string; last30Days: string; thisMonth: string; lastMonth: string; thisQuarter: string; thisYear: string }; currentShift: (name: string) => string; previousShift: (name: string) => string; dayShift: string; nightShift: string
    /** 日期選單裡各按鈕的無障礙名稱（vue-datepicker 預設是英文） */
    aria: {
      menu: string
      calendarDays: string
      prevMonth: string
      nextMonth: string
      prevYear: string
      nextYear: string
      openMonths: string
      openYears: string
      clear: string
      calendarIcon: string
      openTimePicker: string
      closeTimePicker: string
      increment: (unit: 'hours' | 'minutes' | 'seconds') => string
      decrement: (unit: 'hours' | 'minutes' | 'seconds') => string
      openTimeOverlay: (unit: 'hours' | 'minutes' | 'seconds') => string
      amPm: string
    }
  }
  drawer: { label: string }
  ellipsis: { expand: string; collapse: string }
  filter: {
    clearAll: string
    noOptions: string
    clear: string
    selected: (n: number) => string
    label: string
  }
  filterBar: {
    countLabel: string
    /** 「共 {n} 筆{label}」：數字會加粗另外顯示，所以拆成前後兩段 */
    totalBefore: string
    totalAfter: string
  }
  logout: {
    label: string
    loading: string
    title: string
    confirmMessage: string
  }
  imageViewer: {
    label: string
    labelWithAlt: (alt: string) => string
    closeHint: string
    thumbnails: string
    zoomOut: string
    zoomIn: string
    reset: string
    rotate: string
    item: (n: number, alt: string) => string
  }
  input: {
    showPassword: string
    hidePassword: string
    /** 給報讀器的字數說明 */
    count: (n: number, max?: number) => string
  }
  inputNumber: { decrease: string; increase: string }
  unitInput: {
    /** 單位選單的名稱；label 是欄位標籤（可能是空字串） */
    unit: (label: string) => string
    /** 換算成基準單位的說明 */
    base: (text: string) => string
  }
  breadcrumbNav: { label: string }
  fishbone: {
    label: string
    categories: { man: string; machine: string; material: string; method: string; environment: string; measurement: string }
    summary: (categories: number, causes: number, primary: number, verified: number) => string
    selected: (text: string) => string
    problemLabel: string
    problemPlaceholder: string
    headAria: (problem: string) => string
    addCause: string
    addCauseTo: (category: string) => string
    addSub: string
    edit: string
    editCategory: string
    editInput: string
    primary: string
    verified: string
    ruledOut: string
    remove: string
    untitled: string
    categoryAria: (label: string, n: number) => string
    causeAria: (text: string, flags: string[], note: string) => string
    added: (text: string) => string
    removed: (text: string) => string
    toggled: (flag: string, on: boolean) => string
    hint: string
    hintEditable: string
  }
  orgChart: {
    label: string
    empty: string
    searchPlaceholder: string
    matchCount: (i: number, n: number) => string
    noMatch: string
    prevMatch: string
    nextMatch: string
    zoomIn: string
    zoomOut: string
    fit: string
    expandAll: string
    collapseAll: string
    exportPng: string
    expand: (n: number) => string
    collapse: string
    expanded: (label: string, n: number) => string
    collapsed: (label: string) => string
    found: (label: string, i: number, n: number) => string
    nodeAria: (label: string, title: string, children: number) => string
    hint: string
  }
  /** 公告跑馬燈 */
  marquee: { label: string; pause: string }
  splitButton: { more: string }
  checkCard: { limit: (max: number, count: number) => string }
  maskedInput: {
    format: (template: string) => string
    rejected: (kind: string) => string
    complete: string
    kinds: { digit: string; letter: string; alnum: string; hex: string; any: string }
  }
  comments: {
    title: (n: number) => string
    filter: string
    all: string
    unresolved: (n: number) => string
    empty: string
    listLabel: string
    repliesLabel: (name: string) => string
    resolvedSummary: (author: string, by: string, count: number) => string
    show: string
    hide: string
    resolvedBy: (name: string) => string
    reply: string
    replyPlaceholder: (name: string) => string
    placeholder: string
    send: string
    cancel: string
    save: string
    edit: string
    delete: string
    resolve: string
    reopen: string
    you: string
    edited: string
    deleted: string
    attachments: string
    confirmDelete: string
    confirmDeleteWithReplies: string
    byAt: (name: string, time: string) => string
    justNow: string
    minutesAgo: (n: number) => string
    hoursAgo: (n: number) => string
    daysAgo: (n: number) => string
    posted: string
    replied: string
    saved: string
    removed: string
    markedResolved: string
    reopened: string
  }
  mention: {
    suggestions: string
    loading: string
    noMatch: (query: string) => string
    count: (n: number) => string
    inserted: (label: string) => string
    hint: (triggers: string) => string
  }
  sortable: {
    label: string
    empty: string
    handleLabel: (label: string, index: number, total: number) => string
    hint: string
    hintTree: string
    expand: (label: string) => string
    collapse: (label: string) => string
    locked: string
    position: (index: number, total: number, parent: string) => string
    grabbed: (label: string, position: string) => string
    moved: (position: string) => string
    dropped: (label: string, position: string) => string
    cancelled: string
    cannotMove: (label: string) => string
  }
  imageCropper: {
    aspect: string
    size: (width: number, height: number) => string
    empty: string
    loading: string
    error: string
    cropArea: string
    areaText: (x: number, y: number, width: number, height: number) => string
    hint: string
    preview: string
    rotateLeft: string
    rotateRight: string
    flipX: string
    flipY: string
    zoomIn: string
    zoomOut: string
    reset: string
  }
  scheduler: {
    today: string
    prev: string
    next: string
    viewLabel: string
    views: { week: string; day: string }
    weekdayShort: [string, string, string, string, string, string, string]
    dayHeader: (monthDay: string, weekday: string) => string
    dayTitle: (date: string, weekday: string) => string
    weekTitle: (from: string, to: string) => string
    openDay: (day: string) => string
    eventLabel: (title: string, time: string) => string
    resize: string
    newEvent: string
    conflict: string
    locked: string
    separator: string
    hint: string
    readonlyHint: string
  }
  cron: {
    mode: string
    modes: { minutes: string; hourly: string; daily: string; weekly: string; monthly: string; custom: string }
    every: string
    everyMinutes: string
    minutesUnit: string
    everyHourAt: string
    minuteUnit: string
    minute: string
    hour: string
    time: string
    weekdaysLabel: string
    daysLabel: string
    dayN: (n: number) => string
    weekdayShort: [string, string, string, string, string, string, string]
    monthNames: [string, string, string, string, string, string, string, string, string, string, string, string]
    expression: string
    fieldsHint: string
    fieldNames: { minute: string; hour: string; dom: string; month: string; dow: string }
    errors: { count: (n: number) => string; field: (field: string, token: string) => string }
    nextRuns: string
    never: string
    dateTime: (date: string, weekday: string, time: string) => string
    text: {
      everyMinute: string
      everyNMinutes: (n: number) => string
      everyNMinutesInHours: (n: number, hours: string) => string
      atMinuteEveryHour: (m: number) => string
      at: (times: string[]) => string
      minutesOfHours: (minutes: string, hours: string) => string
      everyDay: string
      weekdays: (names: string[]) => string
      monthDays: (days: string[]) => string
      months: (names: string[]) => string
      dayOrWeek: (dom: string, dow: string) => string
      join: (parts: string[]) => string
    }
  }
  jsonViewer: {
    title: string
    search: string
    found: (index: number, total: number) => string
    prev: string
    next: string
    expandAll: string
    collapseAll: string
    copyAll: string
    added: (n: number) => string
    removed: (n: number) => string
    changed: (n: number) => string
    more: (n: number) => string
    items: (n: number, isArray: boolean) => string
    showFull: string
    changes: { added: string; removed: string; changed: string }
    copyValue: string
    copyPath: string
    hint: string
    copied: { value: string; path: string; all: string }
    copyFailed: string
  }
  queryBuilder: {
    title: string
    combinator: string
    and: string
    or: string
    not: string
    groupHint: (isAnd: boolean) => string
    removeGroup: string
    removeRule: string
    field: string
    operator: string
    value: string
    choose: string
    valuePlaceholder: string
    from: string
    to: string
    yes: string
    no: string
    addRule: string
    addGroup: string
    summary: string
    noCondition: string
    between: (lo: string, hi: string) => string
    list: (items: string[]) => string
    ops: {
      eq: string
      neq: string
      contains: string
      notContains: string
      startsWith: string
      endsWith: string
      gt: string
      gte: string
      lt: string
      lte: string
      between: string
      in: string
      notIn: string
      empty: string
      notEmpty: string
    }
    errors: { field: string; value: string; range: string; emptyGroup: string }
    added: string
    removed: string
    moved: string
  }
  pivot: {
    label: string
    configure: string
    expandAll: string
    collapseAll: string
    heatmap: string
    exportCsv: string
    summary: (records: number, rows: number, cols: number) => string
    zone: Record<'available' | 'rows' | 'cols' | 'values', string>
    zoneShort: Record<'rows' | 'cols' | 'values', string>
    dropHere: string
    addTo: (field: string, zone: string) => string
    aggFor: (field: string) => string
    moveEarlier: (field: string) => string
    moveLater: (field: string) => string
    remove: (field: string) => string
    agg: Record<'sum' | 'avg' | 'count' | 'min' | 'max' | 'countDistinct', string>
    valueLabel: (agg: string, field: string) => string
    total: string
    grandTotal: string
    blank: string
    noValues: string
    empty: string
  }
  timeScrubber: {
    label: string
    play: string
    pause: string
    prevEvent: string
    nextEvent: string
    speed: string
    speedOption: (x: number) => string
    playhead: string
    rangeStart: string
    rangeEnd: string
    range: (from: string, to: string) => string
    clearRange: string
    eventLabel: (time: string, label: string) => string
    hint: string
  }
  swimlane: {
    ariaLabel: (nodes: number, lanes: number) => string
    types: { start: string; step: string; decision: string; document: string; end: string }
    nodeLabel: (label: string, type: string, lane: string) => string
    owner: (name: string) => string
    duration: (minutes: number) => string
    total: string
    longest: string
    longestPath: (steps: number) => string
    showLongest: string
    onLongest: string
    steps: (n: number) => string
    exportPng: string
    hint: string
    empty: string
    next: (labels: string[]) => string
    loopBack: string
  }
  diffViewer: {
    label: string
    filterLabel: string
    status: Record<'changed' | 'added' | 'removed' | 'within' | 'same', string>
    onlyDiff: string
    expandAll: string
    collapseAll: string
    search: string
    param: string
    left: string
    right: string
    diff: string
    groupChanges: (n: number) => string
    empty: string
    noDiff: string
    noMatch: string
  }
  textDiff: {
    label: string
    left: string
    right: string
    modeLabel: string
    mode: Record<'split' | 'unified', string>
    ignoreWhitespace: string
    prev: string
    next: string
    position: (index: number, total: number) => string
    stats: (added: number, removed: number, changed: number) => string
    expand: (lines: number) => string
    same: string
    /** 只給螢幕閱讀器的行狀態前綴（含分隔符號） */
    status: Record<'added' | 'removed' | 'changed', string>
    lineNo: string
  }
  imageCompare: {
    label: string
    before: string
    after: string
    modeLabel: string
    mode: Record<'slider' | 'side' | 'overlay', string>
    opacity: string
    difference: string
    diffTag: (before: string, after: string) => string
    zoomIn: string
    zoomOut: string
    fit: string
    divider: string
    loadError: (name: string) => string
    hint: string
  }
  auditTrail: {
    title: string
    empty: string
    search: string
    user: string
    allUsers: string
    field: string
    allFields: string
    from: string
    to: string
    exportCsv: string
    count: (shown: number, total: number) => string
    showMore: (n: number) => string
    today: string
    yesterday: string
    actions: { create: string; update: string; delete: string }
    emptyValue: string
    yes: string
    no: string
    oldValue: string
    newValue: string
    changeLine: (field: string, from: string, to: string) => string
    revert: string
    revertLabel: (field: string, value: string) => string
    compare: string
    compareLabel: (time: string, user: string) => string
    compareHint: string
    compareTitle: string
    versionA: string
    versionB: string
    clearCompare: string
    revertToVersion: (label: string) => string
    differences: (n: number) => string
    noDifferences: string
    initial: string
    by: (user: string) => string
    csv: { time: string; user: string; action: string; target: string; field: string; from: string; to: string; note: string }
  }
  logViewer: {
    label: string
    levels: string
    level: { debug: string; info: string; warn: string; error: string; fatal: string }
    search: string
    searchPlaceholder: string
    regexError: (msg: string) => string
    follow: string
    paused: string
    copy: string
    copyOne: string
    download: string
    copied: (n: number) => string
    copyFailed: string
    empty: string
    noMatch: string
    newEntries: (n: number) => string
    showing: (shown: number, total: number) => string
    announce: (n: number, message: string) => string
  }
  signature: {
    label: string
    placeholder: string
    hint: string
    undo: string
    clear: string
    empty: string
    signed: string
    status: (label: string, state: string) => string
  }
  numpad: {
    label: string
    backspace: string
    clear: string
    confirm: string
    negate: string
    decimal: string
    range: (min: string, max: string) => string
    min: (min: string) => string
    max: (max: string) => string
    below: (min: string) => string
    above: (max: string) => string
    empty: string
  }
  inputTag: {
    placeholder: string
    hint: string
    max: (n: number) => string
    duplicate: string
    added: (items: string[]) => string
    rejected: (items: string[]) => string
    removed: (item: string) => string
    backspaceAgain: (item: string) => string
    list: (label: string, n: number) => string
    remove: (tag: string) => string
    rejectedItem: (value: string, reason: string) => string
  }
  list: { loadMore: string; failed: string; retry: string; end: (count: number) => string; loaded: (added: number, total: number) => string }
  /** 數值區間：兩格的名稱與預留文字 */
  numberRange: { start: string; end: string; startPlaceholder: string; endPlaceholder: string }
  durationInput: {
    placeholder: string
    /** 看不懂輸入時的說明；unit 是純數字的單位名稱 */
    invalid: (unit: string) => string
    unitNames: { d: string; h: string; min: string; s: string }
    /** 顯示時的單一部分，例如「1 小時」「30 分鐘」 */
    part: (n: number, unit: 'd' | 'h' | 'min' | 's') => string
    /** 輸入時額外認得的單位寫法，以空白分隔（內建的 h / m / s / d 一律認得） */
    aliases: { d: string; h: string; min: string; s: string }
    /** 輸入中的預覽；note 是超出範圍的說明 */
    preview: (text: string, note: string) => string
    min: (text: string) => string
    max: (text: string) => string
    presets: string
  }
  menu: { label: string }
  /** 非同步狀態：載入失敗、重試、更新中 */
  asyncState: { errorTitle: string; retry: string; refreshing: string; emptyTitle: string }
  /** 錯誤邊界 */
  errorBoundary: { title: string; description: string; retry: string; details: string }
  modal: {
    label: string
    drag: string
    resize: string
    minimize: string
    maximize: string
    restore: string
  }
  modalDock: { restore: string; close: string; label: (n: number) => string }
  /** 已存檢視 */
  savedViews: {
    title: string
    none: string
    modified: string
    save: string
    revert: string
    saveAs: string
    namePlaceholder: string
    ok: string
    cancel: string
    empty: string
    default: string
    builtin: string
    required: string
    duplicate: string
    rename: (name: string) => string
    remove: (name: string) => string
    setDefault: (name: string) => string
    unsetDefault: (name: string) => string
    applied: (name: string) => string
    reverted: (name: string) => string
    saved: (name: string) => string
    created: (name: string) => string
    renamed: (name: string) => string
    removed: (name: string) => string
    defaultSet: (name: string) => string
    defaultUnset: (name: string) => string
  }
  notification: { label: string; close: (title: string) => string }
  pageSwitcher: { title: string; footerHint: string; footerHintTouch: string }
  /** 未儲存變更的離開提醒 */
  unsavedChanges: { title: string; message: string; leave: string; stay: string }
  /** 表單底部操作列：按鈕、未儲存提示、捨棄確認 */
  formFooter: {
    save: string
    saving: string
    cancel: string
    discard: string
    unsaved: string
    discardTitle: string
    discardMessage: string
    discardConfirm: string
    keep: string
  }
  /** 驗證碼輸入：每一格的名稱 */
  pinInput: { cell: (index: number, total: number) => string }
  /** 列印：@page 頁尾頁碼（page / total 會換成 CSS 計數器） */
  print: { pageNumber: (page: string, total: string) => string }
  networkStatus: { offline: string; offlineHint: string; restored: string; retry: string; checking: string; stillOffline: string }
  /** 離線佇列（ChptSyncQueue） */
  offlineQueue: {
    title: string
    trigger: (pending: number, failed: number, offline: boolean) => string
    offline: string
    empty: string
    pending: string
    sending: string
    failed: string
    retryIn: (seconds: number) => string
    attempts: (n: number) => string
    flush: string
    retry: string
    retryItem: (label: string) => string
    retryAll: string
    remove: string
    removeItem: (label: string) => string
    confirmRemove: (label: string) => string
    confirmClear: (n: number) => string
    cancel: string
    clearFailed: string
    allSent: string
    failedAnnounce: (n: number) => string
    untitled: (n: number) => string
  }
  editableText: { edit: (label: string) => string; sep: string; save: string; cancel: string; required: string; empty: string }
  saveStatus: { pending: string; saving: string; saved: string; sep: string; error: string; errorWith: (message: string) => string; retry: string; offline: string }
  toolbar: { label: string; more: string }
  /** 復原 / 重做：快捷鍵說明的文字與分組 */
  history: { undo: string; redo: string; group: string }
  /** 規格量表（ChptSpecGauge） */
  specGauge: {
    ok: string
    warn: string
    low: string
    high: string
    none: string
    lsl: string
    usl: string
    target: string
    range: (lsl: string, usl: string) => string
    atLeast: (lsl: string) => string
    atMost: (usl: string) => string
  }
  /** 頁首：返回鈕、操作列名稱 */
  pageHeader: { back: string; actions: string }
  /** 防錯掃描序列（ChptScanSequence） */
  scanSequence: {
    region: string
    steps: string
    progress: (done: number, total: number) => string
    qty: (done: number, total: number) => string
    prompt: (label: string) => string
    promptAny: (remaining: number) => string
    complete: string
    restart: string
    manualLabel: string
    manualPlaceholder: string
    submit: string
    stepDone: string
    stepCurrent: string
    stepPending: string
    accepted: (label: string, done: number, total: number) => string
    unknown: (code: string) => string
    order: (code: string, expected: string) => string
    duplicate: (code: string) => string
    done: (label: string) => string
  }
  /** 刷卡登入（ChptBadgeLogin） */
  reasonPicker: {
    region: string
    categories: string
    all: string
    search: string
    searchPlaceholder: string
    recent: string
    empty: string
    noMatch: (query: string) => string
    selected: (label: string) => string
    deselected: (label: string) => string
  }
  /** 現場平板模式（ChptKioskMode） */
  kioskMode: {
    corner: string
    exitTitle: string
    exitPrompt: string
    pinLabel: string
    wrongPin: (left: number) => string
    locked: (seconds: number) => string
    cancel: string
    resumeTitle: string
    resume: string
    blocked: string
    entered: string
    exited: string
  }
  orderProgress: {
    progress: string
    status: { done: string; late: string; behind: string; onTrack: string; unknown: string }
    valueText: (good: string, target: string, percent: string) => string
    ng: string
    yield: (percent: string) => string
    remaining: string
    rate: string
    perHour: (n: string, unit: string) => string
    plan: (n: string) => string
    eta: string
    finishedAt: string
    left: (duration: string) => string
    lateBy: (duration: string) => string
    overdue: (duration: string) => string
    expectedNow: string
    completeAnnounce: (title: string, good: string) => string
  }
  /** 序號收集（ChptSerialCollector） */
  serialCollector: {
    region: string
    progress: (done: number, total: number) => string
    count: (n: number) => string
    prompt: string
    added: (n: number) => string
    full: string
    completeAnnounce: (n: number) => string
    manualLabel: string
    manualPlaceholder: string
    add: string
    listLabel: (n: number) => string
    remove: (code: string) => string
    removed: (code: string) => string
    copy: string
    copied: string
    export: string
    clear: string
    clearConfirm: string
    cleared: string
    empty: string
    no: string
    serial: string
    reasons: Record<'empty' | 'pattern' | 'duplicate' | 'invalid' | 'exists' | 'full', (code: string) => string>
  }
  /** 呼叫支援（ChptHelpRequest） */
  helpRequest: {
    region: string
    confirm: string
    waiting: string
    acknowledged: string
    responder: (name: string) => string
    elapsed: (time: string) => string
    escalated: (level: number) => string
    cancel: string
    resolve: string
    called: (label: string) => string
    ackAnnounce: (label: string, name: string) => string
    escalateAnnounce: (label: string, minutes: number) => string
    cancelled: (label: string) => string
    resolved: (label: string) => string
  }
  /** 秤重站（ChptWeighStation） */
  weighStation: {
    region: string
    net: string
    stable: string
    unstable: string
    noReading: string
    verdict: { ok: string; warn: string; low: string; high: string }
    spec: (text: string) => string
    tareValue: (value: string, unit: string) => string
    capture: string
    tare: string
    clearTare: string
    zero: string
    count: (n: number) => string
    total: (value: string, unit: string) => string
    remove: (value: string, unit: string) => string
    rejected: (verdict: string, value: string, unit: string) => string
    captured: (n: number, value: string, unit: string) => string
    tared: (value: string, unit: string) => string
    noReadingHint: string
    placeLoad: string
    waitStable: string
    removeLoad: string
    outOfSpec: (verdict: string) => string
    ready: string
  }
  /** 盤點（ChptStockCount） */
  stockCount: {
    region: string
    progressLabel: string
    progress: (done: number, total: number) => string
    filterLabel: string
    filters: Record<'all' | 'pending' | 'exceptions' | 'counted', (n: number) => string>
    searchPlaceholder: string
    export: string
    listLabel: (n: number) => string
    system: string
    countedLabel: (code: string) => string
    status: Record<'pending' | 'match' | 'within' | 'over' | 'short', string>
    noMatch: string
    empty: string
    notFound: (code: string) => string
    located: (name: string, location: string) => string
    incremented: (name: string, qty: string) => string
    completeAnnounce: (total: number, exceptions: number) => string
    cols: Record<'location' | 'code' | 'name' | 'unit' | 'system' | 'counted' | 'diff' | 'status', string>
  }
  /** 拆批數量（ChptLotSplit） */
  lotSplit: {
    region: string
    parent: (lot: string) => string
    total: (qty: string, unit: string) => string
    packSize: string
    modeLabel: string
    modes: Record<'remainder-last' | 'remainder-first' | 'even', string>
    byPack: string
    count: string
    byCount: string
    allocated: string
    notSplit: string
    balanced: string
    short: (qty: string, unit: string) => string
    over: (qty: string, unit: string) => string
    keep: (qty: string, unit: string) => string
    listLabel: (n: number) => string
    qtyLabel: (lot: string) => string
    remove: (lot: string) => string
    invalidQty: string
    overMax: (qty: string, unit: string) => string
    empty: string
    add: string
    fillLast: string
    trimLast: string
    clear: string
    splitDone: (n: number) => string
    cannotSplit: (max: number) => string
    cannotFill: string
    added: (lot: string) => string
    removed: (lot: string) => string
    cleared: string
  }
  /** 點數秤（ChptCountingScale） */
  countingScale: {
    region: string
    stable: string
    unstable: string
    noReading: string
    count: string
    net: string
    unitWeight: string
    tare: string
    target: (n: number, unit: string) => string
    reached: string
    short: (n: number, unit: string) => string
    over: (n: number, unit: string) => string
    sampleHint: (n: number, unit: string) => string
    sampleSize: string
    sample: (n: number) => string
    resample: (n: number) => string
    tareAction: string
    clear: string
    confirm: string
    cannotSample: string
    sampled: (weight: string, unit: string) => string
    tared: string
    confirmed: (n: number, unit: string) => string
    reachedAnnounce: (n: number, unit: string) => string
    lightSample: string
    offInteger: string
  }
  /** 暴露時間管理（ChptFloorLife） */
  floorLife: {
    region: string
    openCount: (n: number) => string
    warningCount: (n: number) => string
    expiredCount: (n: number) => string
    listLabel: (n: number) => string
    open: string
    stored: string
    unlimited: string
    left: (duration: string) => string
    overBy: (duration: string) => string
    expired: string
    usedLabel: (id: string) => string
    exposed: string
    expiresAt: string
    openAction: string
    store: string
    reset: string
    resetConfirm: string
    remove: (id: string) => string
    empty: string
    blocked: (id: string) => string
    expiredAnnounce: (id: string) => string
    warnAnnounce: (id: string, left: string) => string
    actionAnnounce: Record<'open' | 'store' | 'reset', (id: string) => string>
    removed: (id: string) => string
  }
  /** 裝箱（ChptCartonPack） */
  cartonPack: {
    region: string
    packed: string
    cartonCount: (n: number, closed: number) => string
    nextCarton: string
    unitsIn: (id: string) => string
    removeUnit: (code: string) => string
    closeNow: string
    manualPlaceholder: string
    add: string
    listLabel: (n: number) => string
    partial: string
    reprint: (id: string) => string
    reopen: (id: string) => string
    duplicate: (code: string, carton: string) => string
    badPattern: (code: string) => string
    full: string
    empty: string
    closed: (id: string, n: number) => string
    added: (code: string, carton: string, n: number) => string
    addedShort: (n: number) => string
    completeAnnounce: (units: number, cartons: number) => string
    reopenBlocked: (id: string) => string
    reopened: (id: string) => string
    removed: (code: string) => string
  }
  /** 先進先出檢查（ChptFifoCheck） */
  fifoCheck: {
    region: string
    nextFifo: string
    nextFefo: string
    noneAvailable: string
    location: (loc: string) => string
    date: (d: string) => string
    expiry: (d: string) => string
    more: (n: number) => string
    ok: (lot: string) => string
    skip: (lot: string, first: string, n: number) => string
    expired: (lot: string) => string
    hold: (lot: string) => string
    empty: (lot: string) => string
    unknown: (lot: string) => string
    reason: string
    reasonPlaceholder: string
    override: string
    overridden: (lot: string) => string
    manualPlaceholder: string
    check: string
    queueLabel: (n: number) => string
  }
  /** 穴位盤（ChptTrayMap） */
  trayMap: {
    region: string
    brush: string
    eraser: string
    clearAll: string
    clearConfirm: string
    gridLabel: (rows: number, cols: number) => string
    missing: (pos: string) => string
    cellLabel: (pos: string, status: string) => string
    empty: string
    emptyCount: (empty: number, total: number) => string
    next: (pos: string) => string
    markedMany: (n: number) => string
    full: (total: number) => string
    defaults: { good: string; ng: string; skip: string }
  }
  /** 製程計時（ChptProcessTimers） */
  processTimers: {
    region: string
    countRunning: (n: number) => string
    countDone: (n: number) => string
    countIdle: (n: number) => string
    state: { idle: string; running: string; paused: string; done: string }
    ending: string
    of: (total: string) => string
    clockIdle: (clock: string) => string
    clockRemaining: (clock: string) => string
    clockOverdue: (clock: string) => string
    start: string
    startWith: (slot: string, preset: string) => string
    pause: string
    resume: string
    stop: string
    stopConfirm: string
    take: string
    mute: string
    started: (slot: string, clock: string) => string
    paused: (slot: string) => string
    resumed: (slot: string) => string
    stopped: (slot: string) => string
    due: (slot: string) => string
    taken: (slot: string, overdue: string) => string
  }
  /** 上崗資格（ChptQualificationGate） */
  qualificationGate: {
    region: string
    noOperator: string
    station: (name: string) => string
    requirements: (n: number) => string
    ok: string
    warn: (names: string) => string
    blocked: (names: string) => string
    separator: string
    statusLabel: { ok: string; expiring: string; missing: string; low: string; expired: string }
    level: (have: number, need: number) => string
    expiredOn: (date: string) => string
    expiresIn: (days: number, date: string) => string
    validUntil: (date: string) => string
    optional: string
    confirm: string
    override: string
    announceOk: (name: string) => string
    announceWarn: (name: string, names: string) => string
    announceBlocked: (name: string, names: string) => string
  }
  /** 上架 / 揀貨確認（ChptPutaway） */
  putaway: {
    regionPutaway: string
    regionPick: string
    progress: (done: number, total: number) => string
    allDone: string
    scanItemFirst: string
    scanLocationFirst: string
    scanLocation: string
    scanAnyLocation: string
    scanItemAt: (location: string) => string
    redirect: string
    cancel: string
    manualPlaceholder: string
    submit: string
    listLabel: string
    undo: (item: string) => string
    undone: (item: string) => string
    goTo: (location: string) => string
    pickHere: (n: number) => string
    confirmed: (item: string, location: string) => string
    redirected: (item: string, location: string) => string
    wrongLocation: (code: string, expected: string) => string
    unknownItem: (code: string) => string
    alreadyDone: (item: string, location: string) => string
    itemElsewhere: (code: string, location: string) => string
    wrongItem: (code: string, location: string) => string
    scanLocationOf: (item: string, location: string) => string
    nothingHere: (code: string) => string
  }
  /** 溫溼度監控（ChptEnvMonitor） */
  envMonitor: {
    region: string
    countAlarm: (n: number) => string
    countStale: (n: number) => string
    countWarn: (n: number) => string
    countOk: (n: number) => string
    countNoData: (n: number) => string
    level: { ok: string; warn: string; alarm: string; stale: string; nodata: string }
    range: (min: string, max: string, unit: string) => string
    atMost: (max: string, unit: string) => string
    atLeast: (min: string, unit: string) => string
    above: (amount: string) => string
    below: (amount: string) => string
    ago: (seconds: number) => string
    updated: (ago: string) => string
    mute: string
    muteOne: (sensor: string) => string
    muteAll: string
    alarmAnnounce: (sensor: string, value: string) => string
    staleAnnounce: (sensor: string) => string
    warnAnnounce: (sensor: string) => string
    recovered: (sensor: string) => string
  }
  /** 連續不良鎖機（ChptNgLock） */
  ngLock: {
    region: string
    running: string
    nearLock: string
    locked: string
    streak: string
    windowLabel: (n: number) => string
    run: string
    recent: string
    ok: string
    ng: string
    lockedConsecutive: (n: number) => string
    lockedRate: (window: number, ng: number) => string
    lockedHint: string
    unlock: string
    unlockTitle: string
    blocked: string
    ngRecorded: string
    unlocked: string
  }
  /** 標籤比對（ChptLabelVerify） */
  labelVerify: {
    region: string
    idle: string
    waiting: (missing: string) => string
    progress: (done: number, total: number) => string
    pass: string
    fail: (n: number) => string
    mismatchLine: (label: string, value: string, expected: string) => string
    separator: string
    unknown: (code: string) => string
    unknownShort: string
    reset: string
    field: string
    expected: string
    scanned: string
    status: string
    statusLabel: { pending: string; match: string; mismatch: string }
    optional: string
    custom: string
    manualPlaceholder: string
    check: string
  }
  /** 鎖附順序與扭力（ChptTorqueSequence） */
  torqueSequence: {
    region: string
    running: string
    pass: string
    fail: (point: string) => string
    count: (done: number, total: number) => string
    reset: string
    point: (n: number) => string
    current: (n: number, name: string) => string
    spec: (min: string, max: string, unit: string) => string
    angleSpec: (min: string, max: string) => string
    separator: string
    waiting: string
    attemptsLeft: (n: number) => string
    tries: (n: number) => string
    torqueLabel: (unit: string) => string
    angleLabel: string
    submit: string
    state: { pending: string; current: string; ok: string; retry: string; ng: string }
    check: { ok: string; low: string; high: string; 'angle-low': string; 'angle-high': string }
    okNext: (point: string, next: string) => string
    retryAnnounce: (point: string, check: string) => string
  }
  /** 巡檢時機（ChptInspectionDue） */
  inspectionDue: {
    region: string
    state: { ok: string; soon: string; due: string; overdue: string }
    last: (time: string) => string
    byQty: (n: number) => string
    byTime: (time: string) => string
    minutes: (n: number) => string
    hours: (n: number) => string
    qtyLeft: (n: number) => string
    qtyOver: (n: number) => string
    timeLeft: (time: string) => string
    timeOver: (time: string) => string
    next: (parts: string) => string
    nextQty: (n: number) => string
    nextTime: (time: string) => string
    or: string
    noRule: string
    due: string
    dueSample: (n: number) => string
    pass: string
    fail: string
    recordedPass: string
    recordedFail: string
  }
  /** 重工次數管控（ChptReworkLimit） */
  reworkLimit: {
    region: string
    idle: string
    count: (count: number, max: number) => string
    countNoLimit: (count: number) => string
    ok: (remaining: number) => string
    okNoLimit: string
    last: string
    exceeded: (max: number) => string
    history: string
    overridden: (approver: string) => string
    reason: string
    record: string
    scrap: string
    override: string
    overrideAction: (serial: string, count: number) => string
    cancel: string
    manualPlaceholder: string
    submit: string
    recorded: (serial: string) => string
    scrapped: (serial: string) => string
  }
  /** ChptBatchWeighing 配料秤重 */
  batchWeighing: {
    region: string
    progress: (done: number, total: number) => string
    total: (weighed: string, target: string, unit: string) => string
    step: (n: number, total: number) => string
    spec: (target: string, min: string, max: string, unit: string) => string
    scanMaterial: (name: string) => string
    statusEmpty: string
    statusUnder: (diff: string, unit: string) => string
    statusOver: (diff: string, unit: string) => string
    statusOk: string
    unstable: string
    capture: string
    rescan: string
    complete: string
    next: string
    empty: string
    list: string
    manualPlaceholder: string
    submit: string
    wrongMaterial: (code: string, name: string) => string
    materialOk: (name: string, target: string, unit: string) => string
    captured: (name: string, net: string, unit: string, next: string) => string
  }
  /** ChptDualVerify 雙人覆核 */
  dualVerify: {
    title: string
    steps: string
    stepPerform: string
    stepCheck: string
    stepDone: string
    items: string
    checkItems: string
    performer: string
    checker: string
    field: string
    performerCredential: string
    checkerCredential: string
    credentialPlaceholder: string
    scanHint: string
    checkerHint: string
    signPerform: string
    signCheck: string
    verifying: string
    blindHint: string
    performerValue: (value: string) => string
    performedBy: (name: string, time: string) => string
    waitingCheck: (name: string) => string
    verifiedBy: (name: string) => string
    done: string
    next: string
    mismatch: string
    mismatchHint: string
    recheck: string
    restart: string
    itemsRequired: (n: number) => string
    fieldsRequired: (labels: string) => string
    credentialRequired: string
    denied: string
    failed: string
    self: string
    role: (roles: string) => string
  }
  /** ChptLabelReprint 補印管控 */
  labelReprint: {
    region: string
    idle: string
    looking: string
    unknown: (serial: string) => string
    count: (count: number, max: number) => string
    countNoLimit: (count: number) => string
    blocked: string
    stateFree: (copy: number) => string
    stateAuthorize: string
    stateBlocked: string
    history: string
    copyNo: (copy: number) => string
    approvedBy: (name: string) => string
    reason: string
    reasonDamaged: string
    reasonMisprint: string
    reasonLost: string
    reasonFellOff: string
    returnHint: string
    authHint: string
    confirm: string
    confirmAuth: string
    cancel: string
    scanOld: (serial: string) => string
    wrongOld: (code: string, serial: string) => string
    noAuthorizer: string
    authTitle: string
    authAction: (serial: string, copy: number, reason: string) => string
    sent: (serial: string, copy: number) => string
    manualPlaceholder: string
    returnPlaceholder: string
    submit: string
  }
  /** ChptErrorProofCheck 防呆驗證 */
  errorProof: {
    region: string
    devices: string
    headlineReady: string
    headlinePending: (n: number) => string
    headlineFailed: (n: number) => string
    pending: string
    partial: string
    verified: string
    failed: string
    failedHint: string
    okSample: string
    ngSample: string
    okPassed: string
    okRejected: string
    ngCaught: string
    ngMissed: string
    empty: string
    failedSpeak: (name: string) => string
    verifiedSpeak: (name: string) => string
  }
  /** ChptLotHold 批次凍結 */
  lotHold: {
    region: string
    idle: string
    held: string
    free: string
    heldSince: (time: string, reason: string, by: string) => string
    history: string
    actionHold: string
    actionRelease: string
    approvedBy: (name: string) => string
    holdReason: string
    releaseReason: string
    notePlaceholder: string
    hold: string
    release: string
    releaseAuth: string
    cancel: string
    manualPlaceholder: string
    submit: string
    listTitle: string
    listEmpty: string
    authAction: (lot: string, reason: string) => string
    heldDone: (lot: string) => string
    releasedDone: (lot: string) => string
  }
  /** ChptEsdCheck 靜電點檢 */
  esdCheck: {
    region: string
    /** 列舉分隔符 */
    sep: string
    idle: string
    unknown: (badge: string) => string
    testHint: string
    wrist: string
    foot: string
    submit: string
    cancel: string
    done: string
    retest: string
    retry: string
    next: string
    allowed: (time: string) => string
    passed: (time: string) => string
    failed: (items: string) => string
    failedHint: string
    validUntil: (time: string) => string
    expiringAt: (time: string) => string
    expired: string
    stateFailed: string
    none: string
    roster: string
    rosterEmpty: string
    manualPlaceholder: string
    confirm: string
  }
  /** ChptKanbanReplenish 看板補料 */
  kanbanReplenish: {
    region: string
    titleRequest: string
    titleDeliver: string
    openCount: (n: number) => string
    lateCount: (n: number) => string
    avgLead: (min: number) => string
    idleRequest: string
    idleDeliver: string
    perBin: (qty: number) => string
    unknownCard: (code: string) => string
    noRequest: (name: string) => string
    duplicate: (name: string, min: number) => string
    duplicateNow: (name: string) => string
    requested: (name: string) => string
    delivered: (name: string, min: number) => string
    manualPlaceholder: string
    submit: string
    listTitle: string
    listEmpty: string
    elapsed: (min: number) => string
    deliver: string
    cancelRequest: (card: string) => string
  }
  /** ChptToolCheckout 工具借還 */
  toolCheckout: {
    region: string
    summary: (available: number, out: number) => string
    overdueCount: (n: number) => string
    idle: string
    scanTool: string
    scanBadge: string
    holding: (n: number) => string
    due: (time: string) => string
    overdueSince: (time: string) => string
    borrowedBy: (name: string, time: string) => string
    returnOk: string
    returnDamaged: string
    cancel: string
    done: string
    checkedOut: (name: string, due: string) => string
    returned: (name: string) => string
    returnedDamaged: (name: string) => string
    limit: (n: number) => string
    unknown: (code: string) => string
    manualPlaceholder: string
    submit: string
    listTitle: string
    listEmpty: string
  }
  /** ChptPartReplace 維修換件 */
  partReplace: {
    region: string
    stepSerial: string
    stepPosition: string
    stepOld: string
    stepNew: string
    stepReason: string
    serialLabel: string
    positionLabel: string
    oldLabel: string
    newLabel: string
    scanSerial: string
    choosePosition: string
    scanOld: string
    scanNew: string
    pickReason: string
    current: (part: string) => string
    patternHint: (pattern: string) => string
    replacedTimes: (n: number) => string
    done: (position: string) => string
    again: string
    next: string
    back: string
    submit: string
    historyTitle: string
    historyEmpty: string
    rejectSerial: (code: string) => string
    unknownPosition: (code: string) => string
    rejectOld: (code: string, expected: string) => string
    oldWarn: (expected: string) => string
    rejectSame: string
    rejectPattern: (code: string, pattern: string) => string
    rejectUsed: (code: string) => string
    replaced: (position: string, oldPart: string, newPart: string) => string
  }
  /** ChptReelSplice 接料確認 */
  reelSplice: {
    region: string
    summary: (points: number, today: number) => string
    choose: string
    scanReel: string
    partLabel: string
    currentLabel: string
    cancel: string
    ok: (point: string, reel: string) => string
    rejectUnreadable: (code: string) => string
    rejectPart: (part: string, expected: string) => string
    rejectSame: (reel: string) => string
    rejectUsed: (reel: string) => string
    rejectExpired: (reel: string) => string
    rejectPoint: (part: string) => string
    ambiguous: (part: string) => string
    manualPlaceholder: string
    submit: string
    logTitle: string
    logEmpty: string
  }
  /** ChptCarrierBind 載具綁定 */
  carrierBind: {
    region: string
    modeBind: string
    modeUnbind: string
    summary: (carriers: number, serials: number) => string
    scanCarrier: string
    scanUnbind: string
    scanSerial: string
    full: string
    confirmUnbind: (n: number) => string
    empty: string
    remove: (serial: string) => string
    unbindAll: string
    cancel: string
    done: string
    rejectFull: (carrier: string) => string
    rejectDuplicate: (serial: string) => string
    rejectElsewhere: (serial: string, carrier: string) => string
    fullNow: (carrier: string) => string
    unboundOne: (serial: string, carrier: string) => string
    unboundAll: (carrier: string, n: number) => string
    notBound: (serial: string) => string
    needCarrier: string
    manualPlaceholder: string
    submit: string
  }
  /** ChptMaterialReturn 退料 */
  materialReturn: {
    region: string
    summary: (count: number, quarantine: number) => string
    idle: string
    looking: string
    lot: (lot: string) => string
    issued: (qty: string, unit: string) => string
    qtyLabel: string
    all: string
    used: (qty: string, unit: string) => string
    qtyInvalid: string
    qtyZero: string
    qtyOver: (max: string) => string
    reason: string
    note: string
    notePlaceholder: string
    toStock: string
    toQuarantine: string
    confirm: string
    cancel: string
    done: (item: string, qty: string, unit: string) => string
    next: string
    unknown: (code: string) => string
    alreadyReturned: (item: string, time: string) => string
    reasonExcess: string
    reasonDefective: string
    reasonWrong: string
    reasonClosed: string
    manualPlaceholder: string
    submit: string
    listTitle: string
    listEmpty: string
  }
  /** ChptFirstArticle 首件放行 */
  firstArticle: {
    region: string
    waiting: string
    submitted: string
    approved: string
    rejected: string
    attempts: (n: number) => string
    rejectedFor: (reason: string) => string
    escalated: (n: number) => string
    selfCheck: string
    notePlaceholder: string
    submit: string
    resubmit: string
    waitingFor: (time: string) => string
    minutes: (n: number) => string
    approve: string
    reject: string
    rejectReason: string
    rejectDefault: string
    authApprove: (key: string) => string
    authReject: (key: string) => string
    historyTitle: string
    rowSubmit: (n: number) => string
    rowApprove: string
    rowReject: string
    submittedNow: (n: number) => string
    approvedNow: (key: string) => string
    rejectedNow: (reason: string) => string
  }
  /** ChptProgramCheck 程式版本確認 */
  programCheck: {
    region: string
    summary: (pass: number, total: number) => string
    allPass: string
    unchecked: string
    pass: string
    fail: string
    stale: string
    programRev: (program: string, rev: string) => string
    required: string
    scanMachine: string
    scanProgram: string
    cancel: string
    passed: (machine: string) => string
    wrongProgram: (machine: string) => string
    wrongRev: (machine: string) => string
    detail: (required: string, loaded: string) => string
    needMachine: string
    unreadable: (code: string) => string
    manualPlaceholder: string
    submit: string
  }
  /** ChptShipmentCheck 出貨點交 */
  shipmentCheck: {
    region: string
    summary: (done: number, total: number) => string
    complete: string
    cartons: (n: number) => string
    pending: string
    partial: string
    done: string
    over: string
    scanCarton: string
    allDone: string
    scanned: (part: string, scanned: string, required: string) => string
    unreadable: (code: string) => string
    wrongPart: (part: string) => string
    duplicate: (carton: string) => string
    overQty: (part: string, left: string) => string
    removed: (carton: string) => string
    remove: (carton: string) => string
    cartonsTitle: string
    manualPlaceholder: string
    submit: string
  }
  /** ChptRouteInterlock 過站檢查 */
  routeInterlock: {
    route: string
    optional: string
    counts: (pass: number, fail: number) => string
    fpy: (pct: string) => string
    scan: string
    chooseResult: string
    pass: string
    fail: string
    cancel: string
    recordedPass: string
    recordedFail: string
    notOnRoute: (station: string) => string
    skipped: (stations: string) => string
    failedAt: (station: string) => string
    repeat: (time: string) => string
    manual: string
    submit: string
    recentTitle: string
  }
  /** ChptLineClearance 清線確認 */
  lineClearance: {
    done: string
    inProgress: string
    leftovers: (n: number) => string
    progress: (done: number, total: number) => string
    areas: string
    areaLeftovers: (n: number) => string
    confirmedAt: (time: string, by: string) => string
    notChecked: string
    scanHere: string
    confirm: string
    scanHint: string
    scanInto: (area: string) => string
    belongs: (code: string) => string
    found: (code: string) => string
    foundIn: (code: string, area: string) => string
    removeFirst: (area: string) => string
    confirmed: (area: string) => string
    removedMsg: (code: string) => string
    manual: string
    submit: string
    findingsTitle: string
    noArea: string
    removed: string
    remove: string
    removeLabel: (code: string) => string
  }
  /** ChptKitCheck 配件齊套確認 */
  kitCheck: {
    packed: (n: number) => string
    scanSerial: string
    scanItems: (n: number) => string
    progressLabel: string
    items: string
    manual: string
    submit: string
    restart: string
    recentTitle: string
    noSerial: string
    itemCount: (n: number) => string
    complete: (unit: string) => string
    badSerial: (code: string) => string
    packedSerial: (code: string) => string
    unknown: (code: string) => string
    over: (name: string) => string
    duplicate: (code: string) => string
    got: (name: string, got: number, need: number) => string
  }
  /** ChptLockout 上鎖掛牌 */
  lockout: {
    phase: { idle: string; locking: string; locked: string; safe: string; unlocking: string }
    types: { electrical: string; pneumatic: string; hydraulic: string; mechanical: string; thermal: string; chemical: string; other: string }
    idleDetail: string
    pointsLocked: (done: number, total: number) => string
    personMissing: (person: string, n: number) => string
    lockedDetail: (n: number) => string
    safeDetail: (persons: string) => string
    unlockingDetail: (n: number, persons: string) => string
    verify: string
    noPerson: string
    points: string
    unlocked: string
    youMissing: string
    lock: string
    scanLock: string
    scanLockFor: (point: string) => string
    unlock: string
    safe: string
    released: string
    locked: (point: string) => string
    unlockedMsg: (point: string) => string
    badPoint: (point: string) => string
    already: (point: string) => string
    lockInUse: string
    notLocked: (point: string) => string
    notOwner: (point: string) => string
    notReady: string
  }
  /** ChptLotMerge 併批 */
  lotMerge: {
    title: string
    total: (n: number, qty: string, unit: string) => string
    span: (days: number) => string
    capacity: string
    looking: string
    scanFirst: string
    scanMore: string
    manual: string
    submit: string
    sources: string
    removeLabel: (lot: string) => string
    result: string
    newLot: string
    qty: string
    date: string
    expiry: string
    earliestNote: string
    confirm: (n: number) => string
    clear: string
    notFound: (code: string) => string
    duplicate: (lot: string) => string
    held: (lot: string) => string
    wrongPart: (lot: string, part: string, expected: string) => string
    tooFar: (lot: string, days: number) => string
    overQty: (lot: string, left: string) => string
    tooMany: (n: number) => string
    added: (lot: string, qty: string) => string
    removed: (lot: string) => string
    merged: (lot: string, n: number) => string
  }
  /** ChptSampleRetain 留樣登記 */
  sampleRetain: {
    title: string
    summary: (kept: number, soon: number) => string
    modeLabel: string
    modeRegister: string
    modeLookup: string
    modeDue: string
    scanLot: string
    scanLocation: string
    scanLookup: string
    scanDispose: string
    cancel: string
    manualLot: string
    manualLocation: string
    submit: string
    recent: string
    until: (date: string) => string
    results: (lot: string) => string
    none: string
    dueList: string
    noneDue: string
    disposeAll: (n: number) => string
    dispose: string
    disposeLabel: (lot: string) => string
    daysLeft: (n: number) => string
    overdue: (n: number) => string
    disposedOn: (date: string) => string
    duplicate: (lot: string) => string
    wrongLocation: (loc: string) => string
    registered: (lot: string, loc: string, until: string) => string
    notFound: (lot: string) => string
    foundAt: (lot: string, loc: string) => string
    onlyDisposed: (lot: string) => string
    notDue: (lot: string, until: string) => string
    disposed: (lot: string, loc: string) => string
    disposedAll: (n: number) => string
  }
  /** ChptPalletBuild 棧板堆疊 */
  palletBuild: {
    title: string
    count: (n: number, cap: number) => string
    layer: (layer: number, layers: number, inLayer: number, per: number) => string
    weight: (kg: string) => string
    qty: (qty: string) => string
    stackLabel: (n: number, cap: number) => string
    looking: string
    scan: string
    fullPrompt: string
    manual: string
    submit: string
    close: string
    closePartial: (n: number) => string
    undo: string
    cartons: string
    removeLabel: (carton: string) => string
    notFound: (code: string) => string
    duplicate: (carton: string) => string
    full: string
    wrongOrder: (carton: string, order: string, expected: string) => string
    wrongDest: (carton: string, dest: string, expected: string) => string
    wrongPart: (carton: string, part: string, expected: string) => string
    overWeight: (carton: string, left: string) => string
    added: (carton: string, n: number, cap: number) => string
    layerDone: (layer: number) => string
    nowFull: (n: number) => string
    removed: (carton: string) => string
    closed: (id: string, n: number) => string
  }
  /** ChptConsumableIssue 耗材領用 */
  consumableIssue: {
    title: string
    person: (name: string) => string
    noPerson: string
    badgeFirst: string
    scan: string
    scanOld: (name: string) => string
    returned: string
    cancel: string
    manual: string
    submit: string
    items: string
    issueLabel: (name: string, left: string) => string
    exchangeHint: string
    unlimited: string
    left: (left: number, quota: number, unit: string) => string
    recent: string
    exchanged: string
    undo: string
    unknown: (code: string) => string
    overQuota: (name: string, quota: number, unit: string) => string
    issued: (name: string) => string
    issuedLeft: (name: string, left: number, unit: string) => string
    undone: (name: string) => string
  }
  /** ChptRmaReceive 客退品收貨 */
  rmaReceive: {
    title: string
    count: (n: number, total: number) => string
    unexpectedCount: (n: number) => string
    progressLabel: string
    warranty: { in: string; out: string; unknown: string }
    accept: string
    cancel: string
    symptom: string
    manual: string
    submit: string
    lines: string
    received: string
    unexpected: string
    notOnRma: (code: string) => string
    chooseSymptom: string
    allReceived: string
    scan: string
    completed: (n: number) => string
    receivedUnexpected: (code: string) => string
    receivedOne: (code: string, n: number, total: number) => string
    duplicate: (code: string) => string
    over: (code: string) => string
  }
  /** ChptTimeStudy 工時量測 */
  timeStudy: {
    title: string
    cycles: (n: number, target: number) => string
    needed: (n: number) => string
    current: (cycle: number, element: string) => string
    done: string
    ready: string
    start: string
    resume: string
    next: string
    nextCycle: string
    stop: string
    hotkeyHint: string
    tableCaption: string
    element: string
    mean: string
    rating: string
    normal: string
    cellLabel: (element: string, cycle: number, sec: string, excluded: boolean) => string
    normalTime: string
    allowance: string
    standardTime: string
    perHour: string
    outlierHint: (n: number) => string
    reached: (n: number) => string
  }
  /** ChptContainerLedger 周轉箱收發 */
  containerLedger: {
    title: string
    kindLabel: string
    out: string
    in: string
    partner: string
    choosePartner: string
    doc: string
    docPlaceholder: string
    scan: (out: boolean) => string
    choosePartnerFirst: string
    draft: string
    minus: (name: string) => string
    plus: (name: string) => string
    held: (n: number) => string
    postOut: (n: number) => string
    postIn: (n: number) => string
    clear: string
    balances: string
    unknown: (code: string) => string
    over: (name: string, partner: string, held: number) => string
    postedOut: (partner: string, summary: string) => string
    postedIn: (partner: string, summary: string) => string
  }
  /** ChptSignInSheet 訓練簽到 */
  signInSheet: {
    title: string
    startAt: (time: string, grace: number) => string
    rate: (pct: number) => string
    lateCount: (n: number) => string
    walkInCount: (n: number) => string
    progressLabel: string
    scan: string
    allPresent: string
    manual: string
    submit: string
    absent: string
    signFor: (name: string) => string
    present: string
    late: string
    walkIn: string
    manualMark: string
    removeLabel: (name: string) => string
    duplicate: (name: string) => string
    notOnRoster: (id: string) => string
    signed: (name: string) => string
    signedLate: (name: string, min: number) => string
    signedWalkIn: (name: string) => string
    removed: (name: string) => string
  }
  /** ChptAsnReceive 進料收貨 */
  asnReceive: {
    title: string
    linesDone: (done: number, total: number) => string
    tolerance: (over: number, under: number) => string
    qty: string
    damaged: string
    confirm: string
    cancel: string
    manual: string
    submit: string
    lines: string
    damagedCount: (n: string) => string
    finish: string
    finishShort: string
    undo: string
    statePending: string
    stateShortOk: (n: string) => string
    stateOk: string
    stateOver: (n: string) => string
    stateShort: (n: string) => string
    enterQty: (part: string) => string
    allReceived: string
    scan: string
    notOnAsn: (part: string) => string
    overLimit: (part: string, room: string) => string
    received: (part: string, qty: string, total: string, expected: string) => string
    undone: (part: string, qty: string) => string
    finishedWithDiff: (n: number) => string
    finished: string
  }
  /** ChptWasteLog 廢棄物登錄 */
  wasteLog: {
    title: string
    monthTotal: (month: string, total: string, unit: string) => string
    categories: string
    hazardous: string
    ofLimit: (weight: string, limit: string, unit: string) => string
    weight: string
    useReading: (value: string, unit: string) => string
    source: string
    manifest: string
    manifestHint: string
    submit: string
    cancel: string
    recent: string
    removeLabel: (name: string, weight: string) => string
    pick: string
    enterWeight: (name: string) => string
    enterHazardous: (name: string) => string
    unknown: (code: string) => string
    noWeight: string
    needManifest: string
    badManifest: (no: string) => string
    duplicateManifest: (no: string) => string
    added: (name: string, weight: string, unit: string) => string
    overLimit: (name: string, total: string, limit: string, unit: string) => string
    removed: (name: string, weight: string, unit: string) => string
  }
  /** ChptDockQueue 月台排隊 */
  dockQueue: {
    title: string
    statsLine: (waiting: number, atDock: number, done: number) => string
    avgWait: (min: number) => string
    avgService: (min: number) => string
    scan: string
    kind: string
    plate: string
    ref: string
    checkIn: string
    docks: string
    anyKind: string
    inbound: string
    outbound: string
    calledFor: (min: number) => string
    dockedFor: (min: number) => string
    arrive: string
    release: string
    requeue: string
    nextIs: (plate: string) => string
    noneWaiting: string
    callNext: string
    closed: string
    queue: string
    queueCount: (n: number) => string
    waited: (min: number) => string
    cancelLabel: (plate: string) => string
    noPlate: string
    duplicate: (plate: string) => string
    noTruck: string
    dockBusy: string
    checkedIn: (plate: string, pos: number) => string
    called: (plate: string, dock: string) => string
    arrived: (plate: string) => string
    released: (plate: string, min: number) => string
    requeued: (plate: string) => string
    cancelled: (plate: string) => string
  }
  /** ChptVisitorLog 訪客登記 */
  visitorLog: {
    title: string
    summary: (onSite: number, left: number) => string
    overstayCount: (n: number) => string
    prompt: string
    name: string
    company: string
    host: string
    badge: string
    purpose: string
    briefed: string
    checkIn: string
    clear: string
    onSite: string
    onSiteCount: (n: number) => string
    nobody: string
    visiting: (host: string) => string
    since: (time: string, min: number) => string
    checkOut: string
    checkOutLabel: (name: string) => string
    noName: string
    noHost: string
    noBadge: string
    badgeInUse: (badge: string) => string
    notBriefed: string
    unknownBadge: (badge: string) => string
    checkedIn: (name: string, badge: string) => string
    checkedOut: (name: string, min: number) => string
  }
  /** ChptMoldLife 模具壽命 */
  moldLife: {
    title: string
    summary: (ok: number, warn: number, blocked: number) => string
    shotsUnit: string
    pmLeft: (n: string) => string
    lifeLeft: (n: string) => string
    addOne: string
    shotsLabel: string
    addShots: string
    unmount: string
    manual: string
    mount: string
    molds: string
    cavities: (n: number) => string
    pm: string
    life: string
    pmDone: string
    states: Record<'ok' | 'pmSoon' | 'nearEnd' | 'pmDue' | 'endOfLife', string>
    scan: string
    running: (name: string) => string
    stateMessage: (name: string, state: string) => string
    unknown: (code: string) => string
    notMounted: string
    blocked: (name: string, state: string) => string
    mounted: (name: string) => string
    unmounted: (name: string) => string
    reachedPm: (name: string) => string
    reachedEnd: (name: string) => string
    pmCompleted: (name: string) => string
  }
  /** ChptPatrolRoute 巡邏打點 */
  patrolRoute: {
    title: string
    progress: (done: number, total: number) => string
    abnormalCount: (n: number) => string
    skippedCount: (n: number) => string
    ok: string
    abnormal: string
    cancel: string
    remark: string
    recordAbnormal: string
    manual: string
    submit: string
    route: string
    skipped: string
    finish: string
    finishEarly: string
    undo: string
    confirm: (name: string) => string
    allDone: string
    goTo: (name: string) => string
    scan: string
    unknown: (code: string) => string
    duplicate: (name: string) => string
    outOfOrder: (name: string, next: string) => string
    recorded: (name: string) => string
    recordedAbnormal: (name: string) => string
    undone: (name: string) => string
    finished: (min: number) => string
    finishedWithIssues: (missing: number, abnormal: number) => string
  }
  /** ChptMeterReading 抄表 */
  meterReading: {
    title: string
    progress: (done: number, total: number) => string
    highCount: (n: number) => string
    scan: string
    goTo: (name: string) => string
    allDone: string
    enter: (name: string) => string
    last: string
    noLast: string
    reading: string
    usage: string
    usagePreview: (usage: string) => string
    rolledHint: string
    highHint: (max: string) => string
    remark: string
    record: string
    cancel: string
    manual: string
    submit: string
    undo: string
    list: string
    high: string
    rolled: string
    totals: string
    unknown: (code: string) => string
    duplicate: (name: string) => string
    noValue: string
    backward: (name: string, last: string) => string
    recorded: (name: string, usage: string) => string
    recordedHigh: (name: string, usage: string) => string
    undone: (name: string) => string
  }
  /** ChptForkliftCheck 堆高機點檢 */
  forkliftCheck: {
    title: string
    progress: (done: number, total: number) => string
    lockedCount: (n: number) => string
    scan: string
    checkPrompt: (name: string, done: number, total: number) => string
    hours: string
    lastHours: (h: number) => string
    noHours: string
    serviceDue: (at: number) => string
    items: string
    critical: string
    ok: string
    ng: string
    remark: string
    submit: string
    submitLock: string
    allOk: string
    cancel: string
    manual: string
    start: string
    fleet: string
    release: string
    locked: string
    checking: string
    unchecked: string
    passed: string
    defects: (n: number) => string
    lockReason: (items: string) => string
    unknown: (code: string) => string
    lockedOut: (name: string, reason: string) => string
    hoursBackward: (last: number) => string
    incomplete: (left: number) => string
    needRemark: string
    lockedNow: (name: string, items: string) => string
    passWithDefects: (name: string, n: number) => string
    pass: (name: string) => string
    passServiceDue: (name: string) => string
    released: (name: string) => string
  }
  /** ChptNearMiss 虛驚事件回報 */
  nearMiss: {
    title: string
    openCount: (n: number) => string
    overdueCount: (n: number) => string
    highCount: (n: number) => string
    form: string
    location: string
    category: string
    pick: string
    severity: string
    severities: Record<'low' | 'medium' | 'high', string>
    statuses: Record<'open' | 'actioned' | 'closed', string>
    dueHint: (date: string, days: number) => string
    description: string
    descriptionHint: string
    immediate: string
    anonymous: string
    submit: string
    list: string
    filterOpen: string
    filterAll: string
    empty: string
    anonymousName: string
    immediateLabel: string
    actionLabel: string
    actionHint: string
    addAction: string
    saveAction: string
    cancel: string
    close: string
    dueOn: (date: string) => string
    overdueBy: (days: number) => string
    closedOn: (date: string) => string
    noLocation: string
    noCategory: string
    noDescription: (min: number) => string
    noAction: string
    notActioned: string
    unknown: string
    reported: (id: string, due: string) => string
    actioned: (id: string) => string
    closed: (id: string) => string
  }
  /** ChptDimWeight 材積重量測 */
  dimWeight: {
    title: string
    summary: (count: number, chargeable: number) => string
    oversizeCount: (n: number) => string
    carrier: string
    divisor: (n: number) => string
    scan: string
    enter: (id: string) => string
    length: string
    width: string
    height: string
    weight: string
    useMeasured: (size: string) => string
    useReading: (kg: number) => string
    volumetric: string
    chargeable: string
    byVolume: string
    byWeight: string
    flags: Record<'overLength' | 'overGirth' | 'overWeight', string>
    record: string
    cancel: string
    manual: string
    start: string
    list: string
    undo: string
    noId: string
    duplicate: (id: string) => string
    noCarrier: string
    noDims: string
    noWeight: string
    recorded: (id: string, kg: number) => string
    recordedOversize: (id: string, flags: string) => string
    undone: (id: string) => string
  }
  /** ChptScrapLog 報廢登錄 */
  scrapLog: {
    title: string
    summary: (count: number, cost: string) => string
    scan: string
    enter: (name: string, id: string) => string
    qty: string
    station: string
    unitCost: (cost: string) => string
    reason: string
    remark: string
    cost: (cost: string) => string
    needApprovalHint: (threshold: string) => string
    approver: string
    submit: string
    cancel: string
    manual: string
    start: string
    pareto: string
    list: string
    approvedBy: (who: string) => string
    undo: string
    unknownPart: (code: string) => string
    noQty: string
    noReason: string
    needApproval: (threshold: string) => string
    notApprover: (who: string) => string
    recorded: (id: string, cost: string) => string
    undone: (id: string) => string
  }
  /** ChptWorkPermit 作業許可 */
  workPermit: {
    title: string
    activeCount: (n: number) => string
    expiringCount: (n: number) => string
    expiredCount: (n: number) => string
    form: string
    type: string
    location: string
    pick: string
    work: string
    workHint: string
    checks: (done: number, total: number) => string
    checksLabel: string
    checkHint: (label: string, hint: string) => string
    gas: string
    range: (range: string) => string
    watcher: string
    validHint: (hours: number, until: string) => string
    issue: string
    empty: string
    list: string
    states: Record<'active' | 'expiring' | 'expired' | 'closed', string>
    minutes: (m: number) => string
    hoursMinutes: (h: number, m: number) => string
    left: (time: string) => string
    overdue: (time: string) => string
    closedAt: (time: string) => string
    applicant: (who: string) => string
    watcherName: (who: string) => string
    close: string
    closeNote: string
    confirmClose: string
    cancel: string
    sep: string
    noTemplate: string
    noLocation: string
    noWork: string
    checksIncomplete: (n: number) => string
    noGas: string
    gasOut: (names: string) => string
    noWatcher: string
    unknown: string
    issued: (id: string, until: string) => string
    closed: (id: string) => string
    expiredNow: (id: string, location: string) => string
  }
  /** ChptFiveSAudit 5S 稽核 */
  fiveSAudit: {
    title: string
    progress: (done: number, total: number) => string
    area: string
    pick: string
    delta: (grade: string, pct: number, delta: string) => string
    last: (grade: string, pct: number) => string
    firstAudit: string
    categories: string
    categoryNames: Record<'sort' | 'setInOrder' | 'shine' | 'standardize' | 'sustain', string>
    form: string
    scoreOf: (label: string) => string
    noteOf: (label: string) => string
    notePlaceholder: string
    noteNeeded: string
    notesNeeded: (n: number) => string
    submit: string
    reset: string
    history: string
    findings: (n: number) => string
    noArea: string
    incomplete: (n: number) => string
    noteRequired: (n: number) => string
    submitted: (area: string, grade: string, pct: number) => string
  }
  /** ChptHeatStress 熱危害作息 */
  heatStress: {
    title: string
    stopCount: (n: number) => string
    form: string
    area: string
    pick: string
    workload: string
    workloads: Record<'light' | 'moderate' | 'heavy', string>
    sun: string
    dry: string
    wet: string
    globe: string
    enter: string
    record: string
    ok: string
    regime: (work: number, rest: number) => string
    stop: string
    table: string
    regimeCol: string
    continuous: string
    workRest: (work: number, rest: number) => string
    latest: string
    noArea: string
    noValue: string
    wetAboveDry: string
    recorded: (area: string, wbgt: number, regime: string) => string
    stopNow: (area: string, wbgt: number) => string
  }
  /** ChptKaizenIdea 改善提案 */
  kaizenIdea: {
    title: string
    summary: (count: number, saving: string, reward: string) => string
    form: string
    ideaTitle: string
    ideaTitleHint: string
    area: string
    pick: string
    problem: string
    problemHint: string
    idea: string
    ideaHint: string
    benefits: string
    benefitNames: Record<'safety' | 'quality' | 'cost' | 'delivery' | 'morale', string>
    saving: string
    submit: string
    filter: string
    filters: Record<'open' | 'done' | 'declined' | 'all', (n: number) => string>
    empty: string
    list: string
    statuses: Record<'submitted' | 'approved' | 'implemented' | 'closed' | 'declined', string>
    gradeReward: (grade: string, score: number, reward: string) => string
    expectedSaving: (saving: string) => string
    actualSaving: (saving: string) => string
    actualSavingLabel: string
    historyNote: (status: string, note: string, by: string) => string
    defaultCriteria: Record<'effect' | 'creativity' | 'spread', string>
    criterionMax: (label: string, max: number) => string
    reviewTotal: (score: number, max: number, grade: string, reward: string) => string
    scoreAll: string
    approve: string
    cancel: string
    confirm: string
    note: string
    declineNote: string
    actions: Record<'approve' | 'implement' | 'close' | 'decline', string>
    noTitle: string
    noProblem: string
    noIdea: string
    tooShort: (n: number) => string
    noBenefit: string
    badScore: string
    badMove: string
    submitted: (id: string) => string
    approved: (id: string, grade: string, reward: string) => string
    declined: (id: string) => string
    implemented: (id: string) => string
    closed: (id: string) => string
  }
  /** ChptNoiseDose 噪音暴露劑量 */
  noiseDose: {
    title: string
    rule: (criterion: number, exchange: number, ceiling: number) => string
    dose: string
    total: (time: string) => string
    hoursMinutes: (h: number, m: number) => string
    minutesText: (m: number) => string
    start: string
    ok: string
    action: (pct: number) => string
    over: string
    ceiling: (ceiling: number) => string
    worker: string
    workerHint: string
    segments: string
    task: string
    taskHint: string
    level: string
    minutes: string
    minuteUnit: string
    remove: string
    removeN: (label: string) => string
    segmentN: (n: number) => string
    segmentCount: (n: number) => string
    empty: string
    addSegment: string
    add: string
    leftAt: string
    leftHint: string
    left: (time: string) => string
    noTimeLeft: string
    notCounted: (cutoff: number) => string
    never: (ceiling: number) => string
    record: string
    clear: string
    history: string
    noLevel: string
    noMinutes: string
    noWorker: string
    noSegments: string
    recorded: (worker: string, pct: number) => string
    recordedOver: (worker: string, pct: number) => string
  }
  /** ChptChemStorage 化學品相容存放 */
  chemStorage: {
    title: string
    scan: string
    place: (name: string, id: string) => string
    classNames: Record<'flammable' | 'oxidizer' | 'acid' | 'base' | 'toxic' | 'waterReactive' | 'general', string>
    perContainer: (volume: number) => string
    mode: string
    modeStore: string
    modeTake: string
    cabinet: string
    pick: string
    qty: string
    suggest: string
    store: string
    take: string
    cancel: string
    manual: string
    start: string
    cabinets: string
    allowOnly: (classes: string) => string
    load: (used: number, capacity: number) => string
    emptyCabinet: string
    sep: string
    unknownChem: (code: string) => string
    noCabinet: string
    noQty: string
    notAllowed: (cabinet: string, classes: string) => string
    incompatible: (cabinet: string, detail: string) => string
    conflictWith: (name: string, mine: string, theirs: string) => string
    overCapacity: (cabinet: string, left: number) => string
    notStored: (cabinet: string, have: number) => string
    stored: (name: string, qty: number, cabinet: string) => string
    taken: (name: string, qty: number, cabinet: string) => string
  }
  /** ChptPpeIssue 防護具發放 */
  ppeIssue: {
    title: string
    today: (n: number) => string
    scan: string
    needs: (name: string, role: string, n: number) => string
    allGood: (name: string, role: string) => string
    reason: string
    reasonAuto: string
    reasons: Record<'new' | 'due' | 'damaged' | 'lost', string>
    items: string
    size: string
    missing: string
    due: (day: string, overdue: number) => string
    valid: (day: string, left: number) => string
    issue: string
    issueAll: (n: number) => string
    done: string
    manual: string
    start: string
    history: string
    unknownPerson: (code: string) => string
    unknownItem: (code: string) => string
    notRequired: (item: string) => string
    noSize: (item: string) => string
    tooEarly: (item: string, state: string) => string
    issued: (name: string, item: string, reason: string) => string
    issuedMany: (name: string, n: number) => string
  }
  /** ChptLiftingIndex NIOSH 抬舉指數 */
  liftingIndex: {
    title: string
    highCount: (n: number) => string
    name: string
    namePh: string
    load: string
    freq: string
    freqUnit: string
    duration: string
    durations: Record<'short' | 'moderate' | 'long', string>
    coupling: string
    couplings: Record<'good' | 'fair' | 'poor', string>
    origin: string
    dest: string
    h: string
    v: string
    a: string
    destControl: string
    li: string
    liShort: (li: string) => string
    rwl: string
    none: string
    risks: Record<'low' | 'moderate' | 'high', string>
    factor: string
    factors: Record<'hm' | 'vm' | 'dm' | 'am' | 'fm' | 'cm', string>
    tips: Record<'hm' | 'vm' | 'dm' | 'am' | 'fm' | 'cm', string>
    advice: (factor: string, tip: string) => string
    outside: (factors: string) => string
    sep: string
    record: string
    reset: string
    history: string
    noName: string
    noLoad: string
    noFreq: string
    recorded: (name: string, li: string, risk: string) => string
  }
  /** ChptConfinedSpace 局限空間進出管制 */
  confinedSpace: {
    count: (n: number, max: number) => string
    evacuate: (names: string) => string
    sep: string
    attendant: string
    noAttendantShort: string
    leave: string
    gas: string
    gasNone: string
    gasBad: (time: string, gases: string) => string
    gasStale: (time: string) => string
    gasSoon: (time: string, left: number) => string
    gasOk: (time: string, due: string) => string
    scanEntry: string
    scanAttendant: string
    mode: string
    modeEntry: string
    modeAttendant: string
    manual: string
    go: string
    gasTest: string
    recordGas: string
    inside: string
    since: (time: string, min: number) => string
    exit: string
    empty: string
    unknownPerson: (name: string) => string
    notQualified: (name: string) => string
    alreadyInside: (name: string) => string
    notInside: (name: string) => string
    isAttendant: (name: string) => string
    notAttendant: (name: string) => string
    noAttendant: string
    full: (max: number) => string
    noGas: string
    gasStaleReject: (min: number) => string
    gasBadReject: string
    gasIncomplete: string
    peopleInside: string
    entered: (name: string, n: number, max: number) => string
    exited: (name: string, min: number) => string
    attendantSet: (name: string) => string
    attendantLeft: string
    gasFailed: (gases: string) => string
    gasPassed: (min: number) => string
  }
  /** ChptGasBumpTest 氣體偵測器功能測試 */
  gasBumpTest: {
    title: string
    summary: (ok: number, total: number) => string
    scan: string
    testing: (name: string, id: string) => string
    span: (span: number, unit: string) => string
    deviation: (pct: string) => string
    alarm: string
    submit: string
    cancel: string
    manual: string
    start: string
    fleet: string
    lastTest: (time: string) => string
    never: string
    states: Record<'ok' | 'due' | 'failed' | 'calDue', string>
    test: string
    unknownDetector: (code: string) => string
    calDue: (name: string, day: string) => string
    incomplete: string
    passed: (name: string, until: string) => string
    sensorOff: (label: string, pct: string) => string
    noAlarm: string
    failed: (name: string, why: string) => string
    sep: string
  }
  /** ChptGowningCheck 無塵室著裝 */
  gowningCheck: {
    title: string
    today: (n: number, avg: string) => string
    none: string
    scan: string
    next: (name: string, n: number, total: number, step: string) => string
    steps: string
    defaultSteps: Record<'shoes' | 'wash' | 'hairnet' | 'mask' | 'hood' | 'coverall' | 'boots' | 'gloves' | 'mirror' | 'airShower', string>
    atLeast: (sec: number) => string
    wait: (sec: number) => string
    tapDone: string
    cancel: string
    manual: string
    start: string
    history: string
    unknownPerson: (code: string) => string
    notTrained: (name: string) => string
    outOfOrder: (step: string) => string
    notStarted: (step: string) => string
    tooShort: (step: string, sec: number) => string
    complete: (name: string, time: string) => string
  }
  /** ChptBreakRelief 輪休頂班 */
  breakRelief: {
    title: string
    summary: (onBreak: number, taken: number, total: number) => string
    stations: string
    vacant: string
    states: Record<'working' | 'onBreak' | 'overdue' | 'done', string>
    covering: (reliever: string, left: number) => string
    overdue: (reliever: string, over: number) => string
    reliever: string
    pick: string
    confirm: string
    cancel: string
    sendBreak: string
    back: string
    relievers: string
    coveringAt: (name: string, station: string) => string
    standby: (name: string) => string
    manual: string
    go: string
    overdueAlert: (name: string, station: string) => string
    unknownPerson: (code: string) => string
    noStation: (name: string) => string
    onBreak: (name: string) => string
    hadBreak: (name: string) => string
    notOnBreak: (name: string) => string
    noReliever: (station: string) => string
    relieverBusy: (name: string) => string
    relieverNotQualified: (name: string) => string
    sent: (name: string, reliever: string, station: string) => string
    backed: (name: string, min: number) => string
  }
  /** ChptSafetyObservation 安全行為觀察 */
  safetyObservation: {
    title: string
    summary: (cards: number, pct: string) => string
    none: string
    area: string
    pick: string
    task: string
    taskPh: string
    category: string
    safe: string
    atRisk: string
    countOf: (category: string, kind: string) => string
    defaultCategories: Record<'ppe' | 'position' | 'tools' | 'procedure' | 'housekeeping', string>
    liveNone: string
    live: (safe: number, atRisk: number, pct: string) => string
    note: string
    noteRequired: string
    notePh: string
    feedback: string
    submit: string
    reset: string
    stats: string
    stat: (pct: string, atRisk: number) => string
    feedbackPct: (pct: string) => string
    worst: (category: string) => string
    history: string
    noArea: string
    noObservation: string
    noNote: string
    submitted: (area: string, pct: string) => string
  }
  /** ChptVibrationExposure 手臂振動暴露 */
  vibrationExposure: {
    title: string
    rule: (eav: number, elv: number) => string
    points: string
    total: (duration: string) => string
    worker: string
    workerHint: string
    tool: string
    magnitude: string
    minutes: string
    minuteUnit: string
    minutesOf: (tool: string) => string
    left: string
    leftBoth: (toAction: string, toLimit: string) => string
    leftElv: (toLimit: string) => string
    leftNone: string
    start: string
    ok: string
    action: string
    over: string
    hoursMinutes: (h: number, m: number) => string
    minutesText: (m: number) => string
    record: string
    clear: string
    history: string
    toolCount: (n: number) => string
    noWorker: string
    noUse: string
    recorded: (worker: string, a8: string) => string
    recordedOver: (worker: string, a8: string) => string
  }
  /** ChptRiggingCheck 吊掛計算 */
  riggingCheck: {
    title: string
    rule: string
    ruleAll: string
    load: string
    riggingWeight: string
    legs: string
    legN: (n: number) => string
    angle: string
    angleHint: string
    sling: string
    pick: string
    slingOption: (name: string, wll: string, expired: boolean) => string
    note: string
    notePh: string
    diagram: string
    tension: string
    factor: (f: string) => string
    bearing: (bearing: number, legs: number) => string
    utilization: string
    wllOf: (wll: string) => string
    hook: string
    hookOnly: (load: string) => string
    hookOf: (load: string, wll: string) => string
    angleStates: Record<'good' | 'caution' | 'poor' | 'invalid', string>
    start: string
    ready: string
    confirm: string
    reset: string
    history: string
    noLoad: string
    noSling: string
    angleTooLow: string
    slingExpired: (name: string) => string
    slingOverload: (name: string, tension: string, wll: string) => string
    craneOverload: (load: string, wll: string) => string
    recorded: (id: string, tension: string) => string
  }
  /** ChptFireWatch 動火後火警監視 */
  fireWatch: {
    title: string
    rule: (duration: number, interval: number) => string
    start: string
    location: string
    locationPh: string
    permit: string
    permitPh: string
    watcher: string
    watcherPh: string
    none: string
    active: string
    watcherIs: (name: string) => string
    restarted: (n: number) => string
    states: Record<'watching' | 'checkDue' | 'canClose' | 'alarm' | 'closed', string>
    remaining: (time: string) => string
    elapsed: string
    readyToClose: string
    missed: string
    allChecked: string
    nextCheck: (at: string, left: string) => string
    checkLate: (late: string) => string
    windows: string
    windowLabel: (n: number, state: string) => string
    windowStates: Record<'done' | 'open' | 'missed' | 'pending', string>
    alarmAt: (time: string, note: string) => string
    alarmNote: string
    alarmNotePh: string
    alarmConfirm: string
    cancel: string
    resolve: string
    check: string
    close: string
    restart: string
    report: string
    history: string
    closedSummary: (watcher: string, checks: number, restarts: number) => string
    noLocation: string
    noWatcher: string
    alarmOpen: string
    notElapsed: string
    checksMissing: string
    closed: string
    started: (location: string, minutes: number) => string
    checked: (location: string, time: string) => string
    restartedMsg: (location: string, minutes: number) => string
    alarmRaised: (location: string) => string
    closedMsg: (location: string) => string
    overdue: (location: string, watcher: string) => string
  }
  /** ChptForkliftCapacity 堆高機負載換算 */
  forkliftCapacity: {
    title: string
    truck: string
    pick: string
    truckOption: (name: string, load: string, center: number) => string
    weight: string
    height: string
    depth: string
    center: string
    centerHint: string
    attachment: string
    noAttachment: string
    capacity: string
    baseAt: (load: string) => string
    centerAt: (center: string) => string
    attachmentNote: (name: string, weight: number, shift: number) => string
    utilization: string
    chart: string
    start: string
    ok: (pct: string) => string
    near: (pct: string) => string
    confirm: string
    reset: string
    history: string
    noTruck: string
    noWeight: string
    noCenter: string
    tooHigh: (height: string) => string
    overload: (weight: string, capacity: string) => string
    recorded: (id: string, pct: string) => string
  }
  /** ChptIlluminanceSurvey 照度量測 */
  illuminanceSurvey: {
    title: string
    area: string
    areaPh: string
    pick: string
    standard: string
    standardOption: (label: string, lux: number, uniformity: string) => string
    defaultStandards: Record<'storage' | 'general' | 'fine' | 'precision' | 'inspection', string>
    grid: string
    gridN: (rows: number, cols: number) => string
    unitNote: string
    point: (row: number, col: number) => string
    note: string
    notePh: string
    avg: string
    need: (lux: number) => string
    uniformity: string
    needU: (u: string) => string
    min: string
    max: string
    start: string
    progress: (n: number, total: number) => string
    pass: string
    failAvg: (avg: string, lux: string) => string
    failUni: (u: string, need: string) => string
    lowPoints: (n: number) => string
    sep: string
    record: string
    reset: string
    history: string
    noArea: string
    noStandard: string
    incomplete: string
    recorded: (area: string, avg: string) => string
    recordedFail: (area: string) => string
  }
  /** ChptColdStress 寒冷作業 */
  coldStress: {
    title: string
    temperature: string
    wind: string
    windChill: string
    risks: Record<'low' | 'moderate' | 'high' | 'veryHigh' | 'severe' | 'extreme', string>
    cease: string
    normal: (warmup: number) => string
    limited: (max: number, breaks: number, warmup: number) => string
    enter: string
    person: string
    personPh: string
    insideTitle: (n: number) => string
    nobody: string
    since: (time: string) => string
    exit: string
    elapsed: (time: string) => string
    left: (time: string) => string
    over: (time: string) => string
    warmingTitle: string
    warmingItem: (person: string, left: string) => string
    history: string
    stayed: (minutes: number) => string
    noPerson: string
    warmingUp: (person: string, left: string) => string
    inside: (person: string) => string
    notInside: (person: string) => string
    entered: (person: string) => string
    enteredLimit: (person: string, max: number) => string
    exited: (person: string, warmup: number) => string
    overdue: (person: string) => string
  }
  /** ChptRespiratorFit 呼吸防護具密合度測試 */
  respiratorFit: {
    title: string
    person: string
    personPh: string
    mask: string
    pick: string
    size: string
    maskTypes: Record<'halfMask' | 'fullFace', string>
    maskOption: (name: string, type: string) => string
    exercises: string
    defaultExercises: Record<'normal1' | 'deep' | 'sideToSide' | 'upDown' | 'talking' | 'grimace' | 'bending' | 'normal2', string>
    excluded: string
    factorOf: (exercise: string) => string
    overall: string
    threshold: (type: string, level: number) => string
    pickMask: string
    start: string
    progress: (n: number, total: number) => string
    pass: string
    fail: (level: number) => string
    record: string
    reset: string
    history: string
    validUntil: (date: string) => string
    statusNone: string
    statusFailed: string
    statusValid: (date: string) => string
    statusDueSoon: (date: string) => string
    statusExpired: (date: string) => string
    noPerson: string
    noMask: string
    incomplete: string
    recorded: (person: string, overall: number, due: string) => string
    recordedFail: (person: string, overall: number) => string
  }
  /** ChptChemExposure 化學品暴露評估 */
  chemExposure: {
    title: string
    chemical: string
    pick: string
    conc: string
    minutes: string
    minUnit: string
    add: string
    limits: (text: string) => string
    hint: (minutes: number) => string
    levels: Record<'ok' | 'action' | 'over', string>
    twa: string
    ofPel: (pel: string) => string
    peak: string
    sampled: string
    minOf: (minutes: number, shift: number) => string
    minLabel: (minutes: number) => string
    short: string
    stelOver: (stel: string) => string
    ceilingOver: (ceiling: string) => string
    samplesOf: (name: string) => string
    remove: string
    mixture: string
    empty: string
    ok: string
    action: (names: string) => string
    over: (names: string) => string
    mixtureOver: (value: string) => string
    sep: string
    noChemical: string
    noConc: string
    noMinutes: string
    overShift: string
    added: (name: string, twa: string, unit: string) => string
    addedOver: (name: string) => string
  }
  /** ChptSafetyDistance 光柵安全距離 */
  safetyDistance: {
    title: string
    machine: string
    machinePh: string
    approach: string
    approaches: Record<'normal' | 'parallel', string>
    lightCurtainMs: string
    stopMs: string
    resolution: string
    height: string
    actual: string
    factorNote: (factor: number) => string
    minDistance: string
    clamped: Record<'min100' | 'min500' | 'min850', string>
    diagram: string
    installed: string
    start: string
    enterActual: string
    ok: (margin: number) => string
    notOk: string
    tooClose: (min: number) => string
    resolutionTooCoarse: (max: number) => string
    heightOutOfRange: string
    maxStop: (ms: number) => string
    noStopFits: string
    record: string
    history: string
    compare: (actual: number, min: number) => string
    noMachine: string
    noTime: string
    noResolution: string
    noHeight: string
    noActual: string
    recorded: (machine: string) => string
    recordedFail: (machine: string) => string
  }
  /** ChptFallClearance 墜落淨空距離 */
  fallClearance: {
    title: string
    location: string
    locationPh: string
    worker: string
    optional: string
    device: string
    devices: Record<'lanyard' | 'srl', string>
    anchorHeight: string
    lanyard: string
    offset: string
    available: string
    assume: (dRing: string, stretch: string, margin: string) => string
    required: string
    compare: (available: string, spare: string) => string
    parts: Record<'freeFall' | 'deceleration' | 'stretch' | 'margin' | 'swing', string>
    start: string
    enterAvailable: string
    ok: string
    okWithWarnings: string
    notOk: string
    freeFallOver: (value: string, max: string) => string
    insufficient: (required: string) => string
    anchorBelowDRing: string
    swing: (drop: string) => string
    record: string
    history: string
    recordCompare: (available: string, required: string) => string
    noLocation: string
    noAnchor: string
    noLanyard: string
    noAvailable: string
    recorded: (location: string) => string
    recordedFail: (location: string) => string
  }
  /** ChptEyewashCheck 洗眼器／沖淋設備檢查 */
  eyewashCheck: {
    title: string
    summary: (due: number, failed: number) => string
    stations: string
    kinds: Record<'eyewash' | 'shower' | 'combo', string>
    statusNever: string
    statusFailed: string
    statusOk: (due: string) => string
    statusDueSoon: (due: string) => string
    statusOverdue: (due: string) => string
    pick: string
    checking: (name: string) => string
    items: string
    itemLabels: Record<'activated' | 'clearWater' | 'unobstructed' | 'signage' | 'covers' | 'noLeak', string>
    pass: string
    fail: string
    temp: string
    flow: string
    note: string
    optional: string
    criteria: (min: number, max: number, flow: number) => string
    measureIssues: Record<'tooCold' | 'tooHot' | 'lowFlow', string>
    sep: string
    left: (n: number) => string
    allOk: string
    willFail: (issues: string) => string
    record: string
    history: string
    noStation: string
    unchecked: string
    recorded: (name: string) => string
    recordedFail: (name: string) => string
  }
  /** ChptHoodVelocity 局部排氣控制風速 */
  hoodVelocity: {
    title: string
    hood: string
    hoodPh: string
    standard: string
    standards: Record<'organic' | 'specificGas' | 'particulate', string>
    type: string
    types: Record<'enclosing' | 'side' | 'down' | 'up', string>
    width: string
    height: string
    points: string
    hintFace: string
    hintCapture: string
    pointOf: (n: number) => string
    min: string
    required: (type: string, value: string) => string
    avg: string
    max: string
    flow: string
    start: string
    progress: (n: number, total: number) => string
    low: (n: number, required: string) => string
    ok: string
    record: string
    reset: string
    history: string
    compare: (min: string, required: string) => string
    noHood: string
    incomplete: string
    recorded: (hood: string, min: string) => string
    recordedFail: (hood: string, min: string, required: string) => string
  }
  /** ChptStackStrength 紙箱堆疊強度 */
  stackStrength: {
    title: string
    sku: string
    skuPh: string
    source: string
    formula: string
    measuredShort: string
    measured: string
    length: string
    width: string
    caliper: string
    ect: string
    weight: string
    layers: string
    layerUnit: string
    days: string
    dayUnit: string
    humidity: string
    pattern: string
    patterns: Record<'column' | 'interlock', string>
    overhang: string
    no: string
    yes: string
    maxLayers: string
    ratio: (ratio: string, safety: number) => string
    singleLayer: string
    diagram: (layers: number, max: string) => string
    bct: string
    effective: string
    load: string
    factors: string
    factorNames: Record<'days' | 'humidity' | 'pattern' | 'overhang', string>
    start: string
    ok: (layers: number) => string
    tooHigh: (layers: number, max: string) => string
    record: string
    history: string
    compare: (layers: number, max: string) => string
    noSku: string
    noBox: string
    noBoard: string
    noWeight: string
    noLayers: string
    recorded: (sku: string) => string
    recordedFail: (sku: string, max: string) => string
  }
  /** ChptWindStop 強風停工管制 */
  windStop: {
    title: string
    limitsText: (window: number, caution: number, stop: number, gust: number) => string
    states: Record<'noData' | 'normal' | 'caution' | 'stop', string>
    avg: (minutes: number) => string
    peak: string
    latest: string
    chart: (count: number) => string
    minutesAgo: (minutes: number) => string
    now: string
    speed: string
    gust: string
    gustOptional: string
    cautionLine: string
    stopLine: string
    add: string
    history: string
    gustShort: (value: string) => string
    start: string
    noData: (minutes: number) => string
    normal: string
    caution: string
    triggers: Record<'gust' | 'average', string>
    stopMsg: (reason: string, time: string) => string
    resumed: (minutes: number) => string
    added: (speed: string) => string
    noSpeed: string
    gustBelowSpeed: string
  }
  /** ChptGroundResistance 接地電阻量測 */
  groundResistance: {
    title: string
    point: string
    pointPh: string
    kinds: Record<'special' | 'type1' | 'type2' | 'type3' | 'lightning', string>
    limitText: (kind: string, limit: number) => string
    readings: string
    at: (percent: number) => string
    resistance: string
    spreadText: (spread: string, tolerance: number) => string
    chart: (r52: string, r62: string, r72: string) => string
    start: string
    unstable: (spread: string, tolerance: number) => string
    ok: (value: string, limit: number) => string
    over: (value: string, limit: number) => string
    record: string
    points: string
    lastResult: (value: string, limit: number) => string
    dueStates: Record<'never' | 'ok' | 'soon' | 'overdue', string>
    dueText: (date: string) => string
    history: string
    noPoint: string
    noReadings: string
    recorded: (name: string, value: string) => string
    recordedFail: (name: string, value: string, limit: number) => string
  }
  /** ChptLeakTest 壓降洩漏測試 */
  leakTest: {
    title: string
    conditions: string
    volume: string
    seconds: string
    secUnit: string
    limit: string
    fill: string
    serial: string
    serialPh: string
    p1: string
    p2: string
    verdicts: Record<'pass' | 'fail' | 'gross', string>
    rate: string
    dp: string
    maxDpText: (value: string) => string
    limitText: (value: number) => string
    chart: (dp: string, max: string) => string
    start: string
    msgPass: (rate: string, limit: number) => string
    msgFail: (rate: string, limit: number) => string
    msgGross: (p1: string, fill: number) => string
    record: string
    summary: string
    stats: Record<'total' | 'pass' | 'fail' | 'gross', string>
    yieldText: (value: string) => string
    history: string
    noSerial: string
    noConditions: string
    noReadings: string
    pressureRise: string
    recorded: (serial: string, rate: string) => string
    recordedFail: (serial: string, verdict: string) => string
  }
  /** ChptAirLeakCost 壓縮空氣洩漏成本 */
  airLeakCost: {
    title: string
    settings: string
    pressure: string
    specificPower: string
    hours: string
    hourUnit: string
    price: string
    location: string
    locationPh: string
    diameter: string
    leakPressure: string
    preview: (flow: string, cost: string) => string
    previewHint: string
    add: string
    hint: string
    summary: string
    openCount: (count: number) => string
    perYear: (cost: string) => string
    flowTotal: string
    power: string
    energy: string
    saved: (count: number, cost: string) => string
    list: string
    empty: string
    fix: string
    fixedOn: (date: string) => string
    noLocation: string
    noSize: string
    notFound: string
    alreadyFixed: string
    added: (tag: string, cost: string) => string
    fixedMsg: (tag: string, cost: string) => string
  }
  /** ChptHearingShift 聽力閾值偏移 */
  hearingShift: {
    title: string
    person: string
    personPh: string
    baselineOf: (date: string, id: string) => string
    noBaseline: string
    ears: { right: string; left: string }
    sep: string
    unitHint: string
    asBaseline: string
    avgLabel: string
    stsBadge: string
    recordableBadge: string
    baselineBadge: string
    noShiftBadge: string
    chart: string
    start: string
    fillHint: string
    firstTest: string
    recordableMsg: (ears: string, db: number) => string
    stsMsg: (ears: string, db: number) => string
    noShift: string
    record: string
    history: string
    noPerson: string
    incomplete: string
    outOfRange: string
    recorded: (person: string) => string
    recordedBaseline: (person: string) => string
    recordedSts: (person: string) => string
  }
  /** ChptMusterRoll 緊急疏散點名 */
  musterRoll: {
    title: string
    rosterCount: (n: number) => string
    start: string
    drillLabel: string
    drillBadge: string
    realBadge: string
    target: (n: number) => string
    counts: { safe: string; away: string; missing: string }
    search: string
    searchPh: string
    confirm: string
    point: string
    pick: string
    pickMore: (n: number) => string
    missingList: string
    noneMissing: string
    noArea: string
    markSafe: string
    markAway: string
    recent: string
    undo: string
    end: string
    history: string
    historyRow: (done: number, total: number, time: string) => string
    started: (n: number) => string
    progress: (n: number) => string
    overdue: (n: number, min: number) => string
    allSafe: (time: string) => string
    marked: (name: string, n: number) => string
    markedAway: (name: string, n: number) => string
    undone: (name: string) => string
    endedMissing: (n: number) => string
    ambiguous: (n: number) => string
    alreadyMsg: (name: string) => string
    noRoster: string
    notStarted: string
    notFound: string
    already: string
  }
  /** ChptLadderSetup 梯子架設角度 */
  ladderSetup: {
    title: string
    location: string
    locationPh: string
    length: string
    base: string
    landing: string
    baseRange: (min: string, ideal: string, max: string) => string
    checklist: string
    items: { feet: string; secured: string; condition: string; ground: string; clear: string }
    diagram: string
    angle: string
    height: string
    extension: string
    tooSteep: (max: number) => string
    tooShallow: (min: number) => string
    shortTop: (m: string) => string
    unchecked: (item: string) => string
    start: string
    badGeometry: string
    unsafeMsg: string
    pending: (n: number) => string
    okMsg: string
    record: string
    history: string
    pass: string
    fail: string
    noLocation: string
    noGeometry: string
    recordedOk: (where: string) => string
    recordedFail: (where: string, n: number) => string
  }
  /** ChptFirstAidKit 急救箱藥品效期 */
  firstAidKit: {
    title: string
    lastChecked: (date: string, by: string) => string
    neverChecked: string
    states: { ok: string; low: string; soon: string; expired: string }
    items: string
    qty: (qty: number, required: number, unit: string) => string
    expiry: (date: string, days: number) => string
    noExpiry: string
    renewedTag: string
    useOne: (name: string) => string
    addOne: (name: string) => string
    renew: string
    shopping: string
    nothingToBuy: string
    fillAll: string
    note: string
    notePh: string
    saveCheck: string
    saveChanges: string
    reset: string
    history: string
    sep: string
    renewedLog: (name: string) => string
    checkedOnly: string
    needRestock: (n: number) => string
    soonMsg: (n: number) => string
    allOk: string
    allOkUntil: (date: string) => string
    saved: string
    savedNeed: (n: number) => string
    badQty: string
    unknownItem: string
    noShelfLife: string
  }
  /** ChptLoneWorker 單獨作業定時回報 */
  loneWorker: {
    title: string
    summary: (active: number, alarms: number) => string
    name: string
    namePh: string
    location: string
    locationPh: string
    interval: string
    minutes: (n: number) => string
    start: string
    empty: string
    active: string
    states: { ok: string; due: string; overdue: string; panic: string; ended: string }
    nextIn: string
    lateBy: string
    every: (n: number) => string
    checks: (n: number) => string
    checkIn: string
    panic: string
    end: string
    history: string
    alarms: (n: number) => string
    started: (name: string, min: number) => string
    checkedIn: (name: string) => string
    panicMsg: (name: string, where: string) => string
    overdueMsg: (name: string, where: string) => string
    endedMsg: (name: string) => string
    noName: string
    noLocation: string
    notFound: string
    ended: string
    duplicate: string
  }
  /** ChptRadiationDose 輻射劑量累積 */
  radiationDose: {
    title: string
    person: string
    pickPerson: string
    personPh: string
    period: string
    hp10: string
    hp007: string
    record: string
    yearOf: (n: number) => string
    states: { ok: string; investigate: string; warn: string; over: string }
    ytd: string
    fiveYear: string
    skin: string
    chart: string
    headroom: (mSv: string) => string
    roster: (n: number) => string
    row: (ytd: string, five: string) => string
    empty: string
    start: string
    sep: string
    okMsg: string
    investigateMsg: (months: string, mSv: number) => string
    warnMsg: (n: number) => string
    overMsg: string
    recorded: (name: string, period: string) => string
    recordedAlert: (name: string, state: string) => string
    noPerson: string
    badPeriod: string
    badValue: string
    duplicate: string
  }
  /** ChptPressureVessel 壓力容器定期檢查 */
  pressureVessel: {
    title: string
    filter: string
    allKinds: string
    kinds: { vessel: string; boiler: string; valve: string; gauge: string }
    states: { ok: string; soon: string; overdue: string; failed: string; new: string }
    results: { pass: string; conditional: string; fail: string }
    every: (days: number) => string
    never: string
    dueIn: (date: string, days: number) => string
    overdueBy: (date: string, days: number) => string
    list: string
    empty: string
    inspect: string
    result: string
    noteOptional: string
    noteRequired: string
    notePh: string
    save: string
    cancel: string
    history: string
    passedMsg: (tag: string, date: string) => string
    conditionalMsg: (tag: string, date: string) => string
    failedMsg: (tag: string) => string
    notFound: string
    noNote: string
  }
  /** ChptSmedAnalysis 快速換模分析 */
  smedAnalysis: {
    title: string
    sums: { total: string; internal: string; external: string; after: string }
    types: { internal: string; external: string }
    convertibleShort: string
    nowBar: string
    afterBar: string
    steps: (n: number) => string
    empty: string
    typeOf: (name: string) => string
    remove: (name: string) => string
    name: string
    namePh: string
    seconds: string
    secUnit: string
    add: string
    lapHint: string
    lapStart: string
    lap: string
    lapStop: string
    stepN: (n: number) => string
    focus: string
    start: string
    meets: (after: string, target: number, pct: string) => string
    short: (after: string, gap: string, pct: string) => string
    added: (name: string) => string
    noName: string
    badTime: string
    notFound: string
  }
  /** ChptSpillResponse 化學品洩漏應變 */
  spillResponse: {
    title: string
    chemical: string
    chemicalPh: string
    volume: string
    unitL: string
    indoor: string
    sizes: { small: string; large: string }
    smallHint: (limit: number) => string
    largeHint: (limit: number) => string
    isolation: string
    isolationVal: (m: number) => string
    ppe: string
    ppes: { basic: string; chemical: string; scba: string }
    kit: string
    kits: { universal: string; acid: string; base: string; solvent: string; dry: string }
    noWater: string
    evacuate: string
    start: string
    steps: Record<'alert' | 'evacuate' | 'isolate' | 'ignition' | 'notify' | 'ppe' | 'contain' | 'neutralize' | 'absorb' | 'collect' | 'decon' | 'handover' | 'report', string>
    done: string
    doneAt: (time: string) => string
    elapsed: string
    progress: (done: number, total: number) => string
    next: (step: string) => string
    completed: (time: string) => string
    escalated: string
    started: (name: string) => string
    checked: (step: string) => string
    reset: string
    cancel: string
    pick: string
    noChemical: string
    badVolume: string
    notStarted: string
    order: (step: string) => string
  }
  /** ChptMtbfTracker 設備故障間隔 */
  mtbfTracker: {
    title: string
    filter: string
    allAssets: string
    period: string
    periods: (days: number) => string
    kpi: { failures: string; mtbf: string; mttr: string; availability: string }
    hours: string
    asset: string
    assetPh: string
    cause: string
    causePh: string
    logDown: string
    openTitle: (n: number) => string
    downFor: (h: string) => string
    up: string
    topCauses: string
    causeRow: (count: number, h: string) => string
    recent: string
    empty: string
    ongoing: string
    duration: (h: string) => string
    meets: (pct: string, target: string) => string
    below: (pct: string, target: string) => string
    downNow: (n: number) => string
    noFailure: (days: number) => string
    wentDown: (name: string, cause: string) => string
    wentUp: (name: string, h: string) => string
    noAsset: string
    noCause: string
    alreadyDown: (name: string) => string
    notDown: string
  }
  /** ChptExtinguisherCheck 滅火器檢查 */
  extinguisherCheck: {
    title: string
    types: { abc: string; co2: string; water: string; foam: string }
    states: { out: string; overdue: string; soon: string; ok: string }
    kinds: { monthly: string; annual: string; hydro: string }
    items: { gauge: string; weight: string; pin: string; hose: string; access: string; label: string; body: string }
    dueText: (kind: string, days: number) => string
    doMonthly: string
    doService: (kind: string) => string
    replaced: string
    formHint: string
    note: string
    notePh: string
    savePass: string
    saveFail: string
    cancel: string
    empty: string
    summaryBad: (out: number, overdue: number) => string
    summarySoon: (n: number) => string
    summaryOk: (n: number) => string
    passed: (location: string) => string
    failed: (location: string, note: string) => string
    serviced: (location: string, kind: string) => string
    restored: (location: string) => string
    notFound: string
    outOfService: (location: string) => string
    noNote: string
  }
  /** ChptSafetyCross 安全十字 */
  safetyCross: {
    title: string
    prev: string
    next: string
    monthLabel: (year: number, month: number) => string
    counters: { lostFree: string; recordableFree: string }
    daysUnit: string
    goal: (goal: number, pct: number) => string
    levels: { safe: string; nearMiss: string; firstAid: string; recordable: string; lostTime: string }
    unrecorded: string
    future: string
    dayLabel: (day: number, state: string) => string
    editTitle: (date: string) => string
    levelOf: (date: string) => string
    note: string
    notePh: string
    save: string
    monthLost: (n: number) => string
    monthRecordable: (n: number) => string
    unrecordedLeft: (n: number) => string
    monthSafe: string
    marked: (date: string, level: string) => string
    futureDay: string
    badDate: string
  }
  /** ChptCylinderStore 氣瓶管理 */
  cylinderStore: {
    title: string
    classes: { flammable: string; oxidizer: string; toxic: string; corrosive: string; inert: string }
    statuses: { full: string; inUse: string; empty: string }
    totals: (full: number, inUse: number, empty: number) => string
    cylId: string
    cylIdPh: string
    gas: string
    gasPh: string
    zone: string
    zonePh: string
    receiveBtn: string
    load: (n: number, capacity: number | null) => string
    emptyZone: string
    statusOf: (id: string) => string
    secured: string
    cap: string
    returnBtn: string
    issues: { unsecured: (id: string) => string; noCap: (id: string) => string; returnDue: (id: string) => string; notAllowed: (id: string) => string; mixed: (a: string, b: string) => string; overCapacity: (n: number, capacity: number) => string }
    summaryBad: (severe: number, total: number) => string
    summaryWarn: (n: number) => string
    summaryOk: (n: number) => string
    received: (id: string, zone: string) => string
    returned: (id: string, zone: string) => string
    noId: string
    duplicate: (id: string) => string
    noGas: string
    noZone: string
    notAllowedHere: (gas: string, zone: string) => string
    notFound: string
    notEmpty: (id: string) => string
  }
  /** ChptInsulationTest 絕緣電阻量測 */
  insulationTest: {
    title: string
    equipment: string
    equipmentPh: string
    windings: { random: string; form: string; legacy: string }
    spec: (rated: number, winding: string, min: number) => string
    testVoltage: string
    testVoltageHint: (lo: number, hi: number) => string
    temp: string
    r30: string
    r1: string
    r10: string
    optional: string
    corrected: string
    pi: string
    dar: string
    drop: string
    notApplicable: string
    start: string
    verdicts: { pass: string; caution: string; fail: string }
    verdictText: { pass: (v: number) => string; caution: (v: number) => string; fail: (v: number) => string }
    reasons: { lowIr: (v: number, min: number) => string; lowPi: (pi: number, min: number) => string; lowDar: (v: number) => string; questionableDar: (v: number) => string; drop: (pct: number) => string; noIndex: string }
    record: string
    list: string
    history: string
    never: string
    lastText: (r1c: number, pi: number | null, date: string) => string
    recorded: (name: string, verdict: string) => string
    noEquipment: string
    noReadings: string
    badVoltage: string
  }
  /** ChptThermography 紅外線熱影像巡檢 */
  thermography: {
    title: string
    point: string
    pointPh: string
    components: { breaker: string; busbar: string; cable: string; connection: string; motor: string; transformer: string; other: string }
    maxTempText: (v: number) => string
    refKind: string
    refKinds: { similar: string; ambient: string }
    hot: string
    refSimilar: string
    refAmbient: string
    load: string
    note: string
    notePh: string
    delta: string
    corrected: string
    priorities: { p0: string; p1: string; p2: string; p3: string; p4: string }
    actions: { p0: string; p1: string; p2: string; p3: string; p4: string }
    start: string
    overMax: (v: number) => string
    lowLoad: (v: number) => string
    record: string
    open: (n: number) => string
    openEmpty: string
    findingText: (delta: number, due: string) => string
    dueText: (date: string) => string
    dueNow: string
    resolveBtn: string
    points: string
    never: string
    lastText: (delta: number, date: string) => string
    recorded: (name: string, label: string) => string
    resolved: (name: string) => string
    noPoint: string
    noReadings: string
    notFound: string
    alreadyResolved: string
  }
  /** ChptTrailerSeal 貨櫃封條核對 */
  trailerSeal: {
    title: string
    modes: { seal: string; verify: string }
    trailer: string
    trailerConfirm: string
    trailerPh: string
    destination: string
    destinationPh: string
    shipment: string
    shipmentPh: string
    expectedCount: (n: number) => string
    sealNo: string
    sealPh: string
    addBtn: string
    pendingSeals: (n: number) => string
    sealCount: (n: number) => string
    noPending: string
    removeSeal: (s: string) => string
    damaged: string
    finishBtn: string
    verifyBtn: string
    statuses: { sealed: string; verified: string; exception: string }
    records: string
    noRecords: string
    startSeal: string
    startVerify: string
    sealed: (trailer: string, n: number) => string
    verified: (s: string) => string
    exception: (trailer: string, n: number) => string
    issues: { trailer: (found: string, expected: string) => string; missing: (s: string) => string; unexpected: (s: string) => string; damaged: string }
    noTrailer: string
    noSeal: string
    sealUsed: (s: string, id: string) => string
    sealDuplicate: (s: string) => string
    trailerBusy: (trailer: string, id: string) => string
    notFound: string
    notSealed: string
  }
  /** ChptFilterDp 濾網壓差 */
  filterDp: {
    title: string
    filter: string
    filterPh: string
    dp: string
    recordBtn: string
    states: { none: string; ok: string; watch: string; change: string; drop: string }
    loadText: (n: number) => string
    meter: (name: string) => string
    trend: (name: string) => string
    noReadings: string
    changeNow: string
    needMore: string
    stable: string
    dueText: (date: string, days: number, slope: number) => string
    dropText: string
    replaceBtn: string
    start: string
    summaryOk: string
    summaryWarn: (n: number) => string
    summaryBad: (n: number) => string
    recorded: (name: string, dp: number, load: number) => string
    changeMsg: (name: string, dp: number) => string
    droppedMsg: (name: string) => string
    replaced: (name: string, dp: number) => string
    noFilter: string
    noReading: string
  }
  badgeLogin: {
    region: string
    prompt: string
    hint: string
    manualLabel: string
    manualPlaceholder: string
    login: string
    logout: string
    looking: string
    current: string
    since: (time: string) => string
    idleIn: (seconds: number) => string
    switchTitle: (from: string, to: string) => string
    confirmSwitch: string
    cancel: string
    unknown: (code: string) => string
    invalid: (code: string) => string
    failed: string
    loginAnnounce: (name: string) => string
    logoutAnnounce: (name: string) => string
    idleAnnounce: (name: string) => string
  }
  authorize: {
    title: string
    reason: string
    reasonRequired: string
    note: string
    notePlaceholder: string
    noteRequired: string
    credential: string
    credentialPlaceholder: string
    credentialRequired: string
    scanHint: string
    submit: string
    verifying: string
    cancel: string
    denied: string
    self: string
    failed: string
    attemptsLeft: (n: number) => string
    locked: (seconds: number) => string
    authorized: (name: string) => string
  }
  /** 三色燈號（ChptTowerLight） */
  towerLight: {
    colors: { red: string; yellow: string; green: string; blue: string; white: string }
    modes: { on: string; blink: string; fast: string; off: string }
    lamp: (color: string, mode: string, meaning?: string) => string
    summary: (label: string, parts: string[]) => string
    allOff: string
    buzzer: string
    region: string
  }
  /** 已套用的篩選：群組名稱、移除鈕名稱、報讀、清除全部、展開 / 收合 */
  activeFilters: {
    label: string
    remove: (filter: string) => string
    removed: (filter: string) => string
    cleared: string
    clearAll: string
    more: (count: number) => string
    less: string
    /** 欄位名稱與值之間的分隔（產線：SMT-1） */
    separator: string
  }
  /** 長按確認按鈕（ChptHoldButton） */
  tallyCounter: {
    region: string
    total: string
    yield: string
    undo: string
    undoLast: (label: string) => string
    reset: string
    confirmReset: (total: number) => string
    confirm: string
    cancel: string
    button: (label: string, count: number, hotkey: string) => string
    counted: (label: string, count: number, total: number) => string
    undone: (label: string, count: number) => string
    resetDone: string
    targetReached: (target: number) => string
    hotkeyCount: string
    hotkeyUndo: string
  }
  holdButton: {
    hint: (seconds: string) => string
    confirmAgain: string
    confirmed: string
  }
  exportMenu: {
    button: string
    title: string
    format: string
    scope: string
    csv: string
    xlsx: string
    page: (count: number) => string
    all: (count?: number) => string
    selected: (count: number) => string
    submit: string
    cancel: string
    exporting: string
    preparing: string
    loaded: (loaded: number, total?: number) => string
    done: (count: number) => string
    canceled: string
    failed: string
    empty: string
    progress: string
    failedWith: (message: string) => string
  }
  /** 期間切換：單位名稱、上一期 / 下一期 / 本期按鈕、週次與季的標籤 */
  periodPicker: {
    label: string
    unit: string
    units: { day: string; week: string; month: string; quarter: string; year: string }
    prev: { day: string; week: string; month: string; quarter: string; year: string }
    next: { day: string; week: string; month: string; quarter: string; year: string }
    current: { day: string; week: string; month: string; quarter: string; year: string }
    week: (year: number, week: number) => string
    quarter: (year: number, quarter: number) => string
  }
  floatButton: { label: string }
  idleTimeout: {
    title: string
    message: (time: string) => string
    duration: (seconds: number) => string
    continue: string
    logout: string
    remaining: (time: string) => string
    timedOut: string
  }
  bulkActionBar: {
    label: string
    actions: string
    selected: (n: number) => string
    selectAll: (n: number) => string
    clear: string
    cleared: string
  }
  notificationBell: {
    title: string
    bell: (unread: number) => string
    filter: string
    all: string
    unread: string
    unreadPrefix: string
    markRead: (title: string) => string
    markAllRead: string
    empty: string
    emptyUnread: string
    newOne: (title: string) => string
    newMany: (n: number) => string
  }
  /** 背景作業中心 */
  jobCenter: {
    title: string
    /** 觸發按鈕的名稱（含進行中數量） */
    trigger: (active: number) => string
    clearFinished: string
    empty: string
    status: { queued: string; running: string; success: string; error: string; cancelled: string }
    /** 「處理中 45%」 */
    percent: (status: string, value: number) => string
    progress: (title: string) => string
    cancel: (title: string) => string
    retry: (title: string) => string
    dismiss: (title: string) => string
    done: (title: string) => string
    failed: (title: string) => string
  }
  /** 密碼強度 */
  passwordStrength: {
    title: string
    /** 強度 0–4 的名稱 */
    levels: [string, string, string, string, string]
    /** 「密碼強度：普通」 */
    summary: (level: string) => string
    rulesTitle: string
    met: string
    unmet: string
    rules: { length: (n: number) => string; lower: string; upper: string; digit: string; symbol: string }
    warnings: { common: string; sequence: string; repeat: string; short: string }
  }
  /** 相對時間：45 秒內顯示的文字 */
  relativeTime: { justNow: string }
  /** 自動更新控制：立即更新、狀態文字、間隔選項 */
  refreshControl: {
    label: string
    refresh: string
    auto: string
    off: string
    seconds: (n: number) => string
    minutes: (n: number) => string
    updated: string
    never: string
    updating: string
    refreshed: string
    failed: string
    retrying: string
    paused: { hidden: string; offline: string; manual: string }
  }
  /** 頭像群組：群組名稱、「+N」按鈕補充說明、其餘成員清單名稱 */
  avatarGroup: { label: string; more: (count: number) => string; rest: string }
  tagList: { label: string; more: (count: number) => string; rest: string }
  /** 清單＋明細：清單與明細的名稱、返回、沒選 / 沒資料時的提示 */
  masterDetail: { list: string; detail: string; back: string; empty: string; listEmpty: string }
  /** 欄位設定：按鈕、面板標題、順序清單名稱、顯示幾欄、固定左右、鎖定、重設 */
  columnSettings: {
    button: string
    title: string
    list: string
    reset: string
    resetDone: string
    shown: (visible: number, total: number) => string
    pinStart: (label: string) => string
    pinEnd: (label: string) => string
    locked: string
  }
  /** 快捷鍵符號給螢幕閱讀器念的名稱（⌘ → Command） */
  kbd: { command: string; control: string; option: string; shift: string; enter: string; up: string; down: string; left: string; right: string }
  /** 快捷鍵說明：標題、開啟說明的快捷鍵說明、搜尋、沒有 / 找不到、「或」、未分組的組名 */
  shortcutHelp: { title: string; open: string; search: string; empty: string; noMatch: string; or: string; general: string }
  searchInput: {
    placeholder: string
    label: string
    clear: string
    recent: string
    clearRecent: string
    removeHint: string
    removed: (term: string) => string
    results: (count: number) => string
  }
  /** 版面骨架：跳到主要內容、側欄收合鈕、窄螢幕抽屜 */
  appShell: { skip: string; collapse: string; expand: string; openMenu: string; closeMenu: string; menu: string }
  popconfirm: { message: string }
  fileList: {
    label: string
    empty: string
    preview: (name: string) => string
    download: (name: string) => string
    remove: (name: string) => string
    confirmRemove: (name: string) => string
    confirm: string
    cancel: string
    removed: (name: string) => string
    kinds: Record<'image' | 'pdf' | 'sheet' | 'doc' | 'slide' | 'archive' | 'video' | 'audio' | 'text' | 'cad' | 'other', string>
  }
  progress: { label: string }
  qrcode: {
    generating: string
    regenerate: string
    expired: string
    tooLong: string
    empty: string
    label: (value: string) => string
  }
  rate: {
    label: string
    star: (n: number) => string
  }
  result: {
    success: string
    error: string
    warning: string
    info: string
    forbidden: string
    notFound: string
    serverError: string
  }
  splitter: { label: string }
  slider: { rangeStart: string; rangeEnd: string; rangeSep: string }
  statistic: {
    up: (delta: string) => string
    down: (delta: string) => string
    flat: string
    better: string
    worse: string
  }
  steps: {
    done: string
    process: string
    pending: string
    error: string
  }
  table: {
    expand: string
    row: (n: number) => string
    resize: (title: string) => string
    selectRow: (label: string) => string
    summary: string
    columns: string
    columnSettings: string
    resetColumns: string
    /** 沒給 ariaLabel 時捲動區的名稱 */
    label: string
    clearSearch: string
    /** 本地搜尋後報讀的符合筆數 */
    searchResults: (n: number) => string
    /** 行內編輯：可編輯格子的名稱 */
    editCell: (title: string, value: string) => string
    invalidNumber: string
    invalidValue: string
    /** 有資料，但都不符合搜尋、篩選 */
    noMatch: string
    /** 分組 */
    group: {
      count: (n: number) => string
      /** 從上一頁接下來的 */
      continued: string
      select: (name: string) => string
      collapseAll: string
      expandAll: string
    }
    /** 欄名旁的篩選 */
    filter: {
      open: (title: string, active: boolean) => string
      search: string
      /** 沒有資料的那一項 */
      blank: string
      min: string
      max: string
      from: string
      to: string
      contains: string
      /** 找到幾項，只看它們 */
      onlyFound: (n: number) => string
      /** 只看沒有資料的 */
      onlyBlank: string
      /** 現有的資料從哪裡到哪裡 */
      bounds: (from: string, to: string) => string
      /** 上方列出來的條件：勾了哪幾項、勾了很多項、包含哪些字、一個範圍 */
      joined: (names: string[]) => string
      picked: (n: number) => string
      including: (text: string) => string
      atLeast: (value: string) => string
      atMost: (value: string) => string
      since: (date: string) => string
      until: (date: string) => string
      between: (from: string, to: string) => string
    }
  }
  timePicker: {
    now: string
    hour: string
    minute: string
    second: string
    choose: (label: string) => string
    chooseTime: string
    /** 時間區間 */
    rangeStart: string
    rangeEnd: string
    /** 結束早於開始（跨午夜）時的標記 */
    nextDay: string
    /** 區間長度，例如「9 小時 30 分」 */
    duration: (hours: number, minutes: number) => string
  }
  toast: { label: string; close: string }
  tour: {
    close: string
    prev: string
    finish: string
    step: (current: number, total: number, title: string) => string
    next: string
  }
  transfer: {
    source: string
    target: string
    add: string
    remove: string
    moved: (n: number, to: string) => string
    selectAll: (title: string) => string
    search: (title: string) => string
  }
  upload: {
    drop: string
    dragBefore: string
    clickToSelect: string
    fileList: string
    button: string
    /** 多個項目之間的分隔（「、」/「, 」） */
    listSeparator: string
    accept: (types: string) => string
    maxSize: (size: string) => string
    reachedMaxCount: (n: number) => string
    maxCount: (n: number) => string
    invalidType: (accept: string) => string
    tooLarge: (size: string) => string
    tooMany: (n: number) => string
    failed: string
    retry: (name: string) => string
    cancelUpload: (name: string) => string
    remove: (name: string) => string
    progress: (name: string) => string
    hintSeparator: string
  }
  dropOverlay: { title: string; titleCount: (n: number) => string }
  image: {
    failed: string
    failedWithAlt: (alt: string) => string
    preview: string
    previewWithAlt: (alt: string) => string
  }
  tag: {
    close: string
    closeWithLabel: (label: string) => string
  }
  fixedTable: {
    selectAll: string
    pin: (title: string) => string
    unpin: (title: string) => string
    filter: (title: string, active: boolean) => string
  }
  tree: {
    loadFailed: string
    retry: string
    retryLabel: (label: string) => string
  }
  treeSelect: {
    options: string
  }
  chart: {
    noData: string
    resetZoom: string
    /** 縮放的按鍵；接在圖表的說明後面 */
    zoomKeys: string
    zoomedTo: (from: string, to: string) => string
    zoomedOut: string
    legend: string
    legendToggle: string
    statusLegend: string
    others: string
    target: string
    mean: string
    total: string
    show: (label: string) => string
    hide: (label: string) => string
    titled: (name: string, text: string) => string
    empty: (name: string) => string
    records: (n: number) => string
    items: (n: number) => string
    othersCount: (label: string, n: number) => string
    membersTotal: (n: number) => string
    listSeparator: string
    clauseSeparator: string
    range: (from: string, to: string) => string
    outOfSpec: string
    days: (n: number) => string
    hours: (n: number) => string
    minutes: (n: number) => string
    hoursDecimal: (n: string) => string
    timeFormat: { monthOfYear: string; month: string; year: string }
    layerTypes: Record<string, string>
    faceted: string
    gridFaceted: string
    facet: (n: number) => string
    showAllSeries: string
    hiddenSeriesCount: (n: number) => string
    seriesShown: (label: string) => string
    seriesHidden: (label: string) => string
    facetStat: (name: string, stat: string) => string
    facetStats: { sum: string; mean: string; max: string; min: string; last: string }
    facetSort: string
    facetSortNone: string
    facetSortDesc: string
    facetSortAsc: string
    facetExpand: (name: string) => string
    facetBack: string
    facetPrev: string
    facetNext: string
    facetAll: string
    facetKeys: string
    /** 散佈類的圖：Shift 加方向鍵框選 */
    boxKeys: string
    updatedAgo: (ago: string) => string
    staleData: (ago: string) => string
  }
  dualAxis: {
    title: string
    keyHint: string
    summary: (title: string, series: string, from: string, to: string) => string
    reading: (label: string, value: string) => string
    position: (reading: string, x: string, i: number, n: number) => string
    more: (n: number) => string
  }
  facetedChart: {
    keyHint: string
    /** 不能釘選、沒有事件時 */
    keyHintPlain: string
    pinned: (x: string) => string
    unpin: (x: string) => string
    unpinned: string
    eventCompare: (event: string) => string
    eventCleared: string
    beforeAfter: (before: string, after: string) => string
    expanded: (facet: string) => string
  }
  boxPlot: {
    title: string
    /** points：圖上有畫出資料點（可以逐點看） */
    summary: (groups: number, widest: string, iqr: string, points?: boolean) => string
    n: string
    max: string
    median: string
    min: string
    sd: string
    iqr: string
    outliers: string
    outlierCount: (n: number) => string
    outlierMark: string
    group: (n: number, median: string, q1: string, q3: string, outliers: number) => string
    clear: string
    cleared: string
    selectHint: string
    selectedOne: (label: string, median: string, iqr: string) => string
    compare: (b: string, a: string, median: string, mean: string, iqrRatio: string | null, overlap: boolean) => string
    probe: (value: string) => string
    probeLive: (value: string, label: string, share: string) => string
    probeKeyHint: string
  }
  capability: {
    title: string
    good: string
    warning: string
    critical: string
    n: string
    sigmaOverall: string
    sigmaWithin: string
    ppmObserved: string
    ppmExpected: string
    summary: (n: number, mean: string, cpk: string, status: string, ppk: string) => string
    bin: (from: string, to: string, count: number, outOfSpec: boolean) => string
    rangeTitle: string
    rangeSpan: (lo: string, hi: string) => string
    rangeCount: (n: number, pct: string) => string
    rangeMean: (mean: string) => string
    rangeOut: (n: number) => string
    rangeHint: string
    rangeKeyHint: string
    clearRange: string
    rangeCleared: string
    dragSpec: (label: string) => string
    specSet: (label: string, value: string, cpk: string) => string
  }
  controlChart: {
    title: (type: string) => string
    types: Record<string, [string, string]>
    rule: (n: number, text: string) => string
    rules: Record<number, string>
    summary: (n: number, cl: string, ucl: string, lcl: string, outCount: number) => string
    sampleSize: (n: number) => string
    subgroupSize: (n: number) => string
    violations: (rules: number[]) => string
    prevViolation: string
    nextViolation: string
    noViolation: string
    violationCount: (n: number) => string
    showing: (from: number, to: number, total: number) => string
    resetZoom: string
    zoomHint: string
    zoomReset: string
    clear: string
    cleared: string
    selected: (label: string, value: string, rules: number[]) => string
  }
  pareto: {
    loading: string
    empty: string
    statistics: string
    totalCount: string
    types: string
    max: string
    count: string
    cumulative: string
    cumulativeAxis: string
    threshold: string
    thresholdSetting: string
    top3: string
    colon: string
    keyHint: string
    share: (pct: string) => string
    barText: (name: string, count: string, pct: string, cumulative: string) => string
    summary: (n: number, first: string, top3: string) => string
    selectionSummary: (n: number, total: string, pct: string) => string
    clearSelection: string
    selectedItem: (name: string) => string
    deselectedItem: (name: string) => string
    selectionCleared: string
    more: (n: number) => string
  }
  horizontalBar: {
    title: string
    summary: (n: number, first: string, value: string) => string
    rank: (n: number) => string
    share: (pct: string) => string
    separator: string
    selectedMark: string
    unselectedMark: string
    keyHint: string
    rowText: (label: string, value: string) => string
    collapse: (n: number) => string
    expandedText: (n: number) => string
    collapsedText: (n: number) => string
  }
  pie: {
    title: string
    back: string
    separator: string
    selectedMark: string
    unselectedMark: string
    keyHint: string
    sliceText: (label: string, value: string, pct: string) => string
    selectedCount: (n: number) => string
    drillText: (label: string, n: number) => string
    backText: (label: string) => string
  }
  sparkline: {
    title: string
    summary: (n: number, first: string, last: string, max: string, min: string) => string
    vsPrev: (delta: string) => string
    vsSelected: (label: string, delta: string) => string
    selectedPoint: (label: string, value: string) => string
    cleared: string
    keyHint: string
  }
  gauge: {
    title: string
    gap: (d: string) => string
    vsPrevious: (d: string) => string
    targetHandle: string
  }
  gantt: {
    title: string
    empty: string
    today: string
    help: string
    helpRows: string
    helpEnd: string
    statuses: { planned: string; running: string; done: string; delayed: string }
    summary: (rows: number, tasks: number) => string
    span: (start: string, end: string) => string
    row: string
    status: string
    time: string
    start: string
    end: string
    duration: string
    progress: string
    critical: (n: number, end: string) => string
    criticalOnly: string
    slack: (duration: string) => string
    noSlack: string
    overdue: (n: number) => string
    overdueBy: (duration: string) => string
    conflicts: (n: number) => string
    conflictWith: (name: string, duration: string) => string
    prevOverdue: string
    nextOverdue: string
    prevConflict: string
    nextConflict: string
    checks: string
  }
  stateTimeline: {
    title: string
    states: { run: string; idle: string; maintenance: string; down: string }
    unknown: string
    utilization: string
    downtime: string
    good: string
    warning: string
    critical: string
    downCount: (duration: string, n: number) => string
    summary: (machines: number, worst: string) => string
    worst: (row: string, pct: string) => string
    ongoing: string
    segment: (row: string, state: string, range: string, duration: string) => string
    statePanelTitle: (state: string) => string
    shareOf: (duration: string, pct: string) => string
    rowDetailTitle: (row: string) => string
    mttrMtbf: (mttr: string, mtbf: string) => string
    close: string
    showAll: string
    highlighted: (state: string) => string
    highlightCleared: string
    rowSelected: (row: string) => string
    rowCleared: string
    noneOfState: (state: string) => string
    selectHint: string
  }
  statusScatter: {
    title: string
    selected: (n: number) => string
    summary: string
    clearSelection: string
    cleared: string
    keyHint: string
    /** 鍵盤的十字線旁邊沒有點 */
    nothing: string
  }
  waterfall: {
    title: string
    increase: string
    decrease: string
    startTotal: string
    subtotal: string
    summary: (from: string, to: string, biggest: string) => string
    biggest: (label: string, value: string) => string
    shareOfStart: (pct: string) => string
    change: (from: string, to: string) => string
    clear: string
    cleared: string
    rangeHint: string
    rangeLabel: (first: string, last: string) => string
    rangeSummary: (range: string, n: number, sum: string, share: string) => string
    shareParen: (pct: string) => string
  }
  viewer: {
    layers: (n: number) => string
    layer: (n: number) => string
    shapes: (n: number) => string
    zoom: (pct: string) => string
    mm: string
    inch: string
    zoomIn: string
    zoomOut: string
    resetView: string
    /** 畫布的名稱與鍵盤說明；size 是板子的大小，還沒載入時是空的 */
    canvas: (size: string) => string
    toggleMoves: string
    retry: string
    loading: string
    loadingLayers: (n: number) => string
    rendering: string
    missingSource: string
    noCoordinates: string
    noInput: string
    allFailed: string
    notMounted: string
    zeroSize: string
    gerberBehaviors: { region: string; draw: string; flash: string; drill: string; slot: string; move: string }
    pcbTypes: { outline: string; trace: string; pad: string; via: string; region: string; silk: string; component: string }
  }
  excelExporter: {
    button: string
    noData: string
    exportFile: string
    exporting: string
    settings: string
    filename: string
    filenamePlaceholder: string
    sheetName: string
    sheetNamePlaceholder: string
    columns: string
    deselectAll: string
    selected: (n: number, total: number) => string
    confirm: string
  }
  excelUploader: {
    button: string
    uploading: string
    notExcel: string
    noSheets: string
    readFailed: string
  }
  importWizard: {
    steps: { upload: string; map: string; review: string; done: string }
    dropHint: string
    choose: string
    formats: (maxRows: number) => string
    template: string
    templateFile: string
    reading: string
    errors: {
      tooLarge: (mb: number) => string
      unsupported: string
      empty: string
      tooManyRows: (max: number) => string
      readFailed: string
    }
    map: {
      file: (name: string, rows: number) => string
      sheet: string
      field: string
      column: string
      skip: string
      sample: (value: string) => string
      required: string
      requiredMissing: (fields: string) => string
      ignored: (columns: string) => string
    }
    review: {
      summary: (total: number, valid: number, invalid: number) => string
      filter: string
      all: string
      onlyErrors: string
      line: string
      table: string
      skipInvalid: (invalid: number, valid: number) => string
      downloadErrors: string
      errorFile: string
      errorHeaders: { line: string; field: string; value: string; message: string }
      previewLimited: (shown: number, total: number) => string
      allValid: string
      noRows: string
    }
    submit: (count: number) => string
    importing: string
    importFailed: string
    done: { title: (count: number) => string; skipped: (count: number) => string; again: string }
    back: string
    next: string
    validation: {
      required: string
      notNumber: string
      notInteger: string
      notDate: string
      notBoolean: string
      invalidOption: (options: string) => string
      duplicate: (line: number) => string
      invalid: string
      booleanTrue: string
      booleanFalse: string
      listSeparator: string
    }
  }
  excelEditor: {
    functions: Record<string, string>
    title: string
    undo: string
    redo: string
    cut: string
    copy: string
    paste: string
    bold: string
    italic: string
    underline: string
    alignLeft: string
    alignCenter: string
    alignRight: string
    insertRow: string
    insertRowShort: string
    insertColumn: string
    insertColumnShort: string
    deleteRow: string
    deleteRowShort: string
    deleteColumn: string
    deleteColumnShort: string
    merge: string
    sortAsc: string
    sortDesc: string
    clear: string
    freeze: string
    freezeShort: string
    unfreeze: string
    unfreezeShort: string
    applyFormat: string
    numberFormat: string
    activeCell: string
    insertFunction: string
    formulaBar: string
    formulaPlaceholder: string
    chooseFunction: string
    addSheet: string
    removeSheet: string
    /** 表格裡的 Tab 是移到旁邊那格：告訴使用者怎麼用鍵盤離開 */
    leaveHint: string
    leaveReady: string
    /** 走到這一格時唸出來的 */
    cell: (ref: string, text: string) => string
    /** 尋找與取代 */
    find: {
      title: string
      text: string
      prev: string
      next: string
      /** at 是 0：沒有停在找到的格子上 */
      count: (at: number, total: number) => string
      /** 報讀停在哪一格、裡面是什麼 */
      where: (cell: string, text: string, at: number, total: number) => string
      none: string
      exact: string
      whole: string
      wholeShort: string
      formulas: string
      formulasShort: string
      within: (range: string) => string
      more: string
      to: string
      replace: string
      replaceAll: string
      /** left：公式算出來的、套了格式才有的，沒有換 */
      replaced: (count: number, left: number) => string
      /** 停著的這一格不能取代 */
      fixed: string
      undo: string
    }
    formats: { general: string; integer: string; decimal2: string; thousands: string; thousandsDecimal: string; percent: string; percentDecimal: string; date: string; dateTime: string; time: string; duration: string }
    /** 名稱框打位址跳過去；報讀：沒有這一格 */
    goTo: string
    noCell: (address: string) => string
    autoSum: string
    /** 報讀：Σ 寫好了幾格，在哪裡（右邊、下面都有的是兩段） */
    totalled: (count: number, places: string[]) => string
    /** 報讀：用鍵盤選到哪裡，和它的平均值、個數、加總 */
    selected: (range: string, stats: string[]) => string
    /** 選好幾格時下面顯示的；errors 是裡面有幾格錯誤值 */
    summary: {
      label: string
      names: { average: string; count: string; numbers: string; min: string; max: string; sum: string; errors: string }
      copy: (name: string) => string
      copied: (name: string, text: string) => string
    }
    /** 右鍵選單 */
    menu: {
      cut: string
      copy: string
      paste: string
      pasteValues: string
      /** 選了幾列就插入幾列 */
      insertRows: (count: number) => string
      insertRowsBelow: (count: number) => string
      insertColumns: (count: number) => string
      insertColumnsRight: (count: number) => string
      /** 把複製、剪下的插進來。rows：是整列的，不然是整欄 */
      insertClip: (count: number, rows: boolean, cut: boolean) => string
      /** 第幾列到第幾列；只有一列時兩個一樣 */
      deleteRows: (from: number, to: number) => string
      deleteColumns: (from: string, to: string) => string
      clear: string
      clearFormats: string
      merge: string
      unmerge: string
      fitColumns: string
      fitRows: string
      freezeRows: (last: number) => string
      freezeColumns: (last: string) => string
      /** 上面幾列、左邊幾欄；有一個可能是 0 */
      freezeCells: (rows: number, cols: number) => string
      unfreeze: string
      sortAsc: (column: string) => string
      sortDesc: (column: string) => string
      renameSheet: string
      copySheet: string
      moveLeft: string
      moveRight: string
      removeSheet: string
    }
    /** 複製、剪下、貼上之後報讀的 */
    clip: {
      copied: (range: string) => string
      cut: (range: string) => string
      /** 按 Esc 取消 */
      copyOff: string
      cutOff: string
      pasted: (range: string) => string
      moved: (range: string) => string
    }
    /** 瀏覽器不讓按鈕讀剪貼簿：告訴使用者按哪幾個鍵 */
    pasteByKey: (keys: string) => string
    /** 排序之後說排了哪裡 */
    sort: {
      /** 第幾列到第幾列、依哪一欄；notes 是其他要說的（head、partial） */
      done: (from: number, to: number, column: string, descending: boolean, notes: string[]) => string
      /** 本來就是這個順序 */
      same: (from: number, to: number, column: string, descending: boolean, notes: string[]) => string
      head: (row: number) => string
      /** 旁邊還有資料，只動了選到的這幾欄 */
      partial: (from: string, to: string) => string
      nothing: string
      merged: (range: string) => string
      subtotal: (row: number) => string
      /** 從這一列開始是另一張表 */
      apart: (row: number) => string
      /** 標題猜錯了：這一列也一起排 */
      withHead: (row: number) => string
      /** 標題猜錯了：這一列是標題，留在原位 */
      asHead: (row: number) => string
    }
    sheetRemoved: (name: string) => string
    /** 剛刪掉的放回來 */
    restore: string
  }
  chartFrame: {
    export: string
    exporting: string
    png: string
    svg: string
    csv: string
    exportFailed: string
    error: string
    retry: string
    copyImage: string
    copyData: string
    chart: string
    table: string
    tableOf: (title: string) => string
    sortBy: (column: string) => string
    rowCap: (shown: string, total: string) => string
    expand: string
    collapse: string
  }
  kpiCard: {
    good: string
    warning: string
    critical: string
    target: (value: string) => string
    trend: (title: string, label: string) => string
    compareGroup: string
    fromTo: (from: string, to: string, diff: string) => string
    clearTrend: string
    pace: { good: string; warning: string; critical: string }
    paceLow: { good: string; warning: string; critical: string }
    paceExpected: (value: string) => string
    paceExpectedLow: (value: string) => string
    paceProjected: (value: string) => string
    period: string
    streakHit: (n: number, unit: string) => string
    streakMiss: (n: number, unit: string) => string
  }
  scanInput: {
    placeholder: string
    submit: string
    ok: (value: string) => string
    duplicateWarn: (value: string) => string
    duplicate: (value: string) => string
    invalid: (value: string) => string
    tooShort: (n: number) => string
    manualNotAllowed: string
    imeHint: string
    history: string
    historyCount: (n: number) => string
    clearHistory: string
    scanner: string
    manual: string
    status: { ok: string; duplicate: string; rejected: string }
  }
  keyValue: {
    key: string
    value: string
    row: (n: number) => string
    add: string
    remove: (label: string) => string
    empty: string
    duplicate: string
    added: (n: number) => string
    removed: (label: string) => string
    pasted: (n: number) => string
    max: (n: number) => string
    pasteHint: string
  }
  formList: {
    add: string
    empty: string
    item: (label: string, n: number) => string
    remove: (n: number) => string
    moveUp: (n: number) => string
    moveDown: (n: number) => string
    added: (n: number) => string
    removed: (n: number) => string
    moved: (from: number, to: number) => string
    max: (n: number) => string
  }
  schemaForm: {
    submit: string
    reset: string
    requiredSelect: (label: string) => string
  }
  waferMap: {
    yieldLabel: string
    yieldCount: (pass: number, total: number) => string
    ringYield: string
    ring: (i: number, n: number) => string
    coord: (x: number, y: number) => string
    bin: string
    value: string
    pass: string
    empty: string
    legend: string
    ariaLabel: (total: number, yieldText: string) => string
    regionHint: string
    regionLabel: (x0: number, x1: number, y0: number, y1: number) => string
    regionYield: (n: number, yieldText: string, overall: string, diff: number) => string
    regionValue: (n: number, mean: string, min: string, max: string) => string
    regionEmpty: string
    clearRegion: string
    regionCleared: string
  }
  doe: {
    title: string
    empty: string
    viewLabel: string
    views: { pareto: string; main: string; interaction: string }
    factorLegend: (name: string, low: string, high: string) => string
    methodReplicates: (n: number, df: string, tCrit: string) => string
    methodLenth: (pse: string, df: string, tCrit: string) => string
    methodNone: string
    significant: (list: string) => string
    noneSignificant: string
    listSep: string
    invalidFactors: (names: string) => string
    axisT: string
    axisEffect: string
    interactionHint: string
    term: string
    effect: string
    coef: string
    significantCol: string
    yes: string
    no: string
    selectedTerm: (name: string) => string
    clear: string
    cleared: string
    keyHint: string
    effectLine: (effect: string, coef: string) => string
    tLine: (t: string, significant: string) => string
    levelMean: (level: string, mean: string) => string
    cellMean: (a: string, b: string, mean: string) => string
    termItem: (name: string, effect: string, significant: string) => string
    mainItem: (name: string, low: string, high: string) => string
  }
  bullet: {
    title: string
    target: (value: string) => string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    ofTarget: (pct: string) => string
    previous: (value: string, delta: string) => string
  }
  network: {
    title: string
    empty: string
    legend: string
    zoomIn: string
    zoomOut: string
    fit: string
    source: string
    target: string
    weight: string
    group: (g: string) => string
    degree: (n: number) => string
    value: (v: string) => string
    neighbors: (list: string) => string
    pinned: string
    separator: string
    listSeparator: string
    ariaLabel: (title: string, nodes: number, links: number) => string
    pathText: (path: string, hops: number) => string
    noPath: string
    findPath: string
    pathStart: string
    pathEnd: (from: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: number) => string
    noMatch: (q: string) => string
    clearSearch: string
    matchLabel: (label: string, detail: string) => string
    moreMatches: (n: number) => string
  }
  cfd: {
    title: string
    empty: string
    unit: string
    avgWip: string
    throughput: string
    leadTime: string
    observedLeadTime: string
    bottleneck: string
    noBottleneck: string
    bottleneckDetail: (stage: string, from: string, to: string) => string
    legendBottleneck: string
    wip: string
    wipLabel: (v: string) => string
    leadLabel: (v: string) => string
    notReached: string
    items: (v: string, unit: string) => string
    perDay: (v: string, unit: string) => string
    days: (v: string) => string
    stagePart: (stage: string, n: string) => string
    pointLabel: (date: string, stages: string, wip: string, lead: string) => string
    note: (observed: string, arrival: string) => string
    listSep: string
    keyHint: string
    rangeTitle: (from: string, to: string, days: string) => string
    arrived: string
    completed: string
    wipChange: string
    clear: string
    cleared: string
    selectedDay: (date: string) => string
  }
  dumbbell: {
    title: string
    empty: string
    before: string
    after: string
    better: string
    worse: string
    same: string
    change: string
    item: string
    noValue: string
    separator: string
    pair: (name: string, value: string) => string
    summary: (better: number, worse: number, same: number) => string
    ariaLabel: (title: string, rows: number, summary: string) => string
    selectedCount: (n: number) => string
    sum: (name: string, value: string) => string
    meanChange: string
    clear: string
    cleared: string
    filterOn: (status: string) => string
    filterOff: string
    filterHint: string
    selectedText: (label: string, on: boolean) => string
  }
  ridgeline: {
    title: string
    empty: string
    group: string
    noData: string
    separator: string
    n: (n: number) => string
    mean: (mean: string, sd: string) => string
    median: (v: string) => string
    quartiles: (q1: string, q3: string) => string
    range: (min: string, max: string) => string
    outOfSpec: (total: string, below: string, above: string) => string
    lsl: string
    usl: string
    target: string
    ariaLabel: (title: string, groups: number) => string
    colN: string
    colMean: string
    colSd: string
    colMedian: string
    colQ1: string
    colQ3: string
    colMin: string
    colMax: string
    colOut: string
    cursorLabel: (v: string) => string
    compareTitle: (b: string, a: string) => string
    meanDiff: string
    medianDiff: string
    sdRatio: string
    outDiff: string
    clear: string
    cleared: string
    selectedText: (names: string) => string
    pickAnother: (name: string) => string
  }
  capSummary: {
    title: string
    empty: string
    indexLabel: string
    sortLabel: string
    sorts: { worst: string; name: string; group: string }
    levels: { capable: string; acceptable: string; marginal: string; incapable: string; na: string }
    count: (n: number) => string
    ci: (pct: string) => string
    rowLabel: (label: string, index: string, value: string, lo: string, hi: string, level: string) => string
    rowNa: (label: string, level: string) => string
    hint: string
    ppmExpected: (v: string) => string
    spec: (lsl: string, usl: string) => string
    detail: (label: string) => string
    close: string
    both: string
    search: string
    searchPlaceholder: string
    filterLabel: string
    shown: (n: number, total: number) => string
    noMatch: string
    clearFilter: string
    gapMet: (index: string, target: string) => string
    gapCenter: (shift: string, index: string, value: string) => string
    gapSigma: (from: string, to: string, pct: string, target: string) => string
    gapBoth: (shift: string, value: string, to: string, pct: string, target: string) => string
    gapOutside: string
  }
  horizon: {
    title: string
    empty: string
    above: string
    below: string
    perBand: (size: string) => string
    perRow: string
    deviation: (dev: string, baseline: string) => string
    noData: string
    ariaLabel: (title: string, rows: number) => string
    colName: string
    colBaseline: string
    colMin: string
    colMax: string
    colMean: string
    colLast: string
    separator: string
    hint: string
    rangeTitle: (from: string, to: string) => string
    highest: (name: string, dev: string) => string
    lowest: (name: string, dev: string) => string
    rangeMean: (v: string) => string
    clear: string
    clearedRange: string
    cleared: string
    selectedText: (name: string, on: boolean) => string
  }
  reliabilityGrowth: {
    segmentTable: string
    title: string
    empty: string
    unit: string
    hours: (v: string, unit: string) => string
    failures: string
    testTime: string
    beta: string
    betaValue: (beta: string, trend: string) => string
    instMtbf: string
    cumMtbf: string
    improving: string
    worsening: string
    flat: string
    tooFew: string
    targetMet: (target: string) => string
    targetNever: (target: string) => string
    targetAt: (target: string, at: string, more: string) => string
    targetUnknown: string
    targetLabel: (target: string) => string
    xAxis: (unit: string) => string
    yAxis: string
    changeLabel: (n: number) => string
    colSegment: string
    colMtbf: string
    colTrend: string
    colAction: string
    segmentRange: (from: string, to: string) => string
    remove: string
    removeChange: (n: number) => string
    changeAt: (unit: string) => string
    addChange: string
    hint: string
    added: (at: string) => string
    removed: (at: string) => string
    clear: string
    cleared: string
    keyHint: string
    keyHintReadonly: string
    failureN: (n: number) => string
    atTime: (time: string) => string
    cumMtbfAt: (v: string) => string
    instMtbfAt: (v: string) => string
    inSegment: (n: number) => string
    selected: (n: number, time: string) => string
    segmentFocus: (n: number) => string
    pointText: (n: number, time: string, cum: string) => string
    chartLabel: (title: string, n: string, time: string, beta: string, changes: string) => string
  }
  upset: {
    title: string
    empty: string
    modeExclusive: string
    modeInclusive: string
    hidden: (n: number) => string
    count: string
    setSize: string
    joiner: string
    none: string
    onlyThese: string
    atLeastThese: string
    comboAria: (name: string, exclusive: boolean, count: string, pct: string) => string
    ariaLabel: (title: string, sets: number, combos: number) => string
    colCombo: string
    colDegree: string
    filter: string
    filterInclude: string
    filterExclude: string
    filterAny: string
    filterChipAria: (name: string, state: string) => string
    clearFilter: string
    filterSummary: (combos: number, items: string, pct: string) => string
    filterHint: string
  }
  bump: {
    title: string
    empty: string
    rank: (n: number) => string
    up: (n: number) => string
    down: (n: number) => string
    same: string
    noData: string
    best: (n: number) => string
    fromTo: (fromPeriod: string, fromRank: number, toPeriod: string, toRank: number) => string
    ariaLabel: (title: string, series: number, periods: number) => string
    colName: string
    colChange: string
    separator: string
    compare: string
    compareFrom: string
    compareTo: string
    compareNone: string
    clearCompare: string
    gainers: string
    decliners: string
    noMovers: string
    moverRanks: (from: number, to: number) => string
    moverLabel: (name: string, from: number, to: number, change: string) => string
    compareSummary: (from: string, to: string, up: number, down: number) => string
  }
  oee: {
    title: string
    empty: string
    metrics: { oee: string; availability: string; performance: string; quality: string }
    target: (pct: string) => string
    belowTarget: string
    losses: { breakdown: string; setup: string; minorStops: string; reducedSpeed: string; startupRejects: string; productionRejects: string }
    totals: { planned: string; runTime: string; netRunTime: string; valuable: string }
    groups: { availability: string; performance: string; quality: string }
    biggestLoss: (name: string, value: string, unit: string, pct: string) => string
    minutes: string
    ofPlanned: (pct: string) => string
    waterfallLabel: (name: string, oee: string) => string
    item: string
    share: string
    compareTitle: string
    /** 接在 compareTitle 後面的操作說明，匯出的圖片裡沒有 */
    compareHint: string
    compareRow: (name: string, oee: string, a: string, p: string, q: string) => string
    simHint: string
    simTitle: (loss: string, value: string, unit: string) => string
    simCut: (pct: string) => string
    simCutLabel: (loss: string, pct: string) => string
    simReset: string
    simClose: string
    simResult: (from: string, to: string, delta: string) => string
    simPoints: (value: string) => string
    simRecovered: (value: string, unit: string) => string
    simClear: string
    simCleared: string
    simApplied: (loss: string, pct: string, oee: string) => string
    lossBarLabel: (loss: string, value: string, unit: string) => string
  }
  gageRR: {
    verdict: { acceptable: string; marginal: string; unacceptable: string }
    grrLabel: (basis: 'studyVar' | 'tolerance') => string
    ndc: string
    ndcHint: string
    study: (parts: number, operators: number, trials: number) => string
    pooled: (p: string) => string
    interactionKept: (p: string) => string
    trimmed: (n: number) => string
    errors: { empty: string; parts: string; operators: string; trials: string; missing: string }
    operatorToggle: string
    operator: string
    part: string
    mean: string
    median: string
    range: string
    panels: { components: string; range: string; mean: string; byPart: string; byOperator: string; interaction: string }
    outside: (pct: string) => string
    overUcl: (n: number) => string
    partHint: string
    /** 其他各圖的鍵盤說明 */
    keyHint: string
    /** 「標題：內容」 */
    labeled: (label: string, value: string) => string
    /** 項目清單（、 / , ） */
    list: (items: string[]) => string
    /** 子句（， / , ） */
    clauses: (items: string[]) => string
    between: (min: string, max: string) => string
    series: { contribution: string; studyVar: string; tolerance: string }
    sources: { grr: string; repeatability: string; reproducibility: string; operator: string; interaction: string; part: string; total: string }
    short: { grr: string; repeatability: string; reproducibility: string; part: string }
    anovaSources: { part: string; operator: string; interaction: string; repeatability: string; total: string }
    tableComponents: string
    tableAnova: string
    tableAnovaReduced: string
    cols: { source: string; contribution: string; sd: string; studyVar: (k: number) => string; pctStudyVar: string; pctTolerance: string; df: string }
    clearSelection: string
    cleared: string
    oocNext: (n: number) => string
    oocHint: string
    partDetail: (part: string) => string
    closeDetail: string
    values: string
    deviation: string
    worstOperator: (operator: string, diff: string) => string
  }
  ewmaCusum: {
    title: string
    empty: string
    baseline: (mu0: string, sigma: string) => string
    ewmaParams: (lambda: string, L: string) => string
    cusumParams: (k: string, h: string) => string
    ewmaSignal: (at: string) => string
    ewmaOk: string
    cusumSignal: (at: string, onset: string, direction: string, newMean: string) => string
    cusumOk: string
    directions: { up: string; down: string }
    onset: string
    sample: string
    value: string
    outOfControl: string
    ewmaLine: (z: string, lcl: string, ucl: string) => string
    cusumLine: (cPlus: string, cMinus: string) => string
    pointsCount: (n: number) => string
    keyHint: string
    navHint: string
    signals: (n: number) => string
    signalPos: (k: number, n: number) => string
    prevSignal: string
    nextSignal: string
    noMoreSignal: string
    shiftRegion: (onset: string, signal: string) => string
    selectedTitle: (label: string) => string
    clear: string
    cleared: string
  }
  multiVari: {
    title: string
    empty: string
    dominant: (source: string, pct: string) => string
    within: string
    sourcesTitle: string
    mean: string
    range: string
    usl: string
    lsl: string
    target: string
    ariaLabel: (title: string, positions: number, dominant: string) => string
    stats: (n: number, mean: string, range: string) => string
    innerLine: (level: string, mean: string, n: number) => string
    sep: string
    selectHint: string
    widest: (position: string, range: string) => string
    compareTitle: (a: string, b: string) => string
    meanDiff: (diff: string) => string
    rangeShift: (a: string, b: string) => string
    innerDiff: (level: string, diff: string) => string
    pickAnother: (position: string) => string
    clear: string
    cleared: string
    selectedText: (position: string) => string
  }
  marimekko: {
    title: string
    empty: string
    total: (value: string, columns: number) => string
    residualHint: string
    fewer: string
    more: string
    other: string
    column: string
    sum: string
    cell: (value: string, pct: string) => string
    ariaLabel: (title: string, columns: number, segments: number) => string
    shares: (pctOfColumn: string, column: string, pctOfTotal: string) => string
    residualLine: (residual: string, expected: string) => string
    sep: string
    hint: string
    columnHint: string
    columnTitle: (column: string, total: string, pct: string) => string
    vsOverall: (segment: string, pct: string, overall: string, diff: string) => string
    compareTitle: (b: string, a: string) => string
    totalShift: (a: string, b: string) => string
    compareRow: (segment: string, a: string, b: string, diff: string) => string
    pp: (v: string) => string
    pickAnother: string
    clear: string
    cleared: string
    columnSelected: (column: string, on: boolean) => string
    topResiduals: string
  }
  histogram: {
    statsTable: string
    title: string
    empty: string
    binInfo: (bins: string, width: string, unit: string) => string
    yLabel: string
    modes: Record<'count' | 'percent' | 'density', string>
    layoutLabel: string
    layouts: Record<'overlay' | 'stack', string>
    yAxis: Record<'count' | 'percent' | 'density', string>
    axisWithUnit: (label: string, unit: string) => string
    mean: (v: string) => string
    barTitle: (name: string, x0: string, x1: string, count: string, pct: string) => string
    colSeries: string
    cols: Record<'n' | 'mean' | 'sd' | 'median' | 'min' | 'max', string>
    outside: (n: string) => string
    seriesSummary: (name: string, n: string, mean: string, sd: string) => string
    chartLabel: (title: string, parts: string) => string
    listSep: string
    keyHint: string
  }
  beeswarm: {
    title: string
    empty: string
    all: string
    group: string
    n: string
    mean: string
    median: string
    min: string
    max: string
    outOfSpec: string
    low: string
    high: string
    lsl: string
    usl: string
    target: string
    overflow: string
    separator: string
    keyHint: string
    rangeKeyHint: (across: boolean) => string
    axisWithUnit: (label: string, unit: string) => string
    outCount: (n: number) => string
    summary: (title: string, groups: number, n: number, out: number | null) => string
    rangeTitle: (lo: string, hi: string) => string
    rangeCount: (n: number, total: number, pct: string) => string
    selectedCount: (n: number) => string
    span: (min: string, max: string) => string
    clear: string
    clearedRange: string
    cleared: string
    selectedText: (point: string, on: boolean) => string
  }
  waffle: {
    title: string
    empty: string
    legend: string
    remainder: string
    item: string
    value: string
    share: string
    separator: string
    cells: (n: number, total: number) => string
    itemText: (label: string, value: string, pct: string) => string
    summary: (title: string, items: string) => string
    overflow: (total: string) => string
    keyHint: string
    selectedTotal: (n: number, value: string, pct: string) => string
    clear: string
    cleared: string
    rank: (n: number, total: number) => string
  }
  polarArea: {
    title: string
    empty: string
    sector: string
    total: string
    average: string
    keyHint: string
    ofAll: (pct: string) => string
    sectorText: (label: string, value: string, pct: string) => string
    summary: (title: string, n: number, peak: string, value: string) => string
    rangeHint: string
    rangeLabel: (from: string, to: string, n: number) => string
    rangeStats: (total: string, pct: string, mean: string) => string
    aboveAverage: (pct: string) => string
    belowAverage: (pct: string) => string
    sameAverage: string
    clearRange: string
  }
  divergingBar: {
    title: string
    empty: string
    legend: string
    item: string
    negative: string
    positive: string
    sortReset: string
    separator: string
    keyHint: string
    sortBy: (level: string) => string
    sides: (negative: string, neutral: string | null, positive: string) => string
    n: (count: string) => string
    rowText: (label: string, negative: string, positive: string) => string
    segText: (label: string, level: string, count: string, pct: string) => string
    summary: (title: string, low: string, high: string, rows: string) => string
    net: (v: string) => string
    pp: (v: string) => string
    compareTitle: (b: string, a: string) => string
    pickAnother: (label: string, net: string) => string
    clear: string
    cleared: string
    selectedText: (label: string, on: boolean) => string
  }
  chord: {
    title: string
    empty: string
    out: string
    in: string
    self: string
    fromTo: string
    separator: string
    keyHint: string
    linkText: (source: string, target: string, value: string) => string
    groupText: (name: string, out: string, inbound: string) => string
    summary: (title: string, n: number, total: string) => string
    net: string
    partners: string
    partnerAria: (name: string, out: string, inbound: string) => string
    morePartners: (n: number) => string
    clearSelection: string
    minValue: string
    thresholdNone: string
    thresholdInfo: (n: number, value: string, pct: string) => string
  }
  timeSeries: {
    title: string
    empty: string
    resetZoom: string
    total: string
    x: string
    separator: string
    colon: string
    keyHint: string
    valueText: (series: string, value: string) => string
    axisTitle: (label: string, unit: string) => string
    summary: (title: string, series: string, from: string, to: string) => string
    rangeHint: string
    rangeKeyHint: string
    rangeText: (from: string, to: string, n: number) => string
    rangeCompare: (series: string, mean: string, rest: string, diff: string) => string
    rangeMean: (series: string, mean: string) => string
    zoomRange: string
    clearRange: string
    rangeCleared: string
    outKeyHint: string
    smooth: string
    smoothOff: string
    smoothSet: (n: number) => string
    smoothed: (value: string) => string
    outText: (n: number) => string
    prevOut: string
    nextOut: string
    upper: (value: string) => string
    lower: (value: string) => string
  }
  hexbin: {
    title: string
    empty: string
    legend: string
    count: string
    colon: string
    separator: string
    clear: string
    keyHint: string
    points: (n: string) => string
    share: (pct: string) => string
    selected: (n: number) => string
    range: (from: string, to: string) => string
    axisTitle: (label: string, unit: string) => string
    binText: (count: string, pct: string, x: string, y: string) => string
    summary: (title: string, n: string, bins: number, densest: string, count: string) => string
    tableCaption: (title: string) => string
    size: string
    smaller: string
    larger: string
    sizeText: (px: number) => string
    core: string
    coreNone: string
    coreText: (pct: string, bins: number, x: string, y: string) => string
    coreCleared: string
    brushHint: string
    brushText: (n: string, pct: string, x: string, y: string, r: string) => string
    brushEmpty: string
    clearBrush: string
    brushCleared: string
    mean: (name: string, value: string) => string
    fit: (r: string, n: string) => string
  }
  circlePack: {
    title: string
    empty: string
    breadcrumb: string
    item: string
    value: string
    share: string
    separator: string
    keyHint: string
    ofParent: (pct: string) => string
    ofAll: (pct: string) => string
    drillHint: (n: number) => string
    nodeText: (name: string, value: string, pct: string) => string
    focusText: (name: string, n: number) => string
    summary: (title: string, n: number, top: string, value: string, total: string) => string
    tableCaption: (name: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: number) => string
    noMatch: (q: string) => string
    clearSearch: string
    matchLabel: (path: string, value: string, pct: string) => string
    moreMatches: (n: number) => string
  }
  slope: {
    title: string
    empty: string
    from: string
    to: string
    up: string
    down: string
    flat: string
    better: string
    worse: string
    item: string
    change: string
    legend: string
    separator: string
    clear: string
    cleared: string
    isSelected: string
    unselected: string
    keyHint: string
    paren: (s: string) => string
    withPct: (abs: string, pct: string) => string
    toggle: (label: string) => string
    selected: (n: number) => string
    itemText: (name: string, from: string, to: string, change: string, tone: string) => string
    summary: (title: string, n: number, up: number, down: number, flat: number) => string
    tableCaption: (title: string) => string
    movers: string
    gainers: string
    decliners: string
    upMost: string
    downMost: string
    noMovers: string
    moverAria: (name: string, change: string) => string
    selectionMean: (from: string, to: string, change: string) => string
  }
  icicle: {
    title: string
    empty: string
    all: string
    breadcrumb: string
    item: string
    value: string
    share: string
    separator: string
    upHint: string
    keyHint: string
    ofParent: (pct: string) => string
    ofAll: (pct: string) => string
    drillHint: (n: number) => string
    nodeText: (name: string, value: string, pct: string) => string
    focusText: (name: string, n: number) => string
    summary: (title: string, focus: string, total: string, n: number, top: string, pct: string) => string
    tableCaption: (name: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: number) => string
    noMatch: (q: string) => string
    clearSearch: string
    matchLabel: (path: string, value: string, pct: string) => string
    moreMatches: (n: number) => string
  }
  radialBar: {
    title: string
    empty: string
    item: string
    value: string
    target: string
    status: string
    met: string
    near: string
    below: string
    metLabel: string
    total: string
    average: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    metCount: (met: number, n: number) => string
    ofTarget: (pct: string) => string
    itemText: (name: string, value: string, target: string, pct: string, status: string) => string
    summary: (title: string, n: number, met: number, withTarget: number) => string
    tableCaption: (title: string) => string
    onPace: string
    slightlyBehind: string
    behind: string
    paceNow: (pct: string) => string
    paceCount: (n: number, total: number) => string
    filterLabel: string
    detailHint: string
    shortBy: (value: string) => string
    overBy: (value: string) => string
    onTarget: string
    expectedNow: (value: string) => string
    behindBy: (value: string) => string
    aheadBy: (value: string) => string
    forecast: (value: string, pct: string) => string
    clearSelected: string
  }
  punchCard: {
    title: string
    empty: string
    row: string
    rowTotal: string
    colTotal: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    total: (v: string) => string
    peak: (row: string, col: string, v: string) => string
    selected: (row: string, col: string) => string
    ofRow: (pct: string) => string
    ofAll: (pct: string) => string
    cellText: (row: string, col: string, v: string, pct: string) => string
    summary: (title: string, rows: number, cols: number, total: string, peak: string, peakValue: string) => string
    tableCaption: (title: string) => string
    sizeBy: string
    sizeAll: string
    sizeRow: string
    sizeCol: string
    sizeRowNote: string
    sizeColNote: string
    span: (from: string, to: string) => string
    rangeText: (rows: string, cols: string, total: string, pct: string) => string
    rangeLift: (cellPct: string, times: string) => string
    rangeHint: string
    rangeKeyHint: string
    clearRange: string
    rangeCleared: string
  }
  stackedBar: {
    title: string
    empty: string
    category: string
    legend: string
    total: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    share: (pct: string) => string
    selected: (category: string, series: string) => string
    hiddenText: (series: string) => string
    shownText: (series: string) => string
    segmentText: (category: string, series: string, value: string, pct: string) => string
    summary: (title: string, n: number, series: number, top: string, topValue: string) => string
    tableCaption: (title: string) => string
    mode: string
    modeStacked: string
    modePercent: string
    modeGrouped: string
    toBase: string
    baseText: (series: string) => string
    resetBase: string
    compareFrom: string
    compareTo: string
    compareNone: string
    clearCompare: string
    compareCleared: string
    compareTotal: (from: string, to: string, diff: string) => string
    compareShare: (from: string, to: string) => string
    points: (v: string) => string
  }
  dotPlot: {
    title: string
    empty: string
    category: string
    legend: string
    rangeHeader: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    range: (v: string) => string
    widest: (category: string, v: string) => string
    selected: (category: string) => string
    hiddenText: (series: string) => string
    shownText: (series: string) => string
    dotText: (category: string, series: string, value: string) => string
    summary: (title: string, n: number, series: number, widest: string, range: string) => string
    tableCaption: (title: string) => string
    compareFrom: string
    compareTo: string
    compareNone: string
    clearCompare: string
    compareCleared: string
    diffHeader: (from: string, to: string) => string
    diffSummary: (from: string, to: string, up: number, down: number, mean: string) => string
    diffText: (from: string, to: string, diff: string) => string
    beyondUpper: (label: string, n: number) => string
    beyondLower: (label: string, n: number) => string
    beyondItem: (series: string, n: number) => string
    limit: string
  }
  ternary: {
    title: string
    empty: string
    legend: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    isSelected: string
    unselected: string
    keyHint: string
    total: string
    item: string
    group: string
    selected: (label: string) => string
    hiddenText: (group: string) => string
    shownText: (group: string) => string
    pointText: (label: string, parts: string) => string
    summary: (title: string, n: number, axes: string) => string
    tableCaption: (title: string) => string
    zoneCount: (label: string, n: number, total: number) => string
    zoneDefault: (axis: string, pct: string) => string
    inZone: (label: string) => string
    zoneGroups: (label: string, parts: string) => string
    groupShare: (group: string, n: number, total: number) => string
    clearZone: string
    zoneCleared: string
    target: string
    targetText: (near: string, nearPct: string, last: string, lastPct: string) => string
    targetSingle: (label: string, pct: string) => string
    targetDiff: (name: string) => string
    distance: (pct: string) => string
    path: (group: string, from: string, to: string, parts: string) => string
  }
  variwide: {
    title: string
    empty: string
    category: string
    value: string
    weight: string
    area: string
    reference: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    selected: (category: string) => string
    largest: (area: string, category: string, pct: string) => string
    aboveCount: (n: number, pct: string) => string
    widthNote: (weight: string) => string
    withShare: (v: string, pct: string) => string
    mean: (v: string) => string
    vsReference: (label: string, diff: string) => string
    barText: (category: string, value: string, weight: string, pct: string) => string
    summary: (title: string, n: number, value: string, weight: string, largest: string, pct: string) => string
    tableCaption: (title: string) => string
    sortBy: string
    sortNone: string
    sortField: (name: string) => string
    excessTitle: (reference: string, area: string) => string
    noExcess: string
    improvedText: (area: string, diff: string, pct: string, before: string, after: string) => string
    improvedHint: string
    clearImproved: string
    improvedBar: (before: string, after: string) => string
  }
  cyclePlot: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    cycle: string
    meanHeader: string
    meanLegend: string
    mean: (v: string) => string
    vsMean: (d: string) => string
    change: (d: string) => string
    highLow: (high: string, low: string) => string
    latest: (order: string) => string
    selected: (cycle: string) => string
    pointText: (cycle: string, order: string, value: string) => string
    summary: (title: string, n: number, orders: number, high: string, low: string) => string
    tableCaption: (title: string) => string
    listSeparator: string
    trendLegend: string
    trendUp: (cycle: string, slope: string) => string
    trendDown: (cycle: string, slope: string) => string
    perPeriod: (slope: string) => string
    index: string
    indexNote: string
    compareFrom: string
    compareTo: string
    compareNone: string
    clearCompare: string
    compareCleared: string
    compareText: (from: string, to: string, mean: string, up: number, down: number) => string
    compareLargest: (cycle: string, diff: string) => string
  }
  scatterMatrix: {
    title: string
    empty: string
    legend: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    keyHint: string
    pair: string
    noCorr: string
    strong: string
    moderate: string
    weak: string
    none: string
    strongest: (a: string, b: string, r: string) => string
    brushed: (n: number, total: number) => string
    pairText: (a: string, b: string, r: string, strength: string, n: number) => string
    fieldText: (min: string, mean: string, max: string) => string
    summary: (title: string, fields: number, rows: number, pair: string, r: string) => string
    tableCaption: (title: string) => string
    method: string
    pearson: string
    spearman: string
    methodSet: (name: string) => string
    topPairs: string
    selectedR: (r: string) => string
    compareTitle: string
    compareItem: (name: string, sigma: string, mean: string, rest: string) => string
  }
  forestPlot: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    isSelected: string
    unselected: string
    keyHint: string
    label: string
    meanHeader: string
    lowerHeader: string
    upperHeader: string
    nHeader: string
    statusHeader: string
    above: string
    below: string
    overlap: string
    confidence: (pct: string) => string
    mean: (v: string) => string
    interval: (pct: string, lower: string, upper: string) => string
    halfWidth: (v: string) => string
    n: (n: number) => string
    vsReference: (d: string) => string
    countAbove: (n: number) => string
    countBelow: (n: number) => string
    countOverlap: (n: number) => string
    selected: (label: string) => string
    rowText: (label: string, mean: string, lower: string, upper: string) => string
    summary: (title: string, n: number, pct: string, reference: string, above: number, below: number) => string
    tableCaption: (title: string, pct: string) => string
    filterBy: string
    clearFilter: string
    shownOf: (n: number, total: number) => string
    neededN: (n: string) => string
    comparison: (label: string, n: number) => string
    comparisonNone: (label: string) => string
    diffText: (diff: string, lower: string, upper: string) => string
    significant: string
    notSignificant: string
    comparisonNote: (pct: string) => string
  }
  candlestick: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    isSelected: string
    unselected: string
    keyHint: string
    period: string
    open: string
    high: string
    low: string
    close: string
    up: string
    down: string
    breachUpper: string
    breachLower: string
    breachBoth: string
    breachUpperCount: (n: number) => string
    breachLowerCount: (n: number) => string
    movingAverage: (n: number) => string
    range: (v: string) => string
    change: (d: string) => string
    count: (n: number) => string
    last: (period: string, close: string, change: string) => string
    selected: (period: string) => string
    candleText: (period: string, open: string, high: string, low: string, close: string) => string
    summary: (title: string, n: number, upper: number, lower: number) => string
    tableCaption: (title: string) => string
    prevBreach: string
    nextBreach: string
    breachKeyHint: string
    amplitude: string
    amplitudeText: (mean: string) => string
    overAmplitude: (n: number, limit: string) => string
    rangeHint: string
    rangeKeyHint: string
    rangeText: (from: string, to: string, n: number) => string
    rangeChange: (d: string) => string
    rangeHighLow: (high: string, highAt: string, low: string, lowAt: string) => string
    rangeBreach: (n: number) => string
    clearRange: string
    rangeCleared: string
  }
  dendrogram: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    isSelected: string
    unselected: string
    keyHint: string
    distance: string
    fewer: string
    more: string
    itemHeader: string
    clusterHeader: string
    nearestHeader: string
    clusters: (k: number) => string
    cutAt: (h: string) => string
    cluster: (k: number) => string
    selected: (label: string, cluster: number, size: number) => string
    nearest: (label: string, distance: string) => string
    mergeHeight: (h: string) => string
    members: (n: number) => string
    moreMembers: (n: number) => string
    leafText: (label: string, cluster: number) => string
    clustersLive: (k: number, h: string) => string
    summary: (title: string, n: number, k: number, h: string) => string
    summaryNoCut: (title: string, n: number) => string
    tableCaption: (title: string) => string
    quality: (score: string, level: string) => string
    qualityClear: string
    qualityFair: string
    qualityPoor: string
    suggest: (k: number, score: string) => string
    misfit: (names: string) => string
    profile: (k: number, size: number, parts: string) => string
    nearMean: string
    linkage: string
    linkageAverage: string
    linkageComplete: string
    linkageSingle: string
    metric: string
    metricEuclidean: string
    metricCorrelation: string
  }
  fanChart: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    median: string
    actual: string
    forecast: string
    above: string
    below: string
    inside: string
    periodHeader: string
    medianHeader: string
    actualHeader: string
    band: (lo: number, hi: number) => string
    n: (n: number) => string
    selected: (label: string) => string
    outside: (band: string, n: number, above: number, below: number) => string
    allInside: (band: string) => string
    periodText: (label: string, median: string) => string
    summary: (title: string, n: number, band: string, outside: number) => string
    summaryWidest: (title: string, n: number, widest: string) => string
    summaryPlain: (title: string, n: number) => string
    tableCaption: (title: string) => string
    prevOutside: string
    nextOutside: string
    outsideKeyHint: string
    coverageText: (band: string, inside: number, n: number, share: string, expected: string) => string
    coverageNarrow: string
    coverageWide: string
    rangeHint: string
    rangeKeyHint: string
    rangeText: (from: string, to: string, n: number) => string
    rangeMedian: (median: string, diff: string) => string
    rangeWidth: (band: string, width: string, change: string) => string
    rangeOutside: (n: number) => string
    clearRange: string
    rangeCleared: string
  }
  survival: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    keyHint: string
    time: string
    all: string
    notReached: string
    groupHeader: string
    nHeader: string
    eventsHeader: string
    censoredHeader: string
    medianHeader: string
    legend: (name: string, n: number, median: string) => string
    logRank: (p: string, significant: boolean) => string
    atTime: (time: string) => string
    atRisk: (n: number) => string
    probe: (time: string, values: string) => string
    summary: (title: string, groups: number, medians: string) => string
    tableCaption: (title: string) => string
    lifeLevel: string
    lifeLevelTitle: (failed: string) => string
    legendLife: (name: string, n: number, level: string, life: string) => string
    notReachedAt: (survival: string) => string
    summaryLife: (title: string, groups: number, level: string, lives: string) => string
    atRiskTitle: string
    comparisonTitle: (name: string) => string
    comparisonDiff: (name: string, diff: string) => string
    comparisonP: (p: string, significant: boolean) => string
    comparisonNote: (tau: string, alpha: string) => string
  }
  stackedArea: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    isSelected: string
    unselected: string
    keyHint: string
    total: string
    periodHeader: string
    modeAbsolute: string
    modePercent: string
    modeStream: string
    toggle: (label: string) => string
    toggled: (label: string, visible: boolean) => string
    selected: (label: string, avgShare: string, peak: string) => string
    periodText: (label: string, total: string, shares: string) => string
    summary: (title: string, periods: number, series: number, mode: string) => string
    tableCaption: (title: string) => string
    mode: string
    toBase: string
    baseText: (series: string) => string
    resetBase: string
    rangeHint: string
    rangeKeyHint: string
    rangeText: (from: string, to: string, n: number, total: string, mean: string) => string
    rangeRest: (mean: string) => string
    rangeItem: (series: string, mean: string, diff: string) => string
    rangeNote: string
    clearRange: string
    rangeCleared: string
  }
  blandAltman: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    keyHint: string
    needTwo: string
    mean: string
    diff: string
    bias: string
    upper: string
    lower: string
    statusInside: string
    statusAbove: string
    statusBelow: string
    proportional: string
    sampleHeader: string
    statusHeader: string
    meanAxis: (a: string, b: string) => string
    diffAxis: (a: string, b: string, percent: boolean) => string
    biasText: (bias: string, lo: string, hi: string, significant: boolean) => string
    loaText: (lo: string, hi: string) => string
    outside: (n: number) => string
    within: (limit: string, share: string) => string
    selected: (label: string, diff: string, status: string) => string
    pointText: (label: string, a: string, b: string, diff: string, status: string) => string
    summary: (name: string, n: number, bias: string, lo: string, hi: string) => string
    summaryShort: (name: string, n: number) => string
    tableCaption: (name: string) => string
    mode: string
    modeAbsolute: string
    modePercent: string
    statusExcluded: string
    exclude: string
    include: string
    includeAll: string
    excludedLive: (label: string, excluded: boolean) => string
    excludedText: (n: number, bias0: string, bias1: string, width0: string, width1: string) => string
    excludedOnly: (n: number) => string
    excludeKeyHint: string
    groupStat: (name: string, n: number, bias: string, lo: string, hi: string) => string
    groupBiased: string
  }
  radialHeatmap: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    keyHint: string
    ringsHint: string
    total: string
    noData: string
    ringHeader: string
    peak: (ring: string, sector: string, value: string) => string
    ofRing: (share: string) => string
    rows: (n: number) => string
    ringFocus: (ring: string, total: string, peakSector: string) => string
    sectorFocus: (sector: string, total: string, share: string) => string
    selected: (ring: string, sector: string, value: string) => string
    summary: (name: string, rings: number, sectors: number, total: string) => string
    tableCaption: (name: string) => string
    aggregate: string
    aggSum: string
    aggMean: string
    aggMax: string
    aggCount: string
    ringFocusOf: (ring: string, stat: string, value: string, peakSector: string) => string
    sectorFocusOf: (sector: string, stat: string, value: string) => string
    summaryOf: (name: string, rings: number, sectors: number, stat: string, value: string) => string
    spanFrom: string
    spanTo: string
    spanNone: string
    spanKeyHint: string
    spanText: (from: string, to: string, n: number) => string
    spanTotal: (total: string, share: string, expected: string) => string
    spanStat: (stat: string, value: string, rest: string) => string
    spanPeak: (ring: string, value: string) => string
    clearSpan: string
    spanCleared: string
  }
  ecdf: {
    title: string
    empty: string
    clear: string
    cleared: string
    separator: string
    listSeparator: string
    keyHint: string
    groupDefault: string
    yAxis: string
    others: string
    groupHeader: string
    ks: (pair: string, d: string, p: string, significant: boolean) => string
    ksPair: (a: string, b: string) => string
    probe: (value: string, parts: string) => string
    part: (name: string, pct: string) => string
    beyond: (name: string, parts: string) => string
    below: (limit: string, pct: string) => string
    above: (limit: string, pct: string) => string
    legendItem: (name: string, n: number, median: string) => string
    selected: (name: string) => string
    atMost: (value: string) => string
    count: (count: number, n: number) => string
    summary: (name: string, groups: number, total: number) => string
    tableCaption: (name: string) => string
    quantile: string
    quantileText: (p: string, parts: string) => string
    quantileGap: (gap: string) => string
    rangeHint: string
    rangeKeyHint: string
    rangeText: (from: string, to: string, parts: string) => string
    clearRange: string
    rangeCleared: string
  }
  marginalScatter: {
    title: string
    empty: string
    clear: string
    cleared: string
    keyHint: string
    brushEmpty: string
    variable: string
    mean: string
    sd: string
    min: string
    max: string
    axisUnit: (name: string, unit: string) => string
    r: (r: string, p: string, n: number) => string
    brush: (count: number, share: string, mx: string, my: string, r: string) => string
    selected: (label: string, x: string, y: string) => string
    pointText: (label: string, x: string, y: string) => string
    bin: (axis: string, from: string, to: string, n: number) => string
    binSelected: (n: number) => string
    summary: (name: string, n: number, r: string) => string
    tableCaption: (name: string) => string
    separator: string
    outText: (n: number, share: string, parts: string) => string
    outAxis: (axis: string, n: number) => string
    allIn: string
    outside: string
    nextOut: string
    prevOut: string
    outKeyHint: string
    compareText: (dx: string, dy: string) => string
    compareOut: (inside: string, rest: string) => string
    groupStat: (name: string, n: number, r: string, slope: string) => string
  }
  tornado: {
    title: string
    empty: string
    baseline: (value: string) => string
    target: (value: string) => string
    topShare: (k: number, share: string) => string
    crosses: (n: number, target: string) => string
    crossesRow: string
    topItem: (name: string, share: string) => string
    lowLabel: string
    highLabel: string
    inputAt: (side: string, input: string) => string
    sideText: (side: string, result: string, delta: string) => string
    swing: (value: string, share: string) => string
    swingHeader: string
    more: (n: number, share: string) => string
    collapse: string
    selected: (name: string) => string
    clear: string
    cleared: string
    keyHint: string
    summary: (name: string, n: number, baseline: string) => string
    rowText: (name: string, low: string, high: string, swing: string) => string
    tableCaption: (name: string) => string
    variable: string
    separator: string
    combinedRow: string
    combinedText: (rss: string, worst: string) => string
    combinedCrosses: string
    rangeOf: (from: string, to: string) => string
    scenarioHint: string
    scenarioItem: (name: string, side: string) => string
    scenarioText: (items: string, result: string, delta: string) => string
    scenarioNote: string
    listSeparator: string
    clearScenario: string
    scenarioCleared: string
    scenarioKeyHint: string
  }
  eventDrop: {
    title: string
    empty: string
    overview: string
    /** 接在 overview 後面的操作說明，匯出的圖片裡沒有 */
    overviewHint: string
    inRange: (n: number) => string
    busiestSource: (name: string, n: number) => string
    busiestBucket: (range: string, n: number) => string
    range: (from: string, to: string) => string
    showAll: string
    showAllDone: string
    zoomed: (range: string) => string
    selected: (text: string) => string
    clear: string
    cleared: string
    itemTitle: (name: string, source: string, time: string) => string
    gapBefore: (gap: string) => string
    seconds: (n: number) => string
    minutes: (n: number) => string
    hours: (n: number) => string
    days: (n: number) => string
    sourceDefault: string
    typeDefault: string
    typeHidden: (name: string) => string
    typeShown: (name: string) => string
    keyHint: string
    summary: (name: string, n: number, sources: number) => string
    tableCaption: (name: string) => string
    sourceHeader: string
    countHeader: string
    firstHeader: string
    lastHeader: string
    separator: string
    burstText: (n: number, minutes: string) => string
    burstTop: (source: string, n: number, span: string) => string
    burstAt: (k: number, n: number) => string
    burstPrev: string
    burstNext: string
    burstLive: (source: string, n: number, range: string) => string
    rate: (inside: string, outside: string) => string
    rateTimes: (x: string) => string
    perHour: (n: string) => string
    perDay: (n: string) => string
    related: (span: string, before: number, after: number) => string
    relatedPrev: (text: string, gap: string) => string
    relatedZoom: string
    sort: string
    sortDefault: string
    sortCount: string
    sortedBy: (name: string) => string
  }
  sankey: {
    title: string
    empty: string
    source: string
    target: string
    value: string
    inflow: (v: string) => string
    outflow: (v: string) => string
    share: (source: string, pct: string) => string
    loss: (v: string, pct: string) => string
    targetShare: (target: string, pct: string) => string
    trace: (label: string, sources: number, sinks: number) => string
    separator: string
    clear: string
    cleared: string
  }
  scatter: {
    title: string
    empty: string
    legend: string
    point: string
    all: string
    group: string
    equation: string
    clearSelection: string
    selected: (n: number, meanX: string, meanY: string) => string
    axisTitle: (label: string, unit: string) => string
    fitText: (group: string | null, equation: string, r2: string, n: number) => string
    tipLine: (name: string, value: string) => string
    statsCaption: (title: string) => string
    ariaLabel: (title: string, n: number, x: string, y: string, fits: string[]) => string
    keyHint: string
    listSep: string
  }
  probability: {
    title: string
    empty: string
    data: string
    distribution: string
    dists: { normal: string; lognormal: string; weibull: string }
    mean: string
    sd: string
    shape: string
    scale: string
    pValue: string
    verdict: string
    fits: string
    notFits: string
    excluded: (n: number) => string
    statsCaption: (dist: string) => string
    hint: (alpha: string) => string
    rank: (rank: number, n: number, pct: string) => string
    outside: string
    seriesLabel: (name: string, n: number, p: string, verdict: string) => string
    clear: string
    cleared: string
    listSeparator: string
    keyHint: string
    probeHint: string
    probe: (pct: string, values: string) => string
    selected: (name: string, value: string, rank: string) => string
    beyond: (name: string, parts: string) => string
    beyondPart: (limit: string, pct: string, below: boolean) => string
    ariaLabel: (title: string, dist: string, parts: string[]) => string
  }
  contour: {
    title: string
    empty: string
    models: { quadratic: string; interaction: string; linear: string }
    fit: (model: string, n: number, r2: string, adjR2: string | null) => string
    stationary: { maximum: string; minimum: string; saddle: string }
    stationaryAt: (kind: string, x: string, y: string, z: string) => string
    stationaryOutside: string
    goals: { max: string; min: string; target: (v: string) => string }
    optimum: (goal: string, x: string, y: string, z: string) => string
    predicted: string
    predictedOf: (response: string) => string
    spec: string
    outOfSpec: string
    inSpecShare: (pct: string) => string
    observed: string
    plotLabel: (title: string, x: string, y: string, response?: string) => string
    hint: string
    cursor: (xName: string, x: string, yName: string, y: string, z: string, response?: string) => string
    legend: string
    hintPinnable: string
    pinsTitle: string
    pinRow: (name: string, xName: string, x: string, yName: string, y: string, z: string) => string
    pinDelta: (name: string, base: string, d: string) => string
    removePin: (name: string) => string
    clearPins: string
    pinOptimum: string
    pinned: (name: string, z: string) => string
    pinsCleared: string
  }
  treemap: {
    title: string
    empty: string
    breadcrumb: string
    hint: string
    name: string
    value: string
    share: string
    metric: string
    center: (value: string) => string
    drillable: (n: number) => string
    valueShare: (value: string, share: string) => string
    metricLine: (label: string, value: string) => string
    ariaLabel: (title: string, path: string, n: number, total: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: number) => string
    noMatch: (q: string) => string
    clearSearch: string
    matchLabel: (path: string, value: string, share: string) => string
    moreMatches: (n: number) => string
  }
  attrAgreement: {
    title: string
    empty: string
    overview: (parts: number, appraisers: number, trials: number) => string
    within: string
    vsStandard: string
    between: string
    allVsStandard: string
    appraiser: string
    agreement: string
    ci: string
    kappa: string
    matched: (m: number, n: number) => string
    target: (pct: string) => string
    levels: { excellent: string; acceptable: string; poor: string }
    summary: string
    misclassification: string
    misPair: (standard: string, rating: string) => string
    mixed: string
    mixedHint: string
    details: string
    detailsHint: (n: number) => string
    part: string
    standard: string
    result: string
    allAgree: string
    disagree: string
    wrong: string
    panelLabel: (name: string, items: string) => string
    item: (appraiser: string, pct: string, lo: string, hi: string) => string
    rate: (pct: string, matched: string, lo: string, hi: string) => string
    listSep: string
    na: string
    selectedAppraiser: (name: string) => string
    clear: string
    cleared: string
    keyHint: string
    belowTarget: (target: string) => string
    misTotal: (n: number) => string
    mixedCount: (n: number) => string
    onlyProblems: (name: string) => string
    problemCount: (n: number) => string
  }
  metricTree: {
    title: string
    empty: string
    worstSummary: (label: string, pct: string) => string
    expandAll: string
    collapseAll: string
    computed: string
    noTarget: string
    target: (v: string) => string
    status: Record<'good' | 'bad' | 'neutral' | 'none', string>
    hint: (tolerance: string) => string
    /** 接在 hint 後面的操作說明，匯出的圖片裡沒有 */
    expandHint: string
    nodeLabel: (label: string, value: string, target: string, variance: string, status: string, op: string) => string
    ops: Record<'+' | '-' | '×' | '÷', string>
    expanded: (label: string) => string
    collapsed: (label: string) => string
    expandedAll: string
    collapsedAll: string
    closeDetail: string
    simLabel: string
    simReset: string
    simTag: string
    simBanner: (n: number, label: string, from: string, to: string, pct: string) => string
    simClear: string
    simulated: (label: string, v: string) => string
    simCleared: string
  }
  sunburst: {
    title: string
    empty: string
    breadcrumb: string
    hint: string
    upShort: string
    back: (parent: string) => string
    name: string
    value: string
    share: string
    drillable: (n: number) => string
    valueShare: (value: string, share: string) => string
    parentShare: (share: string, parent: string) => string
    ariaLabel: (title: string, path: string, n: number, total: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: number) => string
    noMatch: (q: string) => string
    clearSearch: string
    matchLabel: (path: string, value: string, share: string) => string
    moreMatches: (n: number) => string
  }
  reliability: {
    title: string
    empty: string
    noFailures: string
    targetMtbf: string
    targetMttr: string
    criticalCount: (n: number) => string
    quadrants: { good: string; reliability: string; maintainability: string; critical: string }
    quadrantHint: { good: string; reliability: string; maintainability: string; critical: string }
    sizeHint: string
    xAxis: (unit: string) => string
    yAxis: (unit: string) => string
    hours: (v: string, unit: string) => string
    failures: string
    availability: string
    pointLabel: (eq: string, quadrant: string, failures: number, mtbf: string, mttr: string, availability: string) => string
    noFailureList: (list: string) => string
    noTrail: string
    selected: (eq: string) => string
    cleared: string
    listSep: string
    quadrantList: (quadrant: string, n: number) => string
    memberItem: (eq: string, downtime: string) => string
    clearFilter: string
    filtered: (quadrant: string) => string
    filterCleared: string
    dragMtbf: string
    dragMttr: string
    targetSet: (label: string, value: string) => string
  }
  parallel: {
    title: string
    empty: string
    selected: (n: number, total: number) => string
    clear: string
    hint: string
    lines: string
    axis: (label: string, lo: string, hi: string, brushed: string) => string
    brushed: (lo: string, hi: string) => string
    row: (n: number) => string
    value: (name: string, value: string) => string
    ariaLabel: (title: string, axes: string[], n: number, selected: number) => string
    hintReverse: string
    reverseLive: (label: string, down: boolean) => string
    find: (name: string, pct: string, high: boolean) => string
    findNone: string
    findLive: (axes: string) => string
    outcome: (name: string, mean: string, rest: string, diff: string) => string
    clearAxis: (label: string) => string
    listSeparator: string
  }
  spaghetti: {
    routeTable: string
    title: string
    empty: string
    viewLabel: string
    views: { after: string; before: string; compare: string }
    totalDistance: string
    trips: string
    perTrip: string
    crossings: string
    repeated: string
    distance: (v: string, unit: string) => string
    route: string
    perTripLength: string
    count: string
    total: string
    busiest: string
    edgeLine: (a: string, b: string, trips: number, length: string) => string
    reduction: (pct: string, saved: string) => string
    increase: (pct: string, extra: string) => string
    change: (before: string, after: string) => string
    highlight: (label: string) => string
    ariaLabel: (title: string, routes: number, total: string, crossings: number) => string
    missing: (label: string, stops: string) => string
    noRoutes: string
    selectedText: (label: string) => string
    clear: string
    cleared: string
    close: string
    sep: string
    keyHint: string
    oneWay: (from: string, to: string) => string
    bothWays: (from: string, to: string) => string
    segmentStats: (trips: number, length: string, total: string) => string
    visits: (trips: number, links: number) => string
    noFlows: string
    flowLine: (other: string, trips: number, length: string, routes: string) => string
    crossingTitle: string
    crossingSegment: (route: string, from: string, to: string) => string
  }
  correlation: {
    title: string
    empty: string
    method: string
    pearson: string
    spearman: string
    cluster: string
    faded: (alpha: number) => string
    self: (name: string) => string
    noData: (a: string, b: string, n: number) => string
    cell: (a: string, b: string, r: string, n: number, p: string, significant: boolean) => string
    pair: (x: string, y: string) => string
    closePair: string
    topPairs: string
    pairsOf: (name: string) => string
    noPairs: (alpha: number) => string
    focusOn: (name: string) => string
    clearFocus: string
  }
  lineBalance: {
    title: string
    empty: string
    takt: (v: string) => string
    bottleneck: (station: string, v: string) => string
    balanceRate: (pct: string) => string
    totalWork: (v: string) => string
    operators: (n: number) => string
    operatorsMin: (n: number, min: number) => string
    overTakt: (n: number) => string
    operatorsShort: (n: number) => string
    average: (v: string) => string
    hint: string
    stationLine: (station: string, cycle: string) => string
    segLabel: (name: string, time: string, station: string, kind: string) => string
    ariaLabel: (title: string, n: number, bottleneck: string, rate: string) => string
    grabbed: (name: string) => string
    grabMove: (name: string, station: string) => string
    moved: (name: string, station: string) => string
    cancelled: string
    station: string
    operatorsCol: string
    load: string
    cycle: string
    status: string
    over: string
    ok: string
    taktHandle: string
    taktValue: (v: string, over: number) => string
    taktChanged: (v: string, over: number, minOps: number) => string
    taktFrom: (from: string) => string
    taktReset: string
  }
  radar: {
    title: string
    empty: string
    legend: string
    metric: string
    lowerIsBetterLabel: (label: string) => string
    point: (axis: string, value: string) => string
    ariaLabel: (title: string, axes: string[], series: string[]) => string
    target: string
    belowTarget: string
    keyHint: string
    listSep: string
    axisValues: (axis: string, parts: string) => string
  }
  heatmap: {
    title: string
    ariaLabel: (title: string, cols: number, rows: number) => string
    zoomedTo: (fromX: string, toX: string, fromY: string, toY: string) => string
    cellLabel: (x: string, y: string, value: string) => string
    cellTitle: (x: string, y: string) => string
    value: string
    noValue: string
    at: (value: string, name: string) => string
    merged: Record<'last' | 'mean' | 'sum' | 'min' | 'max', (n: number) => string>
    selectedCount: (n: number) => string
    stats: (sum: string, mean: string, min: string, max: string) => string
    statsShort: (sum: string, mean: string) => string
    noValueSelected: string
    clearSelection: string
    cleared: string
  }
  calendarHeatmap: {
    legend: string
    less: string
    more: string
    noData: string
    range: (from: string | null, to: string | null) => string
    cell: (date: string, value: string) => string
    ariaLabel: (title: string, start: string, end: string, days: number) => string
    rangeKeyHint: string
    shortDate: (month: number, day: number) => string
    dateRange: (start: string, end: string) => string
    summaryDays: (days: number, dataDays: number) => string
    summaryTotal: (total: string) => string
    summaryMean: (mean: string) => string
    summaryMax: (date: string, value: string) => string
    selectedRange: (range: string, days: string) => string
    clear: string
    cleared: string
    vsPrev: (change: string) => string
    filterLevel: (range: string) => string
    levelDays: (n: number) => string
    filterCleared: string
  }
  abcXyz: {
    title: string
    empty: string
    items: string
    total: string
    classA: string
    classASummary: (countPct: string, valuePct: string) => string
    thA: string
    thB: string
    thX: string
    thY: string
    matrixLabel: string
    abcName: (c: string) => string
    xyzName: (c: string) => string
    upTo: (pct: string) => string
    rest: string
    cvAtMost: (cv: number) => string
    cvAbove: (cv: number) => string
    count: (n: string) => string
    cellLabel: (cell: string, count: string, share: string, strategy: string) => string
    cellTitle: (cell: string, count: string, share: string) => string
    cleared: string
    strategy: Record<string, string>
    paretoLabel: (n: string, aCount: string, aValue: string) => string
    paretoAxis: string
    barTitle: (name: string, value: string, cum: string, cell: string) => string
    thLine: (cls: string, pct: string) => string
    cumulative: string
    hint: string
    noItems: string
    colItem: string
    colValue: string
    colShare: string
    colMean: string
    colCv: string
    more: (n: string) => string
    search: string
    searchPlaceholder: string
    matchCount: (n: string) => string
    noMatch: (q: string) => string
    clearSearch: string
    sortBy: (col: string) => string
  }
  funnel: {
    title: string
    rty: string
    stepYield: string
    cumulative: string
    loss: (n: string) => string
    worst: string
    empty: string
    separator: string
    isSelected: string
    unselected: string
    keyHint: string
    whatIf: (pct: string) => string
    lossShare: (n: string, pct: string) => string
    ifFixed: (pct: string) => string
  }
  commandPalette: {
    title: string
    placeholder: string
    empty: string
    recent: string
    results: (n: number) => string
    navigate: string
    run: string
    close: string
  }
  dashboardGrid: {
    label: string
    drag: (title: string) => string
    resize: (title: string) => string
    moved: (title: string, x: number, y: number) => string
    resized: (title: string, w: number, h: number) => string
    untitled: string
  }
  kanban: {
    label: string
    empty: string
    overLimit: (limit: number) => string
    help: string
    grabbed: (title: string, column: string, pos: number, total: number) => string
    moved: (title: string, column: string, pos: number, total: number) => string
    dropped: (title: string, column: string, pos: number) => string
    cancelled: (title: string) => string
    blocked: (title: string, column: string) => string
    card: string
  }
  richText: {
    toolbar: string
    placeholder: string
    bold: string
    italic: string
    underline: string
    strike: string
    heading: (level: number) => string
    bulletList: string
    orderedList: string
    blockquote: string
    codeBlock: string
    link: string
    linkUrl: string
    apply: string
    unlink: string
    invalidUrl: string
    undo: string
    redo: string
    clear: string
    count: (n: number, max?: number) => string
    overLimit: (max: number) => string
  }
  barcode: {
    label: (value: string) => string
    empty: string
    invalid: (chars: string) => string
  }
  cameraScanner: {
    title: string
    starting: string
    hint: string
    hintQrOnly: string
    scanned: (value: string) => string
    start: string
    stop: string
    switchCamera: string
    retry: string
    stopped: string
    errors: { denied: string; notFound: string; inUse: string; insecure: string; unsupported: string; unknown: string }
  }
  photoCapture: {
    title: string
    start: string
    stop: string
    retry: string
    starting: string
    shutter: string
    switchCamera: string
    pickFile: string
    list: string
    empty: string
    count: (n: number, max: number) => string
    full: (max: number) => string
    captured: (n: number, max: number) => string
    removed: (n: number) => string
    remove: (n: number) => string
    photo: (n: number, time: string) => string
    preview: (n: number, time: string) => string
    decodeFailed: string
  },
  labelSheet: {
    region: string
    summary: (labels: number, pages: number, perPage: number, start: number) => string
    pickHint: string
    startHere: (n: number) => string
    used: string
    print: string
    resetStart: string
    page: (n: number, total: number) => string
    problems: { invalid: string; overflowX: string; overflowY: string }
  }
}

/** 時間單位（vue-datepicker 傳 'hours' / 'minutes' / 'seconds'） */
const ZH_TIME_UNIT: Record<string, string> = { hours: '小時', minutes: '分鐘', seconds: '秒' }

export const zhTW: ChptLocale = {
  code: 'zh-TW',
  empty: '暫無資料',
  loading: '載入中',
  searchPlaceholder: '輸入關鍵字搜尋...',
  noData: '無資料',
  selectedCount: (n) => `已選 ${n} 筆`,
  clear: '清除',
  selectPage: '全選本頁',
  select: '選取',
  expandRow: '展開明細',
  collapseRow: '收合明細',
  pagination: {
    nav: '分頁導航',
    navTop: '上方分頁導航',
    navBottom: '下方分頁導航',
    prev: '上一頁',
    next: '下一頁',
    first: '第一頁',
    last: '最後一頁',
    page: (n) => `第 ${n} 頁`,
    current: '目前頁碼',
    perPageBefore: '每頁',
    perPageAfter: '筆',
    perPageLabel: '每頁筆數',
    pageSizeOption: (n) => `${n} 筆/頁`,
    total: (n) => `共 ${n} 筆`,
    range: (a, b, t) => `顯示第 ${a} 至 ${b} 項結果，共 ${t} 項`,
  },

  common: {
    close: '關閉',
    confirm: '確定',
    cancel: '取消',
    search: '搜尋',
    searchEllipsis: '搜尋...',
    pleaseSelect: '請選擇',
    noData: '沒有資料',
    loadingEllipsis: '載入中…',
    selectAll: '全選',
    all: '全部',
    prev: '上一張',
    next: '下一張',
    count: (n) => `${n} 筆`,
    noMatch: '找不到符合的項目',
    pleaseSelectEllipsis: '請選擇...',
  },

  validation: {
    field: '此欄位',
    required: (label) => `請輸入${label}`,
    failed: '驗證失敗',
    email: '電子郵件格式不正確',
    url: '網址格式不正確（需以 http:// 或 https:// 開頭）',
    number: '請輸入數字',
    integer: '請輸入整數',
    minItems: (n) => `至少選擇 ${n} 項`,
    minLength: (n) => `至少 ${n} 個字`,
    minValue: (n) => `不能小於 ${n}`,
    maxItems: (n) => `最多選擇 ${n} 項`,
    maxLength: (n) => `最多 ${n} 個字`,
    maxValue: (n) => `不能大於 ${n}`,
    pattern: '格式不正確',
  },

  confirm: { ok: '知道了', requireBefore: '請輸入', requireAfter: '以確認' },

  alert: { close: '關閉提示' },
  anchor: { label: '本頁內容' },
  selectBox: {
    listLabel: '選項',
    clear: '清除',
    removeTag: (label) => `移除 ${label}`,
    more: (n) => `+${n}`,
    empty: '沒有選項',
    noMatch: '沒有符合的選項',
    selected: (label) => `已選取 ${label}`,
    deselected: (label) => `已取消 ${label}`,
    selectedMany: (n) => `已選取 ${n} 個選項`,
    deselectedMany: (n) => `已取消 ${n} 個選項`,
    cleared: '已清除選取',
    results: (n) => `${n} 個選項`,
    maxReached: (n) => `最多只能選 ${n} 個`,
    listSep: '、',
  },
  stepForm: {
    navLabel: '表單步驟',
    prev: '上一步',
    next: '下一步',
    submit: '送出',
    stepOf: (i, n, title) => `第 ${i} 步，共 ${n} 步：${title}`,
    status: { pending: '未開始', current: '目前步驟', done: '已完成', error: '有錯誤' },
    hasErrors: (n) => `有 ${n} 個欄位需要修正`,
  },
  contextMenu: {
    label: '右鍵選單',
  },
  autocomplete: {
    empty: '沒有符合的建議',
    count: (n) => `有 ${n} 個建議，用上下鍵選擇`,
    label: '建議',
  },
  tabs: {
    close: (label) => `關閉 ${label}`,
    add: '新增分頁',
  },
  avatar: { fallback: '使用者' },
  checkbox: {
    checkAll: '全選',
    maxReached: (n) => `最多選 ${n} 項`,
  },
  backTop: { label: '回到頂端' },
  calendar: {
    today: '今天',
    prevYear: '上一年',
    prevMonth: '上個月',
    nextMonth: '下個月',
    nextYear: '下一年',
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    weekdaysLong: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
    monthTitle: (y, m) => `${y} 年 ${m} 月`,
    fullDate: (y, m, d, w) => `${y} 年 ${m} 月 ${d} 日 ${w}`,
  },
  carousel: { prev: '上一張', next: '下一張', pause: '暫停自動播放', play: '開始自動播放', slide: (n) => `第 ${n} 張` },
  cascader: {
    hasChildren: '（有下一層）',
    level: (n) => `第 ${n} 層`,
    choose: (label) => `選擇${label}`,
    chooseItem: '選擇項目',
  },
  codeBlock: { tipTitle: '重要提示', label: '程式碼', labelWithLang: (lang) => `${lang} 程式碼`, colon: '：' },
  colorPicker: {
    custom: '自訂顏色',
    hex: '色碼',
    presets: '預設顏色',
    clearColor: '清除顏色',
    invalidHex: '請輸入 #RGB 或 #RRGGBB',
    choose: (label) => `選擇${label}`,
    chooseColor: '選擇顏色',
    unset: '未設定',
  },
  copy: { copy: '複製', copied: '已複製', copySubject: (s) => `複製：${s}`, copiedSubject: (s) => `已複製：${s}`, failed: '複製失敗' },
  fullscreen: { enter: '全螢幕', exit: '離開全螢幕' },
  soundToggle: { label: '提示音', on: '提示音：開', off: '提示音：靜音', volume: '提示音音量' },
  sevenSegment: { noValue: '無資料', overflow: '超出顯示範圍' },
  verdict: { ok: 'OK', ng: 'NG', warn: '注意', pending: '判定中', idle: '待測', okName: '合格', ngName: '不合格', warnName: '需注意', acknowledge: '確認' },
  countdown: {
    finished: '時間到',
    days: (n) => `${n} 天`,
    hours: (n) => `${n} 小時`,
    minutes: (n) => `${n} 分`,
    seconds: (n) => `${n} 秒`,
    remaining: (parts) => `剩餘 ${parts}`,
    titled: (title, spoken) => `${title}：${spoken}`,
  },
  taktTimer: {
    region: '節拍計時',
    takt: '節拍',
    start: '開始',
    complete: '完成一件',
    completeAria: (n) => `完成一件（第 ${n} 件）`,
    pause: '暫停',
    resume: '繼續',
    reset: '重設',
    done: '完成',
    pace: '進度',
    ahead: (n) => `超前 ${n} 件`,
    behind: (n) => `落後 ${n} 件`,
    onPace: '準時',
    last: '上一件',
    average: '平均',
    over: '超過節拍',
    paused: '暫停中',
    overAnnounce: (n) => `第 ${n} 件超過節拍`,
    completed: (n, time) => `第 ${n} 件，${time}`,
    targetReached: (n) => `已完成計畫 ${n} 件`,
  },
  shiftClock: {
    region: '班別',
    productionDate: '生產日',
    elapsed: '已過',
    remaining: '剩餘',
    next: '下一班',
    offShift: '非上班時間',
    startsIn: (name, time, wait) => `${name} ${time} 開始（還有 ${wait}）`,
    progress: (percent, remaining) => `已過 ${percent}%，剩餘 ${remaining}`,
    changed: (name) => `現在是${name}`,
    ended: '已下班',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    date: (month, day, weekday) => `${month}/${day}（${weekday}）`,
  },
  stopwatch: {
    region: '碼表',
    start: '開始',
    lap: '分段',
    pause: '暫停',
    resume: '繼續',
    reset: '重設',
    copy: '複製結果',
    copied: '已複製',
    laps: '分段紀錄',
    no: '#',
    duration: '時間',
    total: '累計',
    remove: (n) => `刪除第 ${n} 段`,
    actions: '操作',
    current: (n, time) => `第 ${n} 段：${time}`,
    empty: '開始後按「分段」記錄每一次的時間',
    count: '筆數',
    mean: '平均',
    stdDev: '標準差',
    min: '最快',
    max: '最慢',
    target: '標準',
    overTarget: (n) => `${n} 筆超過標準`,
    lapRecorded: (n, time) => `第 ${n} 段 ${time}`,
    complete: (n) => `已記錄 ${n} 段，量測完成`,
  },
  darkMode: {
    toLight: '切換為淺色模式',
    toDark: '切換為深色模式',
    followSystem: '跟隨系統',
  },
  dataTooltip: { clickToClose: '點擊關閉' },
  datePicker: { placeholder: '選擇日期', presets: { today: '今天', yesterday: '昨天', thisWeek: '本週', lastWeek: '上週', last7Days: '近 7 天', last30Days: '近 30 天', thisMonth: '本月', lastMonth: '上月', thisQuarter: '本季', thisYear: '今年' }, currentShift: (name) => `本班（${name}）`, previousShift: (name) => `上一班（${name}）`, dayShift: '早班', nightShift: '晚班',
    aria: {
      menu: '日期選單',
      calendarDays: '日曆',
      prevMonth: '上個月',
      nextMonth: '下個月',
      prevYear: '上一年',
      nextYear: '下一年',
      openMonths: '選擇月份',
      openYears: '選擇年份',
      clear: '清除日期',
      calendarIcon: '開啟日曆',
      openTimePicker: '選擇時間',
      closeTimePicker: '返回日曆',
      increment: (unit) => `增加${ZH_TIME_UNIT[unit] ?? unit}`,
      decrement: (unit) => `減少${ZH_TIME_UNIT[unit] ?? unit}`,
      openTimeOverlay: (unit) => `選擇${ZH_TIME_UNIT[unit] ?? unit}`,
      amPm: '切換上午 / 下午',
    },
  },
  drawer: { label: '側邊面板' },
  ellipsis: { expand: '展開', collapse: '收起' },
  filter: {
    clearAll: '清空篩選',
    noOptions: '無選項',
    clear: '清空',
    selected: (n) => `已選擇 ${n} 項`,
    label: '篩選',
  },
  filterBar: { countLabel: '項目', totalBefore: '共', totalAfter: '筆' },
  logout: {
    label: '登出',
    loading: '登出…',
    title: '登出系統',
    confirmMessage: '確定要登出嗎？',
  },
  imageViewer: {
    label: '圖片檢視',
    labelWithAlt: (alt) => `圖片檢視：${alt}`,
    closeHint: '關閉（Esc）',
    thumbnails: '縮圖',
    zoomOut: '縮小',
    zoomIn: '放大',
    reset: '重設',
    rotate: '旋轉',
    item: (n, alt) => `第 ${n} 張${alt ? `：${alt}` : ''}`,
  },
  input: {
    showPassword: '顯示密碼',
    hidePassword: '隱藏密碼',
    count: (n, max) => (max ? `已輸入 ${n} 字，上限 ${max} 字` : `已輸入 ${n} 字`),
  },
  inputNumber: { decrease: '減少', increase: '增加' },
  unitInput: { unit: (label) => (label ? `${label} 單位` : '單位'), base: (text) => `= ${text}` },
  breadcrumbNav: { label: '麵包屑導覽' },
  fishbone: {
    label: '魚骨圖',
    categories: { man: '人員', machine: '機器', material: '材料', method: '方法', environment: '環境', measurement: '量測' },
    summary: (categories, causes, primary, verified) => `${categories} 個分類、${causes} 個原因${primary ? `，主要原因 ${primary} 個` : ''}${verified ? `，已驗證 ${verified} 個` : ''}`,
    selected: (text) => `選取：${text}`,
    problemLabel: '問題',
    problemPlaceholder: '（點兩下輸入問題）',
    headAria: (problem) => `問題：${problem}`,
    addCause: '新增原因',
    addCauseTo: (category) => `新增原因到「${category}」`,
    addSub: '新增次要原因',
    edit: '編輯',
    editCategory: '編輯分類名稱',
    editInput: '原因內容',
    primary: '主要原因',
    verified: '已驗證',
    ruledOut: '已排除',
    remove: '刪除',
    untitled: '（未命名）',
    categoryAria: (label, n) => `${label}，${n} 個原因`,
    causeAria: (text, flags, note) => [text, ...flags, note].filter(Boolean).join('，'),
    added: (text) => `已新增「${text}」`,
    removed: (text) => `已刪除「${text}」`,
    toggled: (flag, on) => (on ? `已標記為${flag}` : `已取消${flag}`),
    hint: '上下方向鍵依序瀏覽分類與原因，左右鍵到上一層或下一層',
    hintEditable: '上下方向鍵依序瀏覽，左右鍵到上一層或下一層；Enter 編輯、Insert 或 + 新增次要原因、Delete 刪除；P 主要原因、V 已驗證、X 已排除',
  },
  orgChart: {
    label: '組織圖',
    empty: '沒有資料',
    searchPlaceholder: '搜尋姓名、職稱',
    matchCount: (i, n) => `${i} / ${n}`,
    noMatch: '找不到',
    prevMatch: '上一個符合的',
    nextMatch: '下一個符合的',
    zoomIn: '放大',
    zoomOut: '縮小',
    fit: '全部顯示',
    expandAll: '全部展開',
    collapseAll: '全部收合',
    exportPng: '下載 PNG',
    expand: (n) => `展開，底下 ${n} 個`,
    collapse: '收合',
    expanded: (label, n) => `已展開 ${label}，直屬 ${n} 個`,
    collapsed: (label) => `已收合 ${label}`,
    found: (label, i, n) => `${label}（第 ${i} 個，共 ${n} 個符合）`,
    nodeAria: (label, title, children) => [label, title, children ? `直屬 ${children} 個` : ''].filter(Boolean).join('，'),
    hint: '方向鍵沿著組織圖移動，Enter 選取，空白鍵展開或收合；拖曳平移，Ctrl + 滾輪或雙指縮放',
  },
  marquee: { label: '公告', pause: '暫停公告輪播' },
  splitButton: { more: '更多動作' },
  checkCard: { limit: (max, count) => `最多選 ${max} 項，已選 ${count} 項` },
  maskedInput: {
    format: (template) => `格式：${template}`,
    rejected: (kind) => `這裡只能輸入${kind}`,
    complete: '已填完',
    kinds: { digit: '數字', letter: '英文字母', alnum: '英文字母或數字', hex: '十六進位字元（0-9、A-F）', any: '非空白字元' },
  },
  comments: {
    title: (n) => `${n} 則留言`,
    filter: '篩選留言',
    all: '全部',
    unresolved: (n) => `未解決（${n}）`,
    empty: '還沒有留言',
    listLabel: '留言',
    repliesLabel: (name) => `回覆 ${name}`,
    resolvedSummary: (author, by, count) => `${author} 的留言已由 ${by || '—'} 標記為已解決（${count} 則）`,
    show: '展開',
    hide: '收起',
    resolvedBy: (name) => `已由 ${name || '—'} 標記為已解決`,
    reply: '回覆',
    replyPlaceholder: (name) => `回覆 ${name}…`,
    placeholder: '寫下留言，可以用 @ 提及同事',
    send: '送出',
    cancel: '取消',
    save: '儲存',
    edit: '編輯',
    delete: '刪除',
    resolve: '標記為已解決',
    reopen: '重新開啟',
    you: '（你）',
    edited: '（已編輯）',
    deleted: '此留言已刪除',
    attachments: '附件',
    confirmDelete: '確定刪除這則留言？',
    confirmDeleteWithReplies: '確定刪除？回覆會保留，原留言顯示為已刪除。',
    byAt: (name, time) => `${name}，${time}`,
    justNow: '剛剛',
    minutesAgo: (n) => `${n} 分鐘前`,
    hoursAgo: (n) => `${n} 小時前`,
    daysAgo: (n) => `${n} 天前`,
    posted: '已送出留言',
    replied: '已送出回覆',
    saved: '已儲存修改',
    removed: '已刪除留言',
    markedResolved: '已標記為已解決',
    reopened: '已重新開啟',
  },
  mention: {
    suggestions: '建議',
    loading: '搜尋中…',
    noMatch: (query) => (query ? `找不到「${query}」` : '沒有可選的項目'),
    count: (n) => `${n} 個建議，上下方向鍵選擇，Enter 確定`,
    inserted: (label) => `已加入 ${label}`,
    hint: (triggers) => `輸入 ${triggers} 提及；Ctrl + Enter 送出`,
  },
  sortable: {
    label: '可排序清單',
    empty: '拖曳項目到這裡',
    handleLabel: (label, index, total) => `拖曳 ${label}（第 ${index} / ${total} 項）`,
    hint: '按空白鍵拿起，上下方向鍵移動，再按空白鍵放下，Esc 取消。',
    hintTree: '按空白鍵拿起，上下方向鍵移動、左右方向鍵調整層級，再按空白鍵放下，Esc 取消。',
    expand: (label) => `展開 ${label}`,
    collapse: (label) => `收合 ${label}`,
    locked: '固定，不能移動',
    position: (index, total, parent) => `${parent ? `在 ${parent} 底下` : ''}第 ${index} / ${total} 項`,
    grabbed: (label, position) => `已拿起 ${label}，目前${position}`,
    moved: (position) => `移到${position}`,
    dropped: (label, position) => `已放下 ${label}，${position}`,
    cancelled: '已取消移動',
    cannotMove: (label) => `${label} 是固定的，不能移動`,
  },
  imageCropper: {
    aspect: '比例',
    size: (width, height) => `${width} × ${height} px`,
    empty: '請先選擇圖片',
    loading: '載入圖片中…',
    error: '圖片載入失敗',
    cropArea: '裁切範圍',
    areaText: (x, y, width, height) => `左上角 ${x}, ${y}，${width} × ${height} 像素`,
    hint: '拖曳框移動、拉把手調整大小、空白處拖曳重畫；滾輪或兩指縮放、中鍵拖曳平移。鍵盤：方向鍵移動（Shift 加快）、Alt + 方向鍵改寬或高、+ / − 調整大小。',
    preview: '預覽',
    rotateLeft: '向左轉 90°',
    rotateRight: '向右轉 90°',
    flipX: '水平翻轉',
    flipY: '垂直翻轉',
    zoomIn: '放大',
    zoomOut: '縮小',
    reset: '重設',
  },
  scheduler: {
    today: '今天',
    prev: '上一段',
    next: '下一段',
    viewLabel: '檢視',
    views: { week: '週', day: '日' },
    weekdayShort: ['日', '一', '二', '三', '四', '五', '六'],
    dayHeader: (monthDay, weekday) => `${monthDay}（${weekday}）`,
    dayTitle: (date, weekday) => `${date}（${weekday}）`,
    weekTitle: (from, to) => `${from} – ${to}`,
    openDay: (day) => `看 ${day} 的日檢視`,
    eventLabel: (title, time) => `${title}，${time}`,
    resize: '拖曳調整結束時間',
    newEvent: '新增',
    conflict: '時間衝突',
    locked: '已鎖定',
    separator: '，',
    hint: '空白處拖曳建立；拖曳事件移動、拉下緣調整長度（用手指時先按住一下再拖）。鍵盤：在時間格上用方向鍵選時段、Enter 新增；在事件上用方向鍵移動、Shift + 上下調整長度、Delete 刪除。',
    readonlyHint: '唯讀：點事件看詳細。',
  },
  cron: {
    mode: '排程方式',
    modes: { minutes: '每 N 分鐘', hourly: '每小時', daily: '每天', weekly: '每週', monthly: '每月', custom: '自訂' },
    every: '每',
    everyMinutes: '每幾分鐘',
    minutesUnit: '分鐘執行一次',
    everyHourAt: '每小時的第',
    minuteUnit: '分',
    minute: '分',
    hour: '時',
    time: '時間',
    weekdaysLabel: '星期',
    daysLabel: '日期',
    dayN: (n) => `${n} 日`,
    weekdayShort: ['日', '一', '二', '三', '四', '五', '六'],
    monthNames: ['1 月', '2 月', '3 月', '4 月', '5 月', '6 月', '7 月', '8 月', '9 月', '10 月', '11 月', '12 月'],
    expression: 'Cron 表達式',
    fieldsHint: '分 時 日 月 週',
    fieldNames: { minute: '分', hour: '時', dom: '日', month: '月', dow: '週' },
    errors: {
      count: (n) => `需要 5 欄（分 時 日 月 週），目前 ${n} 欄`,
      field: (field, token) => `「${field}」欄的 ${token} 無效`,
    },
    nextRuns: '接下來執行：',
    never: '找不到符合的時間',
    dateTime: (date, weekday, time) => `${date}（${weekday}）${time}`,
    text: {
      everyMinute: '每分鐘',
      everyNMinutes: (n) => `每 ${n} 分鐘`,
      everyNMinutesInHours: (n, hours) => `${hours} 時每 ${n} 分鐘`,
      atMinuteEveryHour: (m) => `每小時的第 ${m} 分`,
      at: (times) => times.join('、'),
      minutesOfHours: (minutes, hours) => `${hours} 時的第 ${minutes} 分`,
      everyDay: '每天',
      weekdays: (names) => `每週${names.join('、')}`,
      monthDays: (days) => `每月 ${days.join('、')} 日`,
      months: (names) => `限 ${names.join('、')}`,
      dayOrWeek: (dom, dow) => `${dom}或${dow}`,
      join: (parts) => [...parts].reverse().join('，'),
    },
  },
  jsonViewer: {
    title: 'JSON',
    search: '搜尋鍵或值',
    found: (index, total) => (Number(total) ? `${index} / ${total}` : '找不到'),
    prev: '上一個',
    next: '下一個',
    expandAll: '全部展開',
    collapseAll: '全部收合',
    copyAll: '複製全部',
    added: (n) => `新增 ${n}`,
    removed: (n) => `刪除 ${n}`,
    changed: (n) => `變更 ${n}`,
    more: (n) => `還有 ${n} 項，顯示更多`,
    items: (n, isArray) => (isArray ? `${n} 項` : `${n} 個鍵`),
    showFull: '顯示全部',
    changes: { added: '新增', removed: '刪除', changed: '變更' },
    copyValue: '複製值',
    copyPath: '複製路徑',
    hint: '點物件或陣列展開 / 收合；滑過一列可複製值或路徑。鍵盤：↑↓ 移動、← → 收合 / 展開、C 複製值',
    copied: { value: '已複製值', path: '已複製路徑', all: '已複製全部' },
    copyFailed: '無法複製（瀏覽器不允許存取剪貼簿）',
  },
  queryBuilder: {
    title: '查詢條件',
    combinator: '條件關係',
    and: '且',
    or: '或',
    not: '不符合',
    groupHint: (isAnd) => (isAnd ? '以下全部符合' : '以下任一符合'),
    removeGroup: '刪除群組',
    removeRule: '刪除條件',
    field: '欄位',
    operator: '運算子',
    value: '值',
    choose: '請選擇',
    valuePlaceholder: '輸入值',
    from: '從',
    to: '到',
    yes: '是',
    no: '否',
    addRule: '條件',
    addGroup: '群組',
    summary: '條件：',
    noCondition: '（沒有條件，全部符合）',
    between: (lo, hi) => `介於 ${lo} 與 ${hi}`,
    list: (items) => `（${items.join('、')}）`,
    ops: {
      eq: '等於',
      neq: '不等於',
      contains: '包含',
      notContains: '不包含',
      startsWith: '開頭是',
      endsWith: '結尾是',
      gt: '大於',
      gte: '大於等於',
      lt: '小於',
      lte: '小於等於',
      between: '介於',
      in: '屬於',
      notIn: '不屬於',
      empty: '是空的',
      notEmpty: '不是空的',
    },
    errors: { field: '欄位或運算子無效', value: '請輸入值', range: '起點大於終點', emptyGroup: '群組裡沒有條件' },
    added: '已新增',
    removed: '已刪除',
    moved: '已移動',
  },
  pivot: {
    label: '樞紐分析表',
    configure: '欄位設定',
    expandAll: '全部展開',
    collapseAll: '全部收合',
    heatmap: '熱度',
    exportCsv: '匯出 CSV',
    summary: (records, rows, cols) => `${records.toLocaleString()} 筆資料 · ${rows} 列${cols ? ` × ${cols} 欄` : ''}`,
    zone: { available: '可用欄位', rows: '列', cols: '欄', values: '值' },
    zoneShort: { rows: '列', cols: '欄', values: '值' },
    dropHere: '把欄位拖到這裡',
    addTo: (field, zone) => `把「${field}」加到${zone}`,
    aggFor: (field) => `「${field}」的彙總方式`,
    moveEarlier: (field) => `「${field}」往前移`,
    moveLater: (field) => `「${field}」往後移`,
    remove: (field) => `移除「${field}」`,
    agg: { sum: '加總', avg: '平均', count: '計數', min: '最小', max: '最大', countDistinct: '不重複計數' },
    valueLabel: (agg, field) => `${field}（${agg}）`,
    total: '總計',
    grandTotal: '總計',
    blank: '（空白）',
    noValues: '把欄位拖到「值」開始分析',
    empty: '沒有資料',
  },
  timeScrubber: {
    label: '時間軸回放',
    play: '播放',
    pause: '暫停',
    prevEvent: '上一個事件',
    nextEvent: '下一個事件',
    speed: '播放倍速',
    speedOption: (x) => `${x}×`,
    playhead: '目前時間',
    rangeStart: '範圍開始',
    rangeEnd: '範圍結束',
    range: (from, to) => `範圍 ${from} – ${to}`,
    clearRange: '看全部',
    eventLabel: (time, label) => `${time} ${label}`,
    hint: '拖曳或點軌道跳到某個時間、拖兩端把手只看一段；播放頭可用 ←→（Shift 加大）、PageUp / PageDown 跳事件、空白鍵播放',
  },
  swimlane: {
    ariaLabel: (nodes, lanes) => `泳道流程圖，${lanes} 條泳道、${nodes} 個步驟`,
    types: { start: '開始', step: '步驟', decision: '判斷', document: '文件', end: '結束' },
    nodeLabel: (label, type, lane) => `${label}（${type}，${lane}）`,
    owner: (name) => `負責：${name}`,
    duration: (m) => {
      const h = Math.floor(m / 60)
      const r = Math.round(m % 60)
      return h ? (r ? `${h} 小時 ${r} 分` : `${h} 小時`) : `${Math.round(m)} 分`
    },
    total: '總作業時間',
    longest: '最長路徑',
    longestPath: (steps) => `（${steps} 個步驟）`,
    showLongest: '標示最長路徑',
    onLongest: '在最長路徑上',
    steps: (n) => `${n} 個步驟`,
    exportPng: '匯出 PNG',
    hint: '方向鍵在步驟間移動：← → 沿著流程，↑ ↓ 換泳道；Enter 選取',
    empty: '沒有流程步驟',
    next: (labels) => `下一步：${labels.join('、')}`,
    loopBack: '退回',
  },
  diffViewer: {
    label: '參數比對',
    filterLabel: '依狀態篩選',
    status: { changed: '變更', added: '新增', removed: '刪除', within: '容許內', same: '相同' },
    onlyDiff: '只顯示差異',
    expandAll: '全部展開',
    collapseAll: '全部摺疊',
    search: '搜尋參數或值',
    param: '參數',
    left: '基準',
    right: '比對',
    diff: '差異',
    groupChanges: (n) => `${n} 處不同`,
    empty: '沒有參數',
    noDiff: '兩邊完全相同',
    noMatch: '沒有符合條件的參數',
  },
  textDiff: {
    label: '文字比對',
    left: '修改前',
    right: '修改後',
    modeLabel: '檢視方式',
    mode: { split: '並排', unified: '合併' },
    ignoreWhitespace: '忽略空白',
    prev: '上一處變更',
    next: '下一處變更',
    position: (i, n) => `第 ${i} / ${n} 處變更`,
    stats: (a, r, c) => `新增 ${a} 行、刪除 ${r} 行、修改 ${c} 行`,
    expand: (n) => `顯示 ${n} 行未變更的內容`,
    same: '兩邊內容相同',
    status: { added: '新增：', removed: '刪除：', changed: '修改：' },
    lineNo: '行號',
  },
  imageCompare: {
    label: '影像比對',
    before: '基準',
    after: '比對',
    modeLabel: '比對方式',
    mode: { slider: '滑桿', side: '並排', overlay: '疊圖' },
    opacity: '透明度',
    difference: '差異',
    diffTag: (b, a) => `${b}與${a}的差異`,
    zoomIn: '放大',
    zoomOut: '縮小',
    fit: '顯示整張',
    divider: '分隔線位置',
    loadError: (name) => `${name}影像載入失敗`,
    hint: '拖曳移動分隔線、雙擊放大 / 還原、Ctrl + 滾輪或兩指縮放、放大後拖曳平移；鍵盤 + / − / 0 縮放、方向鍵平移',
  },
  auditTrail: {
    title: '變更紀錄',
    empty: '沒有符合的紀錄',
    search: '搜尋人員、對象、欄位、值',
    user: '人員',
    allUsers: '所有人員',
    field: '欄位',
    allFields: '所有欄位',
    from: '從',
    to: '到',
    exportCsv: '匯出 CSV',
    count: (shown, total) => `顯示 ${shown} / ${total} 筆`,
    showMore: (n) => `顯示更多（還有 ${n} 筆）`,
    today: '今天',
    yesterday: '昨天',
    actions: { create: '新增', update: '修改', delete: '刪除' },
    emptyValue: '（空）',
    yes: '是',
    no: '否',
    oldValue: '原值',
    newValue: '新值',
    changeLine: (field, from, to) => `${field}：${from} 改為 ${to}`,
    revert: '還原',
    revertLabel: (field, value) => `把 ${field} 還原為 ${value}`,
    compare: '比較',
    compareLabel: (time, user) => `選取 ${time} ${user} 的版本來比較`,
    compareHint: '勾選兩筆紀錄可以比較那兩個時間點的完整內容',
    compareTitle: '版本比較',
    versionA: '版本 A',
    versionB: '版本 B',
    clearCompare: '清除比較',
    revertToVersion: (label) => `還原到${label}`,
    differences: (n) => `${n} 個欄位不同`,
    noDifferences: '兩個版本內容相同',
    initial: '初始',
    by: (user) => `${user} 修改`,
    csv: { time: '時間', user: '人員', action: '動作', target: '對象', field: '欄位', from: '原值', to: '新值', note: '備註' },
  },
  logViewer: {
    label: '日誌',
    levels: '依等級篩選',
    level: { debug: '除錯', info: '資訊', warn: '警告', error: '錯誤', fatal: '嚴重' },
    search: '搜尋日誌',
    searchPlaceholder: '搜尋…（/正規式/i）',
    regexError: (msg) => `正規式有誤，改用一般文字搜尋：${msg}`,
    follow: '跟隨最新',
    paused: '已暫停跟隨（捲到最下面就會繼續）',
    copy: '複製',
    copyOne: '複製這筆',
    download: '下載',
    copied: (n) => `已複製 ${n} 筆`,
    copyFailed: '無法複製（瀏覽器不允許存取剪貼簿）',
    empty: '還沒有紀錄',
    noMatch: '沒有符合條件的紀錄',
    newEntries: (n) => `${n} 筆新紀錄`,
    showing: (shown, total) => `顯示 ${shown.toLocaleString()} / 共 ${total.toLocaleString()} 筆`,
    announce: (n, message) => (n > 1 ? `${n} 筆新的錯誤，最新：${message}` : `新的錯誤：${message}`),
  },
  signature: {
    label: '簽名',
    placeholder: '請在此簽名',
    hint: '用手指、觸控筆或滑鼠簽名',
    undo: '復原上一筆',
    clear: '清除',
    empty: '尚未簽名',
    signed: '已簽名',
    status: (label, state) => `${label}：${state}`,
  },
  numpad: {
    label: '數字鍵盤',
    backspace: '刪除一位',
    clear: '清除',
    confirm: '確定',
    negate: '正負號',
    decimal: '小數點',
    range: (min, max) => `範圍 ${min} – ${max}`,
    min: (min) => `最小 ${min}`,
    max: (max) => `最大 ${max}`,
    below: (min) => `不能小於 ${min}`,
    above: (max) => `不能大於 ${max}`,
    empty: '請輸入數值',
  },
  inputTag: {
    placeholder: '輸入後按 Enter',
    hint: '按 Enter 或逗號加入，Backspace 刪除最後一個',
    max: (n) => `最多 ${n} 個`,
    duplicate: '已經有了',
    added: (items) => `已加入 ${items.join('、')}`,
    rejected: (items) => `未加入 ${items.join('；')}`,
    removed: (item) => `已移除 ${item}`,
    backspaceAgain: (item) => `再按一次 Backspace 移除 ${item}`,
    list: (label, n) => `${label || '標籤'}（${n} 個）`,
    remove: (tag) => `移除 ${tag}`,
    rejectedItem: (v, r) => `${v}：${r}`,
  },
  list: {
    loadMore: '載入更多',
    failed: '載入失敗',
    retry: '重試',
    end: (n) => `已經到底了，共 ${n} 筆`,
    loaded: (added, total) => `已載入 ${added} 筆，目前共 ${total} 筆`,
  },
  numberRange: { start: '最小值', end: '最大值', startPlaceholder: '最小', endPlaceholder: '最大' },
  durationInput: {
    placeholder: '例如 1h30m 或 1:30',
    invalid: (unit) => `看不懂這個時長，可輸入 1h30m、1:30，或只輸入數字（${unit}）`,
    unitNames: { d: '天', h: '小時', min: '分鐘', s: '秒' },
    part: (n, unit) => `${n} ${({ d: '天', h: '小時', min: '分鐘', s: '秒' } as Record<string, string>)[unit] ?? unit}`,
    aliases: { d: '天 日', h: '小時 小时 時 鐘頭 钟头', min: '分鐘 分钟 分', s: '秒 秒鐘 秒钟' },
    preview: (text, note) => (note ? `= ${text}（${note}）` : `= ${text}`),
    min: (text) => `最短 ${text}`,
    max: (text) => `最長 ${text}`,
    presets: '常用時長',
  },
  menu: { label: '主選單' },
  asyncState: { errorTitle: '載入失敗', retry: '重試', refreshing: '更新中…', emptyTitle: '沒有資料' },
  errorBoundary: { title: '這個區塊發生錯誤', description: '頁面其他部分仍可正常使用，可以重試看看。', retry: '重試', details: '錯誤訊息' },
  modal: {
    label: '對話方塊',
    drag: '移動視窗：拖曳或用方向鍵',
    resize: '調整大小：拖曳或用方向鍵',
    minimize: '縮小到口袋',
    maximize: '最大化',
    restore: '還原',
  },
  modalDock: { restore: '還原視窗', close: '關閉視窗', label: (n) => `縮小的視窗，${n} 個` },
  savedViews: {
    title: '已存檢視',
    none: '未選擇檢視',
    modified: '已修改',
    save: '儲存',
    revert: '還原',
    saveAs: '另存新檢視',
    namePlaceholder: '檢視名稱',
    ok: '確定',
    cancel: '取消',
    empty: '還沒有儲存任何檢視',
    default: '預設',
    builtin: '內建',
    required: '請輸入名稱',
    duplicate: '已有同名的檢視',
    rename: (n) => `重新命名「${n}」`,
    remove: (n) => `刪除「${n}」`,
    setDefault: (n) => `把「${n}」設為預設`,
    unsetDefault: (n) => `取消「${n}」的預設`,
    applied: (n) => `已套用「${n}」`,
    reverted: (n) => `已還原為「${n}」`,
    saved: (n) => `已儲存「${n}」`,
    created: (n) => `已新增檢視「${n}」`,
    renamed: (n) => `已重新命名為「${n}」`,
    removed: (n) => `已刪除「${n}」`,
    defaultSet: (n) => `「${n}」已設為預設`,
    defaultUnset: (n) => `已取消「${n}」的預設`,
  },
  notification: { label: '通知', close: (title) => `關閉通知：${title}` },
  pageSwitcher: { title: '頁面切換', footerHint: '滑鼠移開自動收起', footerHintTouch: '點其他地方收起' },
  unsavedChanges: { title: '尚有未儲存的變更', message: '離開後，這次的修改不會保留。確定要離開嗎？', leave: '離開', stay: '留下' },
  formFooter: {
    save: '儲存',
    saving: '儲存中…',
    cancel: '取消',
    discard: '捨棄變更',
    unsaved: '有未儲存的變更',
    discardTitle: '捨棄這次的修改？',
    discardMessage: '表單會回到上次儲存的內容，這次的修改不會保留。',
    discardConfirm: '捨棄',
    keep: '繼續編輯',
  },
  pinInput: { cell: (i, n) => `第 ${i} 位，共 ${n} 位` },
  print: { pageNumber: (page, total) => `第 ${page} 頁，共 ${total} 頁` },
  networkStatus: {
    offline: '目前沒有網路連線',
    offlineHint: '部分功能暫時無法使用，恢復連線後會自動恢復。',
    restored: '已恢復連線',
    retry: '重新檢查',
    checking: '檢查中…',
    stillOffline: '仍然無法連線',
  },
  offlineQueue: {
    title: '待上傳資料',
    trigger: (pending, failed, offline) => {
      const parts = [offline ? '離線中' : '上傳佇列']
      if (pending) parts.push(`${pending} 筆待上傳`)
      if (failed) parts.push(`${failed} 筆失敗`)
      if (!pending && !failed) parts.push('全部已上傳')
      return parts.join('，')
    },
    offline: '目前離線，恢復連線後會自動上傳',
    empty: '沒有待上傳的資料',
    pending: '等待上傳',
    sending: '上傳中',
    failed: '上傳失敗',
    retryIn: (s) => `${s} 秒後重試`,
    attempts: (n) => `已嘗試 ${n} 次`,
    flush: '立即上傳',
    retry: '重試',
    retryItem: (label) => `重試：${label}`,
    retryAll: '全部重試',
    remove: '移除',
    removeItem: (label) => `移除：${label}`,
    confirmRemove: (label) => `確定移除「${label}」？這筆資料不會送出。`,
    confirmClear: (n) => `確定清除 ${n} 筆失敗的資料？這些資料不會送出。`,
    cancel: '取消',
    clearFailed: '清除失敗項目',
    allSent: '待上傳資料已全部送出',
    failedAnnounce: (n) => `${n} 筆資料上傳失敗`,
    untitled: (n) => `第 ${n} 筆`,
  },
  editableText: { edit: (label) => (label ? `編輯${label}` : '編輯'), sep: '，', save: '儲存', cancel: '取消', required: '不可空白', empty: '（未填寫）' },
  saveStatus: {
    pending: '尚未儲存',
    saving: '儲存中…',
    saved: '已儲存',
    sep: ' · ',
    error: '儲存失敗',
    errorWith: (message) => `儲存失敗：${message}`,
    retry: '重試',
    offline: '離線中，恢復連線後自動儲存',
  },
  toolbar: { label: '工具列', more: '更多' },
  history: { undo: '復原', redo: '重做', group: '編輯' },
  specGauge: {
    ok: '合格',
    warn: '接近界限',
    low: '低於下限',
    high: '超出上限',
    none: '未量測',
    lsl: 'LSL',
    usl: 'USL',
    target: '目標',
    range: (lsl, usl) => `規格 ${lsl} ~ ${usl}`,
    atLeast: (lsl) => `規格 ≥ ${lsl}`,
    atMost: (usl) => `規格 ≤ ${usl}`,
  },
  pageHeader: { back: '返回', actions: '頁面操作' },
  scanSequence: {
    region: '防錯掃描',
    steps: '掃描清單',
    progress: (done, total) => `${done} / ${total}`,
    qty: (done, total) => `${done}/${total}`,
    prompt: (label) => `請掃描：${label}`,
    promptAny: (n) => `請掃描清單上的料件（還有 ${n} 項）`,
    complete: '全部完成',
    restart: '重新開始',
    manualLabel: '條碼',
    manualPlaceholder: '掃描或輸入後按 Enter',
    submit: '送出',
    stepDone: '已完成',
    stepCurrent: '目前',
    stepPending: '未掃',
    accepted: (label, done, total) => `${label} 正確，${done} / ${total}`,
    unknown: (code) => `不在清單上：${code}`,
    order: (code, expected) => `順序錯誤：${code}，現在應掃 ${expected}`,
    duplicate: (code) => `重複掃描：${code}`,
    done: (label) => `${label} 已經掃完了`,
  },
  reasonPicker: {
    region: '原因',
    categories: '分類',
    all: '全部',
    search: '搜尋原因',
    searchPlaceholder: '代碼、名稱或關鍵字',
    recent: '常用',
    empty: '沒有原因可以選',
    noMatch: (query) => `找不到「${query}」`,
    selected: (label) => `已選 ${label}`,
    deselected: (label) => `取消 ${label}`,
  },
  kioskMode: {
    corner: '離開平板模式（長按）',
    exitTitle: '離開平板模式',
    exitPrompt: '請輸入管理 PIN 碼',
    pinLabel: 'PIN 碼',
    wrongPin: (left) => (left > 0 ? `PIN 碼錯誤，還可以再試 ${left} 次` : 'PIN 碼錯誤'),
    locked: (seconds) => `錯誤次數過多，請 ${seconds} 秒後再試`,
    cancel: '取消',
    resumeTitle: '已離開全螢幕',
    resume: '回到全螢幕',
    blocked: '平板模式中：長按角落並輸入 PIN 碼才能離開',
    entered: '已進入平板模式',
    exited: '已離開平板模式',
  },
  orderProgress: {
    progress: '進度',
    status: { done: '已完成', late: '將逾期', behind: '落後', onTrack: '正常', unknown: '計算中' },
    valueText: (good, target, percent) => `${good} / ${target}，${percent}`,
    ng: '不良',
    yield: (percent) => `良率 ${percent}`,
    remaining: '剩餘',
    rate: '速率',
    perHour: (n, unit) => `${n} ${unit || '個'}/時`,
    plan: (n) => `計畫 ${n}/時`,
    eta: '預計完成',
    finishedAt: '完成時間',
    left: (duration) => `還要 ${duration}`,
    lateBy: (duration) => `超過交期 ${duration}`,
    overdue: (duration) => `已逾期 ${duration}`,
    expectedNow: '依計畫速率，現在應該做到的位置',
    completeAnnounce: (title, good) => `${title ? `${title} ` : ''}已完成，良品 ${good}`,
  },
  serialCollector: {
    region: '序號收集',
    progress: (done, total) => `${done} / ${total}`,
    count: (n) => `已收 ${n} 筆`,
    prompt: '請掃描序號',
    added: (n) => `已加入，共 ${n} 筆`,
    full: '數量已到，完成',
    completeAnnounce: (n) => `已收齊 ${n} 筆序號`,
    manualLabel: '序號',
    manualPlaceholder: '掃描或輸入序號',
    add: '加入',
    listLabel: (n) => `已收集的序號，共 ${n} 筆`,
    remove: (code) => `刪除 ${code}`,
    removed: (code) => `已刪除 ${code}`,
    copy: '複製',
    copied: '已複製',
    export: '匯出 CSV',
    clear: '清空',
    clearConfirm: '再按一次清空',
    cleared: '已清空',
    empty: '還沒有序號',
    no: '項次',
    serial: '序號',
    reasons: {
      empty: () => '序號是空的',
      pattern: (code) => `格式不符：${code}`,
      duplicate: (code) => `重複：${code} 已經掃過`,
      invalid: (code) => `不接受：${code}`,
      exists: (code) => `已使用：${code} 已在其他單據`,
      full: () => '數量已到，不能再加',
    },
  },
  helpRequest: {
    region: '呼叫支援',
    confirm: '再按一次送出呼叫',
    waiting: '等待回應',
    acknowledged: '已回應，人員前往中',
    responder: (name) => `${name} 前往中`,
    elapsed: (time) => `已過 ${time}`,
    escalated: (level) => `等太久，已通知上一級（第 ${level} 級）`,
    cancel: '取消呼叫',
    resolve: '已處理完成',
    called: (label) => `已呼叫${label}，等待回應`,
    ackAnnounce: (label, name) => `${label}已回應${name ? `，${name} 前往中` : ''}`,
    escalateAnnounce: (label, minutes) => `${label}已等待超過 ${minutes} 分鐘`,
    cancelled: (label) => `已取消${label}呼叫`,
    resolved: (label) => `${label}呼叫已結束`,
  },
  weighStation: {
    region: '重量',
    net: '淨重',
    stable: '穩定',
    unstable: '晃動中',
    noReading: '無讀值',
    verdict: { ok: '合格', warn: '接近界限', low: '過輕', high: '過重' },
    spec: (text) => `規格 ${text}`,
    tareValue: (value, unit) => `扣重 ${value} ${unit}`.trim(),
    capture: '記錄',
    tare: '扣重',
    clearTare: '清除扣重',
    zero: '歸零',
    count: (n) => `已記錄 ${n} 筆`,
    total: (value, unit) => `合計 ${value} ${unit}`.trim(),
    remove: (value, unit) => `刪除 ${value} ${unit}`.trim(),
    rejected: (verdict, value, unit) => `${verdict}，${value} ${unit}，不能記錄`,
    captured: (n, value, unit) => `第 ${n} 筆，${value} ${unit}`.trim(),
    tared: (value, unit) => `已扣重 ${value} ${unit}`.trim(),
    noReadingHint: '沒有讀到電子秤（過載或未連線）',
    placeLoad: '請放上物品',
    waitStable: '等待穩定…',
    removeLoad: '已記錄，請拿走物品',
    outOfSpec: (verdict) => `${verdict}，請調整`,
    ready: '已穩定，可以記錄',
  },
  stockCount: {
    region: '盤點',
    progressLabel: '已盤',
    progress: (done, total) => `已盤 ${done} / ${total} 項`,
    filterLabel: '篩選',
    filters: {
      all: (n) => `全部 ${n}`,
      pending: (n) => `未盤 ${n}`,
      exceptions: (n) => `異常 ${n}`,
      counted: (n) => `已盤 ${n}`,
    },
    searchPlaceholder: '搜尋或輸入料號、品名、儲位',
    export: '匯出',
    listLabel: (n) => `盤點清單，${n} 項`,
    system: '帳面',
    countedLabel: (code) => `${code} 實盤數量`,
    status: { pending: '未盤', match: '相符', within: '容差內', over: '盤盈', short: '盤虧' },
    noMatch: '沒有符合的項目',
    empty: '沒有盤點項目',
    notFound: (code) => `${code} 不在盤點清單`,
    located: (name, location) => (location ? `${name}，儲位 ${location}` : name),
    incremented: (name, qty) => `${name} ${qty}`,
    completeAnnounce: (total, exceptions) => (exceptions ? `${total} 項已全部盤完，${exceptions} 項異常` : `${total} 項已全部盤完，沒有異常`),
    cols: { location: '儲位', code: '料號', name: '品名', unit: '單位', system: '帳面數量', counted: '實盤數量', diff: '差異', status: '結果' },
  },
  lotSplit: {
    region: '拆批',
    parent: (lot) => `母批 ${lot}`,
    total: (qty, unit) => `總量 ${qty} ${unit}`.trim(),
    packSize: '包裝量',
    modeLabel: '餘數放哪裡',
    modes: { 'remainder-last': '餘數最後', 'remainder-first': '餘數最前', even: '平均' },
    byPack: '依包裝量拆',
    count: '批數',
    byCount: '平均分',
    allocated: '已分配',
    notSplit: '還沒拆批',
    balanced: '數量正確',
    short: (qty, unit) => `還差 ${qty} ${unit}`.trim(),
    over: (qty, unit) => `超過 ${qty} ${unit}`.trim(),
    keep: (qty, unit) => `母批留 ${qty} ${unit}`.trim(),
    listLabel: (n) => `子批，共 ${n} 批`,
    qtyLabel: (lot) => `${lot} 數量`,
    remove: (lot) => `刪除 ${lot}`,
    invalidQty: '數量要大於 0',
    overMax: (qty, unit) => `超過單批上限 ${qty} ${unit}`.trim(),
    empty: '用上面的包裝量或批數拆批，或新增一批手動輸入',
    add: '新增一批',
    fillLast: '剩餘補到最後一批',
    trimLast: '從最後一批扣掉多的',
    clear: '清除',
    splitDone: (n) => `已拆成 ${n} 批`,
    cannotSplit: (max) => `無法拆批：數量不正確或超過 ${max} 批`,
    cannotFill: '最後一批不夠扣，請手動調整',
    added: (lot) => `已新增 ${lot}`,
    removed: (lot) => `已刪除 ${lot}`,
    cleared: '已清除子批',
  },
  countingScale: {
    region: '點數秤',
    stable: '穩定',
    unstable: '晃動中',
    noReading: '沒有讀值',
    count: '數量',
    net: '淨重',
    unitWeight: '單重',
    tare: '扣重',
    target: (n, unit) => `目標 ${n} ${unit}`.trim(),
    reached: '數量正確',
    short: (n, unit) => `還差 ${n} ${unit}`.trim(),
    over: (n, unit) => `多了 ${n} ${unit}`.trim(),
    sampleHint: (n, unit) => `放 ${n} ${unit} 樣品到秤上，穩定後按「取樣」`,
    sampleSize: '樣品數',
    sample: (n) => `取樣（${n} 個）`,
    resample: (n) => `重新取樣（${n} 個）`,
    tareAction: '扣重',
    clear: '清除單重',
    confirm: '確認數量',
    cannotSample: '讀值還沒穩定或沒有重量，無法取樣',
    sampled: (w, unit) => `單重 ${w} ${unit}`.trim(),
    tared: '已扣重',
    confirmed: (n, unit) => `已確認 ${n} ${unit}`.trim(),
    reachedAnnounce: (n, unit) => `數量正確，${n} ${unit}`.trim(),
    lightSample: '樣品太輕，單重誤差大，算大量時可能差好幾個；請增加樣品數',
    offInteger: '重量介於兩個整數之間：可能混到別的料或單重不準，請檢查或重新取樣',
  },
  floorLife: {
    region: '暴露時間管理',
    openCount: (n) => `開封中 ${n}`,
    warningCount: (n) => `快到期 ${n}`,
    expiredCount: (n) => `已到期 ${n}`,
    listLabel: (n) => `暴露時間，共 ${n} 項`,
    open: '開封中',
    stored: '存放中',
    unlimited: '不限時間',
    left: (d) => `剩 ${d}`,
    overBy: (d) => `已超過 ${d}`,
    expired: '已到期，需烘烤',
    usedLabel: (id) => `${id} 已用的暴露時間`,
    exposed: '累計暴露',
    expiresAt: '到期時間',
    openAction: '取出使用',
    store: '收回乾燥櫃',
    reset: '烘烤歸零',
    resetConfirm: '再按一次確認',
    remove: (id) => `移除 ${id}`,
    empty: '沒有需要管控暴露時間的料',
    blocked: (id) => `${id} 已到期，請先烘烤再使用`,
    expiredAnnounce: (id) => `${id} 暴露時間已到期，請停止使用並烘烤`,
    warnAnnounce: (id, left) => `${id} 暴露時間快到期，剩 ${left}`,
    actionAnnounce: {
      open: (id) => `${id} 已取出，開始計時`,
      store: (id) => `${id} 已收回，暫停計時`,
      reset: (id) => `${id} 已烘烤，暴露時間歸零`,
    },
    removed: (id) => `已移除 ${id}`,
  },
  cartonPack: {
    region: '裝箱',
    packed: '已裝',
    cartonCount: (n, closed) => `${n} 箱（已封 ${closed}）`,
    nextCarton: '下一箱（掃描後開箱）',
    unitsIn: (id) => `${id} 箱內序號`,
    removeUnit: (code) => `從箱子移除 ${code}`,
    closeNow: '封箱',
    manualPlaceholder: '掃描或輸入序號',
    add: '裝入',
    listLabel: (n) => `已封的箱子，共 ${n} 箱`,
    partial: '尾箱',
    reprint: (id) => `補印 ${id} 標籤`,
    reopen: (id) => `重開 ${id}`,
    duplicate: (code, carton) => `${code} 重複：已經裝在 ${carton}`,
    badPattern: (code) => `${code} 格式不符`,
    full: '這張單的數量已經裝完',
    empty: '沒有讀到序號',
    closed: (id, n) => `${id} 已封箱，共 ${n} 個`,
    added: (code, carton, n) => `${code} 裝入 ${carton}（第 ${n} 個）`,
    addedShort: (n) => `第 ${n} 個`,
    completeAnnounce: (units, cartons) => `全部裝完：${units} 個，${cartons} 箱`,
    reopenBlocked: (id) => `${id} 還沒裝完，請先封箱再重開別的箱子`,
    reopened: (id) => `已重開 ${id}`,
    removed: (code) => `已移除 ${code}`,
  },
  fifoCheck: {
    region: '先進先出檢查',
    nextFifo: '請先用（最早入庫）',
    nextFefo: '請先用（最先到期）',
    noneAvailable: '沒有可用的批',
    location: (loc) => `儲位 ${loc}`,
    date: (d) => `入庫 ${d}`,
    expiry: (d) => `效期 ${d}`,
    more: (n) => `還有 ${n} 批`,
    ok: (lot) => `${lot} 可以使用`,
    skip: (lot, first, n) => (n > 1 ? `${lot} 不是最早的：還有 ${n} 批要先用，請先用 ${first}` : `${lot} 不是最早的：請先用 ${first}`),
    expired: (lot) => `${lot} 已過期，不能使用`,
    hold: (lot) => `${lot} 品質凍結中，不能使用`,
    empty: (lot) => `${lot} 帳上沒有數量`,
    unknown: (lot) => `${lot} 不在這個料號的庫存`,
    reason: '強制使用原因',
    reasonPlaceholder: '例如：舊批在別的倉庫、客戶指定批號',
    override: '強制使用',
    overridden: (lot) => `已記錄，強制使用 ${lot}`,
    manualPlaceholder: '掃描或輸入批號',
    check: '檢查',
    queueLabel: (n) => `可用 ${n} 批（依使用順序）`,
  },
  /** 穴位盤（ChptTrayMap） */
  trayMap: {
    region: '穴位盤',
    brush: '標記狀態',
    eraser: '清除',
    clearAll: '全部清除',
    clearConfirm: '確定全部清除？',
    gridLabel: (rows, cols) => `${rows} 列 × ${cols} 欄`,
    missing: (pos) => `${pos} 沒有穴位`,
    cellLabel: (pos, status) => `${pos}：${status}`,
    empty: '空',
    emptyCount: (empty, total) => `空位 ${empty} / ${total}`,
    next: (pos) => `下一個：${pos}`,
    markedMany: (n) => `已標記 ${n} 格`,
    full: (total) => `${total} 格都標記完了`,
    defaults: { good: '良品', ng: '不良', skip: '跳過' },
  },
  /** 製程計時（ChptProcessTimers） */
  processTimers: {
    region: '製程計時',
    countRunning: (n) => `計時中 ${n}`,
    countDone: (n) => `時間到 ${n}`,
    countIdle: (n) => `閒置 ${n}`,
    state: { idle: '閒置', running: '計時中', paused: '暫停', done: '時間到' },
    ending: '快到了',
    of: (total) => `共 ${total}`,
    clockIdle: (clock) => `預設 ${clock}`,
    clockRemaining: (clock) => `剩下 ${clock}`,
    clockOverdue: (clock) => `已超過 ${clock}`,
    start: '開始',
    startWith: (slot, preset) => `${slot} 開始 ${preset}`,
    pause: '暫停',
    resume: '繼續',
    stop: '停止',
    stopConfirm: '確定停止？',
    take: '取出',
    mute: '靜音',
    started: (slot, clock) => `${slot} 開始計時 ${clock}`,
    paused: (slot) => `${slot} 暫停`,
    resumed: (slot) => `${slot} 繼續計時`,
    stopped: (slot) => `${slot} 已停止`,
    due: (slot) => `${slot} 時間到`,
    taken: (slot, overdue) => `${slot} 已取出，超過 ${overdue}`,
  },
  /** 上崗資格（ChptQualificationGate） */
  qualificationGate: {
    region: '上崗資格',
    noOperator: '請先刷卡登入',
    station: (name) => `工站 ${name}`,
    requirements: (n) => `工站要求 ${n} 項`,
    ok: '資格符合，可以上崗',
    warn: (names) => `可以上崗，請注意：${names}`,
    blocked: (names) => `不可上崗：${names}`,
    separator: '、',
    statusLabel: { ok: '符合', expiring: '快到期', missing: '未取得', low: '等級不足', expired: '已過期' },
    level: (have, need) => `等級 ${have} / 需要 ${need}`,
    expiredOn: (date) => `${date} 已過期`,
    expiresIn: (days, date) => (days === 0 ? `今天到期（${date}）` : `${days} 天後到期（${date}）`),
    validUntil: (date) => `有效至 ${date}`,
    optional: '建議',
    confirm: '開始作業',
    override: '主管放行',
    announceOk: (name) => `${name}，資格符合`,
    announceWarn: (name, names) => `${name}，可以上崗，請注意 ${names}`,
    announceBlocked: (name, names) => `${name} 不可上崗：${names}`,
  },
  /** 上架 / 揀貨確認（ChptPutaway） */
  putaway: {
    regionPutaway: '上架確認',
    regionPick: '揀貨確認',
    progress: (done, total) => `已完成 ${done} / ${total}`,
    allDone: '全部完成',
    scanItemFirst: '請掃描要上架的物品',
    scanLocationFirst: '請掃描儲位',
    scanLocation: '請放到這個儲位，並掃描儲位條碼',
    scanAnyLocation: '改放別處：請掃描實際放的儲位',
    scanItemAt: (location) => `在 ${location} 拿以下物品並掃描`,
    redirect: '儲位已滿，改放別處',
    cancel: '取消',
    manualPlaceholder: '掃描或輸入條碼',
    submit: '確認',
    listLabel: '任務清單',
    undo: (item) => `取消 ${item} 的完成`,
    undone: (item) => `已取消 ${item} 的完成`,
    goTo: (location) => `請放到 ${location}`,
    pickHere: (n) => `這裡要拿 ${n} 項`,
    confirmed: (item, location) => `${item} 已確認在 ${location}`,
    redirected: (item, location) => `${item} 改放在 ${location}`,
    wrongLocation: (code, expected) => `儲位錯誤：掃到 ${code}，應放 ${expected}`,
    unknownItem: (code) => `${code} 不在這次的清單裡`,
    alreadyDone: (item, location) => `${item} 已經完成（${location}）`,
    itemElsewhere: (code, location) => `拿錯了：${code} 應在 ${location}`,
    wrongItem: (code, location) => `${code} 不是 ${location} 要拿的東西`,
    scanLocationOf: (item, location) => `請先掃描儲位 ${location}（${item}）`,
    nothingHere: (code) => `${code} 沒有要拿的東西`,
  },
  /** 溫溼度監控（ChptEnvMonitor） */
  envMonitor: {
    region: '溫溼度監控',
    countAlarm: (n) => `超限 ${n}`,
    countStale: (n) => `斷線 ${n}`,
    countWarn: (n) => `預警 ${n}`,
    countOk: (n) => `正常 ${n}`,
    countNoData: (n) => `無資料 ${n}`,
    level: { ok: '正常', warn: '預警', alarm: '超限', stale: '斷線', nodata: '無資料' },
    range: (min, max, unit) => `範圍 ${min}–${max}${unit}`,
    atMost: (max, unit) => `上限 ${max}${unit}`,
    atLeast: (min, unit) => `下限 ${min}${unit}`,
    above: (amount) => `高 ${amount}`,
    below: (amount) => `低 ${amount}`,
    ago: (s) => (s < 60 ? `${s} 秒前` : s < 3600 ? `${Math.floor(s / 60)} 分鐘前` : `${Math.floor(s / 3600)} 小時前`),
    updated: (ago) => `更新於 ${ago}`,
    mute: '靜音',
    muteOne: (sensor) => `${sensor} 靜音`,
    muteAll: '全部靜音',
    alarmAnnounce: (sensor, value) => `${sensor} 超限：${value}`,
    staleAnnounce: (sensor) => `${sensor} 沒有更新，請檢查感測器`,
    warnAnnounce: (sensor) => `${sensor} 接近界限`,
    recovered: (sensor) => `${sensor} 已恢復`,
  },
  /** 連續不良鎖機（ChptNgLock） */
  ngLock: {
    region: '連續不良鎖機',
    running: '生產中',
    nearLock: '注意：再一件不良就鎖機',
    locked: '已鎖機',
    streak: '連續不良',
    windowLabel: (n) => `最近 ${n} 件不良`,
    run: '本輪良品',
    recent: '最近判定',
    ok: 'OK',
    ng: 'NG',
    lockedConsecutive: (n) => `連續 ${n} 件不良`,
    lockedRate: (window, ng) => `最近 ${window} 件有 ${ng} 件不良`,
    lockedHint: '請先停機檢查設備與來料，找主管確認原因後再解鎖。',
    unlock: '主管解鎖',
    unlockTitle: '解除鎖機',
    blocked: '已鎖機，不能繼續記錄',
    ngRecorded: '已記錄不良',
    unlocked: '已解鎖，可以繼續生產',
  },
  /** 標籤比對（ChptLabelVerify） */
  labelVerify: {
    region: '標籤比對',
    idle: '請掃描標籤上的條碼',
    waiting: (missing) => `還要掃：${missing}`,
    progress: (done, total) => `已掃 ${done} / ${total} 欄`,
    pass: 'PASS 標籤正確',
    fail: (n) => `FAIL ${n} 欄不符`,
    mismatchLine: (label, value, expected) => `${label}：掃到 ${value}，應為 ${expected}`,
    separator: '、',
    unknown: (code) => `條碼 ${code} 對不上任何欄位`,
    unknownShort: '條碼對不上任何欄位',
    reset: '下一張',
    field: '欄位',
    expected: '應為',
    scanned: '掃到',
    status: '結果',
    statusLabel: { pending: '未掃', match: '相符', mismatch: '不符' },
    optional: '選填',
    custom: '（自訂規則）',
    manualPlaceholder: '掃描或輸入條碼',
    check: '比對',
  },
  /** 鎖附順序與扭力（ChptTorqueSequence） */
  torqueSequence: {
    region: '鎖附順序與扭力',
    running: '依序鎖附',
    pass: '全部合格',
    fail: (point) => `${point} 重鎖次數用完，整件 NG`,
    count: (done, total) => `已完成 ${done} / ${total}`,
    reset: '下一件',
    point: (n) => `第 ${n} 顆`,
    current: (n, name) => `${n}. ${name}`,
    spec: (min, max, unit) => `扭力 ${min}–${max} ${unit}`,
    angleSpec: (min, max) => (min && max ? `角度 ${min}–${max}°` : min ? `角度 ≥ ${min}°` : `角度 ≤ ${max}°`),
    separator: '、',
    waiting: '等待鎖附結果…',
    attemptsLeft: (n) => (n === Infinity ? '可以重鎖' : `還可以重鎖 ${n} 次`),
    tries: (n) => `${n} 次`,
    torqueLabel: (unit) => `扭力（${unit}）`,
    angleLabel: '角度（°）',
    submit: '送出',
    state: { pending: '未鎖', current: '目前', ok: '合格', retry: '重鎖', ng: 'NG' },
    check: { ok: '合格', low: '扭力不足', high: '扭力過大', 'angle-low': '角度不足', 'angle-high': '角度過大' },
    okNext: (point, next) => (next ? `${point} 合格，下一顆 ${next}` : `${point} 合格`),
    retryAnnounce: (point, check) => `${point} ${check}，請重鎖`,
  },
  /** 巡檢時機（ChptInspectionDue） */
  inspectionDue: {
    region: '巡檢',
    state: { ok: '正常', soon: '快到了', due: '該檢驗了', overdue: '逾期' },
    last: (time) => `上次檢驗 ${time}`,
    byQty: (n) => `每 ${n} 件`,
    byTime: (time) => `每 ${time}`,
    minutes: (n) => `${n} 分鐘`,
    hours: (n) => `${n} 小時`,
    qtyLeft: (n) => `還剩 ${n} 件`,
    qtyOver: (n) => (n > 0 ? `已超過 ${n} 件` : '已到件數'),
    timeLeft: (time) => `還剩 ${time}`,
    timeOver: (time) => `已超過 ${time}`,
    next: (parts) => `下次檢驗：${parts}（先到者）`,
    nextQty: (n) => `再 ${n} 件`,
    nextTime: (time) => `${time} 後`,
    or: '或 ',
    noRule: '沒有設定檢驗頻率',
    due: '該巡檢了',
    dueSample: (n) => `該巡檢了：抽 ${n} 件`,
    pass: '檢驗合格',
    fail: '檢驗不合格',
    recordedPass: '已記錄檢驗合格，重新起算',
    recordedFail: '已記錄檢驗不合格',
  },
  /** 重工次數管控（ChptReworkLimit） */
  reworkLimit: {
    region: '重工次數管控',
    idle: '請掃描要重工的序號',
    count: (count, max) => `已重工 ${count} / ${max} 次`,
    countNoLimit: (count) => `已重工 ${count} 次`,
    ok: (remaining) => `可以重工（還剩 ${remaining} 次）`,
    okNoLimit: '可以重工',
    last: '這是最後一次可以重工',
    exceeded: (max) => `已達重工上限 ${max} 次，不能再重工`,
    history: '重工紀錄',
    overridden: (approver) => (approver ? `主管放行（${approver}）` : '主管放行'),
    reason: '重工原因',
    record: '記錄重工',
    scrap: '判報廢',
    override: '主管放行',
    overrideAction: (serial, count) => `${serial} 已重工 ${count} 次，再重工一次`,
    cancel: '取消',
    manualPlaceholder: '輸入序號',
    submit: '查詢',
    recorded: (serial) => `${serial} 已記錄重工`,
    scrapped: (serial) => `${serial} 判報廢`,
  },
  /** ChptBatchWeighing 配料秤重 */
  batchWeighing: {
    region: '配料秤重',
    progress: (done, total) => `已完成 ${done} / ${total} 種原料`,
    total: (weighed, target, unit) => `總重 ${weighed} / ${target} ${unit}`,
    step: (n, total) => `第 ${n} / ${total} 種`,
    spec: (target, min, max, unit) => `目標 ${target} ${unit}（${min} ~ ${max}）`,
    scanMaterial: (name) => `請掃描「${name}」的原料條碼`,
    statusEmpty: '請放料',
    statusUnder: (diff, unit) => `不足 ${diff} ${unit}`,
    statusOver: (diff, unit) => `超重 ${diff} ${unit}，請取出`,
    statusOk: '重量合格',
    unstable: '等待讀值穩定…',
    capture: '確認重量',
    rescan: '重新掃描',
    complete: '這一批配料完成',
    next: '下一批',
    empty: '沒有配方原料',
    list: '配方原料',
    manualPlaceholder: '手動輸入原料條碼',
    submit: '確認',
    wrongMaterial: (code, name) => `原料不對：${code} 不是「${name}」`,
    materialOk: (name, target, unit) => `${name} 確認，請秤 ${target} ${unit}`,
    captured: (name, net, unit, next) => `${name} ${net} ${unit} 已記錄，下一種：${next}`,
  },
  /** ChptDualVerify 雙人覆核 */
  dualVerify: {
    title: '雙人覆核',
    steps: '覆核步驟',
    stepPerform: '作業',
    stepCheck: '覆核',
    stepDone: '完成',
    items: '檢查項目',
    checkItems: '覆核人自行確認',
    performer: '作業員',
    checker: '覆核人',
    field: '欄位',
    performerCredential: '作業員簽名（刷識別證或輸入工號）',
    checkerCredential: '覆核人簽名（刷識別證或輸入工號）',
    credentialPlaceholder: '刷卡或輸入',
    scanHint: '可以直接刷識別證，不必點輸入框',
    checkerHint: '覆核人須為另一位人員',
    signPerform: '簽名送覆核',
    signCheck: '覆核簽名',
    verifying: '驗證中…',
    blindHint: '請自行重新讀取數值，看不到作業員填的值',
    performerValue: (value) => `作業員填寫：${value}`,
    performedBy: (name, time) => `${name} 已於 ${time} 完成作業，等待覆核`,
    waitingCheck: (name) => `${name} 已簽名，請另一位人員覆核`,
    verifiedBy: (name) => `${name} 覆核通過`,
    done: '覆核完成',
    next: '下一筆',
    mismatch: '兩人填的值不一致',
    mismatchHint: '請重新量測或確認後再覆核；若是作業錯誤請重新作業。',
    recheck: '重新覆核',
    restart: '重新作業',
    itemsRequired: (n) => `還有 ${n} 個檢查項目沒有勾選`,
    fieldsRequired: (labels) => `請填寫：${labels}`,
    credentialRequired: '請刷識別證或輸入工號',
    denied: '工號錯誤或沒有權限',
    failed: '驗證失敗，請再試一次',
    self: '不能覆核自己的作業，請找另一位人員',
    role: (roles) => `覆核人須為：${roles}`,
  },
  /** ChptLabelReprint 補印管控 */
  labelReprint: {
    region: '補印管控',
    idle: '請掃描要補印的序號',
    looking: '查詢標籤中…',
    unknown: (serial) => `查無 ${serial} 的列印紀錄，不能補印`,
    count: (count, max) => `已補印 ${count} 次（上限 ${max} 次）`,
    countNoLimit: (count) => `已補印 ${count} 次`,
    blocked: '已達補印上限，請洽品保',
    stateFree: (copy) => `可以補印（第 ${copy} 張）`,
    stateAuthorize: '需要主管授權',
    stateBlocked: '不能補印',
    history: '補印紀錄',
    copyNo: (copy) => `第 ${copy} 張`,
    approvedBy: (name) => `授權：${name}`,
    reason: '補印原因',
    reasonDamaged: '標籤破損',
    reasonMisprint: '印錯或模糊',
    reasonLost: '標籤遺失',
    reasonFellOff: '標籤脫落',
    returnHint: '要先掃回舊標籤作廢。',
    authHint: '需要主管授權。',
    confirm: '補印',
    confirmAuth: '申請主管授權補印',
    cancel: '取消',
    scanOld: (serial) => `請掃描舊標籤 ${serial} 作廢`,
    wrongOld: (code, serial) => `掃到 ${code}，不是要補印的 ${serial}`,
    noAuthorizer: '這次補印需要主管授權，請洽主管',
    authTitle: '補印授權',
    authAction: (serial, copy, reason) => `補印 ${serial}（第 ${copy} 張）：${reason}`,
    sent: (serial, copy) => `已送出補印：${serial}（第 ${copy} 張）`,
    manualPlaceholder: '手動輸入序號',
    returnPlaceholder: '手動輸入舊標籤序號',
    submit: '確認',
  },
  /** ChptErrorProofCheck 防呆驗證 */
  errorProof: {
    region: '防呆驗證',
    devices: '防呆裝置',
    headlineReady: '防呆裝置全部驗證通過，可以開工',
    headlinePending: (n) => `還有 ${n} 個防呆裝置未驗證，請先完成再開工`,
    headlineFailed: (n) => `${n} 個防呆裝置失效，不能開工`,
    pending: '未驗證',
    partial: '驗證中',
    verified: '已驗證',
    failed: '失效',
    failedHint: '防呆失效：停用設備、隔離本班產品並通知設備課，修好後重新驗證。',
    okSample: 'OK 樣品',
    ngSample: 'NG 樣品',
    okPassed: '有通過',
    okRejected: '被誤擋',
    ngCaught: '有擋下',
    ngMissed: '沒擋下',
    empty: '沒有防呆裝置',
    failedSpeak: (name) => `${name} 防呆失效`,
    verifiedSpeak: (name) => `${name} 驗證通過`,
  },
  /** ChptLotHold 批次凍結 */
  lotHold: {
    region: '批次凍結',
    idle: '請掃描批號',
    held: '凍結中，不能使用',
    free: '未凍結',
    heldSince: (time, reason, by) => `${time} 凍結：${reason}${by ? `（${by}）` : ''}`,
    history: '凍結紀錄',
    actionHold: '凍結',
    actionRelease: '解除',
    approvedBy: (name) => `授權：${name}`,
    holdReason: '凍結原因',
    releaseReason: '判定結果',
    notePlaceholder: '補充說明（選填）',
    hold: '凍結',
    release: '解除凍結',
    releaseAuth: '申請授權解除',
    cancel: '取消',
    manualPlaceholder: '手動輸入批號',
    submit: '確認',
    listTitle: '凍結中的批',
    listEmpty: '目前沒有凍結的批',
    authAction: (lot, reason) => `解除凍結 ${lot}${reason ? `：${reason}` : ''}`,
    heldDone: (lot) => `${lot} 已凍結`,
    releasedDone: (lot) => `${lot} 已解除凍結`,
  },
  /** ChptEsdCheck 靜電點檢 */
  esdCheck: {
    region: '靜電點檢',
    sep: '、',
    idle: '請刷識別證開始靜電點檢',
    unknown: (badge) => `查無識別證 ${badge}`,
    testHint: '請在測試器上測試，依燈號按 PASS 或 FAIL',
    wrist: '靜電手環',
    foot: '靜電鞋',
    submit: '記錄結果',
    cancel: '取消',
    done: '完成',
    retest: '重新測試',
    retry: '重新測試',
    next: '下一位',
    allowed: (time) => `點檢有效到 ${time}，可以進站`,
    passed: (time) => `通過，有效到 ${time}`,
    failed: (items) => `${items}未通過，不能進站`,
    failedHint: '請調整或更換手環、清潔鞋底後重新測試；仍不通過請通知主管。',
    validUntil: (time) => `有效到 ${time}`,
    expiringAt: (time) => `${time} 到期`,
    expired: '已過期',
    stateFailed: '未通過',
    none: '未點檢',
    roster: '今日點檢',
    rosterEmpty: '今天還沒有人點檢',
    manualPlaceholder: '手動輸入工號',
    confirm: '確認',
  },
  /** ChptKanbanReplenish 看板補料 */
  kanbanReplenish: {
    region: '看板補料',
    titleRequest: '線邊叫料',
    titleDeliver: '送料結案',
    openCount: (n) => `等待中 ${n} 筆`,
    lateCount: (n) => `逾期 ${n} 筆`,
    avgLead: (min) => `平均補料 ${min} 分鐘`,
    idleRequest: '料箱空了請掃看板卡叫料',
    idleDeliver: '送到後掃看板卡結案',
    perBin: (qty) => `每箱 ${qty}`,
    unknownCard: (code) => `查無看板卡 ${code}`,
    noRequest: (name) => `${name} 沒有待補的需求`,
    duplicate: (name, min) => `${name} 已在 ${min} 分鐘前叫料，等待送達中`,
    duplicateNow: (name) => `${name} 剛剛已叫料，等待送達中`,
    requested: (name) => `已叫料：${name}`,
    delivered: (name, min) => `已送達：${name}（${min} 分鐘）`,
    manualPlaceholder: '手動輸入看板卡號',
    submit: '確認',
    listTitle: '等待補料',
    listEmpty: '目前沒有待補的料',
    elapsed: (min) => (min ? `已等 ${min} 分` : '剛剛'),
    deliver: '送達',
    cancelRequest: (card) => `取消 ${card} 的叫料`,
  },
  /** ChptToolCheckout 工具借還 */
  toolCheckout: {
    region: '工具借還',
    summary: (available, out) => `可借 ${available} 件 · 借出 ${out} 件`,
    overdueCount: (n) => `逾期 ${n} 件`,
    idle: '借用請刷識別證或掃工具；歸還請掃工具',
    scanTool: '請掃要借的工具（可以連續掃多件）',
    scanBadge: '請刷借用人識別證',
    holding: (n) => `目前借著 ${n} 件`,
    due: (time) => `應還 ${time}`,
    overdueSince: (time) => `逾期（應還 ${time}）`,
    borrowedBy: (name, time) => `${name} 於 ${time} 借出`,
    returnOk: '歸還（良好）',
    returnDamaged: '歸還（損壞）',
    cancel: '取消',
    done: '完成',
    checkedOut: (name, due) => `已借出 ${name}，應還 ${due}`,
    returned: (name) => `已歸還 ${name}`,
    returnedDamaged: (name) => `${name} 已歸還（損壞），請送修`,
    limit: (n) => `每人最多同時借 ${n} 件，請先歸還`,
    unknown: (code) => `查無 ${code}`,
    manualPlaceholder: '手動輸入工具或工號',
    submit: '確認',
    listTitle: '借出中',
    listEmpty: '所有工具都在',
  },
  /** ChptPartReplace 維修換件 */
  partReplace: {
    region: '維修換件',
    stepSerial: '產品序號',
    stepPosition: '位置',
    stepOld: '舊零件',
    stepNew: '新零件',
    stepReason: '原因',
    serialLabel: '產品',
    positionLabel: '位置',
    oldLabel: '拆下',
    newLabel: '換上',
    scanSerial: '請掃產品序號',
    choosePosition: '請選要換件的位置',
    scanOld: '請掃拆下的舊零件序號',
    scanNew: '請掃換上的新零件序號',
    pickReason: '請選維修原因',
    current: (part) => `紀錄上裝的是 ${part}`,
    patternHint: (pattern) => `新零件序號規則：${pattern}`,
    replacedTimes: (n) => `已換過 ${n} 次`,
    done: (position) => `${position} 換件完成`,
    again: '同一台換其他位置',
    next: '下一台',
    back: '上一步',
    submit: '確認',
    historyTitle: '這台的換件紀錄',
    historyEmpty: '還沒有換件紀錄',
    rejectSerial: (code) => `${code} 不是這條線的產品序號`,
    unknownPosition: (code) => `查無位置 ${code}`,
    rejectOld: (code, expected) => `拆下的 ${code} 和紀錄不符，紀錄上裝的是 ${expected}`,
    oldWarn: (expected) => `拆下的零件和紀錄不符（紀錄上是 ${expected}），請確認`,
    rejectSame: '新零件和拆下的是同一個序號',
    rejectPattern: (code, pattern) => `${code} 不符合這個位置的料號規則 ${pattern}`,
    rejectUsed: (code) => `${code} 已經用過，不能再裝`,
    replaced: (position, oldPart, newPart) => `${position}：${oldPart} 換成 ${newPart}`,
  },
  /** ChptReelSplice 接料確認 */
  reelSplice: {
    region: '接料確認',
    summary: (points, today) => `${points} 個上料點 · 今天接料 ${today} 次`,
    choose: '請掃上料點，或直接掃新料標籤',
    scanReel: '請掃新料標籤',
    partLabel: '料號',
    currentLabel: '目前料捲',
    cancel: '取消',
    ok: (point, reel) => `${point} 已接上 ${reel}`,
    rejectUnreadable: (code) => `讀不到料捲標籤：${code}`,
    rejectPart: (part, expected) => `料號不符：新料是 ${part}，這個上料點要 ${expected}`,
    rejectSame: (reel) => `${reel} 就是目前裝著的料捲`,
    rejectUsed: (reel) => `${reel} 已經用過，請換一捲新料`,
    rejectExpired: (reel) => `${reel} 已過期，不能使用`,
    rejectPoint: (part) => `沒有上料點使用料號 ${part}`,
    ambiguous: (part) => `有多個上料點使用 ${part}，請先選上料點`,
    manualPlaceholder: '手動輸入上料點或料捲標籤',
    submit: '確認',
    logTitle: '接料紀錄',
    logEmpty: '還沒有接料紀錄',
  },
  /** ChptCarrierBind 載具綁定 */
  carrierBind: {
    region: '載具綁定',
    modeBind: '綁定',
    modeUnbind: '解綁',
    summary: (carriers, serials) => `使用中載具 ${carriers} 個 · 綁著 ${serials} 件`,
    scanCarrier: '請掃載具條碼',
    scanUnbind: '掃載具整個解綁，或掃序號解綁一件',
    scanSerial: '請掃要放上去的序號',
    full: '載具已滿，請換下一個載具',
    confirmUnbind: (n) => (n ? `確定要解綁這個載具上的 ${n} 件？` : '這個載具是空的'),
    empty: '載具上沒有東西',
    remove: (serial) => `解綁 ${serial}`,
    unbindAll: '整個解綁',
    cancel: '取消',
    done: '完成',
    rejectFull: (carrier) => `${carrier} 已滿`,
    rejectDuplicate: (serial) => `${serial} 已經在這個載具上`,
    rejectElsewhere: (serial, carrier) => `${serial} 已綁在 ${carrier}，請先解綁`,
    fullNow: (carrier) => `${carrier} 已裝滿`,
    unboundOne: (serial, carrier) => `${serial} 已從 ${carrier} 解綁`,
    unboundAll: (carrier, n) => `${carrier} 已解綁 ${n} 件`,
    notBound: (serial) => `${serial} 沒有綁在任何載具上`,
    needCarrier: '請先掃載具',
    manualPlaceholder: '手動輸入載具或序號',
    submit: '確認',
  },
  /** ChptMaterialReturn 退料 */
  materialReturn: {
    region: '退料',
    summary: (count, quarantine) => `今天退料 ${count} 筆` + (quarantine ? ` · 隔離 ${quarantine} 筆` : ''),
    idle: '請掃要退的料捲或包裝標籤',
    looking: '查詢中…',
    lot: (lot) => `批號 ${lot}`,
    issued: (qty, unit) => `發料 ${qty}${unit ? ' ' + unit : ''}`,
    qtyLabel: '剩餘數量',
    all: '全數未用',
    used: (qty, unit) => `用掉 ${qty}${unit ? ' ' + unit : ''}`,
    qtyInvalid: '請輸入剩餘數量',
    qtyZero: '剩餘 0 表示已用完，不需要退料',
    qtyOver: (max) => `不能超過發料數量 ${max}`,
    reason: '退料原因',
    note: '備註',
    notePlaceholder: '請說明不良狀況',
    toStock: '退回庫存',
    toQuarantine: '退到隔離區，待品保判定',
    confirm: '確認退料',
    cancel: '取消',
    done: (item, qty, unit) => `${item} 已退料 ${qty}${unit ? ' ' + unit : ''}`,
    next: '請掃下一捲',
    unknown: (code) => `查無 ${code}`,
    alreadyReturned: (item, time) => `${item} 已在 ${time} 退過料`,
    reasonExcess: '剩料',
    reasonDefective: '不良',
    reasonWrong: '錯料',
    reasonClosed: '工單結案',
    manualPlaceholder: '手動輸入料捲標籤',
    submit: '確認',
    listTitle: '今天的退料',
    listEmpty: '今天還沒有退料',
  },
  /** ChptFirstArticle 首件放行 */
  firstArticle: {
    region: '首件放行',
    waiting: '等待首件',
    submitted: '首件待檢',
    approved: '已放行，可以量產',
    rejected: '首件退回，請修正後重送',
    attempts: (n) => `第 ${n} 次送檢`,
    rejectedFor: (reason) => `退回原因：${reason}`,
    escalated: (n) => `已退回 ${n} 次，請通知製程工程師`,
    selfCheck: '自主檢查',
    notePlaceholder: '備註（選填）',
    submit: '送檢',
    resubmit: '重新送檢',
    waitingFor: (time) => `已等待 ${time}`,
    minutes: (n) => (n < 1 ? '不到 1 分鐘' : `${n} 分鐘`),
    approve: '核准放行',
    reject: '退回',
    rejectReason: '退回原因',
    rejectDefault: '不符合規格',
    authApprove: (key) => `核准 ${key} 首件放行`,
    authReject: (key) => `退回 ${key} 首件`,
    historyTitle: '首件紀錄',
    rowSubmit: (n) => `第 ${n} 次送檢`,
    rowApprove: '核准放行',
    rowReject: '退回',
    submittedNow: (n) => `已送檢（第 ${n} 次），請品保判定`,
    approvedNow: (key) => `${key} 首件核准，可以量產`,
    rejectedNow: (reason) => `首件退回：${reason}`,
  },
  /** ChptProgramCheck 程式版本確認 */
  programCheck: {
    region: '程式版本確認',
    summary: (pass, total) => `${pass} / ${total} 台通過`,
    allPass: '全部機台程式正確，可以開工',
    unchecked: '未確認',
    pass: '通過',
    fail: '不符',
    stale: '需重新確認',
    programRev: (program, rev) => `${program} 版本 ${rev}`,
    required: '要求程式',
    scanMachine: '請掃機台條碼，或點選機台',
    scanProgram: '請掃機台載入的程式條碼',
    cancel: '取消',
    passed: (machine) => `${machine} 程式正確`,
    wrongProgram: (machine) => `${machine} 載入的程式不對`,
    wrongRev: (machine) => `${machine} 程式版本不對`,
    detail: (required, loaded) => `要求 ${required}，載入 ${loaded}`,
    needMachine: '請先掃機台',
    unreadable: (code) => `讀不到程式條碼：${code}`,
    manualPlaceholder: '手動輸入機台或程式',
    submit: '確認',
  },
  /** ChptShipmentCheck 出貨點交 */
  shipmentCheck: {
    region: '出貨點交',
    summary: (done, total) => `${done} / ${total} 項到齊`,
    complete: '全部到齊，可以出貨',
    cartons: (n) => `${n} 箱`,
    pending: '未點交',
    partial: '點交中',
    done: '到齊',
    over: '超量',
    scanCarton: '請掃箱標籤',
    allDone: '全部到齊',
    scanned: (part, scanned, required) => `${part} 已點交 ${scanned} / ${required}`,
    unreadable: (code) => `讀不到箱標籤：${code}`,
    wrongPart: (part) => `${part} 不在這張出貨單上`,
    duplicate: (carton) => `${carton} 已經點交過`,
    overQty: (part, left) => `${part} 會超過出貨數量（還可點交 ${left}）`,
    removed: (carton) => `已移除 ${carton}`,
    remove: (carton) => `移除 ${carton}`,
    cartonsTitle: '已點交的箱',
    manualPlaceholder: '手動輸入箱標籤',
    submit: '確認',
  },
  /** ChptRouteInterlock 過站檢查 */
  routeInterlock: {
    route: '途程',
    optional: '（選配）',
    counts: (pass, fail) => `良品 ${pass} · 不良 ${fail}`,
    fpy: (pct) => `一次良率 ${pct}`,
    scan: '請掃描序號',
    chooseResult: '可以過站，請判定良品或不良',
    pass: '良品',
    fail: '不良',
    cancel: '取消',
    recordedPass: '已記錄良品，可以送下一站',
    recordedFail: '已記錄不良，請送修',
    notOnRoute: (station) => `工站 ${station} 不在這個途程`,
    skipped: (stations) => `跳站：還沒完成 ${stations}`,
    failedAt: (station) => `${station} 判定不良，請先修理並在該站重測`,
    repeat: (time) => `這一站已經在 ${time} 過站`,
    manual: '手動輸入序號',
    submit: '確認',
    recentTitle: '本站最近紀錄',
  },
  /** ChptLineClearance 清線確認 */
  lineClearance: {
    done: '清線完成，可以換線',
    inProgress: '清線中',
    leftovers: (n) => `還有 ${n} 件殘留沒移除`,
    progress: (done, total) => `${done} / ${total} 區確認清空`,
    areas: '檢查區域',
    areaLeftovers: (n) => `${n} 件殘留`,
    confirmedAt: (time, by) => (by ? `${time} 由 ${by} 確認` : `${time} 確認`),
    notChecked: '尚未確認',
    scanHere: '掃到的殘留會記在這一區',
    confirm: '確認已清空',
    scanHint: '點選區域後掃描找到的殘留物',
    scanInto: (area) => `正在檢查 ${area}：掃描找到的殘留物`,
    belongs: (code) => `${code} 屬於新工單，不是殘留`,
    found: (code) => `找到殘留：${code}，請移除`,
    foundIn: (code, area) => `${area} 找到殘留：${code}，請移除`,
    removeFirst: (area) => `${area} 還有殘留，移除後才能確認`,
    confirmed: (area) => `${area} 已確認清空`,
    removedMsg: (code) => `${code} 已移除`,
    manual: '手動輸入條碼',
    submit: '確認',
    findingsTitle: '找到的殘留',
    noArea: '未指定區域',
    removed: '已移除',
    remove: '標記移除',
    removeLabel: (code) => `標記 ${code} 已移除`,
  },
  /** ChptKitCheck 配件齊套確認 */
  kitCheck: {
    packed: (n) => `已齊套 ${n} 台`,
    scanSerial: '請掃描主機序號',
    scanItems: (n) => `請掃描配件，還差 ${n} 件`,
    progressLabel: '配件進度',
    items: '配件清單',
    manual: '手動輸入條碼',
    submit: '確認',
    restart: '這台重來',
    recentTitle: '最近齊套',
    noSerial: '（無序號）',
    itemCount: (n) => `${n} 件配件`,
    complete: (unit) => `${unit} 配件齊套，可以封箱`,
    badSerial: (code) => `${code} 不是這個機種的主機序號`,
    packedSerial: (code) => `${code} 已經齊套過`,
    unknown: (code) => `${code} 不在這個機種的配件清單`,
    over: (name) => `${name} 已經夠了，不要多放`,
    duplicate: (code) => `${code} 已經掃過`,
    got: (name, got, need) => `${name} ${got} / ${need}`,
  },
  /** ChptLockout 上鎖掛牌 */
  lockout: {
    phase: { idle: '未上鎖', locking: '上鎖中，不可作業', locked: '已全部上鎖，請確認零能量', safe: '已隔離，可以作業', unlocking: '解鎖中，不可復機' },
    types: { electrical: '電力', pneumatic: '氣壓', hydraulic: '油壓', mechanical: '機械', thermal: '熱能', chemical: '化學', other: '其他' },
    idleDetail: '設備可以運轉；維修前每個能源點都要上鎖',
    pointsLocked: (done, total) => `${done} / ${total} 個能源點已上鎖`,
    personMissing: (person, n) => `${person} 還有 ${n} 個點沒上鎖`,
    lockedDetail: (n) => `${n} 人已上鎖；按下啟動鈕確認設備不動作後按「已確認零能量」`,
    safeDetail: (persons) => `作業人員：${persons}`,
    unlockingDetail: (n, persons) => `還有 ${n} 把鎖（${persons}）`,
    verify: '已確認零能量',
    noPerson: '請先刷卡登入，才能上鎖或解鎖',
    points: '能源點',
    unlocked: '未上鎖',
    youMissing: '你還沒在這裡上鎖',
    lock: '上鎖',
    scanLock: '請掃描鎖具',
    scanLockFor: (point) => `請掃描要掛在 ${point} 的鎖具`,
    unlock: '解鎖',
    safe: '已隔離，可以作業',
    released: '全部解鎖，可以復機',
    locked: (point) => `${point} 已上鎖`,
    unlockedMsg: (point) => `${point} 已解鎖`,
    badPoint: (point) => `沒有能源點 ${point}`,
    already: (point) => `你已經在 ${point} 上鎖`,
    lockInUse: '這把鎖已經掛在別的地方',
    notLocked: (point) => `${point} 沒有上鎖`,
    notOwner: (point) => `${point} 的鎖不是你的，只能解自己的鎖`,
    notReady: '現在不能這樣做',
  },
  /** ChptLotMerge 併批 */
  lotMerge: {
    title: '併批',
    total: (n, qty, unit) => `${n} 批，共 ${qty}${unit ? ` ${unit}` : ''}`,
    span: (days) => `日期相差 ${days} 天`,
    capacity: '總量',
    looking: '查詢批號中…',
    scanFirst: '請掃描第一個批號',
    scanMore: '繼續掃描要合併的批號',
    manual: '手動輸入批號',
    submit: '確認',
    sources: '來源批',
    removeLabel: (lot) => `移除 ${lot}`,
    result: '合併結果',
    newLot: '新批號',
    qty: '數量',
    date: '日期',
    expiry: '有效期限',
    earliestNote: '日期與有效期限取來源批中最早的',
    confirm: (n) => `確認合併 ${n} 批`,
    clear: '清空',
    notFound: (code) => `查無批號 ${code}`,
    duplicate: (lot) => `${lot} 已經加入`,
    held: (lot) => `${lot} 凍結中，不能併批`,
    wrongPart: (lot, part, expected) => `${lot} 是 ${part}，不是 ${expected}`,
    tooFar: (lot, days) => `${lot} 的日期相差超過 ${days} 天`,
    overQty: (lot, left) => `加入 ${lot} 會超過總量上限（還可加 ${left}）`,
    tooMany: (n) => `最多合併 ${n} 批`,
    added: (lot, qty) => `已加入 ${lot}（${qty}）`,
    removed: (lot) => `已移除 ${lot}`,
    merged: (lot, n) => `已合併 ${n} 批為 ${lot}`,
  },
  /** ChptSampleRetain 留樣登記 */
  sampleRetain: {
    title: '留樣登記',
    summary: (kept, soon) => `保存中 ${kept} 份${soon ? `，${soon} 份快到期` : ''}`,
    modeLabel: '模式',
    modeRegister: '登記',
    modeLookup: '查詢',
    modeDue: '待銷毀',
    scanLot: '請掃描留樣的批號',
    scanLocation: '請掃描存放儲位',
    scanLookup: '掃描要查詢的批號',
    scanDispose: '掃描要銷毀的留樣批號，或按銷毀',
    cancel: '取消',
    manualLot: '手動輸入批號',
    manualLocation: '手動輸入儲位',
    submit: '確認',
    recent: '最近登記',
    until: (date) => `保存到 ${date}`,
    results: (lot) => `${lot} 的留樣`,
    none: '沒有留樣紀錄',
    dueList: '已過保存期限',
    noneDue: '沒有待銷毀的留樣',
    disposeAll: (n) => `全部銷毀 ${n} 份`,
    dispose: '銷毀',
    disposeLabel: (lot) => `銷毀 ${lot}`,
    daysLeft: (n) => (n === 0 ? '今天到期' : `還有 ${n} 天`),
    overdue: (n) => `過期 ${n} 天`,
    disposedOn: (date) => `${date} 已銷毀`,
    duplicate: (lot) => `${lot} 已經有留樣`,
    wrongLocation: (loc) => `${loc} 不是留樣儲位`,
    registered: (lot, loc, until) => `已登記 ${lot}，放 ${loc}，保存到 ${until}`,
    notFound: (lot) => `${lot} 沒有留樣`,
    foundAt: (lot, loc) => `${lot} 的留樣在 ${loc}`,
    onlyDisposed: (lot) => `${lot} 的留樣已銷毀`,
    notDue: (lot, until) => `${lot} 要保存到 ${until}，還不能銷毀`,
    disposed: (lot, loc) => `已銷毀 ${lot}（${loc}）`,
    disposedAll: (n) => `已銷毀 ${n} 份留樣`,
  },
  /** ChptPalletBuild 棧板堆疊 */
  palletBuild: {
    title: '棧板堆疊',
    count: (n, cap) => `${n} / ${cap} 箱`,
    layer: (layer, layers, inLayer, per) => `第 ${layer} / ${layers} 層（本層 ${inLayer} / ${per}）`,
    weight: (kg) => `${kg} kg`,
    qty: (qty) => `共 ${qty} pcs`,
    stackLabel: (n, cap) => `棧板已放 ${n} 箱，可放 ${cap} 箱`,
    looking: '查詢箱號中…',
    scan: '請掃描箱號',
    fullPrompt: '已滿板，請封板',
    manual: '手動輸入箱號',
    submit: '確認',
    close: '封板',
    closePartial: (n) => `未滿封板（${n} 箱）`,
    undo: '拿下最後一箱',
    cartons: '板上箱子',
    removeLabel: (carton) => `拿下 ${carton}`,
    notFound: (code) => `查無箱號 ${code}`,
    duplicate: (carton) => `${carton} 已經在板上`,
    full: '已滿板，不能再放',
    wrongOrder: (carton, order, expected) => `${carton} 是訂單 ${order}，這板是 ${expected}`,
    wrongDest: (carton, dest, expected) => `${carton} 要送 ${dest}，這板送 ${expected}`,
    wrongPart: (carton, part, expected) => `${carton} 是 ${part}，這板只放 ${expected}`,
    overWeight: (carton, left) => `放上 ${carton} 會超重（還可放 ${left} kg）`,
    added: (carton, n, cap) => `已放上 ${carton}（${n} / ${cap}）`,
    layerDone: (layer) => `第 ${layer} 層放滿，開始下一層`,
    nowFull: (n) => `已滿板（${n} 箱），請封板`,
    removed: (carton) => `已拿下 ${carton}`,
    closed: (id, n) => `已封板 ${id}（${n} 箱）`,
  },
  /** ChptConsumableIssue 耗材領用 */
  consumableIssue: {
    title: '耗材領用',
    person: (name) => `領用人：${name}`,
    noPerson: '尚未刷卡',
    badgeFirst: '請先刷卡確認領用人',
    scan: '掃描耗材條碼，或點選下方耗材',
    scanOld: (name) => `${name} 要以舊換新：請掃描繳回的舊品`,
    returned: '已繳回舊品',
    cancel: '取消',
    manual: '手動輸入耗材條碼',
    submit: '確認',
    items: '耗材',
    issueLabel: (name, left) => `領用 ${name}，${left}`,
    exchangeHint: '以舊換新',
    unlimited: '不限量',
    left: (left, quota, unit) => `還可領 ${left} / ${quota}${unit ? ` ${unit}` : ''}`,
    recent: '這段期間的領用',
    exchanged: '以舊換新',
    undo: '撤銷最後一筆',
    unknown: (code) => `${code} 不是可領用的耗材`,
    overQuota: (name, quota, unit) => `${name} 已領滿這段期間的 ${quota}${unit ? ` ${unit}` : ''}`,
    issued: (name) => `已領用 ${name}`,
    issuedLeft: (name, left, unit) => `已領用 ${name}，還可領 ${left}${unit ? ` ${unit}` : ''}`,
    undone: (name) => `已撤銷 ${name}`,
  },
  /** ChptRmaReceive 客退品收貨 */
  rmaReceive: {
    title: '客退品收貨',
    count: (n, total) => `已收 ${n} / ${total}`,
    unexpectedCount: (n) => `非預期 ${n}`,
    progressLabel: '收貨進度',
    warranty: { in: '保固內', out: '已過保', unknown: '保固未知' },
    accept: '仍要收下',
    cancel: '取消',
    symptom: '故障現象',
    manual: '手動輸入序號或料號',
    submit: '確認',
    lines: 'RMA 單品項',
    received: '已收貨',
    unexpected: '非預期',
    notOnRma: (code) => `${code} 不在這張 RMA 單上`,
    chooseSymptom: '請選擇故障現象',
    allReceived: 'RMA 單上的品項都已收齊',
    scan: '請掃描退回品的序號（沒有序號時掃料號）',
    completed: (n) => `已收齊 ${n} 件`,
    receivedUnexpected: (code) => `已收下非預期品 ${code}`,
    receivedOne: (code, n, total) => `已收 ${code}（${n} / ${total}）`,
    duplicate: (code) => `${code} 已經收過`,
    over: (code) => `${code} 已收滿 RMA 單上的數量`,
  },
  /** ChptTimeStudy 工時量測 */
  timeStudy: {
    title: '工時量測',
    cycles: (n, target) => `已量 ${n} / ${target} 循環`,
    needed: (n) => `建議至少 ${n} 循環（±5%、95%）`,
    current: (cycle, element) => `第 ${cycle} 循環：${element}`,
    done: '已達目標循環數',
    ready: '按開始後計時第一個要素',
    start: '開始',
    resume: '開始下一循環',
    next: '下一要素',
    nextCycle: '完成這一循環',
    stop: '停止',
    hotkeyHint: '空白鍵：開始／下一要素',
    tableCaption: '各要素每個循環的時間（秒），點一格可剔除',
    element: '要素',
    mean: '平均',
    rating: '評比',
    normal: '正常',
    cellLabel: (element, cycle, sec, excluded) => `${element} 第 ${cycle} 循環 ${sec} 秒${excluded ? '，已剔除' : ''}`,
    normalTime: '正常時間',
    allowance: '寬放',
    standardTime: '標準工時',
    perHour: '每小時產能',
    outlierHint: (n) => `黃色的 ${n} 筆明顯偏離其他循環，確認是異常後點一下剔除`,
    reached: (n) => `已完成 ${n} 個循環`,
  },
  /** ChptContainerLedger 周轉箱收發 */
  containerLedger: {
    title: '周轉箱收發',
    kindLabel: '發出或收回',
    out: '發出',
    in: '收回',
    partner: '往來對象',
    choosePartner: '選擇客戶或供應商',
    doc: '單號',
    docPlaceholder: '出貨單、收貨單（選填）',
    scan: (out) => (out ? '掃描要發出的容器，或按 + 點數量' : '掃描收回的容器，或按 + 點數量'),
    choosePartnerFirst: '請先選擇往來對象',
    draft: '這次的數量',
    minus: (name) => `${name} 減 1`,
    plus: (name) => `${name} 加 1`,
    held: (n) => `對方手上 ${n}`,
    postOut: (n) => `確認發出 ${n} 個`,
    postIn: (n) => `確認收回 ${n} 個`,
    clear: '清除',
    balances: '在外結餘',
    unknown: (code) => `${code} 不是登記的容器`,
    over: (name, partner, held) => `${partner} 手上只有 ${held} 個${name}，收回數量太多`,
    postedOut: (partner, summary) => `已發出給 ${partner}：${summary}`,
    postedIn: (partner, summary) => `已從 ${partner} 收回：${summary}`,
  },
  /** ChptSignInSheet 訓練簽到 */
  signInSheet: {
    title: '簽到',
    startAt: (time, grace) => `${time} 開始${grace ? `，${grace} 分鐘後算遲到` : ''}`,
    rate: (pct) => `出席率 ${pct}%`,
    lateCount: (n) => `遲到 ${n}`,
    walkInCount: (n) => `名單外 ${n}`,
    progressLabel: '出席人數',
    scan: '請刷卡或輸入工號簽到',
    allPresent: '應到人員都已簽到',
    manual: '輸入工號',
    submit: '簽到',
    absent: '未到',
    signFor: (name) => `代 ${name} 簽到`,
    present: '已簽到',
    late: '遲到',
    walkIn: '名單外',
    manualMark: '代簽',
    removeLabel: (name) => `取消 ${name} 的簽到`,
    duplicate: (name) => `${name} 已經簽到過了`,
    notOnRoster: (id) => `${id} 不在應到名單上`,
    signed: (name) => `${name} 簽到成功`,
    signedLate: (name, min) => `${name} 簽到（遲到 ${min} 分鐘）`,
    signedWalkIn: (name) => `${name} 簽到（名單外）`,
    removed: (name) => `已取消 ${name} 的簽到`,
  },
  /** ChptAsnReceive 進料收貨 */
  asnReceive: {
    title: '進料收貨',
    linesDone: (done, total) => `已收齊 ${done} / ${total} 行`,
    tolerance: (over, under) => `容許多收 ${over}%、短收 ${under}%`,
    qty: '數量',
    damaged: '破損',
    confirm: '確認',
    cancel: '取消',
    manual: '輸入標籤內容',
    submit: '收貨',
    lines: '通知明細',
    damagedCount: (n) => `破損 ${n}`,
    finish: '完成收貨',
    finishShort: '結案（有短收）',
    undo: '撤銷上一箱',
    statePending: '待收',
    stateShortOk: (n) => `收齊（少 ${n}）`,
    stateOk: '收齊',
    stateOver: (n) => `多收 ${n}`,
    stateShort: (n) => `還差 ${n}`,
    enterQty: (part) => `請輸入 ${part} 這一箱的數量`,
    allReceived: '所有料號都已收齊',
    scan: '請掃描箱上的標籤',
    notOnAsn: (part) => `${part} 不在這張出貨通知上`,
    overLimit: (part, room) => `${part} 超過可收數量，最多還能收 ${room}`,
    received: (part, qty, total, expected) => `${part} 收 ${qty}（累計 ${total} / ${expected}）`,
    undone: (part, qty) => `已撤銷 ${part} ${qty}`,
    finishedWithDiff: (n) => `收貨完成，有 ${n} 行差異`,
    finished: '收貨完成，數量全部相符',
  },
  /** ChptWasteLog 廢棄物登錄 */
  wasteLog: {
    title: '廢棄物登錄',
    monthTotal: (month, total, unit) => `${month} 合計 ${total} ${unit}`,
    categories: '廢棄物分類',
    hazardous: '有害廢棄物',
    ofLimit: (weight, limit, unit) => `${weight} / ${limit} ${unit}`,
    weight: '重量',
    useReading: (value, unit) => `帶入秤重 ${value} ${unit}`,
    source: '產出單位',
    manifest: '聯單編號',
    manifestHint: '掃描或輸入聯單編號',
    submit: '登錄',
    cancel: '取消',
    recent: '最近登錄',
    removeLabel: (name, weight) => `刪除 ${name} ${weight}`,
    pick: '請選擇或掃描廢棄物分類',
    enterWeight: (name) => `${name}：請輸入重量`,
    enterHazardous: (name) => `${name}：請輸入重量與聯單編號`,
    unknown: (code) => (code ? `找不到分類 ${code}` : '請先選擇分類'),
    noWeight: '請輸入重量',
    needManifest: '有害廢棄物需要聯單編號',
    badManifest: (no) => `聯單編號 ${no} 格式不對`,
    duplicateManifest: (no) => `聯單編號 ${no} 已經登錄過了`,
    added: (name, weight, unit) => `已登錄 ${name} ${weight} ${unit}`,
    overLimit: (name, total, limit, unit) => `已登錄，${name} 本月 ${total} ${unit} 超過上限 ${limit} ${unit}`,
    removed: (name, weight, unit) => `已刪除 ${name} ${weight} ${unit}`,
  },
  /** ChptDockQueue 月台排隊 */
  dockQueue: {
    title: '月台排隊',
    statsLine: (waiting, atDock, done) => `等候 ${waiting} · 月台 ${atDock} · 完成 ${done}`,
    avgWait: (min) => `平均等候 ${min} 分`,
    avgService: (min) => `平均作業 ${min} 分`,
    scan: '掃描車牌或輸入報到',
    kind: '車種',
    plate: '車牌',
    ref: '單號（選填）',
    checkIn: '報到',
    docks: '月台',
    anyKind: '收貨 / 出貨',
    inbound: '收貨',
    outbound: '出貨',
    calledFor: (min) => `已叫號 ${min} 分鐘`,
    dockedFor: (min) => `作業中 ${min} 分鐘`,
    arrive: '到位',
    release: '完成離開',
    requeue: '沒來，退回',
    nextIs: (plate) => `下一台：${plate}`,
    noneWaiting: '沒有等候中的車',
    callNext: '叫下一台',
    closed: '暫停使用',
    queue: '等候隊伍',
    queueCount: (n) => `等候隊伍（${n}）`,
    waited: (min) => `${min} 分`,
    cancelLabel: (plate) => `取消 ${plate} 的報到`,
    noPlate: '請輸入車牌',
    duplicate: (plate) => `${plate} 已經報到過了`,
    noTruck: '沒有可以停這個月台的車',
    dockBusy: '這個月台還有車',
    checkedIn: (plate, pos) => `${plate} 報到，排第 ${pos} 位`,
    called: (plate, dock) => `請 ${plate} 到 ${dock} 月台`,
    arrived: (plate) => `${plate} 到位，開始作業`,
    released: (plate, min) => `${plate} 完成離開（作業 ${min} 分鐘）`,
    requeued: (plate) => `${plate} 沒來，退回隊伍`,
    cancelled: (plate) => `已取消 ${plate} 的報到`,
  },
  /** ChptVisitorLog 訪客登記 */
  visitorLog: {
    title: '訪客登記',
    summary: (onSite, left) => `在廠 ${onSite} 人 · 已離廠 ${left} 人`,
    overstayCount: (n) => `逾時 ${n} 人`,
    prompt: '填寫訪客資料後入廠登記；離廠請刷訪客證',
    name: '姓名',
    company: '公司',
    host: '受訪人',
    badge: '訪客證號',
    purpose: '事由',
    briefed: '訪客已閱讀並同意遵守安全須知',
    checkIn: '入廠登記',
    clear: '清除',
    onSite: '在廠訪客',
    onSiteCount: (n) => `在廠訪客（${n}）`,
    nobody: '目前沒有訪客在廠內',
    visiting: (host) => `拜訪 ${host}`,
    since: (time, min) => `${time} 入廠 · ${min} 分`,
    checkOut: '離廠',
    checkOutLabel: (name) => `${name} 離廠`,
    noName: '請填寫訪客姓名',
    noHost: '請填寫受訪人',
    noBadge: '請填寫或掃描訪客證號',
    badgeInUse: (badge) => `訪客證 ${badge} 還在使用中`,
    notBriefed: '請先確認訪客已閱讀安全須知',
    unknownBadge: (badge) => `訪客證 ${badge} 沒有在廠紀錄`,
    checkedIn: (name, badge) => `${name} 入廠，訪客證 ${badge}`,
    checkedOut: (name, min) => `${name} 離廠（停留 ${min} 分鐘），請收回訪客證`,
  },
  /** ChptMoldLife 模具壽命 */
  moldLife: {
    title: '模具壽命',
    summary: (ok, warn, blocked) => `正常 ${ok} · 將到期 ${warn} · 停用 ${blocked}`,
    shotsUnit: '打',
    pmLeft: (n) => `距保養 ${n} 打`,
    lifeLeft: (n) => `剩餘壽命 ${n} 打`,
    addOne: '+1 打',
    shotsLabel: '打數',
    addShots: '加入打數',
    unmount: '下機',
    manual: '掃描或輸入模具代碼',
    mount: '上機',
    molds: '模具',
    cavities: (n) => `${n} 穴`,
    pm: '保養',
    life: '壽命',
    pmDone: '完成保養',
    states: { ok: '正常', pmSoon: '即將保養', nearEnd: '壽命將到', pmDue: '需要保養', endOfLife: '壽命已到' },
    scan: '請掃描要上機的模具',
    running: (name) => `${name} 生產中`,
    stateMessage: (name, state) => `${name}：${state}`,
    unknown: (code) => `找不到模具 ${code}`,
    notMounted: '沒有上機中的模具',
    blocked: (name, state) => `${name} ${state}，不能上機`,
    mounted: (name) => `${name} 上機`,
    unmounted: (name) => `${name} 下機`,
    reachedPm: (name) => `${name} 已到保養打數，請停機保養`,
    reachedEnd: (name) => `${name} 已到壽命上限，請停機換模`,
    pmCompleted: (name) => `${name} 保養完成，保養打數歸零`,
  },
  /** ChptPatrolRoute 巡邏打點 */
  patrolRoute: {
    title: '巡邏打點',
    progress: (done, total) => `已打點 ${done} / ${total}`,
    abnormalCount: (n) => `異常 ${n}`,
    skippedCount: (n) => `漏掃 ${n}`,
    ok: '正常',
    abnormal: '異常',
    cancel: '取消',
    remark: '異常說明',
    recordAbnormal: '記錄異常',
    manual: '輸入檢查點代碼',
    submit: '打點',
    route: '巡邏路線',
    skipped: '漏掃',
    finish: '結束巡邏',
    finishEarly: '提前結束',
    undo: '撤銷上一點',
    confirm: (name) => `${name}：正常還是異常？`,
    allDone: '所有檢查點都已打點',
    goTo: (name) => `請前往 ${name} 掃描`,
    scan: '請掃描檢查點標籤',
    unknown: (code) => `${code} 不是這條路線的檢查點`,
    duplicate: (name) => `${name} 已經打過點了`,
    outOfOrder: (name, next) => `順序不對：請先到 ${next}，再到 ${name}`,
    recorded: (name) => `${name} 正常`,
    recordedAbnormal: (name) => `${name} 已記錄異常`,
    undone: (name) => `已撤銷 ${name}`,
    finished: (min) => `巡邏完成，共 ${min} 分鐘`,
    finishedWithIssues: (missing, abnormal) => `巡邏結束：漏掃 ${missing} 點、異常 ${abnormal} 點`,
  },
  /** ChptMeterReading 抄表 */
  meterReading: {
    title: '抄表',
    progress: (done, total) => `已抄 ${done} / ${total}`,
    highCount: (n) => `用量偏高 ${n}`,
    scan: '請掃描錶頭標籤',
    goTo: (name) => `下一個：${name}`,
    allDone: '所有錶都抄完了',
    enter: (name) => `${name}：請輸入讀數`,
    last: '上次',
    noLast: '第一次抄表',
    reading: '讀數',
    usage: '用量',
    usagePreview: (usage) => `用量 ${usage}`,
    rolledHint: '錶頭歸零重來',
    highHint: (max) => `用量超過上限 ${max}，請寫原因`,
    remark: '偏高原因',
    record: '記錄',
    cancel: '取消',
    manual: '輸入錶號',
    submit: '抄表',
    undo: '撤銷上一筆',
    list: '錶頭清單',
    high: '偏高',
    rolled: '歸零',
    totals: '用量合計',
    unknown: (code) => `${code} 不在抄表清單裡`,
    duplicate: (name) => `${name} 這一輪已經抄過了`,
    noValue: '請輸入讀數',
    backward: (name, last) => `${name} 讀數比上次 ${last} 小，請再確認`,
    recorded: (name, usage) => `${name} 已記錄，用量 ${usage}`,
    recordedHigh: (name, usage) => `${name} 用量偏高（${usage}），已記錄原因`,
    undone: (name) => `已撤銷 ${name}`,
  },
  /** ChptForkliftCheck 堆高機點檢 */
  forkliftCheck: {
    title: '堆高機點檢',
    progress: (done, total) => `今日已點檢 ${done} / ${total} 台`,
    lockedCount: (n) => `停用 ${n} 台`,
    scan: '請掃描車號開始班前點檢',
    checkPrompt: (name, done, total) => `${name}：點檢 ${done} / ${total} 項`,
    hours: '小時表',
    lastHours: (h) => `上次 ${h} h`,
    noHours: '請輸入小時表',
    serviceDue: (at) => `已到 ${at} h 保養點`,
    items: '點檢項目',
    critical: '關鍵',
    ok: '合格',
    ng: '不合格',
    remark: '不合格說明',
    submit: '送出點檢',
    submitLock: '送出並停用',
    allOk: '全部合格',
    cancel: '取消',
    manual: '輸入車號',
    start: '開始',
    fleet: '堆高機清單',
    release: '放行',
    locked: '停用中',
    checking: '點檢中',
    unchecked: '今日未點檢',
    passed: '合格',
    defects: (n) => `待修 ${n} 項`,
    lockReason: (items) => `點檢不合格：${items}`,
    unknown: (code) => `${code} 不在堆高機清單裡`,
    lockedOut: (name, reason) => (reason ? `${name} 停用中（${reason}），維修放行後才能使用` : `${name} 停用中，維修放行後才能使用`),
    hoursBackward: (last) => `小時表比上次 ${last} h 小，請再確認`,
    incomplete: (left) => `還有 ${left} 項沒有點檢`,
    needRemark: '有不合格項目，請寫說明',
    lockedNow: (name, items) => `${name} 停用：${items} 不合格，請通知維修`,
    passWithDefects: (name, n) => `${name} 可以使用，已回報 ${n} 項待修`,
    pass: (name) => `${name} 點檢合格，可以使用`,
    passServiceDue: (name) => `${name} 點檢合格，但已到保養時數，請安排保養`,
    released: (name) => `${name} 已放行`,
  },
  /** ChptNearMiss 虛驚事件回報 */
  nearMiss: {
    title: '虛驚事件回報',
    openCount: (n) => `待改善 ${n}`,
    overdueCount: (n) => `逾期 ${n}`,
    highCount: (n) => `嚴重未結 ${n}`,
    form: '回報虛驚事件',
    location: '地點',
    category: '類別',
    pick: '請選擇',
    severity: '嚴重度',
    severities: { low: '輕微', medium: '中等', high: '嚴重' },
    statuses: { open: '待改善', actioned: '已改善待結案', closed: '已結案' },
    dueHint: (date, days) => `改善期限 ${date}（${days} 天）`,
    description: '經過',
    descriptionHint: '發生什麼事、差點造成什麼傷害',
    immediate: '當下處置（選填）',
    anonymous: '匿名回報',
    submit: '送出回報',
    list: '回報清單',
    filterOpen: '未結案',
    filterAll: '全部',
    empty: '沒有回報',
    anonymousName: '匿名',
    immediateLabel: '當下處置：',
    actionLabel: '改善對策：',
    actionHint: '改善對策',
    addAction: '填寫改善',
    saveAction: '送出改善',
    cancel: '取消',
    close: '結案',
    dueOn: (date) => `期限 ${date}`,
    overdueBy: (days) => `逾期 ${days} 天`,
    closedOn: (date) => `${date} 結案`,
    noLocation: '請選擇地點',
    noCategory: '請選擇類別',
    noDescription: (min) => `請描述經過（至少 ${min} 個字）`,
    noAction: '請填寫改善對策',
    notActioned: '還沒有改善對策，不能結案',
    unknown: '找不到這筆回報',
    reported: (id, due) => `已送出 ${id}，改善期限 ${due}`,
    actioned: (id) => `${id} 已記錄改善對策`,
    closed: (id) => `${id} 已結案`,
  },
  /** ChptDimWeight 材積重量測 */
  dimWeight: {
    title: '材積重量測',
    summary: (count, chargeable) => `${count} 箱 · 計費重 ${chargeable} kg`,
    oversizeCount: (n) => `超規 ${n}`,
    carrier: '承運商',
    divisor: (n) => `材積除數 ${n}`,
    scan: '請掃描箱號',
    enter: (id) => `${id}：請量長寬高與重量`,
    length: '長',
    width: '寬',
    height: '高',
    weight: '實重',
    useMeasured: (size) => `帶入量測 ${size}`,
    useReading: (kg) => `帶入秤重 ${kg} kg`,
    volumetric: '材積重',
    chargeable: '計費重',
    byVolume: '依材積',
    byWeight: '依實重',
    flags: { overLength: '超過最長邊', overGirth: '超過周長', overWeight: '超過重量上限' },
    record: '記錄',
    cancel: '取消',
    manual: '輸入箱號',
    start: '開始',
    list: '量測紀錄',
    undo: '撤銷上一箱',
    noId: '請輸入箱號',
    duplicate: (id) => `${id} 已經量過了`,
    noCarrier: '請先選承運商',
    noDims: '請輸入長、寬、高',
    noWeight: '請輸入重量',
    recorded: (id, kg) => `${id} 已記錄，計費重 ${kg} kg`,
    recordedOversize: (id, flags) => `${id} 已記錄，超規：${flags}`,
    undone: (id) => `已撤銷 ${id}`,
  },
  /** ChptScrapLog 報廢登錄 */
  scrapLog: {
    title: '報廢登錄',
    summary: (count, cost) => `${count} 筆 · ${cost}`,
    scan: '請掃描要報廢的料號',
    enter: (name, id) => `${name}（${id}）：填數量與原因`,
    qty: '數量',
    station: '站別',
    unitCost: (cost) => `單位成本 ${cost}`,
    reason: '報廢原因',
    remark: '備註（選填）',
    cost: (cost) => `報廢金額 ${cost}`,
    needApprovalHint: (threshold) => `達 ${threshold} 需主管核准`,
    approver: '主管工號',
    submit: '登錄報廢',
    cancel: '取消',
    manual: '輸入料號',
    start: '開始',
    pareto: '報廢原因（依金額）',
    list: '最近的報廢',
    approvedBy: (who) => `核准：${who}`,
    undo: '撤銷上一筆',
    unknownPart: (code) => `${code} 不是已知料號`,
    noQty: '請輸入數量',
    noReason: '請選擇報廢原因',
    needApproval: (threshold) => `金額達 ${threshold}，請輸入主管工號`,
    notApprover: (who) => `${who} 沒有核准權限`,
    recorded: (id, cost) => `已登錄 ${id}，金額 ${cost}`,
    undone: (id) => `已撤銷 ${id}`,
  },
  /** ChptWorkPermit 作業許可 */
  workPermit: {
    title: '作業許可',
    activeCount: (n) => `${n} 張有效`,
    expiringCount: (n) => `${n} 張快到期`,
    expiredCount: (n) => `${n} 張逾時`,
    form: '開立作業許可',
    type: '許可種類',
    location: '地點',
    pick: '請選擇',
    work: '作業內容',
    workHint: '例如：更換管線閥門',
    checks: (done, total) => `安全措施 ${done}/${total}`,
    checksLabel: '安全措施',
    checkHint: (label, hint) => `${label}（${hint}）`,
    gas: '氣體偵測',
    range: (range) => `合格：${range}`,
    watcher: '監視人',
    validHint: (hours, until) => `有效 ${hours} 小時，現在開立到 ${until}`,
    issue: '開立許可',
    empty: '目前沒有作業許可',
    list: '作業許可清單',
    states: { active: '有效', expiring: '快到期', expired: '逾時', closed: '已關閉' },
    minutes: (m) => `${m} 分`,
    hoursMinutes: (h, m) => `${h} 小時 ${m} 分`,
    left: (time) => `剩 ${time}`,
    overdue: (time) => `逾時 ${time}`,
    closedAt: (time) => `${time} 關閉`,
    applicant: (who) => `申請：${who}`,
    watcherName: (who) => `監視：${who}`,
    close: '完工關閉',
    closeNote: '完工說明（選填）',
    confirmClose: '確認關閉',
    cancel: '取消',
    sep: '、',
    noTemplate: '請選擇許可種類',
    noLocation: '請選擇地點',
    noWork: '請填寫作業內容',
    checksIncomplete: (n) => `還有 ${n} 項安全措施沒確認`,
    noGas: '請輸入所有氣體偵測讀值',
    gasOut: (names) => `氣體偵測不合格：${names}，不能開立`,
    noWatcher: '這種許可需要監視人',
    unknown: '找不到這張有效的許可',
    issued: (id, until) => `已開立 ${id}，有效到 ${until}`,
    closed: (id) => `已關閉 ${id}`,
    expiredNow: (id, location) => `${id}（${location}）已逾時，請確認現場`,
  },
  /** ChptFiveSAudit 5S 稽核 */
  fiveSAudit: {
    title: '5S 稽核',
    progress: (done, total) => `已評 ${done}/${total} 項`,
    area: '區域',
    pick: '請選擇',
    delta: (grade, pct, delta) => `上次 ${grade} ${pct}%（${delta}）`,
    last: (grade, pct) => `上次 ${grade} ${pct}%`,
    firstAudit: '這個區域第一次稽核',
    categories: '各類分數',
    categoryNames: { sort: '整理', setInOrder: '整頓', shine: '清掃', standardize: '清潔', sustain: '素養' },
    form: '稽核項目',
    scoreOf: (label) => `${label} 分數`,
    noteOf: (label) => `${label} 缺失說明`,
    notePlaceholder: '缺失說明（必填）',
    noteNeeded: '分數偏低，請寫缺失說明',
    notesNeeded: (n) => `還有 ${n} 項要寫缺失說明`,
    submit: '送出稽核',
    reset: '重新評分',
    history: '最近的稽核',
    findings: (n) => `${n} 項缺失`,
    noArea: '請選擇區域',
    incomplete: (n) => `還有 ${n} 項沒評分`,
    noteRequired: (n) => `有 ${n} 項分數偏低，請寫缺失說明`,
    submitted: (area, grade, pct) => `已送出 ${area} 稽核：${grade}（${pct}%）`,
  },
  /** ChptHeatStress 熱危害作息 */
  heatStress: {
    title: '熱危害作息',
    stopCount: (n) => `${n} 區要停止作業`,
    form: 'WBGT 量測',
    area: '區域',
    pick: '請選擇',
    workload: '工作負荷',
    workloads: { light: '輕', moderate: '中', heavy: '重' },
    sun: '戶外日曬',
    dry: '乾球溫度',
    wet: '自然濕球溫度',
    globe: '黑球溫度',
    enter: '輸入三個溫度後算出 WBGT',
    record: '記錄',
    ok: '可連續作業',
    regime: (work, rest) => `每小時作業 ${work} 分、休息 ${rest} 分`,
    stop: '停止作業',
    table: 'WBGT 作息標準（°C）',
    regimeCol: '每小時作息',
    continuous: '連續作業',
    workRest: (work, rest) => `作業 ${work} 分 / 休息 ${rest} 分`,
    latest: '各區域最新量測',
    noArea: '請選擇區域',
    noValue: '請輸入乾球、濕球、黑球溫度',
    wetAboveDry: '濕球溫度不會高於乾球溫度，請重新量測',
    recorded: (area, wbgt, regime) => `${area} WBGT ${wbgt}：${regime}`,
    stopNow: (area, wbgt) => `${area} WBGT ${wbgt} 超過標準，請立即停止作業`,
  },
  /** ChptKaizenIdea 改善提案 */
  kaizenIdea: {
    title: '改善提案',
    summary: (count, saving, reward) => `${count} 件 · 已實施節省 ${saving}/年 · 獎金 ${reward}`,
    form: '新提案',
    ideaTitle: '提案名稱',
    ideaTitleHint: '例如：治具加裝定位銷',
    area: '區域',
    pick: '請選擇',
    problem: '現況問題',
    problemHint: '現在哪裡不方便、浪費或危險',
    idea: '改善做法',
    ideaHint: '打算怎麼改',
    benefits: '效益類別',
    benefitNames: { safety: '安全', quality: '品質', cost: '成本', delivery: '交期', morale: '士氣' },
    saving: '預估每年節省',
    submit: '送出提案',
    filter: '篩選',
    filters: { open: (n) => `進行中 ${n}`, done: (n) => `已實施 ${n}`, declined: (n) => `不採用 ${n}`, all: (n) => `全部 ${n}` },
    empty: '沒有提案',
    list: '提案清單',
    statuses: { submitted: '待審核', approved: '已核准', implemented: '已實施', closed: '已結案', declined: '不採用' },
    gradeReward: (grade, score, reward) => `${grade} 級 · ${score} 分 · ${reward}`,
    expectedSaving: (saving) => `預估節省 ${saving}/年`,
    actualSaving: (saving) => `實際節省 ${saving}/年`,
    actualSavingLabel: '實際每年節省',
    historyNote: (status, note, by) => `${status}：${note}${by ? `（${by}）` : ''}`,
    defaultCriteria: { effect: '效益', creativity: '創意', spread: '水平展開' },
    criterionMax: (label, max) => `${label}（0–${max}）`,
    reviewTotal: (score, max, grade, reward) => `${score}/${max} 分 → ${grade} 級，獎金 ${reward}`,
    scoreAll: '每一項都要評分',
    approve: '核准',
    cancel: '取消',
    confirm: '確認',
    note: '說明（選填）',
    declineNote: '不採用的原因',
    actions: { approve: '評分核准', implement: '完成實施', close: '結案', decline: '不採用' },
    noTitle: '請填寫提案名稱',
    noProblem: '請描述現況問題',
    noIdea: '請描述改善做法',
    tooShort: (n) => `問題與做法合計至少 ${n} 個字`,
    noBenefit: '請至少選一個效益類別',
    badScore: '評分不完整或超出範圍',
    badMove: '這個提案目前不能這樣處理',
    submitted: (id) => `已送出提案 ${id}`,
    approved: (id, grade, reward) => `${id} 已核准：${grade} 級，獎金 ${reward}`,
    declined: (id) => `${id} 不採用`,
    implemented: (id) => `${id} 已實施`,
    closed: (id) => `${id} 已結案`,
  },
  /** ChptNoiseDose 噪音暴露劑量 */
  noiseDose: {
    title: '噪音暴露劑量',
    rule: (criterion, exchange, ceiling) => `八小時 ${criterion} dBA、交換率 ${exchange} dB，任何時間不得超過 ${ceiling} dBA`,
    dose: '劑量',
    total: (time) => `合計 ${time}`,
    hoursMinutes: (h, m) => `${h} 小時 ${m} 分`,
    minutesText: (m) => `${m} 分`,
    start: '加入作業段落後計算劑量',
    ok: '低於行動值',
    action: (pct) => `達行動值 ${pct}%：應實施聽力保護`,
    over: '劑量超過 100%：超過容許暴露，請調整作業或縮短時間',
    ceiling: (ceiling) => `有作業超過 ${ceiling} dBA，任何時間都不得暴露`,
    worker: '人員',
    workerHint: '工號或姓名',
    segments: '作業段落',
    task: '作業',
    taskHint: '例如：沖床旁',
    level: '音壓級',
    minutes: '分鐘',
    minuteUnit: '分',
    remove: '移除',
    removeN: (label) => `移除 ${label}`,
    segmentN: (n) => `第 ${n} 段`,
    segmentCount: (n) => `${n} 段`,
    empty: '還沒有作業段落',
    addSegment: '新增作業段落',
    add: '加入',
    leftAt: '在這個音壓級還能停留',
    leftHint: '輸入 dBA 查詢',
    left: (time) => `${time}`,
    noTimeLeft: '已沒有剩餘時間',
    notCounted: (cutoff) => `低於 ${cutoff} dBA 不列入劑量`,
    never: (ceiling) => `超過 ${ceiling} dBA 不得暴露`,
    record: '記錄',
    clear: '清除段落',
    history: '最近的紀錄',
    noLevel: '請輸入音壓級',
    noMinutes: '請輸入暴露分鐘',
    noWorker: '請輸入人員',
    noSegments: '請先加入作業段落',
    recorded: (worker, pct) => `已記錄 ${worker}：劑量 ${pct}%`,
    recordedOver: (worker, pct) => `${worker} 劑量 ${pct}%，超過容許暴露`,
  },
  /** ChptChemStorage 化學品相容存放 */
  chemStorage: {
    title: '化學品存放',
    scan: '請掃描化學品條碼',
    place: (name, id) => `${name}（${id}）：選擇儲櫃與數量`,
    classNames: { flammable: '易燃', oxidizer: '氧化性', acid: '酸', base: '鹼', toxic: '毒性', waterReactive: '禁水性', general: '一般' },
    perContainer: (volume) => `每瓶 ${volume} L`,
    mode: '動作',
    modeStore: '放入',
    modeTake: '取出',
    cabinet: '儲櫃',
    pick: '請選擇',
    qty: '容器數',
    suggest: '可以放：',
    store: '確認放入',
    take: '確認取出',
    cancel: '取消',
    manual: '輸入化學品料號',
    start: '開始',
    cabinets: '儲櫃',
    allowOnly: (classes) => `限 ${classes}`,
    load: (used, capacity) => `${used} / ${capacity} L`,
    emptyCabinet: '空櫃',
    sep: '、',
    unknownChem: (code) => `${code} 不是已登記的化學品`,
    noCabinet: '請選擇儲櫃',
    noQty: '請輸入容器數',
    notAllowed: (cabinet, classes) => `${cabinet} 只能放 ${classes}`,
    incompatible: (cabinet, detail) => `不可放入 ${cabinet}：${detail}`,
    conflictWith: (name, mine, theirs) => `${mine}與${name}（${theirs}）不相容`,
    overCapacity: (cabinet, left) => `${cabinet} 只剩 ${left} L 容量`,
    notStored: (cabinet, have) => `${cabinet} 只有 ${have} 瓶`,
    stored: (name, qty, cabinet) => `已放入 ${name} × ${qty} 到 ${cabinet}`,
    taken: (name, qty, cabinet) => `已從 ${cabinet} 取出 ${name} × ${qty}`,
  },
  /** ChptPpeIssue 防護具發放 */
  ppeIssue: {
    title: '防護具發放',
    today: (n) => `今日已發 ${n} 件`,
    scan: '請刷員工證',
    needs: (name, role, n) => `${name}（${role}）：${n} 項待發`,
    allGood: (name, role) => `${name}（${role}）：防護具都在有效期內`,
    reason: '原因',
    reasonAuto: '依狀態',
    reasons: { new: '首次', due: '到期', damaged: '損壞', lost: '遺失' },
    items: '應配防護具',
    size: '尺寸',
    missing: '未領',
    due: (day, overdue) => `${day} 到期，已過 ${overdue} 天`,
    valid: (day, left) => `${day} 到期，剩 ${left} 天`,
    issue: '發放',
    issueAll: (n) => `全部發放（${n}）`,
    done: '完成',
    manual: '輸入工號',
    start: '開始',
    history: '最近發放',
    unknownPerson: (code) => `查無工號 ${code}`,
    unknownItem: (code) => `${code} 不是已登記的防護具`,
    notRequired: (item) => `這個崗位不需要配 ${item}`,
    noSize: (item) => `請選擇 ${item} 的尺寸`,
    tooEarly: (item, state) => `${item} 還沒到期（${state}），損壞或遺失請改選原因`,
    issued: (name, item, reason) => `已發 ${item} 給 ${name}（${reason}）`,
    issuedMany: (name, n) => `已發 ${n} 項給 ${name}`,
  },
  /** ChptLiftingIndex NIOSH 抬舉指數 */
  liftingIndex: {
    title: '抬舉指數評估',
    highCount: (n) => `${n} 項高風險`,
    name: '作業名稱',
    namePh: '例如：紙箱上棧板',
    load: '負重',
    freq: '頻率',
    freqUnit: '次/分',
    duration: '連續作業',
    durations: { short: '1 小時內', moderate: '2 小時內', long: '8 小時內' },
    coupling: '握持',
    couplings: { good: '良好', fair: '普通', poor: '不良' },
    origin: '起點',
    dest: '終點',
    h: '水平距離',
    v: '離地高度',
    a: '扭轉角度',
    destControl: '終點需精準放置',
    li: '抬舉指數 LI',
    liShort: (li) => `LI ${li}`,
    rwl: '建議重量上限 RWL',
    none: '—',
    risks: { low: '可接受', moderate: '需改善', high: '高風險' },
    factor: '係數',
    factors: { hm: '水平 HM', vm: '垂直 VM', dm: '距離 DM', am: '扭轉 AM', fm: '頻率 FM', cm: '握持 CM' },
    tips: { hm: '讓物品更靠近身體', vm: '把取放高度調到腰部附近', dm: '縮短上下搬移的距離', am: '調整動線減少轉身', fm: '降低頻率或縮短連續作業時間', cm: '加裝把手或改用好握的容器' },
    advice: (factor, tip) => `優先改善${factor}：${tip}`,
    outside: (factors) => `超出公式適用範圍：${factors}，這個姿勢不建議人工抬舉`,
    sep: '、',
    record: '存成評估',
    reset: '重設',
    history: '最近評估',
    noName: '請輸入作業名稱',
    noLoad: '請輸入負重',
    noFreq: '請輸入每分鐘抬舉次數',
    recorded: (name, li, risk) => `已存 ${name}：LI ${li}，${risk}`,
  },
  /** ChptConfinedSpace 局限空間進出管制 */
  confinedSpace: {
    count: (n, max) => `在內 ${n} / ${max} 人`,
    evacuate: (names) => `氣體不合格，立即撤離：${names}`,
    sep: '、',
    attendant: '監視人',
    noAttendantShort: '尚未指派',
    leave: '離開',
    gas: '氣體測定',
    gasNone: '尚未測定',
    gasBad: (time, gases) => `${time} 測定不合格：${gases}`,
    gasStale: (time) => `${time} 測定已逾時，請重測`,
    gasSoon: (time, left) => `${time} 合格，${left} 分後要重測`,
    gasOk: (time, due) => `${time} 合格，有效到 ${due}`,
    scanEntry: '請刷證進出',
    scanAttendant: '請刷監視人的證',
    mode: '刷證用途',
    modeEntry: '進出',
    modeAttendant: '監視人',
    manual: '輸入工號',
    go: '確定',
    gasTest: '記錄測定值',
    recordGas: '記錄測定',
    inside: '在內人員',
    since: (time, min) => `${time} 進入，已 ${min} 分`,
    exit: '離開',
    empty: '目前沒有人在內',
    unknownPerson: (code) => `查無工號 ${code}`,
    notQualified: (name) => `${name} 沒有局限空間作業資格`,
    alreadyInside: (name) => `${name} 已經在裡面`,
    notInside: (name) => `${name} 不在裡面`,
    isAttendant: (name) => `${name} 是監視人，不能進入`,
    notAttendant: (name) => `${name} 不能擔任監視人`,
    noAttendant: '外面沒有監視人，不能進入',
    full: (max) => `已達人數上限 ${max} 人`,
    noGas: '還沒有氣體測定，不能進入',
    gasStaleReject: (min) => `氣體測定超過 ${min} 分鐘，請重測後再進入`,
    gasBadReject: '氣體測定不合格，不能進入',
    gasIncomplete: '請填完所有氣體的測定值',
    peopleInside: '裡面還有人，監視人不能離開',
    entered: (name, n, max) => `${name} 已進入（${n} / ${max}）`,
    exited: (name, min) => `${name} 已離開，停留 ${min} 分`,
    attendantSet: (name) => `監視人：${name}`,
    attendantLeft: '監視人已離開',
    gasFailed: (gases) => `測定不合格：${gases}`,
    gasPassed: (min) => `測定合格，${min} 分鐘內有效`,
  },
  /** ChptGasBumpTest 氣體偵測器功能測試 */
  gasBumpTest: {
    title: '氣體偵測器功能測試',
    summary: (ok, total) => `可用 ${ok} / ${total} 台`,
    scan: '請掃描偵測器序號',
    testing: (name, id) => `${name}（${id}）：通入標準氣體後輸入讀值`,
    span: (span, unit) => `標準 ${span} ${unit}`,
    deviation: (pct) => `偏差 ${pct}`,
    alarm: '聲光警報有作動',
    submit: '判定',
    cancel: '取消',
    manual: '輸入偵測器序號',
    start: '開始',
    fleet: '偵測器狀態',
    lastTest: (time) => `上次 ${time}`,
    never: '未測試',
    states: { ok: '可用', due: '待測', failed: '不合格', calDue: '校正逾期' },
    test: '測試',
    unknownDetector: (code) => `${code} 不是已登記的偵測器`,
    calDue: (name, day) => `${name} 校正已於 ${day} 到期，請送校正`,
    incomplete: '請輸入所有感測器的讀值',
    passed: (name, until) => `${name} 通過，可使用到 ${until}`,
    sensorOff: (label, pct) => `${label} 偏差 ${pct}`,
    noAlarm: '警報未作動',
    failed: (name, why) => `${name} 不合格：${why}，請校正後再用`,
    sep: '、',
  },
  /** ChptGowningCheck 無塵室著裝 */
  gowningCheck: {
    title: '無塵室著裝',
    today: (n, avg) => `今日 ${n} 人，平均 ${avg}`,
    none: '—',
    scan: '請刷證開始著裝',
    next: (name, n, total, step) => `${name}：第 ${n} / ${total} 步 ${step}`,
    steps: '著裝步驟',
    defaultSteps: { shoes: '換無塵室鞋', wash: '洗手烘乾', hairnet: '戴髮帽', mask: '戴口罩', hood: '戴頭套', coverall: '穿無塵衣', boots: '穿無塵鞋套', gloves: '戴手套', mirror: '照鏡檢查', airShower: '風淋' },
    atLeast: (sec) => `至少 ${sec} 秒，點一下開始計時`,
    wait: (sec) => `還要 ${sec} 秒`,
    tapDone: '時間到，點一下完成',
    cancel: '中止',
    manual: '輸入工號',
    start: '開始',
    history: '最近完成',
    unknownPerson: (code) => `查無工號 ${code}`,
    notTrained: (name) => `${name} 還沒受過著裝訓練`,
    outOfOrder: (step) => `順序不對，下一步是 ${step}`,
    notStarted: (step) => `${step} 要先點一下開始計時`,
    tooShort: (step, sec) => `${step} 時間不足，還要 ${sec} 秒`,
    complete: (name, time) => `${name} 著裝完成（${time}），可以進入`,
  },
  /** ChptBreakRelief 輪休頂班 */
  breakRelief: {
    title: '輪休頂班',
    summary: (onBreak, taken, total) => `休息中 ${onBreak} 人，已休 ${taken} / ${total}`,
    stations: '各站狀態',
    vacant: '無人',
    states: { working: '待休', onBreak: '休息中', overdue: '逾時', done: '已休' },
    covering: (reliever, left) => `${reliever} 頂班中，剩 ${left} 分`,
    overdue: (reliever, over) => `${reliever} 頂班中，已逾時 ${over} 分`,
    reliever: '頂班員',
    pick: '請選擇',
    confirm: '確認',
    cancel: '取消',
    sendBreak: '去休息',
    back: '回崗',
    relievers: '頂班員',
    coveringAt: (name, station) => `${name}：頂 ${station}`,
    standby: (name) => `${name}：待命`,
    manual: '輸入工號切換休息／回崗',
    go: '確定',
    overdueAlert: (name, station) => `${name} 休息逾時，${station} 請確認`,
    unknownPerson: (code) => `查無工號 ${code}`,
    noStation: (name) => `${name} 是頂班員，沒有固定站別`,
    onBreak: (name) => `${name} 已經在休息`,
    hadBreak: (name) => `${name} 這一班已經休過了`,
    notOnBreak: (name) => `${name} 沒有在休息`,
    noReliever: (station) => `沒有可以頂 ${station} 的人`,
    relieverBusy: (name) => `${name} 正在頂班或休息中`,
    relieverNotQualified: (name) => `${name} 不會做這一站`,
    sent: (name, reliever, station) => `${name} 去休息，${reliever} 頂 ${station}`,
    backed: (name, min) => `${name} 已回崗，休息 ${min} 分`,
  },
  /** ChptSafetyObservation 安全行為觀察 */
  safetyObservation: {
    title: '安全行為觀察',
    summary: (cards, pct) => `${cards} 張觀察卡，安全行為 ${pct}`,
    none: '—',
    area: '區域',
    pick: '請選擇',
    task: '作業',
    taskPh: '例如：換模',
    category: '類別',
    safe: '安全',
    atRisk: '不安全',
    countOf: (category, kind) => `${category} ${kind}次數`,
    defaultCategories: { ppe: '防護具', position: '姿勢與位置', tools: '工具設備', procedure: '作業程序', housekeeping: '環境整理' },
    liveNone: '還沒有觀察紀錄',
    live: (safe, atRisk, pct) => `安全 ${safe}、不安全 ${atRisk}，安全行為 ${pct}`,
    note: '說明',
    noteRequired: '說明（有不安全行為時必填）',
    notePh: '觀察到什麼、當場怎麼溝通',
    feedback: '已當場給予回饋',
    submit: '送出觀察卡',
    reset: '清空',
    stats: '各類別安全行為比例',
    stat: (pct, atRisk) => `${pct}（不安全 ${atRisk}）`,
    feedbackPct: (pct) => `回饋率 ${pct}`,
    worst: (category) => `最需要加強：${category}`,
    history: '最近觀察',
    noArea: '請選擇區域',
    noObservation: '請至少記錄一次觀察',
    noNote: '有不安全行為，請寫下說明',
    submitted: (area, pct) => `已送出 ${area} 的觀察卡，安全行為 ${pct}`,
  },
  /** ChptVibrationExposure 手臂振動暴露 */
  vibrationExposure: {
    title: '手臂振動暴露',
    rule: (eav, elv) => `A(8) 行動值 ${eav}、限值 ${elv} m/s²`,
    points: '點數',
    total: (duration) => `扳機時間 ${duration}`,
    worker: '人員',
    workerHint: '姓名或工號',
    tool: '工具',
    magnitude: '振動值',
    minutes: '扳機時間',
    minuteUnit: '分',
    minutesOf: (tool) => `${tool} 扳機時間（分）`,
    left: '還能使用',
    leftBoth: (toAction, toLimit) => `到行動值 ${toAction}，到限值 ${toLimit}`,
    leftElv: (toLimit) => `已達行動值，到限值 ${toLimit}`,
    leftNone: '已達限值，不可再使用',
    start: '填入每項工具今天的扳機時間（實際握持且在振動的時間）',
    ok: '低於行動值',
    action: '已達行動值：應採取降低振動措施並安排健康監測',
    over: '超過限值：今天必須停止使用振動工具',
    hoursMinutes: (h, m) => (m ? `${h} 小時 ${m} 分` : `${h} 小時`),
    minutesText: (m) => `${m} 分`,
    record: '記錄',
    clear: '清空',
    history: '最近紀錄',
    toolCount: (n) => `${n} 項工具`,
    noWorker: '請輸入人員',
    noUse: '請至少填一項工具的扳機時間',
    recorded: (worker, a8) => `已記錄 ${worker}：A(8) ${a8} m/s²`,
    recordedOver: (worker, a8) => `${worker} 的 A(8) ${a8} m/s² 超過限值`,
  },
  /** ChptRiggingCheck 吊掛計算 */
  riggingCheck: {
    title: '吊掛計算',
    rule: '吊角 60° 以上良好、30° 以下不可吊；三支以上吊索以兩支受力計算',
    ruleAll: '吊角 60° 以上良好、30° 以下不可吊；所有吊索平均受力',
    load: '吊物重量',
    riggingWeight: '吊具重量',
    legs: '吊索支數',
    legN: (n) => `${n} 支`,
    angle: '吊角',
    angleHint: '吊索與水平面的夾角；單支垂直吊掛為 90°',
    sling: '吊索',
    pick: '請選擇',
    slingOption: (name, wll, expired) => `${name}（WLL ${wll} kg）${expired ? '・檢查過期' : ''}`,
    note: '備註',
    notePh: '吊點、指揮手等',
    diagram: '吊掛示意圖',
    tension: '每支吊索受力',
    factor: (f) => `角度係數 ×${f}`,
    bearing: (bearing, legs) => (bearing < legs ? `${legs} 支吊索，以 ${bearing} 支受力計算` : `${bearing} 支吊索受力`),
    utilization: '吊索使用率',
    wllOf: (wll) => `額定 ${wll} kg`,
    hook: '吊車荷重',
    hookOnly: (load) => `${load} kg`,
    hookOf: (load, wll) => `${load} / ${wll} kg`,
    angleStates: { good: '吊角良好', caution: '吊角偏小，吊索受力增加，請留意', poor: '吊角過小，吊索受力大幅增加，建議加長吊索', invalid: '吊角小於 30°，不可吊掛' },
    start: '輸入吊物重量並選擇吊索',
    ready: '計算結果在允許範圍內，可以吊掛',
    confirm: '確認吊掛',
    reset: '清空',
    history: '最近吊掛',
    noLoad: '請輸入吊物重量',
    noSling: '請選擇吊索',
    angleTooLow: '吊角小於 30°，不可吊掛',
    slingExpired: (name) => `${name} 檢查已過期，不可使用`,
    slingOverload: (name, tension, wll) => `${name} 每支受力 ${tension} kg，超過額定 ${wll} kg`,
    craneOverload: (load, wll) => `吊車荷重 ${load} kg 超過額定 ${wll} kg`,
    recorded: (id, tension) => `已記錄 ${id}，每支吊索受力 ${tension} kg`,
  },
  /** ChptFireWatch 動火後火警監視 */
  fireWatch: {
    title: '動火後火警監視',
    rule: (duration, interval) => `動火結束後監視 ${duration} 分鐘，每 ${interval} 分鐘巡查一次`,
    start: '動火結束，開始監視',
    location: '動火地點',
    locationPh: '例如：B 棟 2F 管架',
    permit: '許可編號',
    permitPh: '選填',
    watcher: '監火人',
    watcherPh: '姓名',
    none: '目前沒有監視中的地點',
    active: '監視中',
    watcherIs: (name) => `監火人 ${name}`,
    restarted: (n) => `重新計時 ${n} 次`,
    states: { watching: '監視中', checkDue: '漏巡查', canClose: '可結案', alarm: '異常', closed: '已結案' },
    remaining: (time) => `剩 ${time}`,
    elapsed: '監視時間已到',
    readyToClose: '每個間隔都已巡查，可以結案',
    missed: '有間隔漏了巡查，必須重新計時',
    allChecked: '巡查已完成，等監視時間到',
    nextCheck: (at, left) => `下次巡查 ${at} 前（還有 ${left}）`,
    checkLate: (late) => `巡查已逾時 ${late}`,
    windows: '巡查間隔',
    windowLabel: (n, state) => `第 ${n} 段：${state}`,
    windowStates: { done: '已巡查', open: '進行中', missed: '漏巡查', pending: '未開始' },
    alarmAt: (time, note) => `${time} 回報異常：${note || '未說明'}`,
    alarmNote: '異常狀況',
    alarmNotePh: '例如：保溫棉悶燒、冒煙',
    alarmConfirm: '回報異常',
    cancel: '取消',
    resolve: '已處理，重新計時',
    check: '巡查正常',
    close: '結案',
    restart: '重新計時',
    report: '發現異常',
    history: '最近結案',
    closedSummary: (watcher, checks, restarts) => `${watcher}・巡查 ${checks} 次${restarts ? `・重新計時 ${restarts} 次` : ''}`,
    noLocation: '請輸入動火地點',
    noWatcher: '請輸入監火人',
    alarmOpen: '有未處理的異常',
    notElapsed: '監視時間還沒到，不能結案',
    checksMissing: '有間隔沒有巡查，不能結案',
    closed: '這筆監視已結案',
    started: (location, minutes) => `${location} 開始監視 ${minutes} 分鐘`,
    checked: (location, time) => `${location} ${time} 巡查正常`,
    restartedMsg: (location, minutes) => `${location} 重新計時 ${minutes} 分鐘`,
    alarmRaised: (location) => `${location} 回報異常，請立即處理`,
    closedMsg: (location) => `${location} 火警監視已結案`,
    overdue: (location, watcher) => `${location} 漏了巡查（監火人 ${watcher}）`,
  },
  /** ChptForkliftCapacity 堆高機負載換算 */
  forkliftCapacity: {
    title: '堆高機負載換算',
    truck: '堆高機',
    pick: '請選擇',
    truckOption: (name, load, center) => `${name}（${load} kg @ ${center} mm）`,
    weight: '貨物重量',
    height: '揚升高度',
    depth: '貨物深度',
    center: '荷重中心',
    centerHint: '貨物重心到貨叉垂直面的距離；填貨物深度會自動取一半（重心在中央時）',
    attachment: '附屬具',
    noAttachment: '無',
    capacity: '可用荷重',
    baseAt: (load) => `此高度額定 ${load} kg`,
    centerAt: (center) => `實際荷重中心 ${center} mm`,
    attachmentNote: (name, weight, shift) => `${name}：扣 ${weight} kg、荷重中心前推 ${shift} mm`,
    utilization: '使用率',
    chart: '荷重曲線（此高度）',
    start: '選擇堆高機並輸入貨物重量與荷重中心',
    ok: (pct) => `在可用荷重內（使用率 ${pct}）`,
    near: (pct) => `接近上限（使用率 ${pct}），請貨物放低、緩慢行駛`,
    confirm: '確認搬運',
    reset: '清空',
    history: '最近搬運',
    noTruck: '請選擇堆高機',
    noWeight: '請輸入貨物重量',
    noCenter: '請輸入荷重中心',
    tooHigh: (height) => `揚升高度 ${height} mm 超過這台堆高機的上限`,
    overload: (weight, capacity) => `貨物 ${weight} kg 超過可用荷重 ${capacity} kg`,
    recorded: (id, pct) => `已記錄 ${id}（使用率 ${pct}）`,
  },
  /** ChptIlluminanceSurvey 照度量測 */
  illuminanceSurvey: {
    title: '照度量測',
    area: '區域',
    areaPh: '例如：組裝線 A',
    pick: '請選擇',
    standard: '作業類別',
    standardOption: (label, lux, uniformity) => `${label}（平均 ${lux} lux、均勻度 ${uniformity}）`,
    defaultStandards: { storage: '倉儲、通道', general: '一般作業', fine: '精細作業', precision: '精密作業', inspection: '檢驗、目視檢查' },
    grid: '量測點',
    gridN: (rows, cols) => `${rows}×${cols}`,
    unitNote: '單位 lux；量測點平均分布在區域內，照度計放在作業面高度',
    point: (row, col) => `第 ${row} 列第 ${col} 點照度`,
    note: '備註',
    notePh: '例如：燈管故障、有遮蔽',
    avg: '平均照度',
    need: (lux) => `要求 ${lux} lux`,
    uniformity: '均勻度',
    needU: (u) => `要求 ${u}`,
    min: '最低',
    max: '最高',
    start: '選區域與作業類別後逐點輸入照度',
    progress: (n, total) => `已量測 ${n}/${total} 點`,
    pass: '平均照度與均勻度都符合要求',
    failAvg: (avg, lux) => `平均照度 ${avg} lux 低於要求 ${lux} lux`,
    failUni: (u, need) => `均勻度 ${u} 低於要求 ${need}`,
    lowPoints: (n) => `${n} 個點低於要求`,
    sep: '；',
    record: '記錄量測',
    reset: '清空',
    history: '最近量測',
    noArea: '請輸入區域',
    noStandard: '請選擇作業類別',
    incomplete: '還有量測點沒有填',
    recorded: (area, avg) => `已記錄 ${area}：平均 ${avg} lux`,
    recordedFail: (area) => `${area} 照度不符合要求，請安排改善`,
  },
  /** ChptColdStress 寒冷作業 */
  coldStress: {
    title: '寒冷作業',
    temperature: '氣溫',
    wind: '風速',
    windChill: '風寒溫度',
    risks: { low: '凍傷風險低', moderate: '凍傷風險中等', high: '高風險：10–30 分鐘可能凍傷', veryHigh: '很高風險：5–10 分鐘可能凍傷', severe: '嚴重風險：2–5 分鐘可能凍傷', extreme: '極度風險：2 分鐘內可能凍傷' },
    cease: '停止非緊急作業',
    normal: (warmup) => `一般休息即可（4 小時內暖身 1 次，每次 ${warmup} 分鐘）`,
    limited: (max, breaks, warmup) => `每段最長 ${max} 分鐘；4 小時內暖身 ${breaks} 次，每次 ${warmup} 分鐘`,
    enter: '進入冷區',
    person: '人員',
    personPh: '姓名或工號',
    insideTitle: (n) => `冷區內 ${n} 人`,
    nobody: '冷區內沒有人',
    since: (time) => `${time} 進入`,
    exit: '出冷區',
    elapsed: (time) => `已 ${time}`,
    left: (time) => `剩 ${time}`,
    over: (time) => `超時 ${time}`,
    warmingTitle: '暖身中',
    warmingItem: (person, left) => `${person} 剩 ${left}`,
    history: '最近出冷區',
    stayed: (minutes) => `停留 ${minutes} 分`,
    noPerson: '請輸入人員',
    warmingUp: (person, left) => `${person} 還在暖身，${left} 後才能再進入`,
    inside: (person) => `${person} 已經在冷區內`,
    notInside: (person) => `${person} 不在冷區內`,
    entered: (person) => `${person} 進入冷區`,
    enteredLimit: (person, max) => `${person} 進入冷區，${max} 分鐘內要出來暖身`,
    exited: (person, warmup) => `${person} 出冷區，請暖身 ${warmup} 分鐘`,
    overdue: (person) => `${person} 超過最長作業時間，請立即出冷區暖身`,
  },
  /** ChptRespiratorFit 呼吸防護具密合度測試 */
  respiratorFit: {
    title: '呼吸防護具密合度測試',
    person: '受測者',
    personPh: '姓名或工號',
    mask: '面體',
    pick: '請選擇',
    size: '尺寸',
    maskTypes: { halfMask: '半面體', fullFace: '全面體' },
    maskOption: (name, type) => `${name}（${type}）`,
    exercises: '測試動作',
    defaultExercises: { normal1: '正常呼吸', deep: '深呼吸', sideToSide: '左右轉頭', upDown: '上下點頭', talking: '大聲說話', grimace: '做鬼臉', bending: '彎腰', normal2: '正常呼吸（第二次）' },
    excluded: '不列入計算',
    factorOf: (exercise) => `${exercise}的密合係數`,
    overall: '整體密合係數',
    threshold: (type, level) => `${type}需達 ${level}`,
    pickMask: '請先選擇面體',
    start: '選好面體後逐一填入各動作的密合係數',
    progress: (n, total) => `已填 ${n} / ${total} 個動作`,
    pass: '密合度合格',
    fail: (level) => `密合度不足 ${level}，請調整或換尺寸重測`,
    record: '記錄結果',
    reset: '清除數值',
    history: '最近測試',
    validUntil: (date) => `有效至 ${date}`,
    statusNone: '尚無測試紀錄',
    statusFailed: '最近一次不合格',
    statusValid: (date) => `有效至 ${date}`,
    statusDueSoon: (date) => `即將到期：${date}`,
    statusExpired: (date) => `已於 ${date} 到期`,
    noPerson: '請輸入受測者',
    noMask: '請選擇面體',
    incomplete: '還有動作沒有填密合係數',
    recorded: (person, overall, due) => `${person} 密合度 ${overall} 合格，${due} 前要重測`,
    recordedFail: (person, overall) => `${person} 密合度 ${overall} 不合格，不可使用此面體`,
  },
  /** ChptChemExposure 化學品暴露評估 */
  chemExposure: {
    title: '化學品暴露評估',
    chemical: '化學品',
    pick: '請選擇',
    conc: '濃度',
    minutes: '採樣時間',
    minUnit: '分',
    add: '新增採樣',
    limits: (text) => `容許濃度：${text}`,
    hint: (minutes) => `選擇化學品後輸入每段採樣的濃度與時間；${minutes} 分鐘以內的採樣也會對照 STEL`,
    levels: { ok: '低於行動基準', action: '達行動基準', over: '超標' },
    twa: '8 小時時量平均',
    ofPel: (pel) => `佔容許濃度 ${pel}`,
    peak: '短時間最高',
    sampled: '已採樣',
    minOf: (minutes, shift) => `${minutes} / ${shift} 分`,
    minLabel: (minutes) => `${minutes} 分`,
    short: '短時間',
    stelOver: (stel) => `短時間採樣超過 STEL ${stel}`,
    ceilingOver: (ceiling) => `有採樣超過最高容許濃度 ${ceiling}`,
    samplesOf: (name) => `${name}的採樣`,
    remove: '刪除採樣',
    mixture: '相加效應 Σ(TWA ÷ PEL)，大於 1 即超標',
    empty: '尚無採樣，未採樣的時間視為 0',
    ok: '所有化學品都低於行動基準',
    action: (names) => `${names}達行動基準，請改善並定期監測`,
    over: (names) => `${names}超標，請立即改善並採取防護`,
    mixtureOver: (value) => `相加效應 ${value} 超過 1，請立即改善`,
    sep: '、',
    noChemical: '請選擇化學品',
    noConc: '請輸入濃度',
    noMinutes: '請輸入採樣時間',
    overShift: '累計採樣時間超過一個班',
    added: (name, twa, unit) => `已新增${name}採樣，目前時量平均 ${twa} ${unit}`,
    addedOver: (name) => `已新增${name}採樣，暴露超標`,
  },
  /** ChptSafetyDistance 光柵安全距離 */
  safetyDistance: {
    title: '光柵安全距離',
    machine: '機台',
    machinePh: '機台編號或名稱',
    approach: '進入方向',
    approaches: { normal: '垂直進入', parallel: '水平進入' },
    lightCurtainMs: '光柵反應時間',
    stopMs: '機台停止時間',
    resolution: '解析度',
    height: '離地高度',
    actual: '實際安裝距離',
    factorNote: (factor) => `停止時間已乘上餘裕係數 ${factor}`,
    minDistance: '最小安全距離',
    clamped: { min100: '計算值小於 100 mm，取下限 100 mm', min500: '改用 K = 1600 後小於 500 mm，取 500 mm', min850: '侵入距離 C 不小於 850 mm' },
    diagram: '危險點、最小安全距離與實際安裝位置',
    installed: '實際',
    start: '輸入反應時間、停止時間與解析度',
    enterActual: '輸入實際安裝距離以比對',
    ok: (margin) => `安裝距離足夠，餘裕 ${margin} mm`,
    notOk: '安裝條件不符，不可使用',
    tooClose: (min) => `安裝距離不足，至少要 ${min} mm`,
    resolutionTooCoarse: (max) => `此高度的解析度不可大於 ${max} mm`,
    heightOutOfRange: '偵測區離地高度需在 0–1000 mm',
    maxStop: (ms) => `以此安裝距離，機台停止時間最多 ${ms} ms`,
    noStopFits: '此安裝距離連停止時間 0 都不夠',
    record: '記錄確認',
    history: '最近確認',
    compare: (actual, min) => `${actual} / ${min} mm`,
    noMachine: '請輸入機台',
    noTime: '請輸入反應時間與停止時間',
    noResolution: '請輸入解析度',
    noHeight: '請輸入離地高度',
    noActual: '請輸入實際安裝距離',
    recorded: (machine) => `已記錄 ${machine}：安全距離符合`,
    recordedFail: (machine) => `已記錄 ${machine}：不符合，請調整安裝或停機時間`,
  },
  /** ChptFallClearance 墜落淨空距離 */
  fallClearance: {
    title: '墜落淨空距離',
    location: '作業位置',
    locationPh: '例如：B 棟屋頂東側',
    worker: '作業人員',
    optional: '選填',
    device: '防墜器材',
    devices: { lanyard: '緩衝繫索', srl: '自動捲揚式' },
    anchorHeight: '掛點高度',
    lanyard: '繫索長度',
    offset: '水平偏移',
    available: '下方實際淨空',
    assume: (dRing, stretch, margin) => `假設 D 環離腳底 ${dRing} m、背帶伸長 ${stretch} m、安全餘裕 ${margin} m`,
    required: '所需淨空（作業面以下）',
    compare: (available, spare) => `實際 ${available} m，差 ${spare} m`,
    parts: { freeFall: '自由落下', deceleration: '緩衝伸長', stretch: '背帶伸長', margin: '安全餘裕', swing: '擺盪下降' },
    start: '輸入掛點高度與繫索長度',
    enterAvailable: '輸入下方實際淨空以比對',
    ok: '淨空足夠，可以作業',
    okWithWarnings: '淨空足夠，但請注意下列事項',
    notOk: '不符合，請提高掛點或改用較短的繫索',
    freeFallOver: (value, max) => `自由落下 ${value} m 超過 ${max} m`,
    insufficient: (required) => `淨空不足，至少要 ${required} m`,
    anchorBelowDRing: '掛點低於 D 環，自由落下會增加',
    swing: (drop) => `水平偏移會造成擺盪並多下降 ${drop} m，注意側面撞擊`,
    record: '記錄評估',
    history: '最近評估',
    recordCompare: (available, required) => `${available} / ${required} m`,
    noLocation: '請輸入作業位置',
    noAnchor: '請輸入掛點高度',
    noLanyard: '請輸入繫索長度',
    noAvailable: '請輸入下方實際淨空',
    recorded: (location) => `已記錄 ${location}：淨空符合`,
    recordedFail: (location) => `已記錄 ${location}：不符合，不可作業`,
  },
  /** ChptEyewashCheck 洗眼器／沖淋設備檢查 */
  eyewashCheck: {
    title: '洗眼器／沖淋設備檢查',
    summary: (due, failed) => `待檢查 ${due} 站 · 不合格 ${failed} 站`,
    stations: '設備清單',
    kinds: { eyewash: '洗眼器', shower: '緊急沖淋', combo: '沖淋洗眼複合' },
    statusNever: '尚未檢查',
    statusFailed: '上次不合格',
    statusOk: (due) => `正常，${due} 前再檢查`,
    statusDueSoon: (due) => `即將到期：${due}`,
    statusOverdue: (due) => `已逾期（${due}）`,
    pick: '選擇一站開始檢查',
    checking: (name) => `檢查：${name}`,
    items: '檢查項目',
    itemLabels: { activated: '啟動後立即出水', clearWater: '水流至清澈無雜質', unobstructed: '10 秒內可到達、通道無阻擋', signage: '標示清楚可見', covers: '防塵蓋在位且可自動脫落', noLeak: '管路閥門無滲漏' },
    pass: '通過',
    fail: '不通過',
    temp: '水溫',
    flow: '流量',
    note: '備註',
    optional: '選填',
    criteria: (min, max, flow) => `水溫 ${min}–${max} °C；流量至少 ${flow} L/min`,
    measureIssues: { tooCold: '水溫過低', tooHot: '水溫過高', lowFlow: '流量不足' },
    sep: '、',
    left: (n) => `還有 ${n} 個項目未勾選`,
    allOk: '所有項目通過',
    willFail: (issues) => `將判定不合格：${issues}`,
    record: '記錄檢查',
    history: '此站最近檢查',
    noStation: '請先選擇一站',
    unchecked: '還有項目未勾選通過或不通過',
    recorded: (name) => `${name} 檢查合格`,
    recordedFail: (name) => `${name} 檢查不合格，請立即報修並標示停用`,
  },
  /** ChptHoodVelocity 局部排氣控制風速 */
  hoodVelocity: {
    title: '局部排氣控制風速',
    hood: '氣罩',
    hoodPh: '例如：調漆台 1 號氣罩',
    standard: '適用法規',
    standards: { organic: '有機溶劑', specificGas: '特定化學物質（氣態）', particulate: '特定化學物質（粒狀）' },
    type: '氣罩型式',
    types: { enclosing: '包圍式', side: '側方外裝式', down: '下方外裝式', up: '上方外裝式' },
    width: '開口寬',
    height: '開口高',
    points: '量測點數',
    hintFace: '將開口面等分，量各格中心的風速',
    hintCapture: '在距罩口最遠的作業位置量捕捉風速',
    pointOf: (n) => `第 ${n} 點風速`,
    min: '最低風速',
    required: (type, value) => `${type}控制風速 ${value} m/s`,
    avg: '平均',
    max: '最高',
    flow: '排氣量',
    start: '輸入各點量到的風速',
    progress: (n, total) => `已填 ${n} / ${total} 點`,
    low: (n, required) => `${n} 點低於控制風速 ${required} m/s`,
    ok: '所有點都達到控制風速',
    record: '記錄量測',
    reset: '清除數值',
    history: '最近量測',
    compare: (min, required) => `${min} / ${required} m/s`,
    noHood: '請輸入氣罩',
    incomplete: '還有點位沒有填風速',
    recorded: (hood, min) => `${hood} 最低 ${min} m/s，符合`,
    recordedFail: (hood, min, required) => `${hood} 最低 ${min} m/s 未達 ${required} m/s，請檢修風機與管路`,
  },
  /** ChptStackStrength 紙箱堆疊強度 */
  stackStrength: {
    title: '紙箱堆疊強度',
    sku: '品項',
    skuPh: '料號或包裝名稱',
    source: '抗壓強度來源',
    formula: '公式估算',
    measuredShort: '實測值',
    measured: '實測抗壓強度',
    length: '箱長',
    width: '箱寬',
    caliper: '紙板厚度',
    ect: '邊壓強度',
    weight: '每箱毛重',
    layers: '預計堆疊層數',
    layerUnit: '層',
    days: '存放天數',
    dayUnit: '天',
    humidity: '相對溼度',
    pattern: '堆疊方式',
    patterns: { column: '對齊堆疊', interlock: '交錯堆疊' },
    overhang: '懸空超出棧板',
    no: '無',
    yes: '有',
    maxLayers: '最多可堆層數',
    ratio: (ratio, safety) => `強度為承重的 ${ratio} 倍（需 ${safety} 倍）`,
    singleLayer: '只有一層，底箱不承重',
    diagram: (layers, max) => `堆疊 ${layers} 層，最多 ${max} 層`,
    bct: '估算抗壓強度',
    effective: '有效強度',
    load: '底箱承重',
    factors: '環境係數',
    factorNames: { days: '存放', humidity: '溼度', pattern: '堆疊', overhang: '懸空' },
    start: '輸入紙箱與紙板資料、毛重與層數',
    ok: (layers) => `堆 ${layers} 層強度足夠`,
    tooHigh: (layers, max) => `堆 ${layers} 層會壓垮底箱，最多 ${max} 層`,
    record: '記錄評估',
    history: '最近評估',
    compare: (layers, max) => `${layers} / ${max} 層`,
    noSku: '請輸入品項',
    noBox: '請輸入箱長與箱寬',
    noBoard: '請輸入紙板厚度與邊壓強度',
    noWeight: '請輸入每箱毛重',
    noLayers: '請輸入堆疊層數',
    recorded: (sku) => `已記錄 ${sku}：堆疊強度足夠`,
    recordedFail: (sku, max) => `已記錄 ${sku}：超過強度，最多堆 ${max} 層`,
  },
  /** ChptWindStop 強風停工管制 */
  windStop: {
    title: '強風停工管制',
    limitsText: (window, caution, stop, gust) => `${window} 分鐘平均 ${caution} m/s 注意、${stop} m/s 停工；瞬間 ${gust} m/s 停工`,
    states: { noData: '無讀值', normal: '可作業', caution: '注意', stop: '停工' },
    avg: (minutes) => `${minutes} 分鐘平均`,
    peak: '最大瞬間',
    latest: '最新讀值',
    chart: (count) => `最近 60 分鐘風速，共 ${count} 筆`,
    minutesAgo: (minutes) => `${minutes} 分前`,
    now: '現在',
    speed: '平均風速',
    gust: '瞬間風速',
    gustOptional: '瞬間風速（選填）',
    cautionLine: '注意值',
    stopLine: '停工值',
    add: '記錄風速',
    history: '最近讀值',
    gustShort: (value) => `陣風 ${value}`,
    start: '量測並記錄目前風速',
    noData: (minutes) => `超過 ${minutes} 分鐘沒有讀值，請重新量測`,
    normal: '風速在管制值內，可正常作業',
    caution: '平均風速達注意值，吊掛時留意擺動並準備停工',
    triggers: { gust: '瞬間風速達停工值', average: '平均風速達停工值' },
    stopMsg: (reason, time) => `${reason}，停止吊掛及高處作業，最快 ${time} 可復工`,
    resumed: (minutes) => `已連續 ${minutes} 分鐘未達停工值，可恢復作業`,
    added: (speed) => `已記錄 ${speed} m/s`,
    noSpeed: '請輸入平均風速',
    gustBelowSpeed: '瞬間風速不可小於平均風速',
  },
  /** ChptGroundResistance 接地電阻量測 */
  groundResistance: {
    title: '接地電阻量測',
    point: '接地點',
    pointPh: '選擇接地點',
    kinds: { special: '特種接地', type1: '第一種接地', type2: '第二種接地', type3: '第三種接地', lightning: '避雷接地' },
    limitText: (kind, limit) => `${kind}，上限 ${limit} Ω`,
    readings: '電位極位置讀值',
    at: (percent) => `${percent}% 處`,
    resistance: '接地電阻（62% 讀值）',
    spreadText: (spread, tolerance) => `讀值差異 ±${spread}%（容許 ±${tolerance}%）`,
    chart: (r52, r62, r72) => `三點讀值 ${r52}、${r62}、${r72} Ω`,
    start: '選擇接地點並輸入三個位置的讀值',
    unstable: (spread, tolerance) => `讀值差異 ${spread}% 超過 ±${tolerance}%，請把輔助電極拉遠後重測`,
    ok: (value, limit) => `接地電阻 ${value} Ω，在上限 ${limit} Ω 以內`,
    over: (value, limit) => `接地電阻 ${value} Ω 超過上限 ${limit} Ω，需改善接地`,
    record: '記錄量測',
    points: '接地點',
    lastResult: (value, limit) => `${value} / ${limit} Ω`,
    dueStates: { never: '未量測', ok: '正常', soon: '即將到期', overdue: '逾期' },
    dueText: (date) => `下次 ${date}`,
    history: '最近量測',
    noPoint: '請選擇接地點',
    noReadings: '請輸入三個位置的讀值',
    recorded: (name, value) => `已記錄 ${name}：${value} Ω 合格`,
    recordedFail: (name, value, limit) => `已記錄 ${name}：${value} Ω 超過上限 ${limit} Ω`,
  },
  /** ChptLeakTest 壓降洩漏測試 */
  leakTest: {
    title: '壓降洩漏測試',
    conditions: '測試條件',
    volume: '測試容積',
    seconds: '測試時間',
    secUnit: '秒',
    limit: '洩漏上限',
    fill: '填充壓力',
    serial: '工件序號',
    serialPh: '掃描或輸入序號',
    p1: '起始壓力',
    p2: '結束壓力',
    verdicts: { pass: '合格', fail: '洩漏', gross: '大漏' },
    rate: '洩漏率',
    dp: '壓降',
    maxDpText: (value) => `允許 ${value} kPa`,
    limitText: (value) => `上限 ${value} sccm`,
    chart: (dp, max) => `壓降 ${dp} kPa，允許 ${max} kPa`,
    start: '輸入序號與起始、結束壓力',
    msgPass: (rate, limit) => `洩漏率 ${rate} sccm，在上限 ${limit} sccm 以內`,
    msgFail: (rate, limit) => `洩漏率 ${rate} sccm 超過上限 ${limit} sccm`,
    msgGross: (p1, fill) => `起始壓力 ${p1} kPa 遠低於填充壓力 ${fill} kPa，可能大漏或未密封`,
    record: '記錄結果',
    summary: '本批統計',
    stats: { total: '測試', pass: '合格', fail: '洩漏', gross: '大漏' },
    yieldText: (value) => `良率 ${value}%`,
    history: '最近測試',
    noSerial: '請輸入工件序號',
    noConditions: '請設定測試容積、時間與上限',
    noReadings: '請輸入起始與結束壓力',
    pressureRise: '結束壓力高於起始壓力，請等溫度穩定後重測',
    recorded: (serial, rate) => `已記錄 ${serial}：${rate} sccm 合格`,
    recordedFail: (serial, verdict) => `已記錄 ${serial}：${verdict}，請隔離不良品`,
  },
  /** ChptAirLeakCost 壓縮空氣洩漏成本 */
  airLeakCost: {
    title: '壓縮空氣洩漏成本',
    settings: '空壓系統設定',
    pressure: '管路壓力',
    specificPower: '比功率（每 m³/min）',
    hours: '年運轉時數',
    hourUnit: '小時',
    price: '電價（每 kWh）',
    location: '洩漏位置',
    locationPh: '例：A 線 3 號氣缸接頭',
    diameter: '等效孔徑',
    leakPressure: '該處壓力（選填）',
    preview: (flow, cost) => `約 ${flow} L/min，每年 ${cost}`,
    previewHint: '輸入孔徑即可估算流量與成本',
    add: '登記洩漏',
    hint: '用超音波檢漏後登記位置與孔徑，掛上吊牌',
    summary: '未修洩漏每年成本',
    openCount: (count) => `${count} 處未修`,
    perYear: (cost) => `${cost}／年`,
    flowTotal: '總洩漏量',
    power: '空壓機耗電',
    energy: '每年耗電',
    saved: (count, cost) => `已修復 ${count} 處，每年省下 ${cost}`,
    list: '洩漏清單（依成本排序）',
    empty: '尚未登記洩漏',
    fix: '已修復',
    fixedOn: (date) => `${date} 修復`,
    noLocation: '請輸入洩漏位置',
    noSize: '請輸入等效孔徑',
    notFound: '找不到這個吊牌',
    alreadyFixed: '這處洩漏已經修復',
    added: (tag, cost) => `已登記 ${tag}，每年約 ${cost}`,
    fixedMsg: (tag, cost) => `${tag} 已修復，每年省下 ${cost}`,
  },
  /** ChptHearingShift 聽力閾值偏移 */
  hearingShift: {
    title: '聽力閾值偏移',
    person: '受測人員',
    personPh: '姓名或工號',
    baselineOf: (date, id) => `基準：${date}（${id}）`,
    noBaseline: '尚無基準，本次將作為基準聽力圖',
    ears: { right: '右耳', left: '左耳' },
    sep: '、',
    unitHint: '單位 dB HL；2k／3k／4k 兩耳必填',
    asBaseline: '設為新基準',
    avgLabel: '2k／3k／4k 平均（基準 → 本次）',
    stsBadge: '閾值偏移',
    recordableBadge: '需記錄',
    baselineBadge: '基準',
    noShiftBadge: '無偏移',
    chart: '聽力圖：虛線為基準，實線為本次',
    start: '輸入受測人員開始',
    fillHint: '請填入兩耳 2k、3k、4k 的聽閾',
    firstTest: '第一次檢查，記錄後作為基準聽力圖',
    recordableMsg: (ears, db) => `${ears}閾值偏移且平均達 ${db} dB，需列入職業聽力損失紀錄`,
    stsMsg: (ears, db) => `${ears}平均升高達 ${db} dB，屬閾值偏移，30 天內複檢並通知本人`,
    noShift: '與基準相比無閾值偏移',
    record: '記錄檢查',
    history: '最近檢查',
    noPerson: '請輸入受測人員',
    incomplete: '兩耳 2k、3k、4k 的聽閾都要填',
    outOfRange: '聽閾需在 -10 到 120 dB 之間',
    recorded: (person) => `已記錄 ${person} 的檢查`,
    recordedBaseline: (person) => `已記錄 ${person} 的基準聽力圖`,
    recordedSts: (person) => `已記錄 ${person} 的閾值偏移，請安排複檢`,
  },
  /** ChptMusterRoll 緊急疏散點名 */
  musterRoll: {
    title: '緊急疏散點名',
    rosterCount: (n) => `目前在場 ${n} 人`,
    start: '開始疏散點名',
    drillLabel: '演練',
    drillBadge: '演練',
    realBadge: '實際疏散',
    target: (n) => `目標 ${n} 分鐘內全員確認`,
    counts: { safe: '已到', away: '不在場', missing: '未到' },
    search: '工號或姓名',
    searchPh: '刷卡或輸入',
    confirm: '確認到達',
    point: '集合點',
    pick: '符合多人，請選擇：',
    pickMore: (n) => `還有 ${n} 人沒有列出來，多打幾個字`,
    missingList: '未到人員（依區域）',
    noneMissing: '所有人都已確認',
    noArea: '未註明區域',
    markSafe: '已到',
    markAway: '不在場',
    recent: '剛確認',
    undo: '復原',
    end: '結束點名',
    history: '疏散紀錄',
    historyRow: (done, total, time) => `${done}／${total} 人 · ${time}`,
    started: (n) => `疏散開始，共 ${n} 人待確認`,
    progress: (n) => `尚有 ${n} 人未確認`,
    overdue: (n, min) => `已超過 ${min} 分鐘仍有 ${n} 人未確認，請通知搜救`,
    allSafe: (time) => `全員確認完畢，用時 ${time}`,
    marked: (name, n) => `${name} 已到，尚有 ${n} 人`,
    markedAway: (name, n) => `${name} 不在場，尚有 ${n} 人`,
    undone: (name) => `已復原 ${name} 的確認`,
    endedMissing: (n) => `點名結束，仍有 ${n} 人未確認`,
    ambiguous: (n) => `符合 ${n} 人，請選擇`,
    alreadyMsg: (name) => `${name} 已經確認過了`,
    noRoster: '沒有在場名單，無法開始',
    notStarted: '尚未開始點名',
    notFound: '名單裡找不到這個人',
    already: '已經確認過了',
  },
  /** ChptLadderSetup 梯子架設角度 */
  ladderSetup: {
    title: '梯子架設角度',
    location: '作業位置',
    locationPh: '例：B 棟 2F 夾層',
    length: '梯長',
    base: '底距（梯腳到牆）',
    landing: '上方平台高度（選填）',
    baseRange: (min, ideal, max) => `底距應在 ${min}–${max} m，理想 ${ideal} m（4:1）`,
    checklist: '現場確認',
    items: { feet: '梯腳防滑墊完好', secured: '頂端已綁固或有人扶梯', condition: '梯身、橫檔無損傷變形', ground: '地面平整、不濕滑', clear: '周邊無門、車道或電線' },
    diagram: '架設示意圖',
    angle: '角度',
    height: '梯頂高度',
    extension: '高出平台',
    tooSteep: (max) => `角度超過 ${max}°，太陡容易後翻，請把梯腳往外移`,
    tooShallow: (min) => `角度小於 ${min}°，太平容易滑脫，請把梯腳往牆移`,
    shortTop: (m) => `梯頂需高出平台至少 ${m} m`,
    unchecked: (item) => `尚未確認：${item}`,
    start: '輸入梯長與底距',
    badGeometry: '底距需小於梯長',
    unsafeMsg: '架設不合格，請調整後再使用',
    pending: (n) => `角度合格，還有 ${n} 項現場確認`,
    okMsg: '架設合格，可以使用',
    record: '記錄點檢',
    history: '最近點檢',
    pass: '合格',
    fail: '不合格',
    noLocation: '請輸入作業位置',
    noGeometry: '請輸入正確的梯長與底距',
    recordedOk: (where) => `已記錄 ${where}：合格`,
    recordedFail: (where, n) => `已記錄 ${where}：不合格（${n} 項）`,
  },
  /** ChptFirstAidKit 急救箱藥品效期 */
  firstAidKit: {
    title: '急救箱',
    lastChecked: (date, by) => `上次檢查 ${date}${by ? `（${by}）` : ''}`,
    neverChecked: '尚未檢查',
    states: { ok: '正常', low: '缺少', soon: '即將到期', expired: '已過期' },
    items: '品項',
    qty: (qty, required, unit) => `${qty}／${required} ${unit}`,
    expiry: (date, days) => days > 0 ? `效期 ${date}（剩 ${days} 天）` : `效期 ${date}（已過期）`,
    noExpiry: '無效期',
    renewedTag: ' · 換新',
    useOne: (name) => `${name} 取用 1`,
    addOne: (name) => `${name} 補充 1`,
    renew: '換新',
    shopping: '補充清單',
    nothingToBuy: '不需補充',
    fillAll: '全部補齊',
    note: '備註',
    notePh: '例：處理割傷用掉 2 片紗布',
    saveCheck: '確認檢查',
    saveChanges: '儲存變更',
    reset: '取消變更',
    history: '檢查紀錄',
    sep: '、',
    renewedLog: (name) => `${name} 換新`,
    checkedOnly: '例行檢查，無變更',
    needRestock: (n) => `${n} 項缺少或過期，請補充`,
    soonMsg: (n) => `${n} 項即將到期`,
    allOk: '品項齊全',
    allOkUntil: (date) => `品項齊全，最近到期 ${date}`,
    saved: '已儲存檢查',
    savedNeed: (n) => `已儲存，仍有 ${n} 項需補充`,
    badQty: '數量不能小於 0',
    unknownItem: '找不到這個品項',
    noShelfLife: '這個品項沒有設定保存天數',
  },
  /** ChptLoneWorker 單獨作業定時回報 */
  loneWorker: {
    title: '單獨作業定時回報',
    summary: (active, alarms) => alarms ? `${active} 人作業中，${alarms} 人需處理` : `${active} 人作業中`,
    name: '作業人員',
    namePh: '姓名',
    location: '作業地點',
    locationPh: '例：屋頂水塔、B2 機房',
    interval: '回報間隔',
    minutes: (n) => `${n} 分鐘`,
    start: '開始單獨作業',
    empty: '目前沒有人單獨作業',
    active: '作業中人員',
    states: { ok: '正常', due: '該回報了', overdue: '逾時未回報', panic: '求救', ended: '已結束' },
    nextIn: '距下次回報',
    lateBy: '已逾時',
    every: (n) => `每 ${n} 分鐘`,
    checks: (n) => `已回報 ${n} 次`,
    checkIn: '報平安',
    panic: '求救',
    end: '結束',
    history: '已結束的作業',
    alarms: (n) => `警報 ${n} 次`,
    started: (name, min) => `${name} 開始單獨作業，每 ${min} 分鐘回報`,
    checkedIn: (name) => `${name} 已報平安`,
    panicMsg: (name, where) => `${name} 在 ${where} 求救，立即前往`,
    overdueMsg: (name, where) => `${name}（${where}）逾時未回報，請立即聯繫或前往`,
    endedMsg: (name) => `${name} 的單獨作業已結束`,
    noName: '請輸入作業人員',
    noLocation: '請輸入作業地點',
    notFound: '找不到這段作業',
    ended: '這段作業已結束',
    duplicate: '這個人已經在單獨作業中',
  },
  /** ChptRadiationDose 輻射劑量累積 */
  radiationDose: {
    title: '輻射劑量累積',
    person: '輻射工作人員',
    pickPerson: '選擇人員',
    personPh: '姓名或工號',
    period: '劑量計月份',
    hp10: '深部劑量 Hp(10)',
    hp007: '淺部劑量 Hp(0.07)',
    record: '登錄讀值',
    yearOf: (y) => `${y} 年`,
    states: { ok: '正常', investigate: '需調查', warn: '接近限值', over: '超過限值' },
    ytd: '今年有效劑量',
    fiveYear: '連續五年累計',
    skin: '今年皮膚劑量',
    chart: '今年每月深部劑量；虛線為調查基準',
    headroom: (mSv) => `今年剩餘可接受劑量 ${mSv} mSv`,
    roster: (y) => `${y} 年全員劑量`,
    row: (ytd, five) => `今年 ${ytd}／五年 ${five} mSv`,
    empty: '尚無劑量紀錄',
    start: '選擇人員查看劑量累積',
    sep: '、',
    okMsg: '劑量在限值內',
    investigateMsg: (months, mSv) => `${months} 月單月超過 ${mSv} mSv 調查基準，請調查作業原因`,
    warnMsg: (mSv) => `今年已達 ${mSv} mSv，請調整排班降低暴露`,
    overMsg: '已超過劑量限值，立即停止輻射作業並通報',
    recorded: (name, period) => `已登錄 ${name} ${period} 讀值`,
    recordedAlert: (name, state) => `已登錄 ${name}：${state}`,
    noPerson: '請選擇或輸入人員',
    badPeriod: '月份格式需為 YYYY-MM',
    badValue: '劑量需為 0 以上的數值',
    duplicate: '這個人這個月已經登錄過',
  },
  /** ChptPressureVessel 壓力容器定期檢查 */
  pressureVessel: {
    title: '壓力容器定期檢查',
    filter: '設備類別',
    allKinds: '全部類別',
    kinds: { vessel: '壓力容器', boiler: '鍋爐', valve: '安全閥', gauge: '壓力錶' },
    states: { ok: '正常', soon: '即將到期', overdue: '逾期', failed: '不合格停用', new: '未檢查' },
    results: { pass: '合格', conditional: '有條件合格', fail: '不合格' },
    every: (days) => `每 ${days} 天`,
    never: '尚未檢查',
    dueIn: (date, days) => `${date} 到期（剩 ${days} 天）`,
    overdueBy: (date, days) => `${date} 到期（逾期 ${days} 天）`,
    list: '設備清單',
    empty: '沒有符合的設備',
    inspect: '登錄檢查',
    result: '檢查結果',
    noteOptional: '說明（選填）',
    noteRequired: '說明（必填）',
    notePh: '例：安全閥起跳壓力 9.8 bar',
    save: '儲存',
    cancel: '取消',
    history: '最近檢查紀錄',
    passedMsg: (tag, date) => `${tag} 檢查合格，下次 ${date}`,
    conditionalMsg: (tag, date) => `${tag} 有條件合格，請追蹤改善，下次 ${date}`,
    failedMsg: (tag) => `${tag} 檢查不合格，停止使用直到複檢合格`,
    notFound: '找不到這台設備',
    noNote: '有條件合格或不合格時請填寫說明',
  },
  /** ChptSmedAnalysis 快速換模分析 */
  smedAnalysis: {
    title: '快速換模分析',
    sums: { total: '總作業時間', internal: '停機（內部）', external: '外部作業', after: '改善後停機' },
    types: { internal: '內部', external: '外部' },
    convertibleShort: '可外部化',
    nowBar: '目前',
    afterBar: '改善後',
    steps: (n) => `換模步驟（${n}）`,
    empty: '尚未記錄步驟',
    typeOf: (name) => `${name} 作業類型`,
    remove: (name) => `刪除 ${name}`,
    name: '步驟名稱',
    namePh: '例：拆下舊模具',
    seconds: '時間',
    secUnit: '秒',
    add: '加入步驟',
    lapHint: '現場分段計時：',
    lapStart: '開始計時',
    lap: '記錄步驟',
    lapStop: '停止',
    stepN: (n) => `步驟 ${n}`,
    focus: '最該改善的內部作業',
    start: '加入換模步驟開始分析',
    meets: (after, target, pct) => `改善後停機 ${after}，達成 ${target} 分鐘目標（縮短 ${pct}%）`,
    short: (after, gap, pct) => `改善後停機 ${after}，還差 ${gap}（已縮短 ${pct}%）`,
    added: (name) => `已加入「${name}」`,
    noName: '請輸入步驟名稱',
    badTime: '時間需大於 0 秒',
    notFound: '找不到這個步驟',
  },
  /** ChptSpillResponse 化學品洩漏應變 */
  spillResponse: {
    title: '化學品洩漏應變',
    chemical: '洩漏化學品',
    chemicalPh: '選擇化學品',
    volume: '估計洩漏量',
    unitL: 'L',
    indoor: '室內',
    sizes: { small: '小量洩漏', large: '大量洩漏' },
    smallHint: (limit) => `未超過 ${limit} L，可由受過訓練的現場人員依步驟處理`,
    largeHint: (limit) => `超過 ${limit} L，請撤離並通報緊急應變小組，勿自行處理`,
    isolation: '隔離範圍',
    isolationVal: (m) => `半徑 ${m} 公尺`,
    ppe: '防護等級',
    ppes: { basic: '手套、護目鏡', chemical: '防化衣、防化手套、面罩', scba: '全身防護＋自攜式呼吸器' },
    kit: '吸附／中和材',
    kits: { universal: '通用吸附棉', acid: '酸中和劑', base: '鹼中和劑', solvent: '有機溶劑吸附棉', dry: '乾砂（禁水）' },
    noWater: '禁水性物質：不可用水沖洗或滅火',
    evacuate: '撤離該區域人員',
    start: '開始應變',
    steps: { alert: '大聲警告周圍人員', evacuate: '撤離區域人員至上風處', isolate: '圍起隔離範圍、禁止進入', ignition: '移除火源、關閉電源與熱源', notify: '通報緊急應變小組與主管', ppe: '穿戴防護具', contain: '用吸附圍堵條圍住洩漏，防止流入排水孔', neutralize: '撒中和劑並確認酸鹼值', absorb: '以吸附材吸附', collect: '收集至廢棄物桶並標示', decon: '清潔地面與除污', handover: '向應變小組說明狀況並移交現場', report: '填寫事故報告、補充應變物資' },
    done: '完成',
    doneAt: (time) => `${time} 完成`,
    elapsed: '經過',
    progress: (done, total) => `應變步驟 ${done}/${total}`,
    next: (step) => `下一步：${step}`,
    completed: (time) => `應變完成，歷時 ${time}`,
    escalated: '大量洩漏：已通報，請立即撤離並等待應變小組',
    started: (name) => `開始處理 ${name} 洩漏`,
    checked: (step) => `已完成：${step}`,
    reset: '新事件',
    cancel: '取消應變',
    pick: '選擇洩漏的化學品並輸入估計洩漏量',
    noChemical: '請選擇化學品',
    badVolume: '洩漏量需大於 0',
    notStarted: '尚未開始應變',
    order: (step) => `請依序完成，下一步是：${step}`,
  },
  /** ChptMtbfTracker 設備故障間隔 */
  mtbfTracker: {
    title: '設備故障間隔',
    filter: '統計設備',
    allAssets: '全部設備',
    period: '統計期間',
    periods: (days) => `近 ${days} 天`,
    kpi: { failures: '故障次數', mtbf: '平均故障間隔 MTBF', mttr: '平均修復時間 MTTR', availability: '可用率' },
    hours: '小時',
    asset: '故障設備',
    assetPh: '選擇設備',
    cause: '故障原因',
    causePh: '例：馬達過熱跳脫',
    logDown: '登錄停機',
    openTitle: (n) => `停機中（${n}）`,
    downFor: (h) => `已停 ${h} 小時`,
    up: '復機',
    topCauses: '主要故障原因',
    causeRow: (count, h) => `${count} 次・${h} 小時`,
    recent: '最近停機紀錄',
    empty: '期間內沒有停機紀錄',
    ongoing: '停機中',
    duration: (h) => `停機 ${h} 小時`,
    meets: (pct, target) => `可用率 ${pct}%，達到 ${target}% 目標`,
    below: (pct, target) => `可用率 ${pct}%，低於 ${target}% 目標`,
    downNow: (n) => `${n} 台設備停機中`,
    noFailure: (days) => `近 ${days} 天沒有故障停機`,
    wentDown: (name, cause) => `${name} 停機：${cause}`,
    wentUp: (name, h) => `${name} 已復機，停機 ${h} 小時`,
    noAsset: '請選擇設備',
    noCause: '請輸入故障原因',
    alreadyDown: (name) => `${name} 已在停機中`,
    notDown: '這筆紀錄不在停機中',
  },
  /** ChptExtinguisherCheck 滅火器檢查 */
  extinguisherCheck: {
    title: '滅火器檢查',
    types: { abc: 'ABC 乾粉', co2: '二氧化碳', water: '水', foam: '泡沫' },
    states: { out: '停用', overdue: '逾期', soon: '即將到期', ok: '正常' },
    kinds: { monthly: '月檢', annual: '年度保養', hydro: '水壓測試' },
    items: { gauge: '壓力錶在綠色區', weight: '秤重在標示範圍內', pin: '安全插梢與封條完整', hose: '皮管與噴嘴無破損阻塞', access: '位置明顯、前方無阻擋', label: '標示與操作說明清楚', body: '瓶身無鏽蝕、凹陷' },
    dueText: (kind, days) => (days < 0 ? `${kind} 逾期 ${-days} 天` : days === 0 ? `${kind} 今天到期` : `${kind} 剩 ${days} 天`),
    doMonthly: '月檢',
    doService: (kind) => `完成${kind}`,
    replaced: '已更換，恢復使用',
    formHint: '逐項確認，不合格的項目請關閉',
    note: '不合格說明',
    notePh: '例：壓力錶指針在紅區',
    savePass: '合格',
    saveFail: '不合格，停用',
    cancel: '取消',
    empty: '沒有滅火器',
    summaryBad: (out, overdue) => [out && `${out} 具停用待更換`, overdue && `${overdue} 具檢查逾期`].filter(Boolean).join('、'),
    summarySoon: (n) => `${n} 具即將到期`,
    summaryOk: (n) => `${n} 具滅火器檢查都在期限內`,
    passed: (location) => `${location} 月檢合格`,
    failed: (location, note) => `${location} 不合格已停用：${note}，請立即更換`,
    serviced: (location, kind) => `${location} 已完成${kind}`,
    restored: (location) => `${location} 已更換，恢復使用`,
    notFound: '找不到這具滅火器',
    outOfService: (location) => `${location} 停用中，請先更換`,
    noNote: '不合格請填寫說明',
  },
  /** ChptSafetyCross 安全十字 */
  safetyCross: {
    title: '安全十字',
    prev: '上個月',
    next: '下個月',
    monthLabel: (year, month) => `${year} 年 ${month} 月`,
    counters: { lostFree: '無失能傷害', recordableFree: '無需通報事件' },
    daysUnit: '天',
    goal: (goal, pct) => `目標 ${goal} 天（${pct}%）`,
    levels: { safe: '無事件', nearMiss: '虛驚', firstAid: '急救處理', recordable: '需通報', lostTime: '失能傷害' },
    unrecorded: '未記錄',
    future: '尚未到',
    dayLabel: (day, state) => `${day} 日：${state}`,
    editTitle: (date) => `${date} 的安全狀態`,
    levelOf: (date) => `${date} 事件等級`,
    note: '說明',
    notePh: '例：B 線搬運時手指夾傷，已包紮',
    save: '儲存',
    monthLost: (n) => `本月有 ${n} 天發生失能傷害`,
    monthRecordable: (n) => `本月有 ${n} 天發生需通報事件`,
    unrecordedLeft: (n) => `本月還有 ${n} 天未記錄`,
    monthSafe: '本月沒有需通報事件',
    marked: (date, level) => `${date} 已記錄：${level}`,
    futureDay: '不能記錄未來的日期',
    badDate: '日期或等級不正確',
  },
  /** ChptCylinderStore 氣瓶管理 */
  cylinderStore: {
    title: '氣瓶管理',
    classes: { flammable: '可燃', oxidizer: '助燃', toxic: '毒性', corrosive: '腐蝕性', inert: '惰性' },
    statuses: { full: '滿瓶', inUse: '使用中', empty: '空瓶' },
    totals: (full, inUse, empty) => `滿瓶 ${full}・使用中 ${inUse}・空瓶 ${empty}`,
    cylId: '瓶號',
    cylIdPh: '掃描或輸入瓶號',
    gas: '氣體',
    gasPh: '選擇氣體',
    zone: '存放區',
    zonePh: '選擇存放區',
    receiveBtn: '入庫',
    load: (n, capacity) => (capacity === null ? `${n} 支` : `${n}／${capacity} 支`),
    emptyZone: '沒有氣瓶',
    statusOf: (id) => `${id} 狀態`,
    secured: '已固定',
    cap: '保護蓋',
    returnBtn: '退回供應商',
    issues: { unsecured: (id) => `${id} 未固定，請立即用鏈條或支架固定`, noCap: (id) => `${id} 存放中未戴保護蓋`, returnDue: (id) => `${id} 空瓶逾期未退`, notAllowed: (id) => `${id} 的類別不可存放在此區`, mixed: (a, b) => `${a}與${b}氣瓶同區存放，需分區或以防火牆隔開`, overCapacity: (n, capacity) => `存放 ${n} 支，超過上限 ${capacity} 支` },
    summaryBad: (severe, total) => `${total} 項問題，其中 ${severe} 項需立即處理`,
    summaryWarn: (n) => `${n} 項待改善`,
    summaryOk: (n) => `${n} 支氣瓶存放正常`,
    received: (id, zone) => `${id} 已入庫至 ${zone}`,
    returned: (id, zone) => `${id} 已從 ${zone} 退回供應商`,
    noId: '請輸入瓶號',
    duplicate: (id) => `瓶號 ${id} 已在庫`,
    noGas: '請選擇氣體',
    noZone: '請選擇存放區',
    notAllowedHere: (gas, zone) => `${gas} 不可存放在 ${zone}`,
    notFound: '找不到這支氣瓶',
    notEmpty: (id) => `${id} 不是空瓶，不能退回`,
  },
  /** ChptInsulationTest 絕緣電阻量測 */
  insulationTest: {
    title: '絕緣電阻量測',
    equipment: '設備',
    equipmentPh: '選擇設備',
    windings: { random: '散繞／1 kV 以下', form: '成型線圈', legacy: '舊式繞組' },
    spec: (rated, winding, min) => `額定 ${rated} V・${winding}・最低 ${min} MΩ（40°C）`,
    testVoltage: '測試電壓',
    testVoltageHint: (lo, hi) => (lo === hi ? `建議測試電壓 ${lo} V` : `建議測試電壓 ${lo}–${hi} V`),
    temp: '繞組溫度',
    r30: '30 秒',
    r1: '1 分鐘',
    r10: '10 分鐘',
    optional: '（選填）',
    corrected: '1 分鐘讀值（修正到 40°C）',
    pi: '極化指數 PI',
    dar: '吸收比 DAR',
    drop: '較上次下降',
    notApplicable: '不適用',
    start: '選擇設備並輸入繞組溫度與 1 分鐘讀值',
    verdicts: { pass: '合格', caution: '需注意', fail: '不合格' },
    verdictText: { pass: (v) => `${v} MΩ，絕緣良好`, caution: (v) => `${v} MΩ，絕緣可能劣化，建議縮短量測間隔`, fail: (v) => `${v} MΩ，絕緣不合格，請勿送電` },
    reasons: { lowIr: (v, min) => `40°C 讀值 ${v} MΩ 低於最低值 ${min} MΩ`, lowPi: (pi, min) => `極化指數 ${pi} 低於 ${min}`, lowDar: (v) => `吸收比 ${v} 低於 1`, questionableDar: (v) => `吸收比 ${v} 介於 1 與 1.25 之間`, drop: (pct) => `較上次下降 ${pct}%`, noIndex: '未量 30 秒或 10 分鐘讀值，無法評估吸收特性' },
    record: '記錄量測',
    list: '設備',
    history: '最近紀錄',
    never: '尚未量測',
    lastText: (r1c, pi, date) => (pi === null ? `${r1c} MΩ・${date}` : `${r1c} MΩ・PI ${pi}・${date}`),
    recorded: (name, verdict) => `已記錄 ${name}：${verdict}`,
    noEquipment: '請先選擇設備',
    noReadings: '請輸入繞組溫度與 1 分鐘讀值',
    badVoltage: '請輸入測試電壓',
  },
  /** ChptThermography 紅外線熱影像巡檢 */
  thermography: {
    title: '紅外線熱影像巡檢',
    point: '巡檢點',
    pointPh: '選擇巡檢點',
    components: { breaker: '斷路器', busbar: '匯流排', cable: '電纜', connection: '接點／端子', motor: '馬達', transformer: '變壓器', other: '其他' },
    maxTempText: (v) => `最高容許 ${v}°C`,
    refKind: '參考溫度來源',
    refKinds: { similar: '同類元件', ambient: '環境溫度' },
    hot: '熱點溫度',
    refSimilar: '同類元件溫度',
    refAmbient: '環境溫度',
    load: '負載率',
    note: '說明',
    notePh: '例如：R 相端子螺絲鬆動',
    delta: '溫差 ΔT',
    corrected: '換算滿載',
    priorities: { p0: '正常', p1: '1 級・重大', p2: '2 級', p3: '3 級', p4: '4 級' },
    actions: { p0: '溫差在正常範圍內', p1: '重大異常，請立即停電修復', p2: '持續監視，儘速安排修復', p3: '可能有缺陷，排定時間修復', p4: '可能有缺陷，需進一步調查' },
    start: '選擇巡檢點並輸入熱點與參考溫度',
    overMax: (v) => `熱點溫度已達最高容許 ${v}°C`,
    lowLoad: (v) => `負載低於 ${v}%，換算到滿載的溫差僅供參考`,
    record: '記錄',
    open: (n) => `待處理（${n}）`,
    openEmpty: '沒有待處理的熱點',
    findingText: (delta, due) => (due ? `ΔT ${delta}°C・${due}` : `ΔT ${delta}°C`),
    dueText: (date) => `${date} 前修復`,
    dueNow: '立即修復',
    resolveBtn: '已修復',
    points: '巡檢點',
    never: '尚未量測',
    lastText: (delta, date) => `ΔT ${delta}°C・${date}`,
    recorded: (name, label) => `已記錄 ${name}：${label}`,
    resolved: (name) => `${name} 已標記修復`,
    noPoint: '請先選擇巡檢點',
    noReadings: '請輸入熱點與參考溫度',
    notFound: '找不到這筆紀錄',
    alreadyResolved: '這筆已經修復',
  },
  /** ChptTrailerSeal 貨櫃封條核對 */
  trailerSeal: {
    title: '貨櫃封條核對',
    modes: { seal: '出貨上封', verify: '到貨核對' },
    trailer: '櫃號／車號',
    trailerConfirm: '實際櫃號／車號',
    trailerPh: '例如：TGHU 123456 7',
    destination: '目的地（選填）',
    destinationPh: '例如：台中物流中心',
    shipment: '出貨單',
    shipmentPh: '選擇待核對的出貨單',
    expectedCount: (n) => `應有 ${n} 個封條，請逐一掃描實際封條`,
    sealNo: '封條號碼',
    sealPh: '掃描或輸入',
    addBtn: '加入',
    pendingSeals: (n) => `已掃描 ${n} 個封條`,
    sealCount: (n) => `${n} 個封條`,
    noPending: '尚未掃描封條',
    removeSeal: (s) => `移除封條 ${s}`,
    damaged: '封條有破損或被拆過的痕跡',
    finishBtn: '完成上封',
    verifyBtn: '核對',
    statuses: { sealed: '已上封', verified: '核對通過', exception: '異常' },
    records: '最近紀錄',
    noRecords: '還沒有出貨紀錄',
    startSeal: '輸入櫃號並掃描封條後完成上封',
    startVerify: '選擇出貨單，確認櫃號並掃描實際封條',
    sealed: (trailer, n) => `${trailer} 已上封 ${n} 個封條`,
    verified: (trailer) => `${trailer} 封條相符，可以放行卸貨`,
    exception: (trailer, n) => `${trailer} 發現 ${n} 項異常，請勿卸貨並通報主管`,
    issues: { trailer: (found, expected) => `櫃號不符：實際 ${found}，應為 ${expected}`, missing: (s) => `缺少封條 ${s}`, unexpected: (s) => `多出不明封條 ${s}`, damaged: '封條有破損或被拆過的痕跡' },
    noTrailer: '請輸入櫃號',
    noSeal: '請掃描封條號碼',
    sealUsed: (s, id) => `封條 ${s} 已用於 ${id}，封條不可重複使用`,
    sealDuplicate: (s) => `封條 ${s} 已經掃描過`,
    trailerBusy: (trailer, id) => `${trailer} 還有未核對的出貨單 ${id}`,
    notFound: '請先選擇出貨單',
    notSealed: '這張出貨單已經核對過',
  },
  /** ChptFilterDp 濾網壓差 */
  filterDp: {
    title: '濾網壓差',
    filter: '濾網',
    filterPh: '選擇濾網',
    dp: '壓差',
    recordBtn: '記錄',
    states: { none: '尚無讀值', ok: '正常', watch: '注意', change: '需更換', drop: '壓差驟降' },
    loadText: (n) => `負載 ${n}%`,
    meter: (name) => `${name} 負載`,
    trend: (name) => `${name} 換新後的壓差趨勢`,
    noReadings: '還沒有讀值',
    changeNow: '已達更換壓差，請安排更換',
    needMore: '需要兩筆以上讀值才能推估更換日',
    stable: '壓差沒有上升，暫無法推估更換日',
    dueText: (date, days, slope) => `預計 ${date} 達到更換壓差（約 ${days} 天，每天 +${slope} Pa）`,
    dropText: '壓差突然大幅下降，濾網可能破損或旁通，請立即檢查',
    replaceBtn: '已更換濾網',
    start: '選擇濾網並輸入壓差錶讀值',
    summaryOk: '所有濾網壓差正常',
    summaryWarn: (n) => `${n} 組濾網接近更換壓差`,
    summaryBad: (n) => `${n} 組濾網需要立即處理`,
    recorded: (name, dp, load) => `已記錄 ${name}：${dp} Pa（負載 ${load}%）`,
    changeMsg: (name, dp) => `${name} 壓差 ${dp} Pa 已達更換值，請更換濾網`,
    droppedMsg: (name) => `${name} 壓差驟降，請檢查濾網是否破損`,
    replaced: (name, dp) => `${name} 已更換濾網，初始壓差 ${dp} Pa`,
    noFilter: '請先選擇濾網',
    noReading: '請輸入壓差讀值',
  },
  badgeLogin: {
    region: '作業員登入',
    prompt: '請刷識別證',
    hint: '用掃描槍刷識別證條碼登入',
    manualLabel: '工號',
    manualPlaceholder: '輸入工號',
    login: '登入',
    logout: '登出',
    looking: '查詢中…',
    current: '目前作業員',
    since: (time) => `${time} 登入`,
    idleIn: (seconds) => `${seconds} 秒後自動登出`,
    switchTitle: (from, to) => `要從 ${from} 換成 ${to}？`,
    confirmSwitch: '換人',
    cancel: '取消',
    unknown: (code) => `找不到識別證 ${code}`,
    invalid: (code) => `${code} 不是識別證號碼`,
    failed: '查詢失敗，請再刷一次',
    loginAnnounce: (name) => `${name} 已登入`,
    logoutAnnounce: (name) => `${name} 已登出`,
    idleAnnounce: (name) => `閒置過久，${name} 已自動登出`,
  },
  authorize: {
    title: '需要主管授權',
    reason: '原因',
    reasonRequired: '請選擇原因',
    note: '說明',
    notePlaceholder: '補充說明（選填）',
    noteRequired: '請填寫說明',
    credential: '主管識別證或授權碼',
    credentialPlaceholder: '刷卡或輸入授權碼',
    credentialRequired: '請刷主管識別證或輸入授權碼',
    scanHint: '視窗開著時可以直接刷卡，不必點這個欄位',
    submit: '授權',
    verifying: '驗證中…',
    cancel: '取消',
    denied: '授權失敗：號碼錯誤或沒有授權權限。',
    self: '不能授權自己發起的操作，請由其他主管授權。',
    failed: '驗證時發生錯誤，請再試一次。',
    attemptsLeft: (n) => `還可以再試 ${n} 次。`,
    locked: (seconds) => `失敗次數過多，${seconds} 秒後再試`,
    authorized: (name) => `已由 ${name} 授權`,
  },
  towerLight: {
    colors: { red: '紅燈', yellow: '黃燈', green: '綠燈', blue: '藍燈', white: '白燈' },
    modes: { on: '亮', blink: '閃爍', fast: '快閃', off: '熄滅' },
    lamp: (color, mode, meaning) => `${color}${mode}${meaning ? `（${meaning}）` : ''}`,
    summary: (label, parts) => (label ? `${label}：${parts.join('、')}` : parts.join('、')),
    allOff: '燈號全部熄滅',
    buzzer: '蜂鳴器響',
    region: '燈號',
  },
  activeFilters: {
    label: '篩選',
    remove: (f) => `移除篩選：${f}`,
    removed: (f) => `已移除篩選：${f}`,
    cleared: '已清除全部篩選',
    clearAll: '清除全部',
    more: (n) => `還有 ${n} 個`,
    less: '收合',
    separator: '：',
  },
  tallyCounter: {
    region: '計數器',
    total: '合計',
    yield: '良率',
    undo: '復原',
    undoLast: (label) => `復原（${label} -1）`,
    reset: '歸零',
    confirmReset: (total) => `確定把 ${total} 筆歸零？`,
    confirm: '確定歸零',
    cancel: '取消',
    button: (label, count, hotkey) => `${label}，目前 ${count}${hotkey ? `，快捷鍵 ${hotkey}` : ''}`,
    counted: (label, count, total) => `${label} ${count}，合計 ${total}`,
    undone: (label, count) => `已復原，${label} ${count}`,
    resetDone: '已歸零',
    targetReached: (target) => `已達目標 ${target}`,
    hotkeyCount: '計數（依分類）',
    hotkeyUndo: '復原上一筆',
  },
  holdButton: {
    hint: (s) => `按住 ${s} 秒確認`,
    confirmAgain: '再按一次確認',
    confirmed: '已確認',
  },
  exportMenu: {
    button: '匯出',
    title: '匯出資料',
    format: '格式',
    scope: '範圍',
    csv: 'CSV',
    xlsx: 'Excel',
    page: (count) => `目前頁（${count.toLocaleString('zh-TW')} 筆）`,
    all: (count) => (count === undefined ? '全部資料' : `全部資料（${count.toLocaleString('zh-TW')} 筆）`),
    selected: (count) => `已選取（${count.toLocaleString('zh-TW')} 筆）`,
    submit: '匯出',
    cancel: '取消',
    exporting: '匯出中…',
    preparing: '產生檔案中…',
    loaded: (loaded, total) =>
      total === undefined ? `已載入 ${loaded.toLocaleString('zh-TW')} 筆` : `已載入 ${loaded.toLocaleString('zh-TW')} / ${total.toLocaleString('zh-TW')} 筆`,
    done: (count) => `已匯出 ${count.toLocaleString('zh-TW')} 筆`,
    canceled: '已取消匯出',
    failed: '匯出失敗',
    failedWith: (message) => `匯出失敗：${message}`,
    empty: '沒有資料可以匯出',
    progress: '匯出進度',
  },
  periodPicker: {
    label: '期間',
    unit: '期間單位',
    units: { day: '日', week: '週', month: '月', quarter: '季', year: '年' },
    prev: { day: '前一天', week: '上一週', month: '上個月', quarter: '上一季', year: '上一年' },
    next: { day: '後一天', week: '下一週', month: '下個月', quarter: '下一季', year: '下一年' },
    current: { day: '今天', week: '本週', month: '本月', quarter: '本季', year: '今年' },
    week: (y, w) => `${y} 年第 ${w} 週`,
    quarter: (y, q) => `${y} 年第 ${q} 季`,
  },
  floatButton: { label: '快捷動作' },
  idleTimeout: {
    title: '即將自動登出',
    message: (time) => `您已閒置一段時間，系統將在 ${time}後自動登出。要繼續使用嗎？`,
    duration: (s) => (s >= 60 ? `${Math.floor(s / 60)} 分 ${String(s % 60).padStart(2, '0')} 秒` : `${s} 秒`),
    continue: '繼續使用',
    logout: '立即登出',
    remaining: (time) => `剩 ${time}自動登出`,
    timedOut: '已因閒置自動登出',
  },
  bulkActionBar: {
    label: '批次操作',
    actions: '批次動作',
    selected: (n) => `已選 ${n} 筆`,
    selectAll: (n) => `全選 ${n} 筆`,
    clear: '取消選取',
    cleared: '已取消選取',
  },
  notificationBell: {
    title: '通知',
    bell: (n) => (n ? `通知，${n} 則未讀` : '通知'),
    filter: '通知篩選',
    all: '全部',
    unread: '未讀',
    unreadPrefix: '未讀：',
    markRead: (title) => `標示為已讀：${title}`,
    markAllRead: '全部標示為已讀',
    empty: '目前沒有通知',
    emptyUnread: '沒有未讀通知',
    newOne: (title) => `新通知：${title}`,
    newMany: (n) => `${n} 則新通知`,
  },
  jobCenter: {
    title: '背景作業',
    trigger: (n) => (n ? `背景作業，${n} 個進行中` : '背景作業'),
    clearFinished: '清除已完成',
    empty: '目前沒有背景作業',
    status: { queued: '排隊中', running: '處理中', success: '完成', error: '失敗', cancelled: '已取消' },
    percent: (status, v) => `${status} ${v}%`,
    progress: (title) => `${title}的進度`,
    cancel: (title) => `取消：${title}`,
    retry: (title) => `重試：${title}`,
    dismiss: (title) => `移除：${title}`,
    done: (title) => `已完成：${title}`,
    failed: (title) => `失敗：${title}`,
  },
  passwordStrength: {
    title: '密碼強度',
    levels: ['太弱', '弱', '普通', '強', '很強'],
    summary: (level) => `密碼強度：${level}`,
    rulesTitle: '密碼需要包含',
    met: '已符合',
    unmet: '未符合',
    rules: { length: (n) => `至少 ${n} 個字元`, lower: '小寫英文字母', upper: '大寫英文字母', digit: '數字', symbol: '符號（例如 ! @ #）' },
    warnings: { common: '這是常見密碼，很容易被猜到', sequence: '避免連續字元（例如 1234、abcd、qwer）', repeat: '避免重複字元（例如 aaa）', short: '再長一點會更安全' },
  },
  relativeTime: { justNow: '剛剛' },
  refreshControl: {
    label: '資料更新',
    refresh: '立即更新',
    auto: '自動更新',
    off: '關閉',
    seconds: (n) => `每 ${n} 秒`,
    minutes: (n) => `每 ${n} 分鐘`,
    updated: '更新於',
    never: '尚未更新',
    updating: '更新中…',
    refreshed: '已更新',
    failed: '更新失敗',
    retrying: '更新失敗，稍後自動重試',
    paused: { hidden: '分頁在背景，已暫停', offline: '離線中，已暫停', manual: '已暫停' },
  },
  avatarGroup: { label: '成員', more: (n) => `還有 ${n} 人`, rest: '其他成員' },
  tagList: { label: '標籤', more: (n) => `還有 ${n} 個`, rest: '其他標籤' },
  masterDetail: { list: '清單', detail: '明細', back: '返回清單', empty: '從清單選一筆查看明細', listEmpty: '沒有資料' },
  columnSettings: {
    button: '欄位',
    title: '欄位設定',
    list: '欄位順序',
    reset: '重設',
    resetDone: '已還原預設欄位',
    shown: (n, total) => `顯示 ${n} / ${total} 欄`,
    pinStart: (label) => `固定在左側：${label}`,
    pinEnd: (label) => `固定在右側：${label}`,
    locked: '一定顯示',
  },
  kbd: { command: 'Command', control: 'Control', option: 'Option', shift: 'Shift', enter: 'Enter', up: '上方向鍵', down: '下方向鍵', left: '左方向鍵', right: '右方向鍵' },
  shortcutHelp: { title: '鍵盤快捷鍵', open: '顯示快捷鍵說明', search: '搜尋快捷鍵', empty: '這個畫面沒有快捷鍵', noMatch: '找不到符合的快捷鍵', or: '或', general: '一般' },
  searchInput: {
    placeholder: '搜尋…',
    label: '搜尋',
    clear: '清除搜尋',
    recent: '最近搜尋',
    clearRecent: '清除紀錄',
    removeHint: '按 Delete 移除這筆紀錄',
    removed: (term) => `已移除「${term}」`,
    results: (count) => (count === 0 ? '沒有符合的結果' : `找到 ${count} 筆`),
  },
  appShell: { skip: '跳到主要內容', collapse: '收合側邊欄', expand: '展開側邊欄', openMenu: '開啟選單', closeMenu: '關閉選單', menu: '主選單' },
  popconfirm: { message: '確定要執行此操作嗎？' },
  fileList: {
    label: '附件',
    empty: '沒有附件',
    preview: (name) => `預覽 ${name}`,
    download: (name) => `下載 ${name}`,
    remove: (name) => `刪除 ${name}`,
    confirmRemove: (name) => `確定刪除「${name}」？`,
    confirm: '刪除',
    cancel: '取消',
    removed: (name) => `已刪除 ${name}`,
    kinds: { image: '圖片', pdf: 'PDF', sheet: '試算表', doc: '文件', slide: '簡報', archive: '壓縮檔', video: '影片', audio: '音訊', text: '文字檔', cad: '圖面', other: '檔案' },
  },
  progress: { label: '進度' },
  qrcode: {
    generating: '產生中',
    regenerate: '重新產生',
    expired: 'QR Code 已過期',
    tooLong: '內容太長，無法產生 QR Code',
    empty: '沒有內容',
    label: (v) => `QR Code：${v}`,
  },
  rate: { label: '評分', star: (n) => `${n} 星` },
  result: {
    success: '操作成功',
    error: '操作失敗',
    warning: '請注意',
    info: '提示',
    forbidden: '沒有存取權限',
    notFound: '找不到這個頁面',
    serverError: '伺服器發生錯誤',
  },
  splitter: { label: '調整面板大小' },
  slider: { rangeStart: '最小值', rangeEnd: '最大值', rangeSep: ' – ' },
  statistic: {
    up: (d) => `上升 ${d}`,
    down: (d) => `下降 ${d}`,
    flat: '持平',
    better: '（表現較佳）',
    worse: '（表現較差）',
  },
  steps: { done: '已完成', process: '進行中', pending: '尚未開始', error: '發生錯誤' },
  table: { expand: '展開', row: (n) => `第 ${n} 列`, resize: (title) => `調整「${title}」欄寬`, selectRow: (label) => `選取 ${label}`, summary: '合計', columns: '欄位', columnSettings: '顯示的欄位', resetColumns: '重設', label: '資料表', clearSearch: '清除搜尋', searchResults: (n) => `符合 ${n} 筆`,
    editCell: (title, value) => `編輯${title}：${value}`, invalidNumber: '請輸入數字', invalidValue: '值不正確',
    noMatch: '沒有符合條件的資料',
    group: { count: (n) => `${n} 筆`, continued: '（續）', select: (name) => `選取「${name}」整組`, collapseAll: '全部收合', expandAll: '全部展開' },
    filter: {
      open: (title, active) => `篩選「${title}」${active ? '（已套用）' : ''}`,
      search: '搜尋選項',
      blank: '（空白）',
      min: '最小',
      max: '最大',
      from: '從',
      to: '到',
      contains: '包含這些字',
      onlyFound: (n) => `只看找到的 ${n} 項`,
      onlyBlank: '只看空白的',
      bounds: (from, to) => `現有資料：${from} ～ ${to}`,
      joined: (names) => names.join('、'),
      picked: (n) => `${n} 項`,
      including: (text) => `包含「${text}」`,
      atLeast: (value) => `${value} 以上`,
      atMost: (value) => `${value} 以下`,
      since: (date) => `${date} 起`,
      until: (date) => `到 ${date}`,
      between: (from, to) => `${from} ～ ${to}`,
    } },
  timePicker: { now: '現在', hour: '時', minute: '分', second: '秒', choose: (label) => `選擇${label}`, chooseTime: '選擇時間',
    rangeStart: '開始時間', rangeEnd: '結束時間', nextDay: '隔日',
    duration: (h, m) => (h && m ? `${h} 小時 ${m} 分` : h ? `${h} 小時` : `${m} 分`) },
  toast: { label: '通知訊息', close: '關閉提示' },
  tour: {
    close: '關閉導覽',
    prev: '上一步',
    finish: '完成',
    step: (c, t, title) => `第 ${c} 步，共 ${t} 步：${title}`,
    next: '下一步',
  },
  transfer: {
    source: '可選項目',
    target: '已選項目',
    add: '加入',
    remove: '移除',
    moved: (n, to) => `已將 ${n} 項移到${to}`,
    selectAll: (title) => `全選${title}`,
    search: (title) => `搜尋${title}`,
  },
  upload: {
    drop: '放開以加入檔案',
    dragBefore: '拖曳檔案到這裡，或',
    clickToSelect: '點擊選擇',
    fileList: '已選擇的檔案',
    button: '選擇檔案',
    listSeparator: '、',
    accept: (types) => `格式：${types}`,
    maxSize: (size) => `單檔上限 ${size}`,
    reachedMaxCount: (n) => `已達 ${n} 個檔案上限`,
    maxCount: (n) => `最多 ${n} 個檔案`,
    invalidType: (accept) => `格式不符（允許 ${accept}）`,
    tooLarge: (size) => `超過大小上限 ${size}`,
    tooMany: (n) => `超過 ${n} 個檔案上限`,
    failed: '上傳失敗',
    retry: (name) => `重試上傳 ${name}`,
    cancelUpload: (name) => `取消上傳 ${name}`,
    remove: (name) => `移除 ${name}`,
    progress: (name) => `${name} 上傳進度`,
    hintSeparator: '，',
  },
  dropOverlay: { title: '放開以加入檔案', titleCount: (n) => `放開以加入 ${n} 個檔案` },
  image: {
    failed: '圖片無法載入',
    failedWithAlt: (alt) => `${alt}（圖片無法載入）`,
    preview: '放大檢視圖片',
    previewWithAlt: (alt) => `放大檢視：${alt}`,
  },
  tag: {
    close: '關閉標籤',
    closeWithLabel: (label) => `關閉 ${label}`,
  },
  fixedTable: {
    selectAll: '全選',
    pin: (title) => `固定「${title}」`,
    unpin: (title) => `取消固定「${title}」`,
    filter: (title, active) => `篩選「${title}」${active ? '（已套用）' : ''}`,
  },
  tree: {
    loadFailed: '載入失敗',
    retry: '重試',
    retryLabel: (label) => `重新載入 ${label}`,
  },
  treeSelect: {
    options: '選項',
  },
  chart: {
    noData: '沒有資料',
    resetZoom: '重設縮放',
    zoomKeys: '+ − 縮放、0 重設',
    zoomedTo: (a, b) => `顯示 ${a} 到 ${b}`,
    zoomedOut: '已顯示全部',
    legend: '圖例',
    legendToggle: '圖例（點選可隱藏或顯示系列）',
    statusLegend: '狀態圖例',
    others: '其他',
    target: '目標',
    mean: '平均',
    total: '總計',
    show: (l) => `顯示 ${l}`,
    hide: (l) => `隱藏 ${l}`,
    titled: (name, text) => `${name}：${text}`,
    empty: (name) => `${name}：沒有資料`,
    records: (n) => `${n} 筆`,
    items: (n) => `${n} 項`,
    othersCount: (label, n) => `${label}（${n} 項）`,
    membersTotal: (n) => `合計 ${n} 項`,
    listSeparator: '、',
    clauseSeparator: '，',
    range: (a, b) => `${a} 到 ${b}`,
    outOfSpec: '超出規格',
    days: (n) => `${n} 天`,
    hours: (n) => `${n} 小時`,
    minutes: (n) => `${n} 分`,
    hoursDecimal: (n) => `${n} 小時`,
    timeFormat: { monthOfYear: '%Y 年 %-m 月', month: '%-m 月', year: '%Y 年' },
    layerTypes: { bar: '長條', 'stacked-bar': '堆疊長條', line: '折線', area: '面積', scatter: '散點', 'trigger-line': '參考線' },
    faceted: '分面圖',
    gridFaceted: '網格分面圖',
    facet: (n) => `分面 ${n}`,
    showAllSeries: '顯示全部',
    hiddenSeriesCount: (n) => `已隱藏 ${n} 個圖層`,
    seriesShown: (l) => `已顯示 ${l}`,
    seriesHidden: (l) => `已隱藏 ${l}`,
    facetStat: (name, stat) => `${name}${stat}`,
    facetStats: { sum: '合計', mean: '平均', max: '最大', min: '最小', last: '最後' },
    facetSort: '排列',
    facetSortNone: '依名稱',
    facetSortDesc: '由大到小',
    facetSortAsc: '由小到大',
    facetExpand: (name) => `放大 ${name}`,
    facetBack: '看全部',
    facetPrev: '上一格',
    facetNext: '下一格',
    facetAll: '已回到全部',
    facetKeys: 'Shift 加方向鍵換到別格',
    boxKeys: 'Shift 加方向鍵往那個方向框選',
    updatedAgo: (ago) => `${ago}更新`,
    staleData: (ago) => `資料可能過時，${ago}更新`,
  },
  dualAxis: {
    title: '雙軸圖',
    keyHint: '← → 逐點查看，↑ ↓ 切換同一位置的系列，PageUp、PageDown 跳遠一點，Enter 選取，Esc 取消',
    summary: (title, series, a, b) => `${title}${series && `：${series}`}，從 ${a} 到 ${b}`,
    reading: (l, v) => `${l} ${v}`,
    position: (reading, x, i, n) => (n > 1 ? `${reading}（${x}，第 ${i} 項，共 ${n} 項）` : `${reading}（${x}）`),
    more: (n) => `還有 ${n} 項`,
  },
  facetedChart: {
    keyHint: '← → 逐點查看，Enter 釘選，n、p 切換事件，Esc 取消',
    keyHintPlain: '← → 逐點查看，Esc 取消',
    pinned: (x) => `已釘選 ${x}，移到別處會顯示差異`,
    unpin: (x) => `取消釘選 ${x}`,
    unpinned: '已取消釘選',
    eventCompare: (e) => `${e}，比較前後`,
    eventCleared: '已取消選取事件',
    beforeAfter: (a, b) => `前 ${a} → 後 ${b}`,
    expanded: (f) => `已放大 ${f}`,
  },
  boxPlot: {
    title: '箱型圖',
    summary: (n, w, iqr, points) => `${n} 組，四分位距最大的是 ${w}（${iqr}）。可用左右鍵逐組查看${points ? '，上下鍵看這一組的點' : ''}`,
    n: '筆數',
    max: '最大',
    median: '中位數',
    min: '最小',
    sd: '標準差',
    iqr: '四分位距',
    outliers: '離群值',
    outlierCount: (n) => `${n} 個`,
    outlierMark: '・離群值',
    group: (n, m, q1, q3, o) => `${n} 筆，中位數 ${m}，Q1 ${q1}，Q3 ${q3}${o ? `，離群值 ${o} 個` : ''}`,
    clear: '清除',
    cleared: '已清除選取',
    selectHint: '點一組選取，再點一組比較',
    selectedOne: (label, m, iqr) => `${label}：中位數 ${m}，四分位距 ${iqr}。再點一組比較`,
    compare: (b, a, m, mean, r, o) =>
      `${b} 對 ${a}：中位數 ${m}，平均 ${mean}，四分位距 ${r === null ? '—' : `${r} 倍`}，箱子${o ? '重疊' : '不重疊'}`,
    probe: (v) => `≥ ${v}`,
    probeLive: (v, label, s) => `門檻 ${v}：比例最高的是 ${label}（${s}）`,
    probeKeyHint: '，Shift 加上下鍵移動門檻線',
  },
  capability: {
    title: '製程能力直方圖',
    good: '達標',
    warning: '尚可',
    critical: '不足',
    n: '樣本數',
    sigmaOverall: '標準差（整體）',
    sigmaWithin: '標準差（組內）',
    ppmObserved: '規格外 PPM（實際）',
    ppmExpected: '規格外 PPM（預估）',
    summary: (n, mean, cpk, status, ppk) => `${n} 筆，平均 ${mean}，Cpk ${cpk}${status ? `（${status}）` : ''}，Ppk ${ppk}。可用方向鍵逐組查看`,
    bin: (a, b, n, out) => `${a} 到 ${b}：${n} 筆${out ? '，超出規格' : ''}`,
    rangeTitle: '選取範圍',
    rangeSpan: (lo, hi) => `${lo} ～ ${hi}`,
    rangeCount: (n, pct) => `${n} 筆（${pct}%）`,
    rangeMean: (mean) => `平均 ${mean}`,
    rangeOut: (n) => `規格外 ${n} 筆`,
    rangeHint: '點長條看那一段的筆數與平均',
    rangeKeyHint: '，Shift 加左右鍵選一段',
    clearRange: '清除',
    rangeCleared: '已清除選取範圍',
    dragSpec: (label) => `${label}：拖曳或用左右方向鍵調整，按住 Shift 一次移 10 格`,
    specSet: (label, value, cpk) => `${label} 設為 ${value}，Cpk ${cpk}`,
  },
  controlChart: {
    title: (type) => `管制圖（${type}）`,
    types: {
      imr: ['個別值（I）', '移動全距（MR）'],
      'xbar-r': ['平均（X̄）', '全距（R）'],
      'xbar-s': ['平均（X̄）', '標準差（S）'],
      p: ['不良率（p）', ''],
      u: ['單位缺點數（u）', ''],
    },
    rule: (n, text) => `規則 ${n}：${text}`,
    rules: {
      1: '1 點超出管制界限（±3σ）',
      2: '連續 9 點在中心線同一側',
      3: '連續 6 點持續上升或下降',
      4: '連續 14 點上下交錯',
      5: '連續 3 點中有 2 點在同一側的 2σ 之外',
      6: '連續 5 點中有 4 點在同一側的 1σ 之外',
      7: '連續 15 點都在 1σ 之內（變異太小、可能分層）',
      8: '連續 8 點都在 1σ 之外（兩側都有，可能混合）',
    },
    summary: (n, cl, ucl, lcl, out) => `${n} 點，CL ${cl}、UCL ${ucl}、LCL ${lcl}；${out ? `${out} 點異常` : '沒有異常點'}。可用方向鍵逐點查看`,
    sampleSize: (n) => `樣本數：${n}`,
    subgroupSize: (n) => `子組大小：${n}`,
    violations: (rules) => `，異常（規則 ${rules.join('、')}）`,
    prevViolation: '上一個異常點',
    nextViolation: '下一個異常點',
    noViolation: '沒有異常點',
    violationCount: (n) => `異常 ${n} 點`,
    showing: (a, b, n) => `顯示第 ${a}～${b} 點（共 ${n} 點）`,
    resetZoom: '還原',
    zoomHint: '左右拖曳可放大一段',
    zoomReset: '已還原顯示全部',
    clear: '清除',
    cleared: '已清除選取',
    selected: (label, v, rules) => `已選 ${label}：${v}${rules.length ? `，異常（規則 ${rules.join('、')}）` : ''}`,
  },
  pareto: {
    loading: '載入 Pareto 數據...',
    empty: '暫無數據',
    statistics: '統計資訊',
    totalCount: '總數量',
    types: '類型數',
    max: '最大項',
    count: '數量',
    cumulative: '累積百分比',
    cumulativeAxis: '累積百分比 (%)',
    threshold: '閾值',
    thresholdSetting: '閾值設定',
    top3: 'Top3佔比',
    colon: '：',
    keyHint: '。可用左右鍵逐項查看，Enter 選取，Esc 取消',
    share: (pct) => `（佔 ${pct}）`,
    barText: (name, count, pct, cumulative) => `${name}：${count}，佔 ${pct}，累積 ${cumulative}`,
    summary: (n, first, top3) => `柏拉圖：共 ${n} 項，最多為 ${first}，前 3 項佔 ${top3}`,
    selectionSummary: (n, total, pct) => `已選 ${n} 項：合計 ${total}，占 ${pct}`,
    clearSelection: '清除',
    selectedItem: (name) => `已選取 ${name}`,
    deselectedItem: (name) => `取消選取 ${name}`,
    selectionCleared: '已清除選取',
    more: (n) => `還有 ${n} 項`,
  },
  horizontalBar: {
    title: '水平長條圖',
    summary: (n, first, v) => `共 ${n} 項，第一名 ${first} ${v}`,
    rank: (n) => `第 ${n} 名`,
    share: (p) => `佔總數 ${p}`,
    separator: '，',
    selectedMark: '已選取',
    unselectedMark: '已取消選取',
    keyHint: '。可用上下鍵逐列查看，Enter 等同點擊',
    rowText: (label, value) => `${label}：${value}`,
    collapse: (n) => `只看前 ${n} 名`,
    expandedText: (n) => `已展開「其他」的 ${n} 項`,
    collapsedText: (n) => `已收合，只看前 ${n} 名`,
  },
  pie: {
    title: '圓餅圖',
    back: '返回',
    separator: '，',
    selectedMark: '已選取',
    unselectedMark: '已取消選取',
    keyHint: '。可用方向鍵切換扇形，Enter 等同點擊',
    sliceText: (label, value, pct) => `${label}：${value}（${pct}）`,
    selectedCount: (n) => `已選 ${n} 項`,
    drillText: (label, n) => `已展開「${label}」的 ${n} 項`,
    backText: (label) => `已回到${label}`,
  },
  sparkline: {
    title: '趨勢',
    summary: (n, a, b, max, min) => `${n} 筆，從 ${a} 到 ${b}，最高 ${max}，最低 ${min}`,
    vsPrev: (d) => `較前一點 ${d}`,
    vsSelected: (label, d) => `與 ${label} 相比 ${d}`,
    selectedPoint: (label, v) => `已選取 ${label}：${v}`,
    cleared: '已清除選取',
    keyHint: '←→ 逐點、Home / End 跳到頭尾、Enter 選取比較、Esc 清除',
  },
  gauge: {
    title: '儀表',
    gap: (d: string) => `（差 ${d}）`,
    vsPrevious: (d: string) => `較前次 ${d}`,
    targetHandle: '調整目標',
  },
  gantt: {
    title: '甘特圖',
    empty: '沒有任務',
    today: '今天',
    help: '拖曳或用方向鍵移動任務；Shift + 方向鍵調整結束時間，Alt + 方向鍵調整開始時間',
    helpRows: '；上下鍵換到別的列',
    helpEnd: '。',
    statuses: { planned: '計畫', running: '進行中', done: '完成', delayed: '延遲' },
    summary: (r, n) => `${r} 列、${n} 筆任務`,
    span: (a, b) => `${a} 至 ${b}`,
    row: '列',
    status: '狀態',
    time: '時間',
    start: '開始',
    end: '結束',
    duration: '工期',
    progress: '進度',
    critical: (n, end) => `關鍵路徑 ${n} 項，${end} 完成`,
    criticalOnly: '只強調關鍵路徑',
    slack: (d) => `可延後 ${d}，不影響後續任務`,
    noSlack: '延後就會影響後續任務',
    overdue: (n) => `逾期 ${n} 項`,
    overdueBy: (d) => `逾期 ${d}`,
    conflicts: (n) => `同列重疊 ${n} 處`,
    conflictWith: (name, d) => `與 ${name} 重疊 ${d}`,
    prevOverdue: '上一個逾期任務',
    nextOverdue: '下一個逾期任務',
    prevConflict: '上一處重疊',
    nextConflict: '下一處重疊',
    checks: '排程檢查',
  },
  stateTimeline: {
    title: '機台狀態時間軸',
    states: { run: '運轉', idle: '待機', maintenance: '保養', down: '故障' },
    unknown: '（未知）',
    utilization: '稼動率',
    downtime: '停機',
    good: '達標',
    warning: '尚可',
    critical: '偏低',
    downCount: (d, n) => `${d}（${n} 次）`,
    summary: (n, worst) => `${n} 台機台${worst}。可用上下鍵切換機台、左右鍵逐段查看`,
    worst: (row, pct) => `，稼動率最低的是 ${row}（${pct}）`,
    ongoing: '（仍在進行中）',
    segment: (row, state, range, d) => `${row}，${state}，${range}，共 ${d}`,
    statePanelTitle: (state) => `${state}：各機台累計時間`,
    shareOf: (d, pct) => `${d}（${pct}）`,
    rowDetailTitle: (row) => `${row} 狀態分布`,
    mttrMtbf: (mttr, mtbf) => `MTTR ${mttr}、MTBF ${mtbf}`,
    close: '關閉',
    showAll: '顯示全部',
    highlighted: (state) => `只看 ${state}`,
    highlightCleared: '顯示全部狀態',
    rowSelected: (row) => `已選取 ${row}`,
    rowCleared: '已取消選取機台',
    noneOfState: (state) => `沒有機台出現 ${state}`,
    selectHint: '點圖例只看某個狀態；點時間軸上的段落或按 Enter 選取機台，Esc 依序取消',
  },
  statusScatter: {
    title: '狀態散佈圖',
    selected: (n) => `已框選 ${n.toLocaleString()} 點`,
    summary: '框選統計',
    clearSelection: '清除框選',
    cleared: '已清除框選',
    keyHint: '方向鍵移動十字線，看旁邊的點；Enter 選取那一點、Esc 依序收起',
    nothing: '這裡沒有點',
  },
  waterfall: {
    title: '瀑布圖',
    increase: '增加',
    decrease: '減少',
    startTotal: '起點／合計',
    subtotal: '小計',
    summary: (a, b, big) => `從 ${a} 到 ${b}${big}。可用左右鍵逐項查看`,
    biggest: (l, v) => `，變化最大的是 ${l}（${v}）`,
    shareOfStart: (p) => `佔起點 ${p}`,
    change: (a, b) => `，${a} 到 ${b}`,
    clear: '清除',
    cleared: '已清除選取',
    rangeHint: '；Enter 選取，Shift＋左右鍵擴大選取範圍',
    rangeLabel: (a, b) => (a === b ? a : `${a}～${b}`),
    rangeSummary: (r, n, sum, share) => `已選 ${r}：${n} 項增減，合計 ${sum}${share}`,
    shareParen: (p) => `（佔起點 ${p}）`,
  },
  viewer: {
    layers: (n) => `圖層 (${n})`,
    layer: (n) => `圖層 ${n}`,
    shapes: (n) => `${n} 個圖形`,
    zoom: (p) => `縮放: ${p}%`,
    mm: '公厘',
    inch: '英寸',
    zoomIn: '放大',
    zoomOut: '縮小',
    resetView: '重置視角',
    canvas: (size) => `電路板圖${size ? `（${size}）` : ''}：＋ － 縮放、0 看整張，放大後用方向鍵移動`,
    toggleMoves: '切換 D02 移動軌跡顯示',
    retry: '重試',
    loading: '載入中...',
    loadingLayers: (n) => `載入 ${n} 個圖層...`,
    rendering: '渲染圖形...',
    missingSource: '缺少 src 或 gerberText',
    noCoordinates: '無有效 Gerber 座標資料',
    noInput: '請提供 src、gerberText 或 layers 屬性',
    allFailed: '所有圖層均載入失敗',
    notMounted: '容器尚未掛載',
    zeroSize: '容器尺寸為 0，請確認父元素有設定高度',
    gerberBehaviors: { region: 'Region (G36/G37)', draw: '線條 (D01)', flash: '焊盤 (D03)', drill: '鑽孔', slot: '槽孔 (G85)', move: '移動軌跡 (D02)' },
    pcbTypes: { outline: '板框 (Outline)', trace: '走線 (Trace)', pad: '焊盤 (Pad)', via: '過孔 (Via)', region: '銅箔區域 (Region)', silk: '絲印 (Silk)', component: '元件外框 (Component)' },
  },
  excelExporter: {
    button: '匯出 Excel',
    noData: '沒有資料可匯出',
    exportFile: '匯出 Excel 檔案',
    exporting: '匯出中...',
    settings: 'Excel 匯出設定',
    filename: '檔案名稱',
    filenamePlaceholder: '輸入檔案名稱...',
    sheetName: '工作表名稱',
    sheetNamePlaceholder: '輸入工作表名稱...',
    columns: '匯出欄位',
    deselectAll: '取消全選',
    selected: (n, t) => `已選 ${n} / ${t}`,
    confirm: '確認匯出',
  },
  excelUploader: {
    button: '匯入 Excel',
    uploading: '上傳中...',
    notExcel: '檔案格式不是 Excel（僅支援 .xlsx 與 .xls）',
    noSheets: '這個 Excel 檔沒有任何工作表',
    readFailed: '讀取檔案失敗',
  },
  importWizard: {
    steps: { upload: '上傳檔案', map: '對應欄位', review: '檢查資料', done: '完成' },
    dropHint: '把檔案拖曳到這裡，或',
    choose: '選擇檔案',
    formats: (n) => `支援 CSV、Excel（.xlsx、.xls），最多 ${n.toLocaleString()} 筆`,
    template: '下載範本',
    templateFile: '匯入範本',
    reading: '讀取中…',
    errors: {
      tooLarge: (mb) => `檔案太大，上限 ${mb} MB`,
      unsupported: '不支援這種檔案，請用 CSV 或 Excel（.xlsx、.xls）',
      empty: '檔案裡沒有資料',
      tooManyRows: (n) => `資料超過 ${n.toLocaleString()} 筆，請分批匯入`,
      readFailed: '讀取檔案失敗',
    },
    map: {
      file: (name, n) => `${name}：${n.toLocaleString()} 筆資料`,
      sheet: '工作表',
      field: '欄位',
      column: '檔案中的欄位',
      skip: '（不匯入）',
      sample: (v) => `例：${v}`,
      required: '必填',
      requiredMissing: (f) => `必填欄位還沒對應：${f}`,
      ignored: (c) => `這些欄位不會匯入：${c}`,
    },
    review: {
      summary: (total, valid, invalid) => `共 ${total.toLocaleString()} 筆：${valid.toLocaleString()} 筆正確、${invalid.toLocaleString()} 筆有問題`,
      filter: '顯示',
      all: '全部',
      onlyErrors: '只看有問題的',
      line: '列',
      table: '資料預覽',
      skipInvalid: (invalid, valid) => `略過有問題的 ${invalid.toLocaleString()} 筆，只匯入正確的 ${valid.toLocaleString()} 筆`,
      downloadErrors: '下載錯誤清單',
      errorFile: '匯入錯誤',
      errorHeaders: { line: '列', field: '欄位', value: '內容', message: '問題' },
      previewLimited: (shown, total) => `只顯示前 ${shown.toLocaleString()} 筆（共 ${total.toLocaleString()} 筆）`,
      allValid: '全部資料都正確',
      noRows: '沒有符合的資料',
    },
    submit: (n) => `匯入 ${n.toLocaleString()} 筆`,
    importing: '匯入中…',
    importFailed: '匯入失敗，請稍後再試',
    done: { title: (n) => `已匯入 ${n.toLocaleString()} 筆`, skipped: (n) => `略過 ${n.toLocaleString()} 筆有問題的資料`, again: '再匯入一個檔案' },
    back: '上一步',
    next: '下一步',
    validation: {
      required: '必填',
      notNumber: '不是數字',
      notInteger: '不是整數',
      notDate: '日期格式不正確（例：2024-01-31）',
      notBoolean: '請填「是」或「否」',
      invalidOption: (o) => `只能是：${o}`,
      duplicate: (line) => `和第 ${line} 列重複`,
      invalid: '格式不正確',
      booleanTrue: '是',
      booleanFalse: '否',
      listSeparator: '、',
    },
  },
  excelEditor: {
    functions: {
      SUM: '加總',
      AVERAGE: '平均',
      MIN: '最小值',
      MAX: '最大值',
      COUNT: '數字個數',
      COUNTA: '非空白個數',
      IF: '條件判斷',
      IFS: '多重條件',
      IFERROR: '錯誤時改用',
      AND: '全部成立',
      OR: '任一成立',
      NOT: '反轉',
      SUMIF: '條件加總',
      SUMIFS: '多條件加總',
      COUNTIF: '條件計數',
      COUNTIFS: '多條件計數',
      AVERAGEIF: '條件平均',
      AVERAGEIFS: '多條件平均',
      VLOOKUP: '垂直查閱',
      HLOOKUP: '水平查閱',
      XLOOKUP: '查閱',
      INDEX: '依位置取值',
      MATCH: '找出位置',
      ROW: '第幾列；=ROW()-1 是第幾筆',
      ROUND: '四捨五入',
      ROUNDUP: '無條件進位',
      ROUNDDOWN: '無條件捨去',
      INT: '取整數',
      ABS: '絕對值',
      MOD: '餘數',
      SUMPRODUCT: '乘積加總',
      MEDIAN: '中位數',
      LARGE: '第 k 大',
      SMALL: '第 k 小',
      RANK: '排名',
      LEN: '字元數',
      LEFT: '左邊字元',
      RIGHT: '右邊字元',
      MID: '中間字元',
      TRIM: '去除多餘空白',
      UPPER: '轉大寫',
      LOWER: '轉小寫',
      CONCAT: '串接文字',
      TEXTJOIN: '以分隔符號串接',
      SUBSTITUTE: '取代文字',
      FIND: '尋找（分大小寫）',
      SEARCH: '尋找（不分大小寫）',
      TEXT: '數字轉格式文字',
      VALUE: '文字轉數字',
      ISBLANK: '是否空白',
      ISNUMBER: '是否為數字',
      ISERROR: '是否為錯誤',
      TODAY: '今天的日期',
      NOW: '現在的日期與時間',
      DATE: '年月日組成日期',
      TIME: '時分秒組成時間',
      YEAR: '取出年',
      MONTH: '取出月',
      DAY: '取出日',
      WEEKDAY: '星期幾',
      WEEKNUM: '一年中的第幾週',
      EDATE: '幾個月後的同一天',
      EOMONTH: '幾個月後的月底',
      DATEDIF: '兩個日期相差（年 / 月 / 日）',
      DAYS: '相差天數',
      NETWORKDAYS: '工作天數（排除週末與假日）',
      WORKDAY: '幾個工作天後的日期',
      DATEVALUE: '日期文字轉日期',
    },
    title: 'Excel 編輯器',
    undo: '復原 (Ctrl+Z)',
    redo: '重做 (Ctrl+Y)',
    cut: '剪下 (Ctrl+X)',
    copy: '複製 (Ctrl+C)',
    paste: '貼上 (Ctrl+V)',
    bold: '粗體 (Ctrl+B)',
    italic: '斜體 (Ctrl+I)',
    underline: '底線 (Ctrl+U)',
    alignLeft: '靠左',
    alignCenter: '置中',
    alignRight: '靠右',
    insertRow: '上方插入列',
    insertRowShort: '↑列',
    insertColumn: '左側插入欄',
    insertColumnShort: '+欄',
    deleteRow: '刪除列',
    deleteRowShort: '−列',
    deleteColumn: '刪除欄',
    deleteColumnShort: '−欄',
    merge: '合併儲存格',
    sortAsc: '由小到大排序',
    sortDesc: '由大到小排序',
    clear: '清除選取內容 (Delete)',
    freeze: '凍結到目前儲存格左上方',
    freezeShort: '凍結',
    unfreeze: '取消凍結',
    unfreezeShort: '解凍',
    applyFormat: '套用數字格式',
    numberFormat: '數字格式',
    activeCell: '目前儲存格',
    insertFunction: '插入函式',
    formulaBar: '公式列',
    formulaPlaceholder: '輸入數值或公式，如 =SUM(A1:A3)',
    chooseFunction: '選擇函式',
    addSheet: '新增工作表',
    removeSheet: '刪除工作表',
    leaveHint: '按 Esc 再按 Tab，離開表格',
    leaveReady: '再按一次 Tab，離開表格',
    cell: (ref, text) => `${ref}，${text || '空白'}`,
    find: {
      title: '尋找與取代 (Ctrl+F)',
      text: '尋找',
      prev: '上一個 (Shift+Enter)',
      next: '下一個 (Enter)',
      count: (at, total) => (at ? `${at} / ${total}` : `${total} 格`),
      where: (cell, text, at, total) => `${cell}：${text}，第 ${at} 格，共 ${total} 格`,
      none: '找不到',
      exact: '大小寫、全形半形要一樣',
      whole: '整格都是這個字',
      wholeShort: '整格',
      formulas: '也找公式',
      formulasShort: '公式',
      within: (range) => `只找 ${range}`,
      more: '取代…',
      to: '取代成',
      replace: '取代',
      replaceAll: '全部取代',
      replaced: (count, left) => `${count || !left ? `取代了 ${count} 格` : ''}${count && left ? '，' : ''}${left ? `${left} 格是公式或格式的結果，沒有換` : ''}`,
      fixed: '這一格是公式或格式的結果，不能取代',
      undo: '復原',
    },
    formats: { general: '一般格式', integer: '整數', decimal2: '小數 2 位', thousands: '千分位整數', thousandsDecimal: '千分位小數', percent: '百分比整數', percentDecimal: '百分比小數', date: '日期', dateTime: '日期時間', time: '時間', duration: '累計時數' },
    goTo: '打位址跳過去，如 B200、A1:C20 (Ctrl+G)',
    noCell: (address) => `沒有「${address}」這一格`,
    autoSum: '自動加總 (Alt+=)',
    totalled: (count, places) => `算好 ${count} 格：${places.join('、')}`,
    selected: (range, stats) => [range, ...stats].join('，'),
    summary: {
      label: '選取範圍的統計',
      names: { average: '平均值', count: '項目個數', numbers: '數字個數', min: '最小值', max: '最大值', sum: '加總', errors: '錯誤值' },
      copy: (name) => `複製${name}`,
      copied: (name, text) => `已複製${name} ${text}`,
    },
    menu: {
      cut: '剪下',
      copy: '複製',
      paste: '貼上',
      pasteValues: '只貼上值',
      insertRows: (count) => `在上方插入 ${count} 列`,
      insertRowsBelow: (count) => `在下方插入 ${count} 列`,
      insertColumns: (count) => `在左邊插入 ${count} 欄`,
      insertColumnsRight: (count) => `在右邊插入 ${count} 欄`,
      insertClip: (count, rows, cut) => `在${rows ? '上方' : '左邊'}插入${cut ? '剪下' : '複製'}的 ${count} ${rows ? '列' : '欄'}`,
      deleteRows: (from, to) => `刪除第 ${from === to ? from : `${from}～${to}`} 列`,
      deleteColumns: (from, to) => `刪除 ${from === to ? from : `${from}～${to}`} 欄`,
      clear: '清除內容',
      clearFormats: '清除格式',
      merge: '合併儲存格',
      unmerge: '取消合併',
      fitColumns: '欄寬照內容',
      fitRows: '列高照內容',
      freezeRows: (last) => `凍結到第 ${last} 列`,
      freezeColumns: (last) => `凍結到 ${last} 欄`,
      freezeCells: (rows, cols) => `凍結${[rows && `上面 ${rows} 列`, cols && `左邊 ${cols} 欄`].filter(Boolean).join('、')}`,
      unfreeze: '取消凍結',
      sortAsc: (column) => `依 ${column} 欄由小到大排序`,
      sortDesc: (column) => `依 ${column} 欄由大到小排序`,
      renameSheet: '重新命名',
      copySheet: '複製一張',
      moveLeft: '往左移',
      moveRight: '往右移',
      removeSheet: '刪除',
    },
    clip: {
      copied: (range) => `已複製 ${range}`,
      cut: (range) => `已剪下 ${range}，貼上時搬過去`,
      copyOff: '取消複製',
      cutOff: '取消剪下',
      pasted: (range) => `貼到 ${range}`,
      moved: (range) => `搬到 ${range}`,
    },
    pasteByKey: (keys) => `瀏覽器不讓網頁讀剪貼簿，請按 ${keys} 貼上`,
    sort: {
      done: (from, to, column, descending, notes) => [`第 ${from}～${to} 列依 ${column} 欄由${descending ? '大到小' : '小到大'}排好了`, ...notes].join('，'),
      same: (from, to, column, descending, notes) => [`第 ${from}～${to} 列本來就是依 ${column} 欄由${descending ? '大到小' : '小到大'}`, ...notes].join('，'),
      head: (row) => `第 ${row} 列是標題，留在原位`,
      partial: (from, to) => `只動了 ${from === to ? from : `${from}～${to}`} 欄`,
      nothing: '這裡沒有可以排序的資料',
      merged: (range) => `${range} 是合併的，取消合併才能排序`,
      subtotal: (row) => `第 ${row} 列是小計，請點其中一組裡的一格再排序`,
      apart: (row) => `第 ${row} 列開始是另一張表，請點要排的那一張裡的一格再排序`,
      withHead: (row) => `第 ${row} 列也要排`,
      asHead: (row) => `第 ${row} 列是標題`,
    },
    sheetRemoved: (name) => `已刪除「${name}」`,
    restore: '復原',
  },
  chartFrame: {
    export: '匯出',
    exporting: '匯出中…',
    png: '下載 PNG 圖片',
    svg: '下載 SVG 向量圖',
    csv: '下載 CSV 資料',
    exportFailed: '匯出失敗，請再試一次',
    error: '圖表載入失敗',
    retry: '重試',
    copyImage: '複製圖片',
    copyData: '複製資料',
    chart: '圖表',
    table: '資料表',
    tableOf: (title) => (title ? `${title}：資料表` : '資料表'),
    sortBy: (column) => `依「${column}」排序`,
    rowCap: (shown, total) => `只列出前 ${shown} 筆，共 ${total} 筆`,
    expand: '放大檢視',
    collapse: '結束放大檢視',
  },
  kpiCard: {
    good: '達標',
    warning: '接近目標',
    critical: '未達標',
    target: (v) => `目標 ${v}`,
    trend: (title, label) => `${title}趨勢${label ? `（${label}）` : ''}`,
    compareGroup: '比較基準',
    fromTo: (from, to, diff) => `${from} → ${to}（${diff}）`,
    clearTrend: '取消選取',
    pace: { good: '進度正常', warning: '略微落後', critical: '進度落後' },
    paceLow: { good: '控制內', warning: '略微偏高', critical: '偏高' },
    paceExpected: (v) => `目前應到 ${v}`,
    paceExpectedLow: (v) => `目前應在 ${v} 以內`,
    paceProjected: (v) => `照這個速度會到 ${v}`,
    period: '期',
    streakHit: (n, unit) => `連續 ${n} ${unit}達標`,
    streakMiss: (n, unit) => `連續 ${n} ${unit}未達標`,
  },
  scanInput: {
    placeholder: '掃描或輸入條碼',
    submit: '送出',
    ok: (v) => `已掃描 ${v}`,
    duplicateWarn: (v) => `${v} 已經掃過（仍已加入）`,
    duplicate: (v) => `重複：${v} 已經掃過`,
    invalid: (v) => `格式不符：${v}`,
    tooShort: (n) => `條碼至少 ${n} 碼`,
    manualNotAllowed: '請使用掃描器，不接受手動輸入',
    imeHint: '偵測到中文輸入法：掃描前請切換為英數輸入，否則條碼會被輸入法吃掉',
    history: '掃描紀錄',
    historyCount: (n) => `掃描紀錄（${n}）`,
    clearHistory: '清除紀錄',
    scanner: '掃描',
    manual: '手動',
    status: { ok: '已接受', duplicate: '重複（已接受）', rejected: '已拒絕' },
  },
  keyValue: {
    key: '名稱',
    value: '值',
    row: (n) => `第 ${n} 列`,
    add: '新增一列',
    remove: (label) => `刪除 ${label}`,
    empty: '尚未設定任何項目',
    duplicate: '名稱重複',
    added: (n) => `已新增第 ${n} 列`,
    removed: (label) => `已刪除 ${label}`,
    pasted: (n) => `已貼上 ${n} 列`,
    max: (n) => `最多 ${n} 列`,
    pasteHint: '可直接貼上多行 key=value，或從 Excel 複製兩欄',
  },
  formList: {
    add: '新增一列',
    empty: '尚無資料，按「新增一列」加入',
    item: (label, n) => `${label ? `${label} ` : ''}第 ${n} 筆`,
    remove: (n) => `刪除第 ${n} 筆`,
    moveUp: (n) => `第 ${n} 筆上移`,
    moveDown: (n) => `第 ${n} 筆下移`,
    added: (n) => `已新增第 ${n} 筆`,
    removed: (n) => `已刪除第 ${n} 筆`,
    moved: (a, b) => `第 ${a} 筆已移到第 ${b} 筆`,
    max: (n) => `最多 ${n} 筆`,
  },
  schemaForm: {
    submit: '送出',
    reset: '重設',
    requiredSelect: (label) => `請選擇${label}`,
  },
  waferMap: {
    yieldLabel: '良率',
    yieldCount: (pass, total) => `（${pass.toLocaleString()} / ${total.toLocaleString()} 顆）`,
    ringYield: '分區良率',
    ring: (i, n) => (i === 1 ? '中心' : i === n ? '外圈' : `第 ${i} 圈`),
    coord: (x, y) => `座標 (${x}, ${y})`,
    bin: 'Bin',
    value: '數值',
    pass: '良品',
    empty: '沒有晶粒資料',
    legend: 'Bin 圖例（點一下淡化 / 恢復）',
    ariaLabel: (total, yieldText) => `晶圓圖，${total.toLocaleString()} 顆晶粒${yieldText ? `，良率 ${yieldText}` : ''}。方向鍵逐顆移動，Enter 選取`,
    regionHint: '拖曳框選一塊區域看良率（或聚焦後按 Shift + 方向鍵）',
    regionLabel: (x0, x1, y0, y1) => `選取區域 X ${x0}–${x1}、Y ${y0}–${y1}`,
    regionYield: (n, y, all, d) => `${n.toLocaleString()} 顆，良率 ${y}（全片 ${all}，${d > 0 ? '高' : d < 0 ? '低' : '差'} ${Math.abs(d).toFixed(1)} 個百分點）`,
    regionValue: (n, mean, min, max) => `${n.toLocaleString()} 顆，平均 ${mean}、最小 ${min}、最大 ${max}`,
    regionEmpty: '這塊區域沒有晶粒',
    clearRegion: '清除區域',
    regionCleared: '已清除選取區域',
  },
  doe: {
    title: '實驗設計效果圖',
    empty: '沒有可分析的資料',
    viewLabel: '圖表類型',
    views: { pareto: '標準化效果', main: '主效果', interaction: '交互作用' },
    factorLegend: (name, low, high) => `= ${name}（${low} → ${high}）`,
    methodReplicates: (n, df, tCrit) => `${n} 次實驗，有重複：用組內變異判斷顯著（自由度 ${df}，t 臨界值 ${tCrit}）。`,
    methodLenth: (pse, df, tCrit) => `沒有重複：用 Lenth 法判斷顯著（PSE ${pse}，自由度 ${df}，t 臨界值 ${tCrit}）。`,
    methodNone: '無法估計誤差（實驗次數太少或效果都是 0），不判斷顯著性。',
    significant: (list) => `顯著：${list}`,
    noneSignificant: '沒有顯著的效果',
    listSep: '、',
    invalidFactors: (names) => `這些因子不是剛好兩個水準，無法分析：${names}`,
    axisT: '標準化效果（t 值）',
    axisEffect: '效果（絕對值）',
    interactionHint: '兩條線越不平行，交互作用越大；* 為顯著。',
    term: '項目',
    effect: '效果',
    coef: '係數',
    significantCol: '顯著',
    yes: '是',
    no: '否',
    selectedTerm: (name) => `已選 ${name}`,
    clear: '清除',
    cleared: '已清除選取',
    keyHint: '。方向鍵逐項查看，Enter 選取，Esc 清除',
    effectLine: (effect, coef) => `效果 ${effect}，係數 ${coef}`,
    tLine: (t, significant) => `標準化效果 ${t}，顯著：${significant}`,
    levelMean: (level, mean) => `${level}：平均 ${mean}`,
    cellMean: (a, b, mean) => `${a} ${b}：平均 ${mean}`,
    termItem: (name, effect, significant) => `${name}：效果 ${effect}，顯著：${significant}`,
    mainItem: (name, low, high) => `${name} 低水準平均 ${low}，高水準平均 ${high}`,
  },
  bullet: {
    title: '子彈圖',
    target: (value) => `目標 ${value}`,
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '可用上下鍵逐列查看',
    ofTarget: (pct) => `達成 ${pct}`,
    previous: (value, delta) => `前期 ${value}（${delta}）`,
  },
  network: {
    title: '關係圖',
    empty: '沒有資料',
    legend: '群組（點一下隱藏 / 顯示）',
    zoomIn: '放大',
    zoomOut: '縮小',
    fit: '全覽',
    source: '起點',
    target: '終點',
    weight: '權重',
    group: (g) => `群組：${g}`,
    degree: (n) => `連線 ${n} 條`,
    value: (v) => `數值 ${v}`,
    neighbors: (list) => (list ? `相鄰：${list}` : '沒有相鄰節點'),
    pinned: '已釘住（按 Delete 或雙擊放開）',
    separator: '，',
    listSeparator: '、',
    ariaLabel: (title, nodes, links) => `${title}：${nodes} 個節點、${links} 條連線`,
    pathText: (path, hops) => `最短路徑（${hops} 步）：${path}`,
    noPath: '兩者之間沒有路徑',
    findPath: '找最短路徑',
    pathStart: '點一個節點當起點',
    pathEnd: (from) => `起點是 ${from}，再點終點`,
    search: '搜尋節點',
    searchPlaceholder: '搜尋名稱…',
    matchCount: (n) => `找到 ${n} 個節點`,
    noMatch: (q) => `沒有名稱包含「${q}」的節點`,
    clearSearch: '清除搜尋',
    matchLabel: (label, detail) => `${label}，${detail}，選取並移到畫面中央`,
    moreMatches: (n) => `還有 ${n} 個`,
  },
  cfd: {
    title: '累積流量圖',
    empty: '沒有流量資料',
    unit: '件',
    avgWip: '平均 WIP',
    throughput: '產出率',
    leadTime: '交期（利特爾法則）',
    observedLeadTime: '這天到達的要多久完成',
    bottleneck: '瓶頸',
    noBottleneck: '沒有堆積',
    bottleneckDetail: (stage, from, to) => `${stage}（${from} → ${to}）`,
    legendBottleneck: '瓶頸',
    wip: 'WIP',
    wipLabel: (v) => `WIP ${v}`,
    leadLabel: (v) => `交期 ≈ ${v} 天`,
    notReached: '尚未全部完成',
    items: (v, unit) => `${v} ${unit}`,
    perDay: (v, unit) => `${v} ${unit}/天`,
    days: (v) => `${v} 天`,
    stagePart: (stage, n) => `${stage} ${n}`,
    pointLabel: (date, stages, wip, lead) => `${date}：${stages}。WIP ${wip}，這天到達的完成需要 ${lead}`,
    note: (observed, arrival) => `圖上量到的平均交期 ${observed}；到達率 ${arrival}。到達率長期高於產出率時，WIP 與交期會一直變大。`,
    listSep: '、',
    keyHint: '←→ 逐日、Shift + ←→ 選取期間、Enter 選定這一天、Esc 依序清除',
    rangeTitle: (from, to, days) => `${from} – ${to}（${days} 天）`,
    arrived: '新進',
    completed: '完成',
    wipChange: 'WIP 變化',
    clear: '清除',
    cleared: '已清除',
    selectedDay: (date) => `已選定 ${date}`,
  },
  dumbbell: {
    title: '啞鈴圖',
    empty: '沒有資料',
    before: '前',
    after: '後',
    better: '改善',
    worse: '變差',
    same: '持平',
    change: '變化',
    item: '項目',
    noValue: '無資料',
    separator: '，',
    pair: (name, value) => `${name}：${value}`,
    summary: (better, worse, same) => `改善 ${better}、變差 ${worse}、持平 ${same}`,
    ariaLabel: (title, rows, summary) => `${title}：${rows} 個項目${summary ? `，${summary}` : ''}`,
    selectedCount: (n) => `已選 ${n} 項`,
    sum: (name, value) => `${name}合計 ${value}`,
    meanChange: '平均變化',
    clear: '清除',
    cleared: '已清除選取',
    filterOn: (status) => `只看「${status}」`,
    filterOff: '顯示全部',
    filterHint: '點一下只看這一類',
    selectedText: (label, on) => (on ? `已選 ${label}` : `取消選取 ${label}`),
  },
  ridgeline: {
    title: '山脊圖',
    empty: '沒有資料',
    group: '組別',
    noData: '沒有資料',
    separator: '，',
    n: (n) => `n = ${n}`,
    mean: (mean, sd) => `平均 ${mean}（標準差 ${sd}）`,
    median: (v) => `中位數 ${v}`,
    quartiles: (q1, q3) => `Q1–Q3：${q1} – ${q3}`,
    range: (min, max) => `範圍：${min} – ${max}`,
    outOfSpec: (total, below, above) => `規格外 ${total}${[below && `低於 LSL ${below}`, above && `高於 USL ${above}`].filter(Boolean).map((x) => `、${x}`).join('')}`,
    lsl: 'LSL',
    usl: 'USL',
    target: '目標',
    ariaLabel: (title, groups) => `${title}：${groups} 組分佈`,
    colN: '筆數',
    colMean: '平均',
    colSd: '標準差',
    colMedian: '中位數',
    colQ1: 'Q1',
    colQ3: 'Q3',
    colMin: '最小',
    colMax: '最大',
    colOut: '規格外',
    cursorLabel: (v) => `${v} 以下的比例`,
    compareTitle: (b, a) => `${b} 相對 ${a}`,
    meanDiff: '平均差',
    medianDiff: '中位數差',
    sdRatio: '標準差比',
    outDiff: '規格外差',
    clear: '清除',
    cleared: '已清除選取',
    selectedText: (names) => `已選：${names}`,
    pickAnother: (name) => `已選 ${name}，再選一組就能比較`,
  },
  capSummary: {
    title: '製程能力總覽',
    empty: '沒有量測特性',
    indexLabel: '指標',
    sortLabel: '排序',
    sorts: { worst: '能力最差在前', name: '依名稱', group: '依分組' },
    levels: { capable: '充足', acceptable: '可接受', marginal: '勉強', incapable: '不足', na: '無法計算' },
    count: (n) => `${n} 項`,
    ci: (pct) => `${pct} 信賴區間`,
    rowLabel: (label, index, value, lo, hi, level) => `${label}：${value}（${index}，${lo} ~ ${hi}），${level}`,
    rowNa: (label, level) => `${label}：${level}`,
    hint: '點選或按 Enter 查看分布；方向鍵上下移動',
    ppmExpected: (v) => `預估 ${v} PPM`,
    spec: (lsl, usl) => `規格 ${lsl} ~ ${usl}`,
    detail: (label) => `${label} 的分布`,
    close: '關閉',
    both: '空心為另一個指標',
    search: '搜尋特性',
    searchPlaceholder: '搜尋特性或分組',
    filterLabel: '依等級篩選',
    shown: (n, total) => `顯示 ${n} / ${total} 項`,
    noMatch: '沒有符合條件的特性',
    clearFilter: '清除篩選',
    gapMet: (index, target) => `${index} 已達 ${target}`,
    gapCenter: (shift, index, value) => `平均移動 ${shift} 到規格中心，${index} 就有 ${value}`,
    gapSigma: (from, to, pct, target) => `標準差要從 ${from} 降到 ${to}（−${pct}）才到 ${target}`,
    gapBoth: (shift, value, to, pct, target) => `平均移動 ${shift} 到規格中心只到 ${value}，標準差還要降到 ${to}（−${pct}）才到 ${target}`,
    gapOutside: '平均已經在規格外，要先移回規格內',
  },
  horizon: {
    title: '地平線圖',
    empty: '沒有資料',
    above: '高於基準',
    below: '低於基準',
    perBand: (size) => `每層 ${size}`,
    perRow: '每列各自比例',
    deviation: (dev, baseline) => `偏離 ${dev}（基準 ${baseline}）`,
    noData: '沒有資料',
    ariaLabel: (title, rows) => `${title}：${rows} 條序列`,
    colName: '名稱',
    colBaseline: '基準',
    colMin: '最小',
    colMax: '最大',
    colMean: '平均',
    colLast: '最新',
    separator: '，',
    hint: '左右方向鍵移動時間、上下方向鍵換列、Home / End 到頭尾；Shift + 左右框選期間，Enter 釘選這一列；Esc 依序離開、清除期間、取消釘選。',
    rangeTitle: (from, to) => `${from} – ${to}`,
    highest: (name, dev) => `偏高最多：${name}（平均偏離 ${dev}）`,
    lowest: (name, dev) => `偏低最多：${name}（平均偏離 ${dev}）`,
    rangeMean: (v) => `均 ${v}`,
    clear: '清除',
    clearedRange: '已清除期間',
    cleared: '已取消釘選',
    selectedText: (name, on) => (on ? `已釘選 ${name}` : `取消釘選 ${name}`),
  },
  reliabilityGrowth: {
    segmentTable: '各區段的結果',
    title: '可靠度成長',
    empty: '沒有故障資料',
    unit: '小時',
    hours: (v, unit) => `${v} ${unit}`,
    failures: '故障數',
    testTime: '累積時間',
    beta: '目前 β',
    betaValue: (beta, trend) => `${beta}（${trend}）`,
    instMtbf: '瞬時 MTBF',
    cumMtbf: '累積 MTBF',
    improving: '成長中',
    worsening: '惡化中',
    flat: '持平',
    tooFew: '故障太少，無法估計',
    targetMet: (target) => `已達到目標 MTBF ${target}`,
    targetNever: (target) => `照目前趨勢（β 接近或大於 1）達不到目標 MTBF ${target}`,
    targetAt: (target, at, more) => `照目前趨勢，累積到 ${at} 可達目標 MTBF ${target}（還要 ${more}）`,
    targetUnknown: '最後一段故障太少，無法推估何時達到目標',
    targetLabel: (target) => `MTBF ${target}`,
    xAxis: (unit) => `累積運轉時間（${unit}，對數）`,
    yAxis: '累積故障數',
    changeLabel: (n) => `改善 ${n}`,
    colSegment: '區段',
    colMtbf: '區段末瞬時 MTBF',
    colTrend: '趨勢',
    colAction: '操作',
    segmentRange: (from, to) => `${from} – ${to}`,
    remove: '移除',
    removeChange: (n) => `移除改善點 ${n}`,
    changeAt: (unit) => `改善點（${unit}）`,
    addChange: '加入改善點',
    hint: '也可以直接點圖面加入',
    added: (at) => `已在 ${at} 加入改善點`,
    removed: (at) => `已移除 ${at} 的改善點`,
    clear: '清除',
    cleared: '已清除',
    keyHint: '。左右鍵逐次故障查看、Enter 選取、C 在這次故障設或取消改善點、Esc 關閉',
    keyHintReadonly: '。左右鍵逐次故障查看、Enter 選取、Esc 關閉',
    failureN: (n) => `第 ${n} 次故障`,
    atTime: (time) => `累積運轉 ${time}`,
    cumMtbfAt: (v) => `累計 MTBF ${v}`,
    instMtbfAt: (v) => `擬合的瞬時 MTBF ${v}`,
    inSegment: (n) => `第 ${n} 段`,
    selected: (n, time) => `已選第 ${n} 次故障（${time}）`,
    segmentFocus: (n) => `強調第 ${n} 段`,
    pointText: (n, time, cum) => `第 ${n} 次故障：${time}，累計 MTBF ${cum}`,
    chartLabel: (title, n, time, beta, changes) => `${title}：${n} 次故障，累積 ${time}，目前 β ${beta}，${changes} 個改善點`,
  },
  upset: {
    title: '集合交集圖',
    empty: '沒有資料',
    modeExclusive: '每一欄：剛好是這幾項（不含其他）',
    modeInclusive: '每一欄：至少有這幾項',
    hidden: (n) => `另有 ${n} 個組合未顯示`,
    count: '數量',
    setSize: '這一項的總數',
    joiner: ' + ',
    none: '（都沒有）',
    onlyThese: '只有這幾項',
    atLeastThese: '至少有這幾項',
    comboAria: (name, exclusive, count, pct) => `${name}（${exclusive ? '只有這幾項' : '至少有這幾項'}）：${count}，佔 ${pct}`,
    ariaLabel: (title, sets, combos) => `${title}：${sets} 個集合、${combos} 種組合`,
    colCombo: '組合',
    colDegree: '項數',
    filter: '集合篩選',
    filterInclude: '必須包含',
    filterExclude: '排除',
    filterAny: '不限',
    filterChipAria: (name, state) => `${name}：${state}（按一下切換）`,
    clearFilter: '清除篩選',
    filterSummary: (combos, items, pct) => `符合篩選：${combos} 種組合、${items}（佔 ${pct}）`,
    filterHint: '點集合切換：必須包含 → 排除 → 不限',
  },
  bump: {
    title: '排名變化圖',
    empty: '沒有資料',
    rank: (n) => `第 ${n} 名`,
    up: (n) => `進步 ${n} 名`,
    down: (n) => `退步 ${n} 名`,
    same: '名次不變',
    noData: '無資料',
    best: (n) => `最佳第 ${n} 名`,
    fromTo: (fromPeriod, fromRank, toPeriod, toRank) => `${fromPeriod} 第 ${fromRank} 名 → ${toPeriod} 第 ${toRank} 名`,
    ariaLabel: (title, series, periods) => `${title}：${series} 個項目、${periods} 期`,
    colName: '名稱',
    colChange: '變化',
    separator: '，',
    compare: '比較',
    compareFrom: '比較的起始期',
    compareTo: '比較的結束期',
    compareNone: '—',
    clearCompare: '清除比較',
    gainers: '進步最多',
    decliners: '退步最多',
    noMovers: '這段期間名次沒有變化',
    moverRanks: (from, to) => `（${from} → ${to}）`,
    moverLabel: (name, from, to, change) => `${name}，第 ${from} 名到第 ${to} 名，${change}，點一下高亮`,
    compareSummary: (from, to, up, down) => `${from} → ${to}：${up} 個進步、${down} 個退步`,
  },
  oee: {
    title: 'OEE 損失瀑布',
    empty: '沒有資料',
    metrics: { oee: 'OEE', availability: '稼動率', performance: '性能稼動率', quality: '良率' },
    target: (pct) => `目標 ${pct}`,
    belowTarget: '（未達）',
    losses: { breakdown: '設備故障', setup: '換線調整', minorStops: '小停機', reducedSpeed: '速度降低', startupRejects: '啟動不良', productionRejects: '製程不良' },
    totals: { planned: '計畫時間', runTime: '稼動時間', netRunTime: '淨稼動時間', valuable: '有效時間' },
    groups: { availability: '稼動損失', performance: '性能損失', quality: '品質損失' },
    biggestLoss: (name, value, unit, pct) => `最大損失：${name} ${value} ${unit}（計畫時間的 ${pct}）`,
    minutes: '分',
    ofPlanned: (pct) => `計畫時間的 ${pct}`,
    waterfallLabel: (name, oee) => `${name} 的 OEE 損失瀑布，OEE ${oee}`,
    item: '項目',
    share: '占計畫時間',
    compareTitle: '設備比較',
    compareHint: '（點選查看）',
    compareRow: (name, oee, a, p, q) => `${name} ${oee}（OEE），稼動率 ${a}，性能 ${p}，良率 ${q}`,
    simHint: '點損失長條（或聚焦後按 Enter）可模擬改善',
    simTitle: (l, v, u) => `模擬改善：${l}（目前 ${v} ${u}）`,
    simCut: (p) => `減 ${p}`,
    simCutLabel: (l, p) => `${l} 減少 ${p}`,
    simReset: '不改善',
    simClose: '關閉',
    simResult: (f, t, d) => `模擬 OEE ${f} → ${t}（${d}）`,
    simPoints: (v) => `${v} 個百分點`,
    simRecovered: (v, u) => `多出有效時間 ${v} ${u}`,
    simClear: '清除模擬',
    simCleared: '已清除模擬',
    simApplied: (l, p, o) => `${l} 減少 ${p}，模擬 OEE ${o}`,
    lossBarLabel: (l, v, u) => `${l} ${v} ${u}，按 Enter 模擬改善`,
  },
  gageRR: {
    verdict: { acceptable: '可接受', marginal: '有條件接受', unacceptable: '不可接受' },
    grrLabel: (basis) => (basis === 'tolerance' ? '%GRR（對公差）' : '%GRR（對研究變異）'),
    ndc: '可分辨類別數 ndc',
    ndcHint: '（≥ 5 為佳）',
    study: (parts, operators, trials) => `${parts} 個零件 × ${operators} 位作業員 × ${trials} 次`,
    pooled: (p) => `作業員 × 零件交互作用 p = ${p}，不顯著，已併入重複性`,
    interactionKept: (p) => `作業員 × 零件交互作用 p = ${p}，顯著，保留在模型中`,
    trimmed: (n) => `各格量測次數不一，每格只取前 ${n} 次`,
    errors: {
      empty: '沒有量測資料',
      parts: '至少需要 2 個零件',
      operators: '至少需要 1 位作業員',
      trials: '每位作業員對每個零件至少要量 2 次',
      missing: '有零件沒有被每位作業員量到（需要完整的交叉設計）',
    },
    operatorToggle: '標示作業員',
    operator: '作業員',
    part: '零件',
    mean: '平均',
    median: '中位數',
    range: '全距',
    panels: {
      components: '變異成分',
      range: 'R 管制圖（依作業員）',
      mean: 'X̄ 管制圖（依作業員）',
      byPart: '依零件',
      byOperator: '依作業員',
      interaction: '作業員 × 零件交互作用',
    },
    outside: (pct) => `${pct} 的點在界限外（越多越能分辨零件）`,
    overUcl: (n) => (n ? `${n} 個點超出 UCL` : '沒有點超出 UCL'),
    partHint: '← → 切換零件',
    keyHint: '← → 逐一查看',
    labeled: (label, value) => `${label}：${value}`,
    list: (items) => items.join('、'),
    clauses: (items) => items.filter(Boolean).join('，'),
    between: (min, max) => `${min} ～ ${max}`,
    series: { contribution: '% 貢獻度', studyVar: '% 研究變異', tolerance: '% 公差' },
    sources: {
      grr: '量測系統（Gage R&R）',
      repeatability: '重複性（設備）',
      reproducibility: '再現性（人員）',
      operator: '作業員',
      interaction: '作業員 × 零件',
      part: '零件間',
      total: '總變異',
    },
    short: { grr: 'Gage R&R', repeatability: '重複性', reproducibility: '再現性', part: '零件間' },
    anovaSources: { part: '零件', operator: '作業員', interaction: '作業員 × 零件', repeatability: '重複性（誤差）', total: '總和' },
    tableComponents: '變異成分',
    tableAnova: 'ANOVA（含交互作用）',
    tableAnovaReduced: 'ANOVA（交互作用已併入）',
    cols: {
      source: '來源',
      contribution: '% 貢獻度',
      sd: '標準差',
      studyVar: (k) => `研究變異（${k} × SD）`,
      pctStudyVar: '% 研究變異',
      pctTolerance: '% 公差',
      df: '自由度',
    },
    clearSelection: '清除選取',
    cleared: '已清除選取',
    oocNext: (n) => `R 超出 UCL ${n} 點：下一個`,
    oocHint: '依序選取全距超出 UCL 的零件 × 作業員',
    partDetail: (part) => `零件 ${part} 明細`,
    closeDetail: '關閉',
    values: '量測值',
    deviation: '與零件平均差',
    worstOperator: (operator, diff) => `偏差最大：${operator}（${diff}）`,
  },
  ewmaCusum: {
    title: 'EWMA / CUSUM 管制圖',
    empty: '沒有資料',
    baseline: (mu0, sigma) => `目標 μ0 = ${mu0}，σ = ${sigma}`,
    ewmaParams: (lambda, L) => `EWMA：λ = ${lambda}，L = ${L}`,
    cusumParams: (k, h) => `CUSUM：k = ${k}，h = ${h}`,
    ewmaSignal: (at) => `EWMA 在第 ${at} 點超出管制界限`,
    ewmaOk: 'EWMA 沒有超出管制界限',
    cusumSignal: (at, onset, direction, newMean) => `CUSUM 在第 ${at} 點發出訊號：約從第 ${onset} 點開始${direction}，估計新平均 ${newMean}`,
    cusumOk: 'CUSUM 沒有偏移訊號',
    directions: { up: '向上偏移', down: '向下偏移' },
    onset: '偏移開始',
    sample: '樣本',
    value: '量測值',
    outOfControl: '（超出界限）',
    ewmaLine: (z, lcl, ucl) => `EWMA ${z}（界限 ${lcl} ～ ${ucl}）`,
    cusumLine: (cPlus, cMinus) => `C⁺ ${cPlus}，C⁻ ${cMinus}`,
    pointsCount: (n) => `${n} 點`,
    keyHint: '左右方向鍵逐點移動，Enter 選取',
    navHint: 'N / P 跳到下一個 / 上一個訊號，Esc 取消選取',
    signals: (n) => `訊號 ${n} 點`,
    signalPos: (k, n) => `第 ${k} / ${n} 個訊號`,
    prevSignal: '上一個訊號',
    nextSignal: '下一個訊號',
    noMoreSignal: '沒有更多訊號',
    shiftRegion: (onset, signal) => `偏移區間 ${onset} – ${signal}`,
    selectedTitle: (label) => `已選樣本 ${label}`,
    clear: '清除',
    cleared: '已取消選取',
  },
  multiVari: {
    title: '多變異圖',
    empty: '沒有資料',
    dominant: (source, pct) => `主要變異來源：${source}（${pct}）`,
    within: '組內（重複量測）',
    sourcesTitle: '各變異來源占總平方和的比例',
    mean: '平均',
    range: '全距',
    usl: 'USL',
    lsl: 'LSL',
    target: '目標',
    ariaLabel: (title, positions, dominant) => `${title}：${positions} 個位置${dominant ? `，主要變異來源為${dominant}` : ''}；← → 切換位置`,
    stats: (n, mean, range) => `n = ${n}，平均 ${mean}，全距 ${range}`,
    innerLine: (level, mean, n) => `${level}：${mean}（n = ${n}）`,
    sep: '；',
    selectHint: '；Enter 選取位置來比較、Esc 清除',
    widest: (position, range) => `全距最大：${position}（${range}）`,
    compareTitle: (a, b) => `比較 ${a} → ${b}`,
    meanDiff: (diff) => `平均差 ${diff}`,
    rangeShift: (a, b) => `全距 ${a} → ${b}`,
    innerDiff: (level, diff) => `${level} ${diff}`,
    pickAnother: (position) => `已選 ${position}，再選一個位置來比較`,
    clear: '清除選取',
    cleared: '已清除選取',
    selectedText: (position) => `已選取 ${position}`,
  },
  marimekko: {
    title: '馬賽克圖',
    empty: '沒有資料',
    total: (value, columns) => `合計 ${value}，${columns} 欄`,
    residualHint: '顏色為 Pearson 殘差：紅色比預期多、藍色比預期少',
    fewer: '比預期少',
    more: '比預期多',
    other: '其他',
    column: '欄',
    sum: '合計',
    cell: (value, pct) => `${value}（${pct}）`,
    ariaLabel: (title, columns, segments) => `${title}：${columns} 欄、${segments} 類`,
    shares: (pctOfColumn, column, pctOfTotal) => `占 ${column} 的 ${pctOfColumn}，占全部的 ${pctOfTotal}`,
    residualLine: (residual, expected) => `殘差 ${residual}（預期 ${expected}）`,
    sep: '；',
    hint: '左右方向鍵換欄、上下方向鍵換類別，Enter 選取格子；點圖例標示一個類別',
    columnHint: '；點欄名或按 C 選取欄（最多兩欄比較組成），Esc 清除',
    columnTitle: (column, total, pct) => `${column}：合計 ${total}，占全部 ${pct}`,
    vsOverall: (segment, pct, overall, diff) => `${segment} ${pct}（全部 ${overall}，${diff}）`,
    compareTitle: (b, a) => `${b} 相對 ${a}`,
    totalShift: (a, b) => `合計 ${a} → ${b}`,
    compareRow: (segment, a, b, diff) => `${segment} ${a} → ${b}（${diff}）`,
    pp: (v) => `${v} 個百分點`,
    pickAnother: '再選一欄可以比較組成',
    clear: '清除',
    cleared: '已清除欄的選取',
    columnSelected: (column, on) => (on ? `已選 ${column}` : `取消選取 ${column}`),
    topResiduals: '殘差最大：',
  },
  histogram: {
    statsTable: '各組統計',
    title: '直方圖',
    empty: '沒有資料',
    binInfo: (bins, width, unit) => `${bins} 組，組寬 ${width}${unit ? ` ${unit}` : ''}`,
    yLabel: 'y 軸',
    modes: { count: '筆數', percent: '百分比', density: '密度' },
    layoutLabel: '多組排法',
    layouts: { overlay: '疊加', stack: '堆疊' },
    yAxis: { count: '筆數', percent: '%', density: '密度' },
    axisWithUnit: (label, unit) => `${label}（${unit}）`,
    mean: (v) => `平均 ${v}`,
    barTitle: (name, x0, x1, count, pct) => `${name}：${x0} ~ ${x1}，${count} 筆（${pct}）`,
    colSeries: '組別',
    cols: { n: '筆數', mean: '平均', sd: '標準差', median: '中位數', min: '最小', max: '最大' },
    outside: (n) => `另有 ${n} 筆不在顯示範圍內`,
    seriesSummary: (name, n, mean, sd) => `${name} ${n} 筆，平均 ${mean}，標準差 ${sd}`,
    chartLabel: (title, parts) => `${title}：${parts}。數值見下方統計表`,
    listSep: '；',
    keyHint: '。可用左右鍵逐組查看，Enter 選取',
  },
  beeswarm: {
    title: '蜂群圖',
    empty: '沒有資料',
    all: '全部',
    group: '組別',
    n: '筆數',
    mean: '平均',
    median: '中位數',
    min: '最小',
    max: '最大',
    outOfSpec: '超出規格',
    low: '低於下限',
    high: '高於上限',
    lsl: 'LSL',
    usl: 'USL',
    target: '目標',
    overflow: '點太多放不下，有些點疊在一起；建議改用直方圖或箱型圖',
    separator: '，',
    keyHint: '。可用方向鍵逐點查看，Enter 選取',
    rangeKeyHint: (across) => `，Shift 加${across ? '左右' : '上下'}鍵選一段數值`,
    axisWithUnit: (label, unit) => `${label}（${unit}）`,
    outCount: (n) => `超出規格 ${n} 筆`,
    summary: (title, groups, n, out) => `${title}：${groups} 組共 ${n} 筆${out === null ? '' : `，超出規格 ${out} 筆`}`,
    rangeTitle: (lo, hi) => `範圍 ${lo} – ${hi}`,
    rangeCount: (n, total, pct) => `${n} / ${total} 筆（${pct}）`,
    selectedCount: (n) => `已選 ${n} 筆`,
    span: (min, max) => `${min} – ${max}`,
    clear: '清除',
    clearedRange: '已清除範圍',
    cleared: '已清除選取',
    selectedText: (point, on) => (on ? `已選 ${point}` : `取消選取 ${point}`),
  },
  waffle: {
    title: '格子圖',
    empty: '沒有資料',
    legend: '圖例',
    remainder: '其餘',
    item: '項目',
    value: '數值',
    share: '比例',
    separator: '；',
    cells: (n, total) => `${n} / ${total} 格`,
    itemText: (label, value, pct) => `${label} ${value}（${pct}）`,
    summary: (title, items) => `${title}：${items}`,
    overflow: (total) => `資料加總超過目標，比例以加總 ${total} 計算`,
    keyHint: '←→ 逐類、Home / End 跳到頭尾、Enter 選取（可複選）、Esc 清除',
    selectedTotal: (n, value, pct) => `已選 ${n} 類，合計 ${value}（${pct}）`,
    clear: '清除',
    cleared: '已清除選取',
    rank: (n, total) => `第 ${n} 大（共 ${total} 類）`,
  },
  polarArea: {
    title: '玫瑰圖',
    empty: '沒有資料',
    sector: '區段',
    total: '合計',
    average: '平均',
    keyHint: '。可用方向鍵逐段查看，Enter 選取',
    ofAll: (pct) => `佔全部 ${pct}`,
    sectorText: (label, value, pct) => `${label}：${value}，佔全部 ${pct}`,
    summary: (title, n, peak, value) => (peak ? `${title}：共 ${n} 個區段，最高為 ${peak}（${value}）` : `${title}：共 ${n} 個區段`),
    rangeHint: '點一段選取，按住 Shift 點另一段選取連續區間',
    rangeLabel: (from, to, n) => (n === 1 ? from : `${from} → ${to}（${n} 段）`),
    rangeStats: (total, pct, mean) => `合計 ${total}，佔全部 ${pct}；平均 ${mean}`,
    aboveAverage: (pct) => `比整體平均高 ${pct}`,
    belowAverage: (pct) => `比整體平均低 ${pct}`,
    sameAverage: '與整體平均相同',
    clearRange: '清除選取',
  },
  divergingBar: {
    title: '發散長條圖',
    empty: '沒有資料',
    legend: '各級（點擊依該級排序）',
    item: '項目',
    negative: '負面合計',
    positive: '正面合計',
    sortReset: '取消排序',
    separator: '；',
    keyHint: '。可用上下鍵換列、左右鍵換級，Enter 選取',
    sortBy: (level) => `依「${level}」比例排序`,
    sides: (negative, neutral, positive) => (neutral === null ? `負面 ${negative} · 正面 ${positive}` : `負面 ${negative} · 中立 ${neutral} · 正面 ${positive}`),
    n: (count) => `共 ${count}`,
    rowText: (label, negative, positive) => `${label} 負面 ${negative}、正面 ${positive}`,
    segText: (label, level, count, pct) => `${label}，${level}：${count}（${pct}）`,
    summary: (title, low, high, rows) => `${title}：左側為${low}、右側為${high}。${rows}`,
    net: (v) => `淨分 ${v}`,
    pp: (v) => `${v} 個百分點`,
    compareTitle: (b, a) => `${b} 相對 ${a}`,
    pickAnother: (label, net) => `已選 ${label}（淨分 ${net}），再選一列就能比較`,
    clear: '清除',
    cleared: '已清除選取',
    selectedText: (label, on) => (on ? `已選 ${label}` : `取消選取 ${label}`),
  },
  chord: {
    title: '和弦圖',
    empty: '沒有資料',
    out: '流出',
    in: '流入',
    self: '自身',
    fromTo: '來源 ＼ 去向',
    separator: '；',
    keyHint: '。可用左右鍵切換對象、上下鍵逐條查看往來，Enter 選取',
    linkText: (source, target, value) => `${source} → ${target}：${value}`,
    groupText: (name, out, inbound) => `${name}：流出 ${out}，流入 ${inbound}`,
    summary: (title, n, total) => `${title}：${n} 個對象之間的往來，合計 ${total}`,
    net: '淨流量',
    partners: '往來對象',
    partnerAria: (name, out, inbound) => `${name}：送出 ${out}，收到 ${inbound}`,
    morePartners: (n) => `還有 ${n} 個`,
    clearSelection: '取消選取',
    minValue: '最小流量',
    thresholdNone: '全部顯示',
    thresholdInfo: (n, value, pct) => `隱藏 ${n} 條較小的往來（合計 ${value}，佔 ${pct}）`,
  },
  timeSeries: {
    title: '時間序列圖',
    empty: '沒有資料',
    resetZoom: '重設縮放',
    total: '合計',
    x: '時間',
    separator: '，',
    colon: '：',
    keyHint: '。可用左右鍵逐點查看、上下鍵切換線條，Enter 選取',
    valueText: (series, value) => `${series} ${value}`,
    axisTitle: (label, unit) => (label && unit ? `${label}（${unit}）` : label || unit),
    summary: (title, series, from, to) => `${title}：${series}，從 ${from} 到 ${to}。數值見下方資料表`,
    rangeHint: '在圖上拖曳選一段，和其他時間比平均',
    rangeKeyHint: '，Shift 加左右鍵選一段',
    rangeText: (from, to, n) => `${from}～${to}（${n} 點）`,
    rangeCompare: (series, mean, rest, diff) => `${series} 平均 ${mean}（其他時間 ${rest}，${diff}）`,
    rangeMean: (series, mean) => `${series} 平均 ${mean}`,
    zoomRange: '放大這段',
    clearRange: '取消選段',
    rangeCleared: '已取消選段',
    outKeyHint: '，n / p 跳到超出界限的點',
    smooth: '移動平均',
    smoothOff: '關',
    smoothSet: (n) => (n > 1 ? `${n} 點移動平均` : '已關閉移動平均'),
    smoothed: (value) => `平均 ${value}`,
    outText: (n) => `超出界限 ${n} 點`,
    prevOut: '上一個超出界限的點',
    nextOut: '下一個超出界限的點',
    upper: (value) => `上限 ${value}`,
    lower: (value) => `下限 ${value}`,
  },
  hexbin: {
    title: '六角密度圖',
    empty: '沒有資料',
    legend: '每格點數',
    count: '點數',
    colon: '：',
    separator: '，',
    clear: '取消選取',
    keyHint: '。可用方向鍵移到相鄰的格子、Home 跳到最密的一格，Enter 選取',
    points: (n) => `${n} 點`,
    share: (pct) => `（佔 ${pct}）`,
    selected: (n) => `已選取一格，${n} 點`,
    range: (from, to) => `${from}～${to}`,
    axisTitle: (label, unit) => (label && unit ? `${label}（${unit}）` : label || unit),
    binText: (count, pct, x, y) => `${count} 點，佔 ${pct}；${x}；${y}`,
    summary: (title, n, bins, densest, count) => (densest ? `${title}：共 ${n} 點分在 ${bins} 格，最密的一格在 ${densest}（${count} 點）` : `${title}：共 ${n} 點`),
    tableCaption: (title) => `${title}：點數最多的格子`,
    size: '格子大小',
    smaller: '格子縮小',
    larger: '格子放大',
    sizeText: (px) => `格子半徑 ${px}`,
    core: '涵蓋範圍',
    coreNone: '不畫',
    coreText: (pct, bins, x, y) => `最密的 ${bins} 格涵蓋 ${pct} 的點：${x}，${y}`,
    coreCleared: '已取消涵蓋範圍',
    brushHint: '在圖上拖曳框選一塊',
    brushText: (n, pct, x, y, r) => `框選 ${n} 點（${pct}）：${x}、${y}${r ? `、r = ${r}` : ''}`,
    brushEmpty: '框選範圍內沒有點',
    clearBrush: '取消框選',
    brushCleared: '已取消框選',
    mean: (name, value) => `${name}平均 ${value}`,
    fit: (r, n) => `r = ${r}（n ${n}）`,
  },
  circlePack: {
    title: '圓堆積圖',
    empty: '沒有資料',
    breadcrumb: '目前層級',
    item: '項目',
    value: '數值',
    share: '佔比',
    separator: '，',
    keyHint: '。可用左右鍵在同層切換，Enter 放大或選取，Esc 回上一層',
    ofParent: (pct) => `佔上一層 ${pct}`,
    ofAll: (pct) => `佔全部 ${pct}`,
    drillHint: (n) => `含 ${n} 項，點擊放大`,
    nodeText: (name, value, pct) => `${name}：${value}，佔上一層 ${pct}`,
    focusText: (name, n) => (n ? `已放大到 ${name}，含 ${n} 項` : `已放大到 ${name}`),
    summary: (title, n, top, value, total) => (top ? `${title}：合計 ${total}，分為 ${n} 類，最大為 ${top}（${value}）` : `${title}：合計 ${total}`),
    tableCaption: (name) => `${name} 的組成`,
    search: '搜尋節點',
    searchPlaceholder: '搜尋名稱…',
    matchCount: (n) => `找到 ${n} 個符合的節點`,
    noMatch: (q) => `沒有名稱包含「${q}」的節點`,
    clearSearch: '清除搜尋',
    matchLabel: (path, value, pct) => `${path}，${value}，佔全部 ${pct}，跳到這裡`,
    moreMatches: (n) => `還有 ${n} 個`,
  },
  slope: {
    title: '斜率圖',
    empty: '沒有資料',
    from: '前期',
    to: '本期',
    up: '上升',
    down: '下降',
    flat: '持平',
    better: '改善',
    worse: '惡化',
    item: '項目',
    change: '變化',
    legend: '依變化方向篩選',
    separator: '，',
    clear: '清除',
    cleared: '已清除選取',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用上下鍵逐項查看，Enter 選取，Esc 關閉',
    paren: (s) => `（${s}）`,
    withPct: (abs, pct) => `${abs}（${pct}）`,
    toggle: (label) => `顯示或隱藏「${label}」`,
    selected: (n) => `已選 ${n} 項`,
    itemText: (name, from, to, change, tone) => `${name}：${from} → ${to}，${change}${tone ? `，${tone}` : ''}`,
    summary: (title, n, up, down, flat) => `${title}：${n} 個項目，上升 ${up}、下降 ${down}、持平 ${flat}`,
    tableCaption: (title) => `${title}：前後比較`,
    movers: '變化最大',
    gainers: '改善最多',
    decliners: '惡化最多',
    upMost: '上升最多',
    downMost: '下降最多',
    noMovers: '沒有明顯的變化',
    moverAria: (name, change) => `${name}：${change}，按一下選取`,
    selectionMean: (from, to, change) => `平均 ${from} → ${to}，${change}`,
  },
  icicle: {
    title: '冰柱圖',
    empty: '沒有資料',
    all: '全部',
    breadcrumb: '目前層級',
    item: '項目',
    value: '數值',
    share: '佔比',
    separator: '，',
    upHint: '點擊回上一層',
    keyHint: '。可用左右鍵換層、上下鍵在同一欄移動，Enter 放大，Esc 回上一層',
    ofParent: (pct) => `佔上一層 ${pct}`,
    ofAll: (pct) => `佔全部 ${pct}`,
    drillHint: (n) => `含 ${n} 項，點擊放大`,
    nodeText: (name, value, pct) => (pct ? `${name}：${value}，佔上一層 ${pct}` : `${name}：${value}`),
    focusText: (name, n) => (n ? `已放大到 ${name}，含 ${n} 項` : `已放大到 ${name}`),
    summary: (title, focus, total, n, top, pct) => (top ? `${title}：${focus} 合計 ${total}，分為 ${n} 項，最大為 ${top}（${pct}）` : `${title}：${focus} 合計 ${total}`),
    tableCaption: (name) => `${name} 的組成`,
    search: '搜尋節點',
    searchPlaceholder: '搜尋名稱…',
    matchCount: (n) => `找到 ${n} 個符合的節點`,
    noMatch: (q) => `沒有名稱包含「${q}」的節點`,
    clearSearch: '清除搜尋',
    matchLabel: (path, value, pct) => `${path}，${value}，佔全部 ${pct}，跳到這裡`,
    moreMatches: (n) => `還有 ${n} 個`,
  },
  radialBar: {
    title: '環形長條圖',
    empty: '沒有資料',
    item: '項目',
    value: '數值',
    target: '目標',
    status: '達成',
    met: '達標',
    near: '接近目標',
    below: '未達標',
    metLabel: '達標項目',
    total: '合計',
    average: '平均',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用上下鍵逐圈查看，Enter 選取，Esc 關閉',
    metCount: (met, n) => `達標 ${met} / ${n}`,
    ofTarget: (pct) => `達成 ${pct}`,
    itemText: (name, value, target, pct, status) => `${name}：${value}${target ? `，目標 ${target}，達成 ${pct}，${status}` : ''}`,
    summary: (title, n, met, withTarget) => (withTarget ? `${title}：${n} 個項目，${withTarget} 個有目標，${met} 個達標` : `${title}：${n} 個項目`),
    tableCaption: (title) => `${title}：各項目數值`,
    onPace: '跟上進度',
    slightlyBehind: '稍微落後',
    behind: '落後',
    paceNow: (pct) => `時間進度 ${pct}`,
    paceCount: (n, total) => `跟上進度 ${n} / ${total}`,
    filterLabel: '依狀態篩選',
    detailHint: '點一圈看與目標的差距',
    shortBy: (value) => `距目標還差 ${value}`,
    overBy: (value) => `超過目標 ${value}`,
    onTarget: '剛好達標',
    expectedNow: (value) => `此刻應有 ${value}`,
    behindBy: (value) => `落後 ${value}`,
    aheadBy: (value) => `超前 ${value}`,
    forecast: (value, pct) => `照目前速度，結束時約 ${value}（達成 ${pct}）`,
    clearSelected: '清除選取',
  },
  punchCard: {
    title: '打卡圖',
    empty: '沒有資料',
    row: '列',
    rowTotal: '合計',
    colTotal: '合計',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用方向鍵移動格子，Home / End 到列首列尾，Enter 選取，Esc 關閉',
    total: (v) => `合計 ${v}`,
    peak: (row, col, v) => `最高：${row} · ${col}（${v}）`,
    selected: (row, col) => `已選 ${row} · ${col}`,
    ofRow: (pct) => `佔該列 ${pct}`,
    ofAll: (pct) => `佔全部 ${pct}`,
    cellText: (row, col, v, pct) => `${row} · ${col}：${v}，佔該列 ${pct}`,
    summary: (title, rows, cols, total, peak, peakValue) => (peak ? `${title}：${rows} 列 × ${cols} 欄，合計 ${total}，最高為 ${peak}（${peakValue}）` : `${title}：合計 ${total}`),
    tableCaption: (title) => `${title}：完整資料`,
    sizeBy: '圓點大小的基準',
    sizeAll: '全部',
    sizeRow: '各列',
    sizeCol: '各欄',
    sizeRowNote: '每列以自己的最大值為準，不同列的圓點不能互相比大小',
    sizeColNote: '每欄以自己的最大值為準，不同欄的圓點不能互相比大小',
    span: (from, to) => `${from}～${to}`,
    rangeText: (rows, cols, total, pct) => `${rows} × ${cols}：合計 ${total}，佔全部 ${pct}`,
    rangeLift: (cellPct, times) => `格子佔 ${cellPct}，平均每格是整體的 ${times} 倍`,
    rangeHint: '拖曳可圈選一塊格子',
    rangeKeyHint: '；Shift 加方向鍵圈選一塊格子',
    clearRange: '清除範圍',
    rangeCleared: '已清除範圍',
  },
  stackedBar: {
    title: '堆疊長條圖',
    empty: '沒有資料',
    category: '類別',
    legend: '系列（點一下隱藏 / 顯示）',
    total: '合計',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用左右鍵換類別、上下鍵換系列，Enter 選取，Esc 關閉',
    share: (pct) => `（${pct}）`,
    selected: (category, series) => `已選 ${category} · ${series}`,
    hiddenText: (series) => `已隱藏 ${series}`,
    shownText: (series) => `已顯示 ${series}`,
    segmentText: (category, series, value, pct) => (pct ? `${category} · ${series}：${value}（${pct}）` : `${category} · ${series}：${value}`),
    summary: (title, n, series, top, topValue) => (top ? `${title}：${n} 個類別、${series} 個系列，合計最高為 ${top}（${topValue}）` : `${title}：${n} 個類別`),
    tableCaption: (title) => `${title}：完整資料`,
    mode: '顯示方式',
    modeStacked: '堆疊',
    modePercent: '比例',
    modeGrouped: '並排',
    toBase: '移到最底層',
    baseText: (series) => `最底層：${series}`,
    resetBase: '還原順序',
    compareFrom: '比較起點',
    compareTo: '比較終點',
    compareNone: '不比較',
    clearCompare: '取消比較',
    compareCleared: '已取消比較',
    compareTotal: (from, to, diff) => `${from} → ${to}：合計 ${diff}`,
    compareShare: (from, to) => `${from} → ${to}：占比變化`,
    points: (v) => `${v} 個百分點`,
  },
  dotPlot: {
    title: '點圖',
    empty: '沒有資料',
    category: '類別',
    legend: '系列（點一下隱藏 / 顯示）',
    rangeHeader: '差距',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用上下鍵換列、左右鍵在點之間移動，Enter 選取，Esc 關閉',
    range: (v) => `差距 ${v}`,
    widest: (category, v) => `差距最大：${category}（${v}）`,
    selected: (category) => `已選 ${category}`,
    hiddenText: (series) => `已隱藏 ${series}`,
    shownText: (series) => `已顯示 ${series}`,
    dotText: (category, series, value) => `${category} · ${series}：${value}`,
    summary: (title, n, series, widest, range) => (widest ? `${title}：${n} 列、${series} 個系列，差距最大的是 ${widest}（${range}）` : `${title}：${n} 列`),
    tableCaption: (title) => `${title}：完整資料`,
    compareFrom: '比較起點',
    compareTo: '比較終點',
    compareNone: '不比較',
    clearCompare: '取消比較',
    compareCleared: '已取消比較',
    diffHeader: (from, to) => `${from} → ${to}`,
    diffSummary: (from, to, up, down, mean) => `${from} → ${to}：${up} 列上升、${down} 列下降，平均 ${mean}`,
    diffText: (from, to, diff) => `${from} → ${to} ${diff}`,
    beyondUpper: (label, n) => `超過${label} ${n} 點`,
    beyondLower: (label, n) => `低於${label} ${n} 點`,
    beyondItem: (series, n) => `${series} ${n}`,
    limit: '參考線',
  },
  ternary: {
    title: '三元圖',
    empty: '沒有資料',
    legend: '群組（點一下隱藏 / 顯示）',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    listSeparator: '、',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用方向鍵往該方向移到最近的點，Enter 選取，Esc 關閉',
    total: '合計',
    item: '項目',
    group: '群組',
    selected: (label) => `已選 ${label}`,
    hiddenText: (group) => `已隱藏 ${group}`,
    shownText: (group) => `已顯示 ${group}`,
    pointText: (label, parts) => `${label}：${parts}`,
    summary: (title, n, axes) => `${title}：${n} 個點，三個成分為 ${axes}`,
    tableCaption: (title) => `${title}：完整資料`,
    zoneCount: (label, n, total) => `${label}：${n} / ${total}`,
    zoneDefault: (axis, pct) => `${axis} ≥ ${pct}`,
    inZone: (label) => `落在「${label}」`,
    zoneGroups: (label, parts) => `${label}：${parts}`,
    groupShare: (group, n, total) => `${group} ${n} / ${total}`,
    clearZone: '取消篩選',
    zoneCleared: '已取消篩選區域',
    target: '目標',
    targetText: (near, nearPct, last, lastPct) => `最接近目標：${near}（差 ${nearPct}），最遠：${last}（差 ${lastPct}）`,
    targetSingle: (label, pct) => `${label} 與目標差 ${pct}`,
    targetDiff: (name) => `與${name}`,
    distance: (pct) => `共差 ${pct}`,
    path: (group, from, to, parts) => `${group ? `${group} ` : ''}${from} → ${to}：${parts}`,
  },
  variwide: {
    title: '寬度可變長條圖',
    empty: '沒有資料',
    category: '類別',
    value: '數值',
    weight: '寬度',
    area: '面積',
    reference: '目標',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用左右鍵逐條查看，Enter 選取，Esc 關閉',
    selected: (category) => `已選 ${category}`,
    largest: (area, category, pct) => `${area}最大：${category}（佔 ${pct}）`,
    aboveCount: (n, pct) => `超過目標 ${n} 項，佔總量 ${pct}`,
    widthNote: (weight) => `寬度 ＝ ${weight}`,
    withShare: (v, pct) => `${v}（${pct}）`,
    mean: (v) => `加權平均 ${v}`,
    vsReference: (label, diff) => `與${label}差 ${diff}`,
    barText: (category, value, weight, pct) => `${category}：${value}，${weight}，佔面積 ${pct}`,
    summary: (title, n, value, weight, largest, pct) =>
      largest ? `${title}：${n} 項，高度是${value}、寬度是${weight}，面積最大的是 ${largest}（${pct}）` : `${title}：${n} 項`,
    tableCaption: (title) => `${title}：完整資料`,
    sortBy: '排序',
    sortNone: '原順序',
    sortField: (name) => `依${name}`,
    excessTitle: (reference, area) => `降到${reference}可減少的${area}`,
    noExcess: '沒有超過目標的項目',
    improvedText: (area, diff, pct, before, after) => `勾選的都降到目標：${area} ${diff}（${pct}），加權平均 ${before} → ${after}`,
    improvedHint: '點選項目試算改善後的整體結果',
    clearImproved: '取消試算',
    improvedBar: (before, after) => `${before} → ${after}`,
  },
  cyclePlot: {
    title: '週期子序列圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用左右鍵逐點、上下鍵跳到相鄰組的同一期，Enter 選取，Esc 關閉',
    cycle: '組別',
    meanHeader: '平均',
    meanLegend: '各組平均',
    mean: (v) => `平均 ${v}`,
    vsMean: (d) => `比平均 ${d}`,
    change: (d) => `首尾變化 ${d}`,
    highLow: (high, low) => `平均最高：${high}；最低：${low}`,
    latest: (order) => `實心點為 ${order}`,
    selected: (cycle) => `已選 ${cycle}`,
    pointText: (cycle, order, value) => `${cycle} · ${order}：${value}`,
    summary: (title, n, orders, high, low) => (high ? `${title}：${n} 組、各 ${orders} 期，平均最高的是 ${high}、最低的是 ${low}` : `${title}：${n} 組`),
    tableCaption: (title) => `${title}：完整資料`,
    listSeparator: '、',
    trendLegend: '各組趨勢',
    trendUp: (cycle, slope) => `上升最多：${cycle}（每期 ${slope}）`,
    trendDown: (cycle, slope) => `下降最多：${cycle}（每期 ${slope}）`,
    perPeriod: (slope) => `趨勢每期 ${slope}`,
    index: '季節指數',
    indexNote: '組名下方為季節指數（全部組的平均 = 100）',
    compareFrom: '比較起點',
    compareTo: '比較終點',
    compareNone: '不比較',
    clearCompare: '取消比較',
    compareCleared: '已取消比較',
    compareText: (from, to, mean, up, down) => `${from} → ${to}：每組平均 ${mean}，${up} 組增加、${down} 組減少`,
    compareLargest: (cycle, diff) => `變化最大的是 ${cycle} ${diff}`,
  },
  scatterMatrix: {
    title: '散佈圖矩陣',
    empty: '至少需要兩個數值欄位',
    legend: '群組',
    clear: '清除框選',
    cleared: '已清除框選',
    separator: '，',
    listSeparator: '、',
    keyHint: '。可用方向鍵在格子之間移動，Enter 選這一對，Esc 清除框選；在下三角的散佈圖上按 Shift 加方向鍵框選，按哪邊就只留那一側的點',
    pair: '參數組合',
    noCorr: '無法計算相關係數',
    strong: '強相關',
    moderate: '中度相關',
    weak: '弱相關',
    none: '幾乎無關',
    strongest: (a, b, r) => `相關最強：${a} × ${b}（r = ${r}）`,
    brushed: (n, total) => `框選 ${n} / ${total} 筆`,
    pairText: (a, b, r, strength, n) => `${a} × ${b}：r = ${r}，${strength}（n = ${n}）`,
    fieldText: (min, mean, max) => `最小 ${min}、平均 ${mean}、最大 ${max}`,
    summary: (title, fields, rows, pair, r) => (pair ? `${title}：${fields} 個參數、${rows} 筆，相關最強的是 ${pair}（r = ${r}）` : `${title}：${fields} 個參數、${rows} 筆`),
    tableCaption: (title) => `${title}：相關係數`,
    method: '相關係數',
    pearson: '線性',
    spearman: '等級',
    methodSet: (name) => `已改用${name}相關`,
    topPairs: '最相關',
    selectedR: (r) => `框選 ${r}`,
    compareTitle: '框選與其他',
    compareItem: (name, sigma, mean, rest) => `${name} ${sigma}（${mean}，其他 ${rest}）`,
  },
  forestPlot: {
    title: '信賴區間圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    listSeparator: '、',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用上下鍵換列，Enter 選取，Esc 關閉',
    label: '組別',
    meanHeader: '平均',
    lowerHeader: '下限',
    upperHeader: '上限',
    nHeader: '樣本數',
    statusHeader: '與目標比較',
    above: '顯著高於目標',
    below: '顯著低於目標',
    overlap: '與目標無顯著差異',
    confidence: (pct) => `${pct} 信賴區間`,
    mean: (v) => `平均 ${v}`,
    interval: (pct, lower, upper) => `${pct} 區間 ${lower} ～ ${upper}`,
    halfWidth: (v) => `半寬 ± ${v}`,
    n: (n) => `n = ${n}`,
    vsReference: (d) => `比目標 ${d}`,
    countAbove: (n) => `高於目標 ${n} 組`,
    countBelow: (n) => `低於目標 ${n} 組`,
    countOverlap: (n) => `無顯著差異 ${n} 組`,
    selected: (label) => `已選 ${label}`,
    rowText: (label, mean, lower, upper) => `${label}：平均 ${mean}，區間 ${lower} 至 ${upper}`,
    summary: (title, n, pct, reference, above, below) =>
      reference ? `${title}：${n} 組的 ${pct} 信賴區間，目標 ${reference}；${above} 組顯著高於、${below} 組顯著低於目標` : `${title}：${n} 組的 ${pct} 信賴區間`,
    tableCaption: (title, pct) => `${title}：${pct} 信賴區間`,
    filterBy: '依與目標的比較篩選',
    clearFilter: '清除篩選',
    shownOf: (n, total) => `顯示 ${n} / ${total} 組`,
    neededN: (n) => `約需 n = ${n} 才看得出差異`,
    comparison: (label, n) => `與 ${label} 相比：${n} 組有顯著差異`,
    comparisonNone: (label) => `與 ${label} 相比：其他組都沒有顯著差異`,
    diffText: (diff, lower, upper) => `${diff}［${lower}, ${upper}］`,
    significant: '顯著',
    notSignificant: '不顯著',
    comparisonNote: (pct) => `平均差的 ${pct} 信賴區間（Welch），不含 0 才算顯著；每對各自比較，未做多重比較校正`,
  },
  candlestick: {
    title: '高低圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    listSeparator: '、',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '。可用左右鍵換期，Enter 選取，Esc 關閉',
    period: '期別',
    open: '開',
    high: '高',
    low: '低',
    close: '收',
    up: '收高於開',
    down: '收低於開',
    breachUpper: '最高點超出上限',
    breachLower: '最低點低於下限',
    breachBoth: '同時超出上下限',
    breachUpperCount: (n) => `超出上限 ${n} 期`,
    breachLowerCount: (n) => `低於下限 ${n} 期`,
    movingAverage: (n) => `${n} 期移動平均`,
    range: (v) => `振幅 ${v}`,
    change: (d) => `較前期 ${d}`,
    count: (n) => `${n} 筆`,
    last: (period, close, change) => (change ? `最新 ${period}：收 ${close}（較前期 ${change}）` : `最新 ${period}：收 ${close}`),
    selected: (period) => `已選 ${period}`,
    candleText: (period, open, high, low, close) => `${period}：開 ${open}、高 ${high}、低 ${low}、收 ${close}`,
    summary: (title, n, upper, lower) => (upper || lower ? `${title}：${n} 期，超出上限 ${upper} 期、低於下限 ${lower} 期` : `${title}：${n} 期`),
    tableCaption: (title) => `${title}：每期開高低收`,
    prevBreach: '上一個超出界限的期別',
    nextBreach: '下一個超出界限的期別',
    breachKeyHint: '，n / p 跳到超出界限的期別',
    amplitude: '振幅',
    amplitudeText: (mean) => `平均振幅 ${mean}`,
    overAmplitude: (n, limit) => `振幅超過 ${limit} 有 ${n} 期`,
    rangeHint: '在圖上拖曳選一段期間看彙總',
    rangeKeyHint: '，Shift 加左右鍵選一段',
    rangeText: (from, to, n) => `${from}～${to}（${n} 期）`,
    rangeChange: (d) => `開到收 ${d}`,
    rangeHighLow: (high, highAt, low, lowAt) => `最高 ${high}（${highAt}）、最低 ${low}（${lowAt}）`,
    rangeBreach: (n) => `超出界限 ${n} 期`,
    clearRange: '取消選段',
    rangeCleared: '已取消選段',
  },
  dendrogram: {
    title: '樹狀分群圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    listSeparator: '、',
    isSelected: '已選取',
    unselected: '取消選取',
    keyHint: '。上下鍵逐項查看、Enter 選取、＋／− 調整群數、左右鍵移動切線',
    distance: '距離',
    fewer: '減少一群',
    more: '增加一群',
    itemHeader: '項目',
    clusterHeader: '群',
    nearestHeader: '最相近',
    clusters: (k) => `${k} 群`,
    cutAt: (h) => `切在距離 ${h}`,
    cluster: (k) => `第 ${k} 群`,
    selected: (label, c, size) => `已選 ${label}：第 ${c} 群（同群 ${size} 個）`,
    nearest: (label, d) => `最相近：${label}（距離 ${d}）`,
    mergeHeight: (h) => `合併距離 ${h}`,
    members: (n) => `${n} 個項目`,
    moreMembers: (n) => `…等 ${n} 個`,
    leafText: (label, c) => `${label}，第 ${c} 群`,
    clustersLive: (k, h) => `${k} 群，切在距離 ${h}`,
    summary: (name, n, k, h) => `${name}：${n} 個項目分成 ${k} 群（切在距離 ${h}）`,
    summaryNoCut: (name, n) => `${name}：${n} 個項目`,
    tableCaption: (name) => `${name}：各項目的分群`,
    quality: (score, level) => `分群清楚度 ${score}（${level}）`,
    qualityClear: '界線清楚',
    qualityFair: '界線普通',
    qualityPoor: '界線不明顯',
    suggest: (k, score) => `改成 ${k} 群最清楚（${score}）`,
    misfit: (names) => `比較像別群：${names}`,
    profile: (k, size, parts) => `第 ${k} 群（${size}）：${parts}`,
    nearMean: '各欄都接近平均',
    linkage: '合併方式',
    linkageAverage: '平均',
    linkageComplete: '最遠',
    linkageSingle: '最近',
    metric: '距離',
    metricEuclidean: '數值',
    metricCorrelation: '形狀',
  },
  fanChart: {
    title: '分位數帶狀圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    isSelected: '已選取',
    unselected: '取消選取',
    keyHint: '。左右鍵逐期查看、Enter 選取、Esc 關閉',
    median: '中位數',
    actual: '實際值',
    forecast: '預測',
    above: '高於範圍',
    below: '低於範圍',
    inside: '在範圍內',
    periodHeader: '期別',
    medianHeader: '中位數',
    actualHeader: '實際值',
    band: (lo, hi) => `P${lo}–P${hi}`,
    n: (n) => `樣本 ${n}`,
    selected: (label) => `已選 ${label}`,
    outside: (band, n, a, b) => `實際值跑出 ${band}：${n} 期（偏高 ${a}、偏低 ${b}）`,
    allInside: (band) => `實際值都在 ${band} 內`,
    periodText: (label, m) => `${label}：中位數 ${m}`,
    summary: (name, n, band, k) => `${name}：${n} 期，實際值有 ${k} 期跑出 ${band}`,
    summaryWidest: (name, n, w) => `${name}：${n} 期，分布最寬的是 ${w}`,
    summaryPlain: (name, n) => `${name}：${n} 期`,
    tableCaption: (name) => `${name}：各期分位數`,
    prevOutside: '上一個跑出範圍的期別',
    nextOutside: '下一個跑出範圍的期別',
    outsideKeyHint: '，n / p 跳到跑出範圍的期別',
    coverageText: (band, inside, n, share, expected) => `${band} 內 ${inside} / ${n} 期（${share}，應為 ${expected}）`,
    coverageNarrow: '範圍太窄',
    coverageWide: '範圍太寬',
    rangeHint: '在圖上拖曳選一段期間，與其他期比較',
    rangeKeyHint: '，Shift 加左右鍵選一段',
    rangeText: (from, to, n) => `${from}～${to}（${n} 期）`,
    rangeMedian: (median, diff) => `中位數平均 ${median}${diff ? `（比其他期 ${diff}）` : ''}`,
    rangeWidth: (band, width, change) => `${band} 平均寬 ${width}${change ? `（比其他期 ${change}）` : ''}`,
    rangeOutside: (n) => `跑出範圍 ${n} 期`,
    clearRange: '取消選段',
    rangeCleared: '已取消選段',
  },
  survival: {
    title: '存活曲線',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除',
    separator: '，',
    listSeparator: '、',
    keyHint: '。左右鍵逐個時間點查看、上下鍵換組、Enter 固定時間線、Esc 關閉',
    time: '時間',
    all: '全部',
    notReached: '未達 50%',
    groupHeader: '組別',
    nHeader: '數量',
    eventsHeader: '故障',
    censoredHeader: '設限',
    medianHeader: '中位壽命',
    legend: (name, n, m) => `${name}（n = ${n}，中位 ${m}）`,
    logRank: (p, sig) => `Log-rank p ${p}${sig ? '（差異顯著）' : '（差異不顯著）'}`,
    atTime: (time) => `時間 ${time}`,
    atRisk: (n) => `觀察中 ${n}`,
    probe: (time, values) => `${time}：${values}`,
    summary: (name, k, medians) => `${name}：${k} 組，中位壽命 ${medians}`,
    tableCaption: (name) => `${name}：各組的故障與中位壽命`,
    lifeLevel: '壽命水準',
    lifeLevelTitle: (failed) => `${failed} 故障時的時間`,
    legendLife: (name, n, level, life) => `${name}（n = ${n}，${level} ${life}）`,
    notReachedAt: (survival) => `未降到 ${survival}`,
    summaryLife: (name, k, level, lives) => `${name}：${k} 組，${level} 壽命 ${lives}`,
    atRiskTitle: '觀察中數量',
    comparisonTitle: (name) => `與 ${name} 相比`,
    comparisonDiff: (name, diff) => `${name}：平均壽命差 ${diff}`,
    comparisonP: (p, sig) => `p ${p}（${sig ? '顯著' : '不顯著'}）`,
    comparisonNote: (tau, alpha) => `平均壽命只算到 ${tau}（各組都還有觀察的時間）；p 值為兩兩 log-rank 檢定，以 Holm 法校正，門檻 ${alpha}`,
  },
  stackedArea: {
    title: '堆疊面積圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    listSeparator: '、',
    isSelected: '已選取',
    unselected: '取消選取',
    keyHint: '。左右鍵逐期查看、上下鍵換系列、Esc 關閉',
    total: '合計',
    periodHeader: '期別',
    modeAbsolute: '數量',
    modePercent: '佔比',
    modeStream: '流線圖',
    toggle: (label) => `顯示或隱藏 ${label}`,
    toggled: (label, v) => `${label}${v ? '已顯示' : '已隱藏'}`,
    selected: (label, avg, peak) => `已選 ${label}：平均佔 ${avg}，佔比最高在 ${peak}`,
    periodText: (label, total, shares) => `${label}：合計 ${total}，${shares}`,
    summary: (name, n, k, mode) => `${name}：${n} 期、${k} 個系列（${mode}）`,
    tableCaption: (name) => `${name}：各期各系列的數值`,
    mode: '顯示方式',
    toBase: '移到最底層',
    baseText: (series) => `最底層：${series}`,
    resetBase: '還原順序',
    rangeHint: '在圖上拖曳選一段期間，與其他期比較',
    rangeKeyHint: '、Shift 加左右鍵選一段',
    rangeText: (from, to, n, total, mean) => `${from}～${to}（${n} 期）：合計 ${total}，每期平均 ${mean}`,
    rangeRest: (mean) => `其他期平均 ${mean}`,
    rangeItem: (series, mean, diff) => `${series} ${mean}（${diff}）`,
    rangeNote: '各系列為每期平均，括號內是與其他期平均的差',
    clearRange: '取消選段',
    rangeCleared: '已取消選段',
  },
  blandAltman: {
    title: '一致性分析',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除選取',
    separator: '，',
    keyHint: '。左右鍵依平均逐點查看、n / p 跳到界限外的點、Enter 選取、Esc 關閉',
    needTwo: '至少需要 2 個樣品才能計算偏差與界限',
    mean: '平均',
    diff: '差值',
    bias: '偏差',
    upper: '上限',
    lower: '下限',
    statusInside: '在界限內',
    statusAbove: '高於上限',
    statusBelow: '低於下限',
    proportional: '差值隨量測大小變化（比例偏差）',
    sampleHeader: '樣品',
    statusHeader: '狀態',
    meanAxis: (a, b) => `${a} 與 ${b} 的平均`,
    diffAxis: (a, b, percent) => (percent ? `（${a} − ${b}）÷ 平均` : `${a} − ${b}`),
    biasText: (bias, lo, hi, significant) => `偏差 ${bias}（信賴區間 ${lo}～${hi}${significant ? '，有系統性偏差' : ''}）`,
    loaText: (lo, hi) => `一致性界限 ${lo}～${hi}`,
    outside: (n) => `界限外 ${n} 點`,
    within: (limit, share) => `差值在 ±${limit} 內：${share}`,
    selected: (label, diff, status) => `已選 ${label}：差值 ${diff}（${status}）`,
    pointText: (label, a, b, diff, status) => `${label}：${a}、${b}，差值 ${diff}，${status}`,
    summary: (name, n, bias, lo, hi) => `${name}：${n} 個樣品，偏差 ${bias}，一致性界限 ${lo}～${hi}`,
    summaryShort: (name, n) => `${name}：${n} 個樣品`,
    tableCaption: (name) => `${name}：每個樣品的兩個量測值與差值`,
    mode: '差值表示方式',
    modeAbsolute: '差值',
    modePercent: '百分比',
    statusExcluded: '已排除，不列入計算',
    exclude: '排除',
    include: '恢復',
    includeAll: '全部恢復',
    excludedLive: (label, excluded) => (excluded ? `已排除 ${label}` : `已恢復 ${label}`),
    excludedText: (n, bias0, bias1, width0, width1) => `排除 ${n} 個樣品：偏差 ${bias0} → ${bias1}，界限寬度 ${width0} → ${width1}`,
    excludedOnly: (n) => `排除 ${n} 個樣品`,
    excludeKeyHint: '、x 排除或恢復',
    groupStat: (name, n, bias, lo, hi) => `${name}（n = ${n}）偏差 ${bias}，界限 ${lo}～${hi}`,
    groupBiased: '有系統性偏差',
  },
  radialHeatmap: {
    title: '環狀熱度圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除',
    separator: '，',
    keyHint: '。左右鍵換扇區、上下鍵換圈（上往外）、Enter 選取、Esc 關閉',
    ringsHint: '圈（內到外）：',
    total: '合計',
    noData: '沒有資料',
    ringHeader: '圈',
    peak: (ring, sector, value) => `最高：${ring} ${sector}（${value}）`,
    ofRing: (share) => `佔該圈 ${share}`,
    rows: (n) => `${n} 筆`,
    ringFocus: (ring, total, peakSector) => `${ring}：合計 ${total}，最高在 ${peakSector}`,
    sectorFocus: (sector, total, share) => `${sector}：合計 ${total}，佔全部 ${share}`,
    selected: (ring, sector, value) => `已選 ${ring} ${sector}：${value}`,
    summary: (name, rings, sectors, total) => `${name}：${rings} 圈 × ${sectors} 個扇區，合計 ${total}`,
    tableCaption: (name) => `${name}：各圈各扇區的數值`,
    aggregate: '彙總方式',
    aggSum: '加總',
    aggMean: '平均',
    aggMax: '最大',
    aggCount: '筆數',
    ringFocusOf: (ring, stat, value, peakSector) => `${ring}：${stat} ${value}，最高在 ${peakSector}`,
    sectorFocusOf: (sector, stat, value) => `${sector}：${stat} ${value}`,
    summaryOf: (name, rings, sectors, stat, value) => `${name}：${rings} 圈 × ${sectors} 個扇區，${stat} ${value}`,
    spanFrom: '時段起點',
    spanTo: '時段終點',
    spanNone: '選時段',
    spanKeyHint: '、Shift 加左右鍵選一段',
    spanText: (from, to, n) => `${from}～${to}（${n} 格）`,
    spanTotal: (total, share, expected) => `合計 ${total}，佔 ${share}（平均分布是 ${expected}）`,
    spanStat: (stat, value, rest) => `${stat} ${value}${rest ? `，其他 ${rest}` : ''}`,
    spanPeak: (ring, value) => `最高的是 ${ring} ${value}`,
    clearSpan: '取消選段',
    spanCleared: '已取消選段',
  },
  ecdf: {
    title: '累積分布圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除',
    separator: '，',
    listSeparator: '、',
    keyHint: '。左右鍵沿數值移動、上下鍵換強調的組、Enter 固定數值線、Esc 關閉',
    groupDefault: '資料',
    yAxis: '累積比例',
    others: '其餘',
    groupHeader: '組',
    ks: (pair, d, p, significant) => `KS 檢定（${pair}）D = ${d}，p ${p}${significant ? '，分布不同' : '，看不出差異'}`,
    ksPair: (a, b) => `${a} 對 ${b}`,
    probe: (value, parts) => `≤ ${value}：${parts}`,
    part: (name, pct) => (name ? `${name} ${pct}` : pct),
    beyond: (name, parts) => (name ? `${name}：${parts}` : parts),
    below: (limit, pct) => `低於 ${limit} ${pct}`,
    above: (limit, pct) => `超出 ${limit} ${pct}`,
    legendItem: (name, n, median) => `${name}（n ${n}，中位數 ${median}）`,
    selected: (name) => `強調 ${name}`,
    atMost: (value) => `≤ ${value}`,
    count: (count, n) => `${count} / ${n} 筆`,
    summary: (name, groups, total) => `${name}：${groups} 組，共 ${total} 筆`,
    tableCaption: (name) => `${name}：各組的分位數`,
    quantile: '分位數',
    quantileText: (p, parts) => `${p}：${parts}`,
    quantileGap: (gap) => `最大相差 ${gap}`,
    rangeHint: '點一下讀累積比例，左右拖曳選一段數值範圍',
    rangeKeyHint: '、Shift 加左右鍵選一段',
    rangeText: (from, to, parts) => `${from}～${to} 之間：${parts}`,
    clearRange: '取消選段',
    rangeCleared: '已取消選段',
  },
  marginalScatter: {
    title: '邊際分布散佈圖',
    empty: '沒有資料',
    clear: '清除',
    cleared: '已清除',
    keyHint: '。左右鍵依 X 逐點、上下鍵依 Y 逐點、Enter 選取、Esc 關閉',
    brushEmpty: '框選範圍內沒有點',
    variable: '變數',
    mean: '平均',
    sd: '標準差',
    min: '最小',
    max: '最大',
    axisUnit: (name, unit) => `${name}（${unit}）`,
    r: (r, p, n) => `r = ${r}（p ${p}，n ${n}）`,
    brush: (count, share, mx, my, r) => `框選 ${count} 點（${share}）：X 平均 ${mx}、Y 平均 ${my}${r ? `、r = ${r}` : ''}`,
    selected: (label, x, y) => `已選 ${label}：X ${x}、Y ${y}`,
    pointText: (label, x, y) => `${label}：X ${x}、Y ${y}`,
    bin: (axis, from, to, n) => `${axis} ${from}～${to}：${n} 點`,
    binSelected: (n) => `其中框選 ${n} 點`,
    summary: (name, n, r) => `${name}：${n} 點${r ? `，r = ${r}` : ''}`,
    tableCaption: (name) => `${name}：兩個變數的摘要`,
    separator: '，',
    outText: (n, share, parts) => `規格外 ${n} 點（${share}）：${parts}`,
    outAxis: (axis, n) => `${axis} ${n}`,
    allIn: '都在規格內',
    outside: '超出規格',
    nextOut: '下一個超出規格的點',
    prevOut: '上一個超出規格的點',
    outKeyHint: '、n / p 跳到超出規格的點',
    compareText: (dx, dy) => `與框外相比：X ${dx}、Y ${dy}`,
    compareOut: (inside, rest) => `規格外 ${inside}，框外 ${rest}`,
    groupStat: (name, n, r, slope) => `${name}（n ${n}）${r ? `r = ${r}` : ''}${r && slope ? '、' : ''}${slope ? `斜率 ${slope}` : ''}`,
  },
  tornado: {
    title: '龍捲風圖',
    empty: '沒有資料',
    baseline: (value) => `基準 ${value}`,
    target: (value) => `目標 ${value}`,
    topShare: (k, share) => `前 ${k} 項占總擺幅 ${share}`,
    crosses: (n, target) => (n ? `${n} 項單獨變動就可能越過目標 ${target}` : `沒有項目會越過目標 ${target}`),
    crossesRow: '單獨變動就可能越過目標',
    topItem: (name, share) => `影響最大：${name}（占 ${share}）`,
    lowLabel: '輸入偏低',
    highLabel: '輸入偏高',
    inputAt: (side, input) => `${side}（${input}）`,
    sideText: (side, result, delta) => `${side} → ${result}（${delta}）`,
    swing: (value, share) => `擺幅 ${value}，占 ${share}`,
    swingHeader: '擺幅',
    more: (n, share) => `顯示其餘 ${n} 項（占 ${share}）`,
    collapse: '收合',
    selected: (name) => `已選 ${name}`,
    clear: '清除',
    cleared: '已清除選取',
    keyHint: '。上下鍵逐項查看，Enter 選取，Esc 清除',
    summary: (name, n, baseline) => `${name}：${n} 個變數，基準 ${baseline}`,
    rowText: (name, low, high, swing) => `${name}：${low}；${high}；${swing}`,
    tableCaption: (name) => `${name}資料表`,
    variable: '變數',
    separator: '，',
    combinedRow: '合併（均方根）',
    combinedText: (rss, worst) => `全部同時變動（假設互相獨立）：均方根合併 ${rss}，全部偏到極端 ${worst}`,
    combinedCrosses: '合併後可能越過目標',
    rangeOf: (from, to) => `${from}～${to}`,
    scenarioHint: '點基準線左側或右側，試算多個變數同時偏離的結果',
    scenarioItem: (name, side) => `${name} ${side}`,
    scenarioText: (items, result, delta) => `試算 ${items} → ${result}（${delta}）`,
    scenarioNote: '以各變數單獨的影響相加估計，不含交互作用',
    listSeparator: '、',
    clearScenario: '清除試算',
    scenarioCleared: '已清除試算',
    scenarioKeyHint: '；左右鍵把目前的變數加入試算',
  },
  eventDrop: {
    title: '事件時間軸',
    empty: '沒有事件',
    overview: '事件密度',
    overviewHint: '（拖曳框選放大）',
    inRange: (n) => `範圍內 ${n} 筆事件`,
    busiestSource: (name, n) => `最多：${name}（${n} 筆）`,
    busiestBucket: (range, n) => `最密集：${range}（${n} 筆）`,
    range: (from, to) => `${from} ～ ${to}`,
    showAll: '顯示全部',
    showAllDone: '已顯示全部時間',
    zoomed: (range) => `已放大到 ${range}`,
    selected: (text) => `已選 ${text}`,
    clear: '清除',
    cleared: '已清除選取',
    itemTitle: (name, source, time) => `${source} ${name}（${time}）`,
    gapBefore: (gap) => `距上一筆 ${gap}`,
    seconds: (n) => `${n} 秒`,
    minutes: (n) => `${n} 分鐘`,
    hours: (n) => `${n} 小時`,
    days: (n) => `${n} 天`,
    sourceDefault: '（未分類）',
    typeDefault: '事件',
    typeHidden: (name) => `已隱藏 ${name}`,
    typeShown: (name) => `已顯示 ${name}`,
    keyHint: '。左右鍵逐筆、上下鍵換列、Enter 選取、+ − 縮放、0 顯示全部、Esc 清除',
    summary: (name, n, sources) => `${name}：${n} 筆事件，${sources} 個來源`,
    tableCaption: (name) => `${name}各來源事件數`,
    sourceHeader: '來源',
    countHeader: '筆數',
    firstHeader: '第一筆',
    lastHeader: '最後一筆',
    separator: '，',
    burstText: (n, minutes) => `連續密集 ${n} 段（${minutes}）`,
    burstTop: (source, n, span) => `最多：${source} ${span}內 ${n} 筆`,
    burstAt: (k, n) => `密集段 ${k} / ${n}`,
    burstPrev: '上一段密集',
    burstNext: '下一段密集',
    burstLive: (source, n, range) => `${source} ${n} 筆，${range}`,
    rate: (inside, outside) => `這段 ${inside}，其他時間 ${outside}`,
    rateTimes: (x) => `（${x} 倍）`,
    perHour: (n) => `每小時 ${n} 筆`,
    perDay: (n) => `每天 ${n} 筆`,
    related: (span, before, after) => `前後 ${span}：之前 ${before} 筆、之後 ${after} 筆`,
    relatedPrev: (text, gap) => `其他來源最近的前一筆是 ${text}，早 ${gap}`,
    relatedZoom: '放大這段',
    sort: '列的順序',
    sortDefault: '預設',
    sortCount: '筆數',
    sortedBy: (name) => `已依${name}排列`,
  },
  sankey: {
    title: '流向圖',
    empty: '沒有資料',
    source: '來源',
    target: '去向',
    value: '數量',
    inflow: (v) => `流入 ${v}`,
    outflow: (v) => `流出 ${v}`,
    share: (source, pct) => `佔 ${source} 流出的 ${pct}`,
    loss: (v, pct) => `未流出 ${v}（佔流入 ${pct}）`,
    targetShare: (target, pct) => `佔 ${target} 流入的 ${pct}`,
    trace: (label, sources, sinks) => `追蹤 ${label}：上游 ${sources} 個源頭、下游 ${sinks} 個終點`,
    separator: '，',
    clear: '取消追蹤',
    cleared: '已取消追蹤',
  },
  scatter: {
    title: '散佈圖',
    empty: '沒有資料',
    legend: '分類',
    point: '資料點',
    all: '全部',
    group: '分組',
    equation: '迴歸式',
    clearSelection: '取消選取',
    selected: (n, mx, my) => `已選取 ${n} 點（平均 ${mx}，${my}）`,
    axisTitle: (label, unit) => (label && unit ? `${label}（${unit}）` : label || unit),
    fitText: (g, eq, r2, n) => `${g ? `${g}：` : ''}${eq}，R² = ${r2}，n = ${n}`,
    tipLine: (name, value) => `${name}：${value}`,
    statsCaption: (title) => `${title}的迴歸統計`,
    ariaLabel: (title, n, x, y, fits) => `${title}：${n} 個點，X 軸 ${x}、Y 軸 ${y}${fits.length ? `；${fits.join('、')}` : ''}`,
    keyHint: '。可用方向鍵移到該方向最近的點，Enter 選取',
    listSep: '，',
  },
  probability: {
    title: '機率圖',
    empty: '資料不足（至少 3 個有效值）',
    data: '資料',
    distribution: '分配',
    dists: { normal: '常態', lognormal: '對數常態', weibull: 'Weibull' },
    mean: '平均',
    sd: '標準差',
    shape: '形狀',
    scale: '尺度',
    pValue: 'p 值',
    verdict: '判定',
    fits: '符合',
    notFits: '不符合',
    excluded: (n) => `（排除 ${n}）`,
    statsCaption: (dist) => `${dist}配適與 Anderson-Darling 檢定`,
    hint: (alpha) => `點落在直線附近表示符合；虛線為 95% 信賴帶，帶外的點標紅。p < ${alpha} 判定不符合（Anderson-Darling）。`,
    rank: (rank, n, pct) => `第 ${rank} / ${n} 小，累積 ${pct}`,
    outside: '在信賴帶外',
    seriesLabel: (name, n, p, verdict) => `${name}：N ${n}，p ${p}，${verdict}`,
    clear: '清除',
    cleared: '已清除',
    listSeparator: '、',
    keyHint: '。左右鍵逐點查看、上下鍵換組、Enter 選取、Shift 加上下鍵移動百分位線、Esc 關閉',
    probeHint: '點圖面固定一條百分位線',
    probe: (pct, values) => `累積 ${pct}：${values}`,
    selected: (name, value, rank) => `已選 ${name ? `${name} ` : ''}${value}（${rank}）`,
    beyond: (name, parts) => (name ? `${name}：預估${parts}` : `預估${parts}`),
    beyondPart: (limit, pct, below) => `${below ? '低於' : '超出'} ${limit} ${pct}`,
    ariaLabel: (title, dist, parts) => `${title}（${dist}）：${parts.join('；')}`,
  },
  contour: {
    title: '回應曲面等高線圖',
    empty: '至少需要 3 個有效的資料點，且兩個因子都要有變化',
    models: { quadratic: '二次模型', interaction: '一次 + 交互作用', linear: '一次模型（平面）' },
    fit: (model, n, r2, adjR2) => `${model}，${n} 點，R² = ${r2}${adjR2 !== null ? `，調整後 R² = ${adjR2}` : ''}`,
    stationary: { maximum: '最大值', minimum: '最小值', saddle: '鞍點' },
    stationaryAt: (kind, x, y, z) => `駐點為${kind}：(${x}, ${y})，預測 ${z}`,
    stationaryOutside: '（在實驗範圍外）',
    goals: { max: '最大', min: '最小', target: (v) => `最接近 ${v}` },
    optimum: (goal, x, y, z) => `範圍內${goal}：(${x}, ${y})，預測 ${z}`,
    predicted: '預測',
    predictedOf: (response) => `預測${response}`,
    spec: '規格',
    outOfSpec: '規格外',
    inSpecShare: (pct) => `範圍內 ${pct} 的組合符合規格`,
    observed: '實驗點',
    plotLabel: (title, x, y, response) => `${title}：橫軸 ${x}、縱軸 ${y}${response ? `，顏色是預測${response}` : ''}。方向鍵移動游標查看預測值`,
    hint: '滑過或用方向鍵移動游標查看預測值',
    cursor: (xName, x, yName, y, z, response) => `${xName} ${x}、${yName} ${y}：預測${response ?? ''} ${z}`,
    legend: '預測值色階',
    hintPinnable: '滑過或用方向鍵移動游標查看預測值；點一下或按 Enter 釘選比較，Esc 清除',
    pinsTitle: '釘選點',
    pinRow: (name, xName, x, yName, y, z) => `${name}：${xName} ${x}、${yName} ${y} → 預測 ${z}`,
    pinDelta: (name, base, d) => `${name} − ${base}：${d}`,
    removePin: (name) => `移除釘選點 ${name}`,
    clearPins: '清除',
    pinOptimum: '釘選最佳點',
    pinned: (name, z) => `已釘選 ${name}，預測 ${z}`,
    pinsCleared: '已清除釘選點',
  },
  treemap: {
    title: '矩形樹圖',
    empty: '沒有資料',
    breadcrumb: '目前位置',
    hint: '點方塊往下一層、點上方路徑回上層；鍵盤方向鍵移動、Enter 往下、Esc 回上層',
    name: '名稱',
    value: '數量',
    share: '佔比',
    metric: '指標',
    center: (v) => `中心 ${v}`,
    drillable: (n) => `有 ${n} 項，可往下看`,
    valueShare: (v, share) => `${v}（${share}）`,
    metricLine: (label, v) => `${label}：${v}`,
    ariaLabel: (title, path, n, total) => `${title}：${path}，${n} 項，合計 ${total}。數值見下方資料表`,
    search: '搜尋節點',
    searchPlaceholder: '搜尋名稱…',
    matchCount: (n) => `找到 ${n} 個符合的節點`,
    noMatch: (q) => `沒有名稱包含「${q}」的節點`,
    clearSearch: '清除搜尋',
    matchLabel: (p, v, s) => `${p}，${v}，佔全部 ${s}，跳到這裡`,
    moreMatches: (n) => `還有 ${n} 個`,
  },
  attrAgreement: {
    title: '屬性一致性分析',
    empty: '沒有判定資料',
    overview: (parts, appraisers, trials) => `${parts} 個零件、${appraisers} 位評估者、每人最多判定 ${trials} 次`,
    within: '評估者內',
    vsStandard: '評估者 vs 標準',
    between: '評估者之間',
    allVsStandard: '所有評估者 vs 標準',
    appraiser: '評估者',
    agreement: '一致率',
    ci: '95% 信賴區間',
    kappa: 'Kappa',
    matched: (m, n) => `${m} / ${n}`,
    target: (pct) => `目標 ${pct}`,
    levels: { excellent: '很好', acceptable: '可接受', poor: '需改善' },
    summary: '一致性摘要',
    misclassification: '誤判明細（次數）',
    misPair: (standard, rating) => `標準 ${standard} → 判 ${rating}`,
    mixed: '前後不一',
    mixedHint: '同一零件多次判定不同的零件數',
    details: '零件明細',
    detailsHint: (n) => `${n} 個零件有不一致或誤判`,
    part: '零件',
    standard: '標準',
    result: '結果',
    allAgree: '一致',
    disagree: '不一致',
    wrong: '誤判',
    panelLabel: (name, items) => `${name}：${items}`,
    item: (appraiser, pct, lo, hi) => `${appraiser} ${pct}（${lo} ~ ${hi}）`,
    rate: (pct, matched, lo, hi) => `${pct}（${matched}） ${lo} ~ ${hi}`,
    listSep: '、',
    na: '—',
    selectedAppraiser: (name) => `已選：${name}`,
    clear: '清除',
    cleared: '已清除選取',
    keyHint: '←→ 切換評估者、Enter 選取、Esc 清除',
    belowTarget: (target) => `低於目標 ${target}`,
    misTotal: (n) => `誤判 ${n} 次`,
    mixedCount: (n) => `${n} 個零件前後不一`,
    onlyProblems: (name) => `只看 ${name} 有問題的零件`,
    problemCount: (n) => `共 ${n} 個`,
  },
  metricTree: {
    title: '指標樹',
    empty: '沒有指標資料',
    worstSummary: (label, pct) => `差異最不利：${label}（${pct}）`,
    expandAll: '全部展開',
    collapseAll: '全部收合',
    computed: '（計算）',
    noTarget: '無目標',
    target: (v) => `目標 ${v}`,
    status: { good: '優於目標', bad: '落後目標', neutral: '接近目標', none: '無目標' },
    hint: (tol) => `差異率在 ±${tol} 內算接近目標`,
    expandHint: '；點節點展開或收合',
    nodeLabel: (label, value, target, variance, status, op) =>
      [`${label} ${value}`, target, variance ? `${variance}（差異）` : '', status, op].filter(Boolean).join('，'),
    ops: { '+': '由下層相加', '-': '由下層相減', '×': '由下層相乘', '÷': '由下層相除' },
    expanded: (label) => `已展開 ${label}`,
    collapsed: (label) => `已收合 ${label}`,
    expandedAll: '已全部展開',
    collapsedAll: '已全部收合',
    closeDetail: '關閉',
    simLabel: '模擬值',
    simReset: '還原',
    simTag: '模擬',
    simBanner: (n, label, from, to, pct) => `模擬：調整 ${n} 個指標，${label} ${from} → ${to}（${pct}）`,
    simClear: '全部還原',
    simulated: (label, v) => `${label} 模擬為 ${v}`,
    simCleared: '已還原為實績',
  },
  sunburst: {
    title: '旭日圖',
    empty: '沒有資料',
    breadcrumb: '目前位置',
    hint: '點弧往下一層、點中央回上一層；滑過看佔比。鍵盤：← → 同一圈、↑ 往外、↓ 往內、Enter 往下、Esc 回上層',
    upShort: '回上層',
    back: (parent) => `回到 ${parent}`,
    name: '名稱',
    value: '數量',
    share: '佔比',
    drillable: (n) => `有 ${n} 個子項，點了往下`,
    valueShare: (value, share) => `${value}（佔 ${share}）`,
    parentShare: (share, parent) => `佔 ${parent} 的 ${share}`,
    ariaLabel: (title, path, n, total) => `${title}：${path}，${n} 項，合計 ${total}`,
    search: '搜尋節點',
    searchPlaceholder: '搜尋名稱…',
    matchCount: (n) => `找到 ${n} 個符合的節點`,
    noMatch: (q) => `沒有名稱包含「${q}」的節點`,
    clearSearch: '清除搜尋',
    matchLabel: (p, v, s) => `${p}，${v}，佔全部 ${s}，跳到這裡`,
    moreMatches: (n) => `還有 ${n} 個`,
  },
  reliability: {
    title: '設備可靠度象限圖',
    empty: '沒有設備資料',
    noFailures: '觀察期間內沒有故障紀錄',
    targetMtbf: 'MTBF 界線',
    targetMttr: 'MTTR 界線',
    criticalCount: (n) => `${n} 台優先處理`,
    quadrants: { good: '少壞好修', reliability: '常壞但好修', maintainability: '少壞但難修', critical: '常壞又難修' },
    quadrantHint: { good: '少壞好修', reliability: '可靠度問題', maintainability: '維修性問題', critical: '優先處理' },
    sizeHint: '點的大小是停機時間',
    xAxis: (unit) => `MTBF 平均故障間隔（${unit}，對數）→ 越右越少壞`,
    yAxis: (unit) => `MTTR 平均修復時間（${unit}）`,
    hours: (v, unit) => `${v} ${unit}`,
    failures: '故障次數',
    availability: '可用度',
    pointLabel: (eq, quadrant, failures, mtbf, mttr, availability) => `${eq}：${quadrant}，故障 ${failures} 次，MTBF ${mtbf}，MTTR ${mttr}，可用度 ${availability}`,
    noFailureList: (list) => `期間內未故障：${list}`,
    noTrail: '分期資料不足，無法畫出軌跡（某些期間沒有故障）',
    selected: (eq) => `已選取 ${eq}`,
    cleared: '已取消選取',
    listSep: '、',
    quadrantList: (quadrant, n) => `${quadrant}：${n} 台，依停機時間`,
    memberItem: (eq, downtime) => `${eq}（停機 ${downtime}）`,
    clearFilter: '顯示全部',
    filtered: (quadrant) => `只看${quadrant}`,
    filterCleared: '顯示全部象限',
    dragMtbf: 'MTBF 界線：拖曳或用方向鍵調整',
    dragMttr: 'MTTR 界線：拖曳或用方向鍵調整',
    targetSet: (label, value) => `${label}設為 ${value}`,
  },
  parallel: {
    title: '平行座標圖',
    empty: '沒有資料（至少要兩條軸）',
    selected: (n, total) => (n === total ? `共 ${total} 筆` : `選到 ${n} / ${total} 筆`),
    clear: '清除框選',
    hint: '在軸上拖曳框選範圍、拖動框選區平移、點一下軸清除；拖曳軸名稱換位置（鍵盤：圖上 ↑↓ 逐條看線；軸名稱上 ←→ 換位置、↑↓ 調整框選的下緣、Shift 加 ↑↓ 調整上緣、Delete 清除框選）',
    lines: '每一筆資料的線（↑↓ 逐條看、←→ 換一條軸）',
    axis: (label, lo, hi, b) => `${label}，範圍 ${lo} 到 ${hi}${b ? `，${b}` : ''}`,
    brushed: (lo, hi) => `已框選 ${lo} 到 ${hi}`,
    row: (n) => `第 ${n} 筆`,
    value: (name, v) => `${name}：${v}`,
    ariaLabel: (title, axes, n, sel) => `${title}：${axes.join('、')}，${n} 筆資料${sel < n ? `，框選後 ${sel} 筆` : ''}`,
    hintReverse: '；連點兩下軸名稱上下反轉（鍵盤 R）',
    reverseLive: (label, down) => `${label}${down ? '：小的在上面' : '：大的在上面'}`,
    find: (name, pct, high) => `框出${name}${high ? '最高' : '最低'} ${pct} 的參數範圍`,
    findNone: '這些資料的參數分布和全部差不多，找不到集中的範圍',
    findLive: (axes) => `已框選 ${axes}`,
    outcome: (name, mean, rest, diff) => `${name}平均 ${mean}，其他 ${rest}（${diff}）`,
    clearAxis: (label) => `取消${label}的框選`,
    listSeparator: '、',
  },
  spaghetti: {
    routeTable: '各路線的距離',
    title: '動線圖',
    empty: '沒有站點',
    viewLabel: '顯示',
    views: { after: '改善後', before: '改善前', compare: '前後比較' },
    totalDistance: '總移動距離',
    trips: '趟數',
    perTrip: '平均每趟',
    crossings: '動線交叉',
    repeated: '重複路段',
    distance: (v, unit) => `${v} ${unit}`,
    route: '路線',
    perTripLength: '每趟',
    count: '趟數',
    total: '合計',
    busiest: '最常走的路段',
    edgeLine: (a, b, trips, length) => `${a} ↔ ${b}：${trips} 趟 × ${length}`,
    reduction: (pct, saved) => `距離減少 ${pct}（少走 ${saved}）`,
    increase: (pct, extra) => `距離增加 ${pct}（多走 ${extra}）`,
    change: (before, after) => `${before} → ${after}`,
    highlight: (label) => `標示「${label}」`,
    ariaLabel: (title, routes, total, crossings) => `${title}：${routes} 條路線，總移動距離 ${total}，${crossings} 處交叉`,
    missing: (label, stops) => `「${label}」有不存在的站點：${stops}`,
    noRoutes: '沒有路線',
    selectedText: (label) => `已選：${label}`,
    clear: '清除',
    cleared: '已清除選取',
    close: '關閉',
    sep: '、',
    keyHint: '←→ 逐站、↑↓ 切換路線、Enter 選取站點、Esc 清除',
    oneWay: (from, to) => `${from} → ${to}`,
    bothWays: (from, to) => `${from} ↔ ${to}（來回）`,
    segmentStats: (trips, length, total) => `${trips} 趟 × ${length} = ${total}`,
    visits: (trips, links) => `進出 ${trips} 趟，連到 ${links} 個站點`,
    noFlows: '沒有路線經過這個站點',
    flowLine: (other, trips, length, routes) => `↔ ${other}：${trips} 趟 × ${length}（${routes}）`,
    crossingTitle: '動線交叉',
    crossingSegment: (route, from, to) => `${route}：${from} → ${to}`,
  },
  correlation: {
    title: '相關矩陣',
    empty: '沒有資料（至少要兩個參數）',
    method: '相關係數',
    pearson: 'Pearson（線性）',
    spearman: 'Spearman（等級）',
    cluster: '依相關性排序',
    faded: (alpha) => `淡色：不顯著（p ≥ ${alpha}）`,
    self: (name) => `${name}（自己）`,
    noData: (a, b, n) => `${a} 與 ${b}：資料不足（n = ${n}）`,
    cell: (a, b, r, n, p, sig) => `${a} 與 ${b}：r = ${r}，n = ${n}，p ${String(p).startsWith('<') ? p : `= ${p}`}${sig ? '' : '（不顯著）'}`,
    pair: (x, y) => `${y} 對 ${x}`,
    closePair: '關閉',
    topPairs: '相關性最強的配對',
    pairsOf: (name) => `與「${name}」最相關`,
    noPairs: (alpha) => `沒有顯著相關的參數（p < ${alpha}）`,
    focusOn: (name) => `只看與「${name}」的相關`,
    clearFocus: '取消聚焦',
  },
  lineBalance: {
    title: '線平衡圖',
    empty: '沒有工站',
    takt: (v) => `節拍 ${v}`,
    bottleneck: (station, v) => `瓶頸 ${station}（${v}）`,
    balanceRate: (pct) => `平衡率 ${pct}`,
    totalWork: (v) => `總工時 ${v}`,
    operators: (n) => `人數 ${n}`,
    operatorsMin: (n, min) => `人數 ${n}（理論最少 ${min}）`,
    overTakt: (n) => `${n} 站超過節拍`,
    operatorsShort: (n) => `${n} 人`,
    average: (v) => `平均 ${v}`,
    hint: '拖曳作業元素到別站重新平衡；鍵盤：Enter 拿起、← → 換站、Enter 放下',
    stationLine: (station, cycle) => `${station} 週期 ${cycle}`,
    segLabel: (name, time, station, kind) => [name, time, station, kind].filter(Boolean).join('，'),
    ariaLabel: (title, n, bottleneck, rate) => `${title}：${n} 站，瓶頸 ${bottleneck}，平衡率 ${rate}`,
    grabbed: (name) => `已拿起 ${name}，用左右鍵換站，Enter 放下，Esc 取消`,
    grabMove: (name, station) => `${name} → ${station}`,
    moved: (name, station) => `${name} 已移到 ${station}`,
    cancelled: '已取消',
    station: '工站',
    operatorsCol: '人數',
    load: '工時',
    cycle: '週期',
    status: '狀態',
    over: '超過節拍',
    ok: '正常',
    taktHandle: '節拍時間（拖曳或用方向鍵調整）',
    taktValue: (v, over) => `${v}，${over} 站超過`,
    taktChanged: (v, over, min) => `節拍 ${v}：${over} 站超過，理論最少 ${min} 人`,
    taktFrom: (from) => `原本 ${from}`,
    taktReset: '還原節拍',
  },
  radar: {
    title: '雷達圖',
    empty: '沒有資料',
    legend: '圖例（點選顯示 / 隱藏）',
    metric: '指標',
    lowerIsBetterLabel: (label) => `${label}（越小越好）`,
    point: (axis, value) => `${axis}：${value}`,
    ariaLabel: (title, axes, series) => `${title}：比較 ${series.join('、')} 的 ${axes.join('、')}。數值見下方資料表`,
    target: '目標',
    belowTarget: '未達目標',
    keyHint: '。可用左右鍵逐項查看、上下鍵切換系列，Enter 選取',
    listSep: '，',
    axisValues: (axis, parts) => `${axis}：${parts}`,
  },
  heatmap: {
    title: '熱力圖',
    ariaLabel: (t, c, r) => `${t}：${c} 欄 × ${r} 列。方向鍵移動格子，Enter 選取或點擊，C、R 選整欄、整列，Esc 清除選取或重設縮放`,
    zoomedTo: (x0, x1, y0, y1) => `顯示 ${x0} 到 ${x1}、${y0} 到 ${y1}`,
    cellLabel: (x, y, v) => `${x}，${y}：${v}`,
    cellTitle: (x, y) => `${x}・${y}`,
    value: '數值',
    noValue: '無資料',
    at: (v, name) => `${v}（${name}）`,
    merged: {
      last: (n) => `共 ${n} 筆，取最後一筆`,
      mean: (n) => `${n} 筆平均`,
      sum: (n) => `${n} 筆合計`,
      min: (n) => `${n} 筆中最小`,
      max: (n) => `${n} 筆中最大`,
    },
    selectedCount: (n) => `已選 ${n} 格`,
    stats: (sum, mean, min, max) => `合計 ${sum}・平均 ${mean}・最小 ${min}・最大 ${max}`,
    statsShort: (sum, mean) => `合計 ${sum}・平均 ${mean}`,
    noValueSelected: '選取的格子都沒有資料',
    clearSelection: '清除選取',
    cleared: '已清除選取',
  },
  calendarHeatmap: {
    legend: '圖例',
    less: '少',
    more: '多',
    noData: '無資料',
    range: (from, to) => (from === null && to === null ? '全部' : from === null ? `小於 ${to}` : to === null ? `${from} 以上` : `${from} – ${to}`),
    cell: (date, value) => `${date}：${value}`,
    ariaLabel: (title, start, end, days) => `${title || '日曆熱圖'}：${start} 至 ${end}，${days} 天有資料。方向鍵逐日移動`,
    rangeKeyHint: '，Shift 加方向鍵選一段日期',
    shortDate: (month, day) => `${month}/${day}`,
    dateRange: (start, end) => `${start} ～ ${end}`,
    summaryDays: (days, dataDays) => (days === dataDays ? `${days} 天` : `${days} 天（${dataDays} 天有資料）`),
    summaryTotal: (total) => `合計 ${total}`,
    summaryMean: (mean) => `日均 ${mean}`,
    summaryMax: (date, value) => `最高 ${date} ${value}`,
    selectedRange: (range, days) => `已選 ${range}，${days}`,
    clear: '清除',
    cleared: '已清除選取',
    vsPrev: (change) => `比前 7 天平均 ${change}`,
    filterLevel: (range) => `只看 ${range} 的日子`,
    levelDays: (n) => `${n} 天在此級距`,
    filterCleared: '已顯示全部級距',
  },
  abcXyz: {
    title: 'ABC / XYZ 分析',
    empty: '沒有料號資料',
    items: '料號數',
    total: '總金額',
    classA: 'A 類',
    classASummary: (c, v) => `${c} 的料號占 ${v} 金額`,
    thA: 'A 類累計 ≤',
    thB: 'B 類累計 ≤',
    thX: 'X 類 CV ≤',
    thY: 'Y 類 CV ≤',
    matrixLabel: 'ABC / XYZ 矩陣，選一格看料號',
    abcName: (c) => `${c} 類`,
    xyzName: (c) => (c === 'X' ? 'X 穩定' : c === 'Y' ? 'Y 波動' : 'Z 不規則'),
    upTo: (pct) => `累計 ≤ ${pct}`,
    rest: '其餘',
    cvAtMost: (cv) => `CV ≤ ${cv}`,
    cvAbove: (cv) => `CV > ${cv}`,
    count: (n) => `${n} 項`,
    cellLabel: (cell, count, share, strategy) => `${cell}：${count} 項，${share}（金額占比）。${strategy}`,
    cellTitle: (cell, count, share) => `${cell}：${count} 項，金額占 ${share}`,
    cleared: '已取消選取',
    strategy: {
      AX: '高金額、需求穩定：自動補貨、低安全庫存、JIT',
      AY: '高金額、有波動：定期檢討預測，安全庫存依波動設定',
      AZ: '高金額、不規則：依訂單採購或生產，密切追蹤',
      BX: '中金額、穩定：自動補貨，定期檢討',
      BY: '中金額、有波動：定期補貨，適度安全庫存',
      BZ: '中金額、不規則：依訂單為主，必要時少量備料',
      CX: '低金額、穩定：大批量、少次數補貨（如雙箱法）',
      CY: '低金額、有波動：定期補貨，安全庫存可放寬',
      CZ: '低金額、不規則：考慮依訂單、停用或與其他料號合併',
    },
    paretoLabel: (n, a, v) => `柏拉圖：${n} 個料號依金額排序，${a} 的料號（A 類）占 ${v} 金額`,
    paretoAxis: '料號（依金額排序）',
    barTitle: (name, value, cum, cell) => `${name}：${value}（累計 ${cum}，${cell}）`,
    thLine: (cls, pct) => `${cls} ${pct}`,
    cumulative: '累計占比',
    hint: '點選或按 Enter 選取矩陣的格子',
    noItems: '這一格沒有料號',
    colItem: '料號',
    colValue: '金額',
    colShare: '占比',
    colMean: '平均需求',
    colCv: 'CV',
    more: (n) => `還有 ${n} 項`,
    search: '搜尋料號',
    searchPlaceholder: '搜尋料號或名稱',
    matchCount: (n) => `找到 ${n} 項`,
    noMatch: (q) => `沒有名稱包含「${q}」的料號`,
    clearSearch: '清除搜尋',
    sortBy: (col) => `依${col}排序`,
  },
  funnel: {
    title: '良率漏斗',
    rty: '直通率',
    stepYield: '站良率',
    cumulative: '累計',
    loss: (n) => `損失 ${n}`,
    worst: '最大損失',
    empty: '沒有資料',
    separator: '，',
    isSelected: '已選取',
    unselected: '已取消選取',
    keyHint: '可用上下鍵逐站查看，Enter 選取',
    whatIf: (pct) => `改善後直通率 ${pct}`,
    lossShare: (n, pct) => `損失 ${n}（佔總損失 ${pct}）`,
    ifFixed: (pct) => `這站做到 100% 時直通率 ${pct}`,
  },
  commandPalette: {
    title: '指令面板',
    placeholder: '搜尋指令或頁面…',
    empty: '找不到符合的指令',
    recent: '最近使用',
    results: (n) => `${n} 個結果`,
    navigate: '選擇',
    run: '執行',
    close: '關閉',
  },
  dashboardGrid: {
    label: '儀表板',
    drag: (title) => `移動或調整「${title}」：方向鍵移動、Shift + 方向鍵調整大小`,
    resize: (title) => `調整「${title}」的大小`,
    moved: (title, x, y) => `「${title}」移到第 ${x} 欄、第 ${y} 列`,
    resized: (title, w, h) => `「${title}」大小 ${w} × ${h}`,
    untitled: '區塊',
  },
  kanban: {
    label: '看板',
    empty: '沒有卡片',
    overLimit: (limit) => `超過在製上限 ${limit}`,
    help: '空白鍵拿起卡片，方向鍵移動，再按空白鍵放下；Escape 取消；Enter 開啟',
    grabbed: (title, column, pos, total) => `已拿起「${title}」：「${column}」第 ${pos} 張，共 ${total} 張`,
    moved: (title, column, pos, total) => `「${title}」：「${column}」第 ${pos} 張，共 ${total} 張`,
    dropped: (title, column, pos) => `「${title}」已放到「${column}」第 ${pos} 張`,
    cancelled: (title) => `取消移動「${title}」`,
    blocked: (title, column) => `「${title}」不能移到「${column}」`,
    card: '卡片',
  },
  richText: {
    toolbar: '格式工具列',
    placeholder: '輸入內容…',
    bold: '粗體',
    italic: '斜體',
    underline: '底線',
    strike: '刪除線',
    heading: (level) => `標題 ${level}`,
    bulletList: '項目清單',
    orderedList: '編號清單',
    blockquote: '引用',
    codeBlock: '程式碼區塊',
    link: '連結',
    linkUrl: '連結網址',
    apply: '套用',
    unlink: '移除連結',
    invalidUrl: '只接受 http、https 或 mailto 開頭的網址',
    undo: '復原',
    redo: '重做',
    clear: '清除格式',
    count: (n, max) => (max ? `${n} / ${max} 字` : `${n} 字`),
    overLimit: (max) => `超過 ${max} 字`,
  },
  barcode: {
    label: (value) => `條碼：${value}`,
    empty: '沒有內容',
    invalid: (chars) => `含有無法編碼的字元：${chars}`,
  },
  cameraScanner: {
    title: '相機掃碼',
    starting: '正在開啟相機…',
    hint: '把條碼或 QR Code 對準框內',
    hintQrOnly: '把 QR Code 對準框內（這個瀏覽器只能讀 QR Code）',
    scanned: (value) => `已掃到 ${value}`,
    start: '開啟相機',
    stop: '關閉相機',
    switchCamera: '切換鏡頭',
    retry: '重試',
    stopped: '相機已關閉',
    errors: {
      denied: '沒有相機權限：請在瀏覽器的網站設定允許這個網頁使用相機',
      notFound: '找不到相機',
      inUse: '相機正被其他程式使用，請先關閉該程式',
      insecure: '相機只能在 HTTPS（或 localhost）的網頁使用',
      unsupported: '這個瀏覽器不支援相機掃碼',
      unknown: '無法開啟相機',
    },
  },
  photoCapture: {
    title: '拍照',
    start: '開啟相機',
    stop: '關閉相機',
    retry: '重試',
    starting: '正在開啟相機…',
    shutter: '拍照',
    switchCamera: '切換鏡頭',
    pickFile: '從相簿選擇',
    list: '已拍的照片',
    empty: '還沒有照片',
    count: (n, max) => (max > 0 ? `${n} / ${max} 張` : `${n} 張`),
    full: (max) => `已達 ${max} 張上限`,
    captured: (n, max) => (max > 0 ? `已拍第 ${n} 張，共可拍 ${max} 張` : `已拍第 ${n} 張`),
    removed: (n) => `已刪除第 ${n} 張`,
    remove: (n) => `刪除第 ${n} 張`,
    photo: (n, time) => `照片 ${n}，${time}`,
    preview: (n, time) => `放大第 ${n} 張，${time}`,
    decodeFailed: '無法讀取這個圖片檔',
  },
  labelSheet: {
    region: '標籤排版',
    summary: (labels, pages, perPage, start) => `共 ${labels} 張標籤，${pages} 頁（每頁 ${perPage} 格）${start > 1 ? `，從第 ${start} 格開始` : ''}`,
    pickHint: '用過的標籤紙：點選第一頁的格子，改從那一格開始印',
    startHere: (n) => `從第 ${n} 格開始印`,
    used: '已用',
    print: '列印',
    resetStart: '從第 1 格開始',
    page: (n, total) => `第 ${n} 頁，共 ${total} 頁`,
    problems: {
      invalid: '標籤紙規格有誤：尺寸、格數要大於 0，邊界與間距不能是負數。',
      overflowX: '標籤橫向超出紙張寬度，請檢查標籤寬、左邊界與間距。',
      overflowY: '標籤直向超出紙張高度，請檢查標籤高、上邊界與間距。',
    },
  },
}

// 英文語系放在獨立模組：沒用到時打包工具不會把它放進主程式（見 locales/enUS.ts 開頭的說明）
export { enUS } from './locales/enUS'

// ===== 部分覆寫 =====

type Fn = (...args: never[]) => unknown

/** 巢狀的 Partial：群組可以只給部分欄位；函式與陣列整個替換。對外用 ChptLocaleInput @internal */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Fn ? T[K] : T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K]
}

/** 給 ChptConfigProvider 的 locale：可以是完整語系，也可以只覆寫部分文字 */
export type ChptLocaleInput = DeepPartial<ChptLocale>

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * 把覆寫合併進基底語系（不修改兩者）。
 * 群組逐層合併 —— 只給 `{ modal: { close: 'X' } }` 時，modal 其他欄位沿用基底，
 * 而不是整個 modal 群組被換成只剩一個欄位（淺合併會讓其他文字變成 undefined）。
 */
export function mergeLocale(base: ChptLocale, override: ChptLocaleInput | undefined): ChptLocale {
  if (!override) return base
  const merge = (a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...a }
    for (const [k, v] of Object.entries(b)) {
      if (v === undefined) continue
      out[k] = isPlainObject(v) && isPlainObject(a[k]) ? merge(a[k] as Record<string, unknown>, v) : v
    }
    return out
  }
  return merge(base as unknown as Record<string, unknown>, override as Record<string, unknown>) as unknown as ChptLocale
}
