/**
 * 組件庫正式入口 — 匯出 canonical 公開 API
 *
 * 一律由此 import（舊的 '@/components/common' 入口與非 Chpt 元件已移除）。
 */

// ===== ui：canonical 通用 UI =====
export {
  ChptAlert, ChptAvatar, ChptBadge, ChptBreadcrumb, ChptButton, ChptCard,
  ChptCheckbox, ChptCodeBlock, ChptCollapse, ChptDarkModeToggle, ChptDataTooltip,
  ChptDatePicker,
  ChptDivider, ChptDrawer, ChptEmpty, ChptFilter, ChptFilterBar, ChptFixedTable,
  ChptHeaderLogoutButton, ChptIcon, ChptInput, ChptModal, ChptModalDock,
  ChptPageSwitcher, ChptPagination, ChptPopconfirm, ChptProgress, ChptRadio,
  ChptSelect, ChptSkeleton, ChptSpinner, ChptSteps, ChptSwitch, ChptTable,
  ChptTabNavigation, ChptTabs, ChptTag, ChptTextarea, ChptToast, ChptTooltip,
  // 2026-09 新增
  ChptDescriptions, ChptDropdown, ChptInputNumber, ChptResult, ChptSegmented,
  ChptSlider, ChptStatistic, ChptTimeline,
  ChptForm, ChptFormItem, ChptUpload, ChptTree,
  ChptAutocomplete, ChptCalendar, ChptCascader, ChptColorPicker, ChptPopover, ChptRate,
  ChptTransfer,
  ChptAnchor, ChptBackTop, ChptConfirmHost, ChptImage, ChptImageViewer, ChptMenu,
  ChptTimePicker, ChptTreeSelect,
  ChptAffix, ChptCarousel, ChptNotificationHost, ChptSplitter, ChptVirtualList,
  ChptCopyButton, ChptCountdown, ChptEllipsis, ChptWatermark,
  ChptConfigProvider, ChptInputTag, ChptList, ChptQRCode, ChptSpace, ChptTour,
  ChptScanInput, ChptFormList, ChptSchemaForm, ChptCommandPalette, ChptDashboardGrid, ChptKanban, ChptRichTextEditor, ChptBarcode, ChptCameraScanner,
  ChptDefectAnnotator,
  ChptImageCompare,
  ChptEquipmentWall,
  ChptAlarmCenter,
  ChptAndonBoard,
  ChptDowntimeLogger,
  ChptPivotTable,
  ChptPmSchedule,
  ChptRecipeEditor,
  ChptTimeScrubber,
  ChptApprovalFlow,
  ChptSwimlane,
  ChptShiftRoster,
  ChptShiftHandover,
  ChptFloorPlan,
  ChptLogViewer,
  ChptLotTrace,
  ChptDiffViewer,
  ChptAuditTrail,
  ChptChecklist,
  ChptMeasurementSheet,
  Chpt8DReport,
  ChptLabelDesigner,
  ChptFishbone,
  ChptValueStreamMap,
  ChptFmeaTable,
  ChptOrgChart,
  ChptMaskedInput,
  ChptCommentThread,
  ChptMentionInput,
  ChptSortableList,
  ChptImageCropper,
  ChptScheduler,
  ChptCronInput,
  ChptJsonViewer,
  ChptQueryBuilder,
  ChptBomTree,
  ChptAqlSampling,
  ChptSkillMatrix,
  ChptHourlyBoard,
  ChptStorageMap,
  ChptPickList,
  ChptSerialRange,
  ChptEcnCutIn,
  ChptSupplierScorecard,
  ChptControlPlan,
  ChptMrpGrid,
  ChptHeijunkaBox,
  ChptCalibrationBoard,
  ChptToolLife,
  ChptNcrDisposition,
  ChptFeederMap,
  ChptWorkInstruction,
  ChptRouteCard,
  ChptSignaturePad,
  ChptNumpad,
} from './ui/index.js'

// ===== charts =====
export {
  DualAxisComboChart, EnterpriseHeatmap, EnterprisePareto, ParetoChart,
  FacetedChart, GridFacetChart, StatusScatterMap, GanttChart,
  HorizontalBarChart, PieChart, SparklineChart, GaugeChart, ControlChart, CapabilityHistogram,
  StateTimeline, BoxPlotChart, WaterfallChart, ChptChartFrame, ChptKpiCard, WaferMap,
  BulletChart, YieldFunnel, CalendarHeatmap, RadarChart, radarScales, radarRatio, LineBalanceChart, lineBalanceLoads, lineBalanceSummary, moveLineBalanceElement, CorrelationMatrix, correlationMatrix, correlationPValue, correlationClusterOrder, ParallelCoordinatesChart, passesBrushes, SunburstChart, layoutSunburst, TreemapChart, layoutTreemap, buildTreemapHierarchy, ProbabilityPlot, fitProbability, probabilityQuantile, normCdf, normInv, andersonDarling, ScatterChart, linearRegression, regressionBand, tQuantile975, SankeyChart, sankeyLayout, sankeyLinkPath, MarimekkoChart, buildMekko, mekkoLayout, mekkoChiSquare, MultiVariChart, buildMultiVari, multiVariPositions, AttributeAgreementChart, analyzeAgreement, fleissKappa, cohenKappa, clopperPearson, kappaLevel, SpaghettiDiagram, summarizeSpaghetti, compareSpaghetti, stationDistance, CapacityLoadChart, periodLoads, suggestLoadMoves, summarizeLoad, capacityOf, CapabilitySummaryChart, summarizeCapability, capabilityInterval, capabilityLevel, capabilityCounts, CumulativeFlowChart, cfdPoints, summarizeFlow, cfdStartIndex, ReliabilityQuadrantChart, reliabilityStats, reliabilityQuadrant, quadrantTargets, reliabilityTrail, SmedChart, smedLayout, toggleSmedType, smedReduction, ReliabilityGrowthChart, crowAmsaa, crowExpected, instantMtbf, timeToMtbf, growthSegments, EnergyLoadChart, demandStats, touCost, overContract, touPeriodAt, splitEnergyByDay, DEFAULT_TOU, AbcXyzChart, abcXyz, abcClass, xyzClass, demandCv, abcItemValue, ABC_CLASSES, XYZ_CLASSES, DEFAULT_ABC_XYZ_THRESHOLDS, DoeEffectsChart, ContourPlot, fitResponseSurface, stationaryPoint, findContourOptimum, predictContourGrid, doeCodeDesign, analyzeDoe, doeTerms, mainEffectMeans, interactionMeans, tCrit975, OeeChart, computeOee, oeeFromCounts, OEE_LOSSES, OEE_LOSS_GROUP, OEE_WORLD_CLASS, EwmaCusumChart, ewma, cusum, spcBaseline, ewmaSeries, GageRRChart, analyzeGage, gageVerdict, fPValue, BumpChart, bumpRows, rankPeriod, UpSetChart, buildUpset, upsetCombos, HorizonChart, horizonRows, sortHorizonRows, RidgelineChart, ridgelineGroups, sortRidgelineGroups, DumbbellChart, dumbbellRows, sortDumbbellRows, dumbbellSummary, NetworkGraph, buildNetwork, networkShortestPath,
  exportChart, elementToSvg, svgToPng, toCsv, csvBlob, downloadBlob, useChartSync,
} from './charts/index.js'

// ===== viewer =====
export { GerberViewer, PcbLayout } from './viewer/index.js'

// ===== excel =====
export {
  ChptExcelEditor, ChptExcelExporter, ChptExcelUploader,
} from './excel/index.js'

// ===== shared =====
export { useToast } from './shared/useToast'
export type { ChptToastItem } from './shared/useToast'
export { useConfirm } from './shared/useConfirm'
export { useNotification } from './shared/useNotification'
export { resolveDatePreset, resolvePresetValue, shiftRange, DEFAULT_DATE_PRESETS } from './shared/datePresets'
export type { DatePresetKey, DatePreset, CustomDatePreset, ShiftDef, DatePresetOptions } from './shared/datePresets'
export { fuzzyMatch, scoreCommand, highlightParts, matchHotkey, formatHotkey, parseHotkey } from './shared/commandSearch'
export type { CommandMatch, SearchableCommand } from './shared/commandSearch'
export { collides, compact, moveItem, clampItem, findSpace, sortLayout, sameLayout } from './shared/gridLayout'
export type { GridItem, GridCompact } from './shared/gridLayout'
export { moveCard, groupCards, indexInColumn, dropIndex } from './shared/kanban'
export type { KanbanCardLike } from './shared/kanban'
export { isSafeUrl } from './shared/safeUrl'
export { encodeBarcode, encodeCode128, encodeCode39, code39CheckChar, BarcodeError } from './shared/barcode'
export type { BarcodeFormat, BarcodeResult } from './shared/barcode'
export { applyNumpadKey, parseNumpad, numpadText, numpadRangeError, numpadKeyFromKeyboard } from './shared/numpad'
export type { NumpadKey, NumpadBufferOptions } from './shared/numpad'
export { createDetector, classifyCameraError, cameraAvailability, createDeduper } from './shared/cameraScan'
export type { ScanFormat, DetectedCode, CameraErrorKind, CodeDetector, ScanFrame } from './shared/cameraScan'
export { rectFromCorners, moveMark, nextMarkId, countByType, markCenter } from './shared/defectMarks'
export type { DefectMark, DefectType } from './shared/defectMarks'
export { filterEquipment, sortEquipment, groupEquipment, countEquipment, averageUtilization, EQUIPMENT_STATUSES, EQUIPMENT_STATUS_COLOR, EQUIPMENT_STATUS_ICON } from './shared/equipment'
export { fitTransform, zoomAt, clampPan } from './shared/floorPlan'
export type { FloorPlanItem, FloorZone, ViewTransform } from './shared/floorPlan'
export type { EquipmentItem, EquipmentStatus, EquipmentMetric } from './shared/equipment'
export { rosterDates, coverage as rosterCoverage, shortages as rosterShortages, rosterWarnings, personStats as rosterPersonStats, setShift, fillRange as fillShiftRange, swapShifts } from './shared/shiftRoster'
export type { RosterShift, RosterPerson, Roster, ShiftRequirement, RosterRules, RosterWarning } from './shared/shiftRoster'
export { fitImage, clampImageView, zoomImageTo, viewOf as imageViewOf, zoomOf as imageZoomOf } from './shared/imageCompare'
export type { ImageView, ImageZoom, CompareMode } from './shared/imageCompare'
export { sortAudit, filterAudit, groupAuditByDay, auditUsers, auditFields, auditSnapshot, compareSnapshots as compareAuditSnapshots } from './shared/auditTrail'
export type { AuditEntry, AuditChange, AuditFilter, AuditDay, AuditDiffRow } from './shared/auditTrail'
export { EIGHT_D_STEPS, FIVE_W2H as EIGHT_D_5W2H, PREVENTION_ITEMS as EIGHT_D_PREVENTION, createEightD, eightDMissing, eightDProgress, eightDText, stepState as eightDStepState, updateStep as eightDUpdateStep } from './shared/eightD'
export type { EightDReport, EightDStep, EightDStepKey, EightDMember, EightDAction, EightDMissing, EightDProgress, EightDStepState, EightDTextLabels, FiveW2HKey, PreventionItem } from './shared/eightD'
export { flattenReasons as flattenDowntimeReasons, findReason as findDowntimeReason, eventDuration as downtimeDuration, eventsInWindow as downtimeInWindow, summarizeDowntime, downtimeToOeeLosses, validateEvent as validateDowntime, formatDuration as formatDowntime } from './shared/downtime'
export type { DowntimeReason, DowntimeEvent, DowntimeOeeLoss, FlatReason as FlatDowntimeReason, DowntimeReasonTotal, DowntimeSummary, DowntimeWindow } from './shared/downtime'
export { ALARM_SEVERITIES, alarmState, sortAlarms, filterAlarms, countUnacked, ackAlarms, shelveAlarms, unshelveAlarms, escalateAlarms, playAlarmTone } from './shared/alarm'
export type { AlarmItem, AlarmSeverity, AlarmState, AlarmView } from './shared/alarm'
export { createElement as createLabelElement, bindTemplate as bindLabelTemplate, templateFields as labelTemplateFields, labelSvg, toZpl as labelToZpl, mmToDots, alignElements as alignLabelElements } from './shared/labelDesigner'
export type { LabelDoc, LabelElement, LabelElementType, LabelText, LabelBarcode, LabelQr, LabelLine, LabelRect, LabelImage, LabelRotation, LabelAlign, LabelRectBox, ResizeHandle as LabelResizeHandle, SnapResult as LabelSnapResult } from './shared/labelDesigner'
export { taktTime as vsmTaktTime, inventoryDays as vsmInventoryDays, vsmMetrics, processLoad as vsmProcessLoad } from './shared/valueStream'
export type { VsmProcess, VsmInventory, VsmCustomer, VsmFlow, VsmMetrics, VsmStep } from './shared/valueStream'
export { rpnOf as fmeaRpn, actionPriority as fmeaActionPriority, actionOverdue as fmeaActionOverdue, actionState as fmeaActionState, fmeaSummary, sortFmea, filterFmea, createFmeaRow, updateFmeaRow, fmeaExportRows } from './shared/fmea'
export type { FmeaRow, FmeaAction, FmeaRatings, FmeaPriority, FmeaActionState, FmeaSummary, FmeaSortKey, FmeaFilter } from './shared/fmea'
export { FISHBONE_5M1E, createFishbone, addCause as fishAddCause, updateCause as fishUpdateCause, removeCause as fishRemoveCause, findCause as fishFindCause, flattenCauses as fishFlattenCauses, fishStats, fishboneOutline } from './shared/fishbone'
export type { FishboneData, FishCategory, FishCause, FishLocation, FishStats, FishLayout, FishBone, FishRow, FishLayoutOptions, Fishbone5M1E } from './shared/fishbone'
export { orgFromFlat, indexOrg as orgIndex, layoutOrg, searchOrg } from './shared/orgChart'
export type { OrgNode, OrgEntry, OrgIndex, OrgLayout, OrgLaidNode, OrgLink, OrgLayoutOptions, OrgDirection } from './shared/orgChart'
export { MASK_PRESETS, DEFAULT_MASK_TOKENS, formatMask, parseMask, applyMask as applyInputMask, validIPv4 } from './shared/inputMask'
export type { MaskTokenDef, MaskItem, MaskResult, ApplyMaskOptions } from './shared/inputMask'
export { addComment, updateComment, removeComment, countComments } from './shared/commentThread'
export type { CommentItem, CommentAuthor, CommentAttachment, RelativeUnit } from './shared/commentThread'
export { parseMentions, mentionMarkup, filterMentionOptions } from './shared/mention'
export type { Mention, MentionOption, MentionQuery, ParsedMentions } from './shared/mention'
export { moveItem as sortMoveItem, flattenTree as sortFlattenTree, findItem as sortFindItem } from './shared/sortableList'
export type { SortItem, SortRow, SortTarget } from './shared/sortableList'
export { resizeRect as cropResizeRect, rotateRect as cropRotateRect, outputSize as cropOutputSize } from './shared/imageCropper'
export type { CropRect, CropHandle, CropRotation, CropView, OutputSizeOptions as CropOutputSizeOptions, ResizeOptions as CropResizeOptions, Size as CropSize } from './shared/imageCropper'
export { layoutColumn as schedLayoutColumn, conflictsOf as schedConflictsOf, weekDays as schedWeekDays } from './shared/scheduler'
export type { SchedEvent, SchedResource, PlacedEvent } from './shared/scheduler'
export { parseCron, nextRuns as cronNextRuns, describeCron, isCronError } from './shared/cron'
export type { CronParsed, CronError, CronFieldName, CronMode, CronSimple, CronTextLabels } from './shared/cron'
export { diffJson, searchJson, pathString as jsonPathString, jsonType } from './shared/jsonViewer'
export type { JsonType, JsonPath, JsonRow, JsonChange, JsonDiff } from './shared/jsonViewer'
export { evaluateQuery, validateQuery, describeQuery, createRule as createQueryRule, createGroup as createQueryGroup, operatorsFor as queryOperatorsFor } from './shared/queryBuilder'
export type { QbField, QbFieldType, QbOperator, QbOption, QbRule, QbGroup, QbNode, QbError, QbTextLabels } from './shared/queryBuilder'
export { explodeBom, whereUsed as bomWhereUsed, diffBom, flattenBom } from './shared/bom'
export type { BomItem, BomRow, BomNeed, BomPartNeed, BomChange, BomDiff } from './shared/bom'
export { AQL_LEVELS, AQL_VALUES, codeLetter as aqlCodeLetter, normalPlan as aqlNormalPlan, aqlVerdict, switchingAdvice as aqlSwitchingAdvice } from './shared/aql'
export type { AqlLevel, CodeLetter as AqlCodeLetter, AqlPlan, AqlVerdict, AqlSeverity, AqlAdvice } from './shared/aql'
export { skillCoverage, skillMatrixSummary, setSkillLevel, isQualified as isSkillQualified } from './shared/skillMatrix'
export { summarizeRoute, reportRoute } from './shared/routeCard'
export type { RouteOp, RouteOpStatus, RouteOpState, RouteSummary } from './shared/routeCard'
export type { SkillLevel, SkillDef, SkillPerson, SkillCell, SkillMatrixData, SkillExpiry, SkillCoverage, SkillMatrixSummary } from './shared/skillMatrix'
export { buildHourlySlots, hourlySummary } from './shared/hourlyBoard'
export { handoverView, handoverAge, openByCategory as handoverOpenByCategory, HANDOVER_CATEGORIES } from './shared/handover'
export type { HandoverItem, HandoverShift, HandoverCategory, HandoverPriority, HandoverView } from './shared/handover'
export type { HourlySlot, HourlyBreak, HourlyRow, HourlySummary, SlotState as HourlySlotState, BuildSlotsOptions as HourlySlotOptions } from './shared/hourlyBoard'
export { buildLayout as buildStorageLayout, searchBins as searchStorageBins, checkMove as checkStorageMove, moveStocks as moveStorageStocks, expiryStatus as storageExpiryStatus } from './shared/storage'
export type { StorageBin, StorageStock, StorageExpiry, BinState as StorageBinState, RackLayout as StorageRackLayout, ZoneLayout as StorageZoneLayout, MoveCheck as StorageMoveCheck, StorageSummary } from './shared/storage'
export { layoutSwimlane, swimTotals, swimLongestPath } from './shared/swimlane'
export type { SwimLane, SwimNode, SwimEdge, SwimNodeType, SwimPlaced, SwimLayout } from './shared/swimlane'
export { applyPickScan, parsePickScan, pickLineStatus, summarizePick, compareLocation as compareStorageLocation } from './shared/pickList'
export type { PickLine, PickLineStatus, PickScan, PickScanResult, PickSummary } from './shared/pickList'
export { toolStatus, lifeRatio, remainingUses, remainingHours, lifeStats, replaceTool, sortTools, toolSummary, DEFAULT_WARN_AT as DEFAULT_TOOL_WARN_AT } from './shared/toolLife'
export type { ToolItem, ToolChange, ToolStatus, ToolSort, LifeStats } from './shared/toolLife'
export { validateDisposition, dispositionCost, requiredApprovers, DISPOSITION_TYPES, DEFAULT_DISPOSITION_RULES } from './shared/ncrDisposition'
export type { DispositionType, DispositionLine, NcrInfo, DispositionIssue, DispositionIssueCode, DispositionCheck, DispositionCost, DispositionRules, RequiredApprover, ApproverRole } from './shared/ncrDisposition'
export { levelSequence, slotPlan, mixDeviation, moveCard as moveHeijunkaCard, slotCounts } from './shared/heijunka'
export type { HeijunkaProduct, MixDeviation } from './shared/heijunka'
export { calibrationStatus, nextDue as calibrationNextDue, daysUntilDue, impactedLots, recordCalibration, sortGauges, calibrationSummary } from './shared/calibration'
export type { Gauge, GaugeUsage, CalResult, CalVerdict, CalStatus, CalImpact } from './shared/calibration'
export { mrpExplode } from './shared/mrp'
export type { LotRule, MrpInput, MrpPeriod, MrpAction, MrpResult } from './shared/mrp'
export { periodScore as supplierPeriodScore, gradeOf as supplierGradeOf, rankSuppliers, gradeCounts as supplierGradeCounts, DEFAULT_SCORE_CONFIG as DEFAULT_SUPPLIER_SCORE_CONFIG } from './shared/supplierScore'
export type { SupplierPeriod, SupplierRecord, ScoreKey as SupplierScoreKey, SupplierGrade, ScoreConfig as SupplierScoreConfig, PeriodScore as SupplierPeriodScore, SupplierScore } from './shared/supplierScore'
export { validateControlPlan, fmeaCoverage, isHighRisk as fmeaIsHighRisk, rowFromFmea as controlRowFromFmea, groupByProcess as groupControlPlan, moveRow as moveControlPlanRow } from './shared/controlPlan'
export type { ControlPlanRow, ControlPlanIssue, ControlPlanIssueCode, FmeaCoverage, ProcessGroup } from './shared/controlPlan'
export { parseSerial, formatSerial, checkRanges as checkSerialRanges, nextFreeRange as nextSerialRange } from './shared/serialRange'
export type { SerialAllocation, ParsedSerial, RangeStat as SerialRangeStat, SerialOverlap, SerialCheck } from './shared/serialRange'
export { cutInPlan, OLD_STOCK_ACTIONS } from './shared/ecnCutIn'
export type { OldStockAction, StockBucket, CutInInput, CutInPeriod, CutInResult } from './shared/ecnCutIn'
export { parseReelCode, matchesSlot as feederMatchesSlot, feederSummary, boardsLeft as feederBoardsLeft } from './shared/feeder'
export type { FeederSlot, FeederReel, FeederLoad, FeederLoads, FeederLogEntry, FeederStock, FeederSummary } from './shared/feeder'
export { blockers as workInstructionBlockers, summarize as summarizeWorkInstruction, inSpec } from './shared/workInstruction'
export type { WiStep, WiMark, WiSpec, WiCheck, WiStepRecord, WiRecord, WiBlock, WiSummary } from './shared/workInstruction'
export { DEFAULT_ANDON_TYPES, DEFAULT_ANDON_THRESHOLDS, callStatus as andonCallStatus, callLevel as andonCallLevel, raiseCall as raiseAndonCall, respondCall as respondAndonCall, resolveCall as resolveAndonCall } from './shared/andon'
export type { AndonCallType, AndonStation, AndonCall, AndonStatus, AndonLevel, AndonThresholds } from './shared/andon'
export { validateRecipe, validateRecipeValue, diffRecipe, goldenDiff as recipeGoldenDiff, recipeAuditEntry, sameRecipeValue, groupRecipeParams } from './shared/recipe'
export type { RecipeParam, RecipeParamType, RecipeOption, RecipeValues, RecipeIssue, RecipeChange, GoldenState as RecipeGoldenState } from './shared/recipe'
export { computePivot, moveField as movePivotField, PIVOT_AGGS } from './shared/pivot'
export type { PivotAgg, PivotField, PivotValue, PivotConfig, PivotRecord, PivotRowNode, PivotResult } from './shared/pivot'
export { planState as pmPlanState, groupByEquipment as groupPmByEquipment, pmCompliance, projectDues as projectPmDues } from './shared/pm'
export type { PmPlan, PmRecord, PmResult, PmStatus, PmPlanState, PmOptions, PmOccurrence, PmCompliance, PmDue } from './shared/pm'
export { advance as advancePlayback, adjacentEvent, niceStep as niceTimeStep } from './shared/timeScrubber'
export type { TimelineEvent } from './shared/timeScrubber'
export { stepStatuses as approvalStepStatuses, flowStatus as approvalFlowStatus, stepDuration as approvalStepDuration, actingApprover, act as approvalAct, delegate as approvalDelegate } from './shared/approval'
export type { ApprovalFlowData, ApprovalStep, Approver, Delegate as ApprovalDelegate, StepMode as ApprovalStepMode, StepStatus as ApprovalStepStatus, FlowStatus as ApprovalFlowStatus, ApproverStatus, ApprovalAction } from './shared/approval'
export { diffParams, flattenParams, buildDiffTree, countDiff, toleranceFor, DIFF_STATUSES } from './shared/paramDiff'
export type { ParamValue, ParamObject, LeafValue, DiffStatus, DiffRow, DiffCounts, DiffTreeNode, ToleranceMap } from './shared/paramDiff'
export { parseLogLine, compileSearch as compileLogSearch, filterLogs, countLevels as countLogLevels, formatLogLine, formatLogTime, LOG_LEVELS } from './shared/logViewer'
export type { LogEntry, LogLevel, LogMatcher } from './shared/logViewer'
export { traceLayers, traceTree, tracePath, layoutTrace } from './shared/lotTrace'
export type { TraceNode, TraceLink, TraceDirection, TraceLayout, TraceTreeNode } from './shared/lotTrace'
export { judgeMeasure, itemStatus as checklistItemStatus, itemIssue as checklistItemIssue, checklistSummary, updateResult as updateChecklistResult, groupChecklist } from './shared/checklist'
export type { ChecklistItem, ChecklistItemType, ChecklistStatus, ChecklistResult, ChecklistResults, ChecklistSummary } from './shared/checklist'
export { judgeMeasure as judgeMeasurement, measureLimits, parseMeasure, summarizeMeasure, tolerancePosition } from './shared/measurement'
export type { MeasureChar, MeasureCharType, MeasureCharClass, MeasureValues, MeasureJudgement, MeasureCharSummary, MeasureVerdict, MeasureSummary } from './shared/measurement'
export { createWidthTracker, signatureBounds, signatureToSVG, exportRect as signatureExportRect } from './shared/signature'
export type { SignaturePoint, SignatureStroke, SignatureWidthOptions, SignatureInput, SignatureBounds, SignatureSvgOptions } from './shared/signature'
export { useConfig, useLocale, provideConfig, zhTW, enUS, mergeLocale } from './shared/config'
export type { ChptConfig, ChptConfigInput, ChptLocale, ChptLocaleInput, ConfigSize } from './shared/config'
export type { NotificationOptions, NotificationAction, NotificationType } from './shared/useNotification'
export type { ConfirmOptions } from './shared/useConfirm'
export { useDarkMode, initDarkMode, THEME_STORAGE_KEY } from './shared/useDarkMode'
export type { ChptThemeMode } from './shared/useDarkMode'
export { useModalManager, generateModalId } from './shared/useModalManager'
export type { MinimizedModalInfo } from './shared/useModalManager'
export { useOptionalRouter } from './shared/useOptionalRouter'
export { useOverlay } from './shared/useOverlay'
export type { UseOverlayOptions } from './shared/useOverlay'
export { warnDeprecated } from './shared/warnDeprecated'
export { validateValue, checkRule } from './shared/formValidation'
export type { FormRule, FormRules, ValidationMessages } from './shared/formValidation'
export type {
  ComponentSize, ColorVariant, RadiusSize, SelectOption, Recordable, DividerDirection,
  Placement, Direction, ButtonNativeType, InputNativeType,
} from './shared/types/ui.types'

// ===== 各子入口的型別（props 的資料形狀與事件 payload） =====
export type {
  AnchorItem, AutocompleteSuggestion, CascaderOption, ChptDatePickerValue, DescriptionItem,
  DropdownItem, ChptFixedTableColumn, ChptFixedTableRow, ViewerImage, MenuItem, MenuKey,
  SegmentOption, SliderMark, TableColumn, TableRow, TableRowKey, TableSortItem,
  TableDefaultSort, TableChangeEvent, TableSortEvent, TableColumnAlign, TableCellContext, TableColumnColor, TableColumnFixed, TableSummaryType, TimelineItem, TourStep, TransferItem,
  ScanResult, ScanStatus, ScanRejectReason, ChptScanInputProps, ScanSource, RecipeSavePayload, ChptRecipeEditorProps, PmScheduleView, ChptPmScheduleProps, ChptDowntimeLoggerProps, ChptAuditTrailProps, ChptFormListProps, Chpt8DReportProps, ChptLabelDesignerProps, ChptFishboneProps, ChptFmeaTableProps, ChptValueStreamMapProps, ChptOrgChartProps, ChptMaskedInputProps, MaskedValue, ChptCommentThreadProps, ChptMentionInputProps, MentionTrigger, MentionValue, ChptSortableListProps, SortChange, ChptImageCropperProps, CropState, CropOutputOptions, ChptSchedulerProps, SchedulerView, ChptCronInputProps, ChptJsonViewerProps, ChptQueryBuilderProps, ChptBomTreeProps, AqlDefectClass, AqlRecord, ChptAqlSamplingProps, ChptPickListProps, ChptSerialRangeProps, ChptEcnCutInProps, ChptSupplierScorecardProps, ChptControlPlanProps, ChptMrpGridProps, ChptHeijunkaBoxProps, ChptCalibrationBoardProps, ChptToolLifeProps, ChptNcrDispositionProps, NcrDispositionSubmit, ChptSkillMatrixProps, HourlyReason, ChptHourlyBoardProps, ChptRouteCardProps, StorageColorMode, StorageMoveEvent, ChptStorageMapProps, FeederRejectReason, ChptFeederMapProps, ChptMeasurementSheetProps, ChptShiftHandoverProps, ChptSwimlaneProps,
  SchemaFormField, SchemaFieldType, SchemaFieldOption, CommandItem, DashboardItem, KanbanColumn, KanbanMoveEvent, RichTextTool,
  TreeNode, UploadFile, UploadRequest, UploadStatus,
} from './ui/index.js'
export type {
  ChartDatum, XAccessor, YAccessor, ContinuousScaleType, XScaleType, XDomain, YDomain,
  ChartLayerType, ChartAxisSide, ChartLayerLegend, ChartLayer,
  BrushMode, BrushSelectionPayload, ChartMargin, TooltipPosition, TooltipPayload, XScale, YScale,
  ChartLayerEvent, ChartSelectionEvent, ChartAxisDomainEvent, ChartResizeEvent, ChartReadyEvent,
  GridFacetCell, TriggerLine, FacetConfig, GridFacet, GridFacetDatum, ParetoDatum, ParetoSortOrder,
  HeatmapDatum, ColorLegendPosition, HeatmapHighlightMode, HeatmapColorScale, HeatmapCell,
  GradientStop, HeatmapCustomRenderers,
  VerticalFacet, ParetoInputItem, ParetoChartDatum, StatusDef, StatusScatterTooltip,
  GanttStatusDef, GanttRowInput, GanttTaskEvent, GanttTooltip, GanttTaskChange, GanttChangeType, GanttDependency,
  GanttSnap,
  HorizontalBarEvent, HorizontalBarTooltip, HorizontalBarReferenceLine, PieSliceEvent, PieTooltip,
  SparklinePoint, SparklineTooltip, GaugeBand,
  ControlChartPoint, ControlChartTooltip, ControlChartAnalysis, ControlChartSpec, HistogramBin, HistogramTooltip,
  ControlChartType, ControlChartLimits, ControlChartViolation, CapabilityResult,
  StateTimelineEvent, StateTimelineTooltip, StateTimelineRowInput, StateDef, StateSummary,
  DualAxisComboChartProps,
  WaferBin, WaferDieInfo, WaferGrid, WaferShape, WaferNotch, YieldSummary, RingYield,
  BulletItem, FunnelStep, FunnelRow, FunnelResult, CalendarDatum, CalendarCell, RadarAxis, RadarSeries, RadarAxisScale, LineBalanceKind, LbStation, LbElement, LbStationLoad, LbSummary, CorrelationMethod, CorrelationCell, ParallelAxis, ParallelRow, ParallelBrushes, SunburstArc, TreemapNode, TreemapTile, ProbabilitySeries, ProbabilityDistribution, ProbabilityFit, ProbabilityPoint, ScatterPoint, Regression, SankeyNodeInput, SankeyLinkInput, SankeyNode, SankeyLink, SankeyLayout, SankeyOptions, MekkoInput, MekkoCell, MekkoColumn, MekkoData, MekkoOptions, MekkoRect, MarimekkoChartProps, MVCell, MVPosition, MVPanel, MVSource, MultiVariData, MultiVariOptions, MultiVariChartProps, AttributeAgreementChartProps, AgreementRecord, AgreementRate, AppraiserAgreement, PartAgreement, AgreementAnalysis, KappaLevel, SpaghettiDiagramProps, SpaghettiZone, SpaghettiStation, SpaghettiRoute, SpaghettiMetric, SpaghettiSegment, SpaghettiEdge, SpaghettiCrossing, SpaghettiRouteSummary, SpaghettiSummary, SpaghettiComparison, CapacityLoadChartProps, LoadItem, CapacityMap, PeriodLoad, LoadMove, LoadSummary, CapabilitySummaryChartProps, CapabilityChar, CapabilityIndexKind, CapabilityLevel, CapabilityRow, CumulativeFlowChartProps, CfdSnapshot, CfdPoint, CfdBottleneck, CfdSummary, ReliabilityQuadrantChartProps, FailureEvent, ReliabilityStat, ReliabilityQuadrant, ReliabilityPeriod, SmedChartProps, SmedElement, SmedType, SmedItem, SmedLayout, ReliabilityGrowthChartProps, CrowFit, GrowthSegment, EnergyLoadChartProps, EnergyView, EnergyInterval, TouPeriod, DemandStats, TouCost, TouCostRow, OverContract, EnergyDay, AbcXyzChartProps, AbcClass, XyzClass, AbcXyzItem, AbcXyzThresholds, AbcXyzRow, AbcXyzCell, AbcXyzResult, DoeEffectsChartProps, ContourPlotProps, ContourModel, ContourModelKind, ContourPoint, ContourGoal, ContourGrid, StationaryKind, DoeRun, DoeDesign, DoeTerm, DoeEffect, DoeAnalysis, OeeChartProps, OeeInput, OeeResult, OeeStep, OeeLossKey, OeeLossGroup, OeeCountsInput, OeeStepKind, OeeTotalKey, EwmaCusumChartProps, EwmaCusumPointEvent, EwmaOptions, CusumOptions, EwmaPoint, CusumPoint, EwmaResult, CusumResult, ShiftEstimate, GageRow, GageResult, GageComponent, GageCell, AnovaRow, GageVerdict, GageOptions, GageError, GageRRChartProps, GagePanel, BumpSeriesInput, BumpRow, BumpOptions, UpsetItemInput, UpsetSetInput, UpsetSet, UpsetCombo, UpsetData, UpsetSort, UpsetFilter, HorizonTime, HorizonPointInput, HorizonSeriesInput, HorizonPoint, HorizonStats, HorizonRow, HorizonSort, RidgelineSeries, RidgelineSpec, RidgelineSort, RidgelineGroup, RidgelineOptions, DumbbellDatum, DumbbellDirection, DumbbellSort, DumbbellStatus, DumbbellRow, DumbbellSummary, NetworkNodeInput, NetworkLinkInput, NetworkNode, NetworkLink, NetworkGraphData, ChartSync, ChartSyncOptions, CrosshairValue,
  BoxPlotGroupEvent, BoxPlotPointEvent, BoxPlotTooltip, BoxPlotReferenceLine, BoxPlotGroupInput, BoxStats, QuartileMethod,
  WaterfallEvent, WaterfallTooltip, WaterfallKind,
  ChartFrameExportFormat, ChptChartFrameProps, ChartExportFormat, ChartExportOptions, CsvColumn, KpiStatus, ChptKpiCardProps,
} from './charts/index.js'
export type {
  GerberLayerInput, GerberImageInfo, PcbBoardInfo, PcbElementEvent,
  PcbElementType, PcbPadShape, PcbPoint, PcbOutline, PcbRegion, PcbTrace, PcbPad, PcbVia,
  PcbSilk, PcbComponent, PcbElement, PcbLayerInput, PcbBoard, PcbData,
} from './viewer/index.js'
export type {
  ExcelExporterColumn, ExcelExporterCellStyle, ExcelExporterSize, ExcelExporterVariant,
} from './excel/index.js'
