<template>
  <div ref="containerRef" class="gage-rr-chart flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <!-- 標題與結論 -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <template v-if="res">
        <span
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
          :class="verdictClass"
          data-verdict
          :data-value="res.verdict"
        >
          <span class="material-symbols-outlined text-[14px] leading-none" aria-hidden="true">{{ verdictIcon }}</span>
          {{ t.verdict[res.verdict] }}
        </span>
        <span class="text-xs text-content-secondary" data-summary>
          {{ t.grrLabel(res.basis) }} <strong class="text-content-primary tabular-nums">{{ fmtPct(res.grrPercent) }}</strong>
          <span class="mx-1 text-content-tertiary">·</span>
          {{ t.ndc }} <strong class="tabular-nums" :class="res.ndc >= 5 ? 'text-content-primary' : 'text-danger'">{{ fmtNdc(res.ndc) }}</strong>
          <span class="text-content-tertiary">{{ t.ndcHint }}</span>
        </span>
        <span class="text-xs text-content-tertiary">{{ t.study(res.parts.length, res.operators.length, res.trials) }}</span>
      </template>
    </div>
    <p v-if="res" class="-mt-1 text-xs text-content-tertiary" data-notes>
      {{ res.interactionP === null ? '' : res.interactionPooled ? t.pooled(fmtP(res.interactionP)) : t.interactionKept(fmtP(res.interactionP)) }}
      <span v-if="res.trimmed" class="text-warning" data-trimmed>{{ t.trimmed(res.trials) }}</span>
    </p>

    <p v-if="!res" class="flex items-center justify-center rounded-md border border-dashed border-stroke-default py-10 text-sm text-content-tertiary" data-error>
      {{ props.emptyText && error === 'empty' ? props.emptyText : t.errors[error!] }}
    </p>

    <template v-else>
      <!-- 作業員圖例：點一下標示該作業員 -->
      <div class="flex flex-wrap items-center gap-2 text-xs" role="group" :aria-label="t.operatorToggle">
        <span class="text-content-secondary">{{ t.operator }}</span>
        <button
          v-for="(op, j) in res.operators"
          :key="op"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 transition-colors touch-target"
          :class="pinnedOp === op ? 'border-stroke-focus bg-surface-secondary text-content-primary' : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="pinnedOp === op"
          :data-op="op"
          @click="setOp(pinnedOp === op ? null : op)"
          @mouseenter="hoverOp = op"
          @mouseleave="hoverOp = null"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: opColor(j) }" aria-hidden="true" />
          {{ op }}
        </button>
        <button
          v-if="oocCells.length"
          type="button"
          class="inline-flex items-center gap-1 rounded-full border border-danger px-2 py-0.5 text-danger hover:bg-danger-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :title="t.oocHint"
          data-export-ignore data-next-ooc
          @click="nextOoc"
        >
          <span class="material-symbols-outlined text-[14px] leading-none" aria-hidden="true">skip_next</span>
          {{ t.oocNext(oocCells.length) }}
        </button>
        <!-- 只有一欄（手機）時這一列放不下它：零件明細自己有關閉鈕，作業員再點一次就取消 -->
        <button v-if="gridCols > 1 && (pinnedOp !== null || pinnedPart !== null)" type="button" class="grr-link touch-target" data-export-ignore data-clear-selection @click="clearAll">{{ t.clearSelection }}</button>
      </div>

      <div class="grid gap-4" :style="{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }">
        <template v-for="(pk, at) in shownPanels" :key="pk">
          <figure class="relative m-0 rounded-md border border-stroke-light bg-surface-primary text-content-primary p-2" :data-panel="pk">
            <figcaption class="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-content-primary">
              {{ t.panels[pk] }}
              <span v-if="pk === 'components'" class="flex flex-wrap gap-2 font-normal text-content-secondary">
                <span v-for="s in compSeries" :key="s.key" class="inline-flex items-center gap-1"><span class="inline-block h-2 w-2.5 rounded-sm" :style="{ background: s.color }" />{{ s.label }}</span>
              </span>
              <span v-else-if="pk === 'mean'" class="font-normal text-content-tertiary">{{ t.outside(fmtPct(outsidePct)) }}</span>
              <span v-else-if="pk === 'byPart'" class="font-normal text-content-tertiary" data-export-ignore>{{ t.partHint }}</span>
            </figcaption>

            <svg
              :width="panelW"
              :height="props.panelHeight"
              class="block rounded outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              role="slider"
              tabindex="0"
              :aria-label="panelAria(pk)"
              :aria-valuetext="markText(pk)"
              aria-valuemin="1"
              :aria-valuemax="marks[pk].length"
              :aria-valuenow="markAt(pk) + 1"
              @mouseleave="onLeave"
              @keydown="onPanelKey(pk, $event)"
              @focus="onPanelFocus(pk, $event)"
              @blur="onLeave"
            >
              <!-- y 軸 -->
              <g aria-hidden="true">
                <template v-for="tk in yTicks(pk)" :key="tk.v">
                  <line :x1="M.l" :x2="panelW - RIGHT[pk]" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" />
                  <text :x="M.l - 4" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.text }}</text>
                </template>
              </g>

              <!-- ① 變異成分 -->
              <g v-if="pk === 'components'">
                <g v-for="lv in [10, 30]" :key="lv" aria-hidden="true">
                  <line :x1="M.l" :x2="panelW - RIGHT[pk]" :y1="yOf(pk, lv)" :y2="yOf(pk, lv)" stroke-dasharray="4 3" :style="{ stroke: lv === 10 ? chartPalette.good : chartPalette.critical }" />
                  <text :x="panelW - RIGHT[pk] + 4" :y="yOf(pk, lv) + (lv === 10 ? 4 : -2)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ lv }}%</text>
                </g>
                <g v-for="(g, gi) in compGroups" :key="g.source" :data-comp="g.source">
                  <rect
                    v-for="(s, si) in compSeries"
                    :key="s.key"
                    :x="compX(gi, si)"
                    :y="yOf(pk, s.value(g))"
                    :width="compBarW"
                    :height="Math.max(0, yOf(pk, 0) - yOf(pk, s.value(g)))"
                    :style="{ fill: s.color }"
                    :data-series="s.key"
                    @mouseenter="pointAt(compMark(g.source, s.key))"
                  />
                  <text v-bind="nameAttrs(pk, gi)" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true"><title v-if="namesOf.components.full[gi]">{{ namesOf.components.full[gi] }}</title>{{ namesOf.components.texts[gi] }}</text>
                </g>
              </g>

              <!-- ② R 圖、③ X̄ 圖：依作業員分段 -->
              <g v-else-if="pk === 'range' || pk === 'mean'">
                <g aria-hidden="true">
                  <line v-for="(lim, li) in limitsOf(pk)" :key="li" :x1="M.l" :x2="panelW - RIGHT[pk]" :y1="yOf(pk, lim.v)" :y2="yOf(pk, lim.v)" :stroke-dasharray="lim.center ? undefined : '4 3'" :style="{ stroke: lim.center ? chartTheme.axis : chartTheme.danger }" />
                  <text v-for="(lim, li) in limitLabels(pk)" :key="`l${li}`" :x="panelW - RIGHT[pk] + 4" :y="lim.y" dy="0.35em" font-size="9" :style="{ fill: lim.center ? chartTheme.textMuted : chartTheme.danger }">{{ lim.label }}</text>
                  <line v-for="j in res.operators.length - 1" :key="`sep${j}`" :x1="cellX(j * res.parts.length) - cellStep / 2" :x2="cellX(j * res.parts.length) - cellStep / 2" :y1="M.t" :y2="props.panelHeight - bOf(pk)" :style="{ stroke: chartTheme.border }" />
                </g>
                <g v-for="(op, j) in res.operators" :key="op" :data-op-series="op" :style="{ opacity: dimOp(op) ? 0.25 : 1 }">
                  <path :d="cellPath(pk, j)" fill="none" stroke-width="1.5" :style="{ stroke: opColor(j) }" />
                  <circle
                    v-for="(c, i) in cellsOf(op)"
                    :key="c.part"
                    :cx="cellX(j * res.parts.length + i)"
                    :cy="yOf(pk, pk === 'range' ? c.range : c.mean)"
                    :r="activePart === c.part ? 4.5 : 3"
                    :style="{ fill: pk === 'range' && c.range > res.rLimits.ucl ? chartTheme.danger : opColor(j), stroke: chartTheme.surface, opacity: dimPart(c.part) ? 0.35 : 1 }"
                    stroke-width="1"
                    :data-cell="`${c.part}|${op}`"
                    :data-pinned="pinnedPart === c.part && (pinnedOp === null || pinnedOp === op) ? '' : undefined"
                    class="cursor-pointer"
                    @mouseenter="pointAt(cellMark(pk, c))"
                    @click="clickCell(pk, c)"
                  />
                  <text v-bind="nameAttrs(pk, j)" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true"><title v-if="namesOf[pk].full[j]">{{ namesOf[pk].full[j] }}</title>{{ namesOf[pk].texts[j] }}</text>
                </g>
              </g>

              <!-- ④ 依零件 -->
              <g v-else-if="pk === 'byPart'">
                <rect v-if="pinnedPart !== null" :x="partX(partIdx(pinnedPart)) - partStep / 2" :y="M.t" :width="partStep" :height="props.panelHeight - M.t - bOf(pk)" :style="{ fill: chartPalette.primary, opacity: 0.12 }" aria-hidden="true" data-pinned-band />
                <rect v-if="activePart !== null && activePart !== pinnedPart" :x="partX(partIdx(activePart)) - partStep / 2" :y="M.t" :width="partStep" :height="props.panelHeight - M.t - bOf(pk)" :style="{ fill: chartTheme.accent, opacity: 0.08 }" aria-hidden="true" />
                <g v-for="(pt, i) in res.parts" :key="pt" :data-part="pt" class="cursor-pointer" @mouseenter="pointAt(partMark(pt))" @click="clickPart(pt)">
                  <rect :x="partX(i) - partStep / 2" :y="M.t" :width="partStep" :height="props.panelHeight - M.t - bOf(pk)" fill="transparent" />
                  <circle
                    v-for="(v, k) in partValues(pt)"
                    :key="k"
                    :cx="partX(i) + v.dx"
                    :cy="yOf(pk, v.value)"
                    r="2.2"
                    :style="{ fill: opColor(v.opIndex), opacity: dimOp(v.op) ? 0.15 : 0.6 }"
                  />
                  <text v-for="tk in partNames(i)" :key="tk.i" :x="tk.x" :y="props.panelHeight - 8" text-anchor="middle" font-size="10" :style="{ fill: tk.strong ? chartTheme.text : chartTheme.textMuted, fontWeight: tk.strong ? 600 : 400 }" aria-hidden="true">{{ tk.label }}</text>
                </g>
                <path :d="meanPath(res.parts.map((pt, i) => [partX(i), yOf(pk, res!.partMeans.get(pt)!)]))" fill="none" stroke-width="2" :style="{ stroke: chartTheme.text }" pointer-events="none" aria-hidden="true" />
                <circle v-for="(pt, i) in res.parts" :key="`m${pt}`" :cx="partX(i)" :cy="yOf(pk, res.partMeans.get(pt)!)" r="3.5" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" pointer-events="none" aria-hidden="true" />
              </g>

              <!-- ⑤ 依作業員：盒鬚 + 平均 -->
              <g v-else-if="pk === 'byOperator'">
                <g v-for="(op, j) in res.operators" :key="op" :data-op-box="op" class="cursor-pointer" :style="{ opacity: dimOp(op) ? 0.3 : 1 }" @mouseenter="pointAt(opMark(op))" @click="clickOp(op)">
                  <rect :x="opX(j) - opStep / 2" :y="M.t" :width="opStep" :height="props.panelHeight - M.t - bOf(pk)" fill="transparent" />
                  <line :x1="opX(j)" :x2="opX(j)" :y1="yOf(pk, opStats[j].min)" :y2="yOf(pk, opStats[j].max)" :style="{ stroke: chartTheme.axis }" />
                  <rect
                    :x="opX(j) - boxW / 2"
                    :y="yOf(pk, opStats[j].q3)"
                    :width="boxW"
                    :height="Math.max(1, yOf(pk, opStats[j].q1) - yOf(pk, opStats[j].q3))"
                    rx="2"
                    :style="{ fill: opColor(j), fillOpacity: 0.25, stroke: opColor(j) }"
                  />
                  <line :x1="opX(j) - boxW / 2" :x2="opX(j) + boxW / 2" :y1="yOf(pk, opStats[j].median)" :y2="yOf(pk, opStats[j].median)" stroke-width="2" :style="{ stroke: opColor(j) }" />
                  <text v-bind="nameAttrs(pk, j)" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true"><title v-if="namesOf.byOperator.full[j]">{{ namesOf.byOperator.full[j] }}</title>{{ namesOf.byOperator.texts[j] }}</text>
                </g>
                <path :d="meanPath(res.operators.map((op, j) => [opX(j), yOf(pk, res!.operatorMeans.get(op)!)]))" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.text }" pointer-events="none" aria-hidden="true" />
                <circle v-for="(op, j) in res.operators" :key="`m${op}`" :cx="opX(j)" :cy="yOf(pk, res.operatorMeans.get(op)!)" r="3.5" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" pointer-events="none" aria-hidden="true" />
              </g>

              <!-- ⑥ 交互作用 -->
              <g v-else-if="pk === 'interaction'">
                <g v-for="(op, j) in res.operators" :key="op" :data-op-line="op" :style="{ opacity: dimOp(op) ? 0.2 : 1 }">
                  <path :d="meanPath(res.parts.map((pt, i) => [partX(i), yOf(pk, cell(pt, op).mean)]))" fill="none" stroke-width="2" :style="{ stroke: opColor(j) }" />
                  <circle
                    v-for="(pt, i) in res.parts"
                    :key="pt"
                    :cx="partX(i)"
                    :cy="yOf(pk, cell(pt, op).mean)"
                    :r="activePart === pt ? 4.5 : 3"
                    :style="{ fill: opColor(j), stroke: chartTheme.surface }"
                    class="cursor-pointer"
                    data-mean-dot
                    @mouseenter="pointAt(cellMark(pk, cell(pt, op)))"
                    @click="clickCell(pk, cell(pt, op))"
                  />
                </g>
                <text v-for="tk in partTicks" :key="`x${tk.i}`" :x="tk.x" :y="props.panelHeight - 8" text-anchor="middle" font-size="10" :style="{ fill: tk.strong ? chartTheme.text : chartTheme.textMuted }" aria-hidden="true"><title v-if="tk.full">{{ tk.full }}</title>{{ tk.label }}</text>
              </g>
            </svg>

            <div
              v-if="tip && tip.panel === pk"
              v-tip
              class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
              :style="tip.style"
              data-export-ignore
              data-tip
              role="tooltip"
              data-tooltip
            >
              <div v-for="(line, k) in tip.lines" :key="k" :class="k === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
            </div>
          </figure>

          <!-- 已選零件：各作業員的量測值與偏差；接在點的那張圖下面，圖才不會往下掉 -->
          <div v-if="partDetail && at === detailAfter" class="col-span-full rounded-md border border-stroke-light bg-surface-primary text-content-primary p-2 text-xs" data-part-detail>
            <div class="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 pointer-coarse:gap-y-2">
              <span class="font-semibold text-content-primary">{{ t.partDetail(partDetail.part) }}</span>
              <span class="tabular-nums text-content-secondary">{{ t.clauses([`${t.mean} ${fmtFine(partDetail.mean)}`, t.between(fmtFine(partDetail.min), fmtFine(partDetail.max))]) }}</span>
              <span v-if="partDetail.worst" class="text-content-secondary" data-worst-op>{{ t.worstOperator(partDetail.worst.operator, fmtSigned(partDetail.worst.diff)) }}</span>
              <button type="button" class="grr-link ml-auto touch-target" data-export-ignore data-close-detail @click="setPart(null)">{{ t.closeDetail }}</button>
            </div>
            <div v-scroll-region.pin="t.partDetail(partDetail.part)" class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
              <table class="w-full tabular-nums">
                <thead>
                  <tr class="border-b border-stroke-default text-content-secondary">
                    <th scope="col" class="whitespace-nowrap py-1 pr-2 text-left font-medium">{{ t.operator }}</th>
                    <th scope="col" class="whitespace-nowrap px-2 py-1 text-left font-medium">{{ t.values }}</th>
                    <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.mean }}</th>
                    <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.range }}</th>
                    <th scope="col" class="whitespace-nowrap py-1 pl-2 text-right font-medium">{{ t.deviation }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="r in partDetail.rows"
                    :key="r.operator"
                    class="border-b border-stroke-light"
                    :class="pinnedOp === r.operator ? 'bg-accent-subtle' : ''"
                    :data-detail-op="r.operator"
                  >
                    <th scope="row" class="whitespace-nowrap py-1 pr-2 text-left font-medium text-content-primary" :class="{ 'bg-accent-subtle': pinnedOp === r.operator }">
                      <span class="mr-1 inline-block h-2 w-2 rounded-full" :style="{ background: opColor(r.index) }" aria-hidden="true" />{{ r.operator }}
                    </th>
                    <td class="whitespace-nowrap px-2 py-1 text-content-secondary">{{ r.values.map(fmtFine).join(' / ') }}</td>
                    <td class="px-2 py-1 text-right text-content-primary">{{ fmtFine(r.mean) }}</td>
                    <td class="px-2 py-1 text-right" :class="r.overUcl ? 'font-semibold text-danger' : 'text-content-primary'" :data-over-ucl="r.overUcl || undefined">{{ fmtFine(r.range) }}</td>
                    <td class="py-1 pl-2 text-right" :class="partDetail.worst?.operator === r.operator ? 'font-semibold text-content-primary' : 'text-content-secondary'">{{ fmtSigned(r.diff) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>

      <!-- 數值表：兩張都放得進半寬才並排，不然上下排（不用捲就看得到所有欄） -->
      <div v-if="props.showTables" class="flex flex-wrap gap-4" data-tables>
        <div v-scroll-region.pin="t.tableComponents" class="grr-table chart-scroller relative grid grid-cols-1 overflow-x-auto rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          <table class="w-full text-xs tabular-nums" data-table="components">
            <caption class="mb-1 text-left text-xs font-medium text-content-primary"><span class="sticky left-0 inline-block">{{ t.tableComponents }}</span></caption>
            <thead>
              <tr class="border-b border-stroke-default text-content-secondary">
                <th scope="col" class="whitespace-nowrap py-1 pr-2 text-left font-medium">{{ t.cols.source }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.cols.contribution }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.cols.sd }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.cols.studyVar(props.multiplier) }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.cols.pctStudyVar }}</th>
                <th v-if="hasTol" scope="col" class="whitespace-nowrap py-1 pl-2 text-right font-medium">{{ t.cols.pctTolerance }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in res.components" :key="c.source" class="border-b border-stroke-light" :class="c.source === 'grr' ? 'font-semibold text-content-primary' : 'text-content-secondary'">
                <th scope="row" class="whitespace-nowrap py-1 pr-2 text-left font-[inherit]" :class="['operator', 'interaction'].includes(c.source) ? 'pl-6' : ['repeatability', 'reproducibility'].includes(c.source) ? 'pl-3' : ''">{{ t.sources[c.source] }}</th>
                <td class="px-2 py-1 text-right">{{ fmtPct(c.contribution) }}</td>
                <td class="px-2 py-1 text-right">{{ fmt(c.sd) }}</td>
                <td class="px-2 py-1 text-right">{{ fmt(c.studyVar) }}</td>
                <td class="px-2 py-1 text-right">{{ fmtPct(c.pctStudyVar) }}</td>
                <td v-if="hasTol" class="py-1 pl-2 text-right">{{ c.pctTolerance === null ? '' : fmtPct(c.pctTolerance) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-scroll-region.pin="res.anovaReduced ? t.tableAnovaReduced : t.tableAnova" class="grr-table chart-scroller relative grid grid-cols-1 overflow-x-auto rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          <table class="w-full text-xs tabular-nums" data-table="anova">
            <caption class="mb-1 text-left text-xs font-medium text-content-primary"><span class="sticky left-0 inline-block">{{ res.anovaReduced ? t.tableAnovaReduced : t.tableAnova }}</span></caption>
            <thead>
              <tr class="border-b border-stroke-default text-content-secondary">
                <th scope="col" class="whitespace-nowrap py-1 pr-2 text-left font-medium">{{ t.cols.source }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">{{ t.cols.df }}</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">SS</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">MS</th>
                <th scope="col" class="whitespace-nowrap px-2 py-1 text-right font-medium">F</th>
                <th scope="col" class="whitespace-nowrap py-1 pl-2 text-right font-medium">P</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in res.anovaReduced ?? res.anova" :key="a.source" class="border-b border-stroke-light text-content-secondary">
                <th scope="row" class="whitespace-nowrap py-1 pr-2 text-left font-normal">{{ t.anovaSources[a.source] }}</th>
                <td class="px-2 py-1 text-right">{{ a.df }}</td>
                <td class="px-2 py-1 text-right">{{ fmt(a.ss) }}</td>
                <td class="px-2 py-1 text-right">{{ a.ms === null ? '' : fmt(a.ms) }}</td>
                <td class="px-2 py-1 text-right">{{ a.f === null ? '' : fmtF(a.f) }}</td>
                <td class="whitespace-nowrap py-1 pl-2 text-right">{{ a.p === null ? '' : fmtP(a.p) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { analyzeGage, outsideFraction, type GageCell, type GageComponent, type GageResult, type GageRow } from './utils/gageRR'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { bandNameAttrs, bandNames, axisRoom, pointTicks, strongTicks } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { maxOf, minOf } from './utils/extent'

/**
 * GageRRChart —— 量測系統分析圖（Gage R&R，交叉設計、ANOVA 法）
 *
 * 一次給出量測系統分析的六張標準圖與數值表：
 * ① 變異成分（% 貢獻度 / % 研究變異 / % 公差，10% 與 30% 參考線）
 * ② R 管制圖（依作業員）：點超出 UCL 代表該作業員量測不穩定
 * ③ X̄ 管制圖（依作業員）：大部分點要在界限「外」—— 代表量測能分辨零件
 * ④ 依零件：每個零件的所有量測值與平均
 * ⑤ 依作業員：盒鬚圖與平均（作業員之間的偏差）
 * ⑥ 作業員 × 零件交互作用：線不平行代表某些人量某些零件特別有偏差
 *
 * 判定：%GRR < 10% 可接受、10～30% 視用途而定、> 30% 不可接受；ndc ≥ 5。
 * 鍵盤：Tab 走到各張圖，←→ 逐一看（↑↓ 換作業員、看同一個零件）、Enter 等同點擊、Esc 清除標示。
 */

export type GagePanel = 'components' | 'range' | 'mean' | 'byPart' | 'byOperator' | 'interaction'

export interface GageRRChartProps {
  /** 量測資料：{ part, operator, value }，每位作業員對每個零件量 2 次以上 */
  data: GageRow[]
  /** 公差（USL − LSL），給了才算 %公差 */
  tolerance?: number | null
  /** 研究變異倍數（6 或 5.15） */
  multiplier?: number
  /** 交互作用 p 值大於它就併入誤差 */
  interactionAlpha?: number
  /** 判定依據：auto = 有公差用 %公差，否則 %研究變異 */
  basis?: 'auto' | 'studyVar' | 'tolerance'
  /** 要顯示的圖與順序 */
  panels?: GagePanel[]
  /** 顯示變異成分與 ANOVA 表 */
  showTables?: boolean
  /** 已選（標示）的作業員（v-model:selectedOperator） */
  selectedOperator?: string | null
  /** 已選的零件（v-model:selectedPart）：各圖標示並顯示該零件的明細 */
  selectedPart?: string | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 每張小圖的高度 */
  panelHeight?: number
  title?: string
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
}

const ALL_PANELS: GagePanel[] = ['components', 'range', 'mean', 'byPart', 'byOperator', 'interaction']

const i18n = useLocale()
const t = computed(() => i18n.value.gageRR)
const props = withDefaults(defineProps<GageRRChartProps>(), {
  tolerance: null,
  multiplier: 6,
  interactionAlpha: 0.05,
  basis: 'auto',
  panels: () => ['components', 'range', 'mean', 'byPart', 'byOperator', 'interaction'],
  showTables: true,
  selectedOperator: null,
  selectedPart: null,
  width: 900,
  autoResize: false,
  debounceDelay: 100,
  panelHeight: 200,
  title: '',
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  /** 點 R / X̄ / 交互作用圖上的一點（某零件 × 某作業員） */
  (e: 'cell-click', cell: GageCell): void
  /** 點依零件圖的某個零件（或按 Enter） */
  (e: 'part-click', part: string): void
  (e: 'update:selectedOperator', operator: string | null): void
  (e: 'update:selectedPart', part: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    onLeave()
    hoverOp.value = null
  },
  marks: '[data-series], [data-cell], [data-part], [data-op-box], [data-mean-dot]',
})

// ---- 計算 ----
const analysis = computed(() =>
  analyzeGage(props.data, { tolerance: props.tolerance, multiplier: props.multiplier, interactionAlpha: props.interactionAlpha, basis: props.basis })
)
const res = computed<GageResult | null>(() => analysis.value.result)
const error = computed(() => analysis.value.error)
const hasTol = computed(() => !!res.value && res.value.components[0].pctTolerance !== null)
const outsidePct = computed(() => (res.value ? outsideFraction(res.value) * 100 : 0))
const shownPanels = computed(() => props.panels.filter((p) => ALL_PANELS.includes(p)))
const cellMap = computed(() => new Map((res.value?.cells ?? []).map((c) => [`${c.part}\u0000${c.operator}`, c])))
const cell = (pt: string, op: string) => cellMap.value.get(`${pt}\u0000${op}`)!
const cellsOf = (op: string) => res.value!.parts.map((pt) => cell(pt, op))
const partIdx = (pt: string) => res.value!.parts.indexOf(pt)

// ---- 版面 ----
const GAP = 16
const MY = { t: 10, b: 24 }
const TICK_SIZE = 10
const gridCols = computed(() => (effectiveWidth.value >= 760 ? 2 : 1))
/** 明細開在哪張圖下面：點的那張。開著的時候不搬家，不然上面的高度變了，點的圖又會跳 */
const detailUnder = ref<GagePanel>('byPart')
/** 明細接在第幾張圖後面：那張圖所在的那一列的最後一張 */
const detailAfter = computed(() => {
  const n = shownPanels.value.length
  const i = shownPanels.value.indexOf(detailUnder.value)
  return i < 0 ? n - 1 : Math.min(n, (Math.floor(i / gridCols.value) + 1) * gridCols.value) - 1
})
const panelW = computed(() => Math.max(MIN_CHART_WIDTH - 18, Math.floor((effectiveWidth.value - GAP * (gridCols.value - 1)) / gridCols.value) - 18))
/** 左邊每張圖一樣寬，照最長的刻度留 */
const M = computed(() => ({ ...MY, l: axisRoom(shownPanels.value.flatMap((pk) => tickTexts.value.get(pk)?.map((tk) => tk.text) ?? []), 10, { min: 48, beside: 8, max: panelW.value * 0.35 }) }))
/** 右側留多寬：R、X̄ 圖寫管制界限（兩張一樣寬，上下對得起來），變異成分寫 10% / 30%，其他圖用窄邊 */
const RIGHT = computed<Record<GagePanel, number>>(() => {
  const limits = res.value ? [...limitsOf('range'), ...limitsOf('mean')].map((l) => l.label) : []
  const limitW = axisRoom(limits, 9, { min: 60, beside: 8, max: panelW.value * 0.35 })
  return { components: 28, range: limitW, mean: limitW, byPart: 12, byOperator: 12, interaction: 12 }
})
const innerOf = (pk: GagePanel) => panelW.value - M.value.l - RIGHT.value[pk]
/** 一張圖分成 n 段，第 i 段的中間 */
const slotX = (pk: GagePanel, i: number, n: number) => M.value.l + ((i + 0.5) * innerOf(pk)) / n

const nCells = computed(() => (res.value ? res.value.cells.length : 1))
const cellStep = computed(() => innerOf('range') / nCells.value)
const cellX = (i: number) => M.value.l + (i + 0.5) * cellStep.value
const partStep = computed(() => innerOf('byPart') / (res.value?.parts.length || 1))
const partX = (i: number) => slotX('byPart', i, res.value?.parts.length || 1)
const opStep = computed(() => innerOf('byOperator') / (res.value?.operators.length || 1))
const opX = (j: number) => slotX('byOperator', j, res.value?.operators.length || 1)
const boxW = computed(() => Math.min(36, opStep.value * 0.4))

/** 變異來源、作業員的名稱：放不下時斜著寫，那張圖的下方多留一點 */
const namesOf = computed(() => {
  const ops = res.value?.operators ?? []
  const names = (pk: GagePanel, texts: string[]) =>
    bandNames(texts.map((text, i) => ({ at: slotX(pk, i, texts.length), text, width: innerOf(pk) / texts.length })), { fontSize: TICK_SIZE, left: 0, chartHeight: props.panelHeight, flat: MY.b })
  return { components: names('components', compGroups.value.map((g) => t.value.short[g.source])), range: names('range', ops), mean: names('mean', ops), byOperator: names('byOperator', ops) }
})
type NamedPanel = keyof typeof namesOf.value
const bOf = (pk: GagePanel) => (pk in namesOf.value ? namesOf.value[pk as NamedPanel].height : MY.b)
function nameAttrs(pk: NamedPanel, i: number) {
  const { tilted, texts, height } = namesOf.value[pk]
  return bandNameAttrs(tilted, slotX(pk, i, texts.length), props.panelHeight - height, 16)
}

/** 每張圖的 y 範圍（還沒換成位置：左邊要留多寬，得先知道刻度寫什麼） */
const yDomains = computed(() => {
  const r = res.value
  const out = new Map<GagePanel, d3.ScaleLinear<number, number>>()
  if (!r) return out
  const lin = (pk: GagePanel, lo: number, hi: number, pad = 0.08) => {
    const span = hi - lo || Math.abs(hi) || 1
    out.set(pk, d3.scaleLinear().domain([lo - span * pad, hi + span * pad]).nice(5))
  }
  const pcts = compGroups.value.flatMap((g) => compSeries.value.map((s) => s.value(g)))
  out.set('components', d3.scaleLinear().domain([0, Math.max(100, d3.max(pcts) ?? 0)]).nice(5))
  out.set('range', d3.scaleLinear().domain([0, Math.max(r.rLimits.ucl, d3.max(r.cells, (c) => c.range) ?? 0) * 1.1 || 1]).nice(5))
  const means = r.cells.map((c) => c.mean)
  lin('mean', minOf(means, r.xLimits.lcl), maxOf(means, r.xLimits.ucl))
  const values = r.cells.flatMap((c) => c.values)
  lin('byPart', minOf(values), maxOf(values))
  lin('byOperator', minOf(values), maxOf(values))
  lin('interaction', minOf(means), maxOf(means))
  return out
})
const tickTexts = computed(() => {
  const out = new Map<GagePanel, { v: number; text: string }[]>()
  for (const [pk, scale] of yDomains.value) {
    const ticks = scale.ticks(4)
    const text = pk === 'components' ? (v: number) => `${v}%` : ticksFormat(ticks, props.valueFormat)
    out.set(pk, ticks.map((v) => ({ v, text: text(v) })))
  }
  return out
})
/** 每張圖的 y 比例尺 */
const scales = computed(() => new Map([...yDomains.value].map(([pk, s]) => [pk, s.copy().range([props.panelHeight - bOf(pk), MY.t])] as const)))
const yOf = (pk: GagePanel, v: number) => scales.value.get(pk)!(v)
const yTicks = (pk: GagePanel) => (tickTexts.value.get(pk) ?? []).map((tk) => ({ ...tk, y: yOf(pk, tk.v) }))

// ---- 變異成分 ----
type CompSource = 'grr' | 'repeatability' | 'reproducibility' | 'part'
const compGroups = computed(() => {
  const by = new Map((res.value?.components ?? []).map((c) => [c.source, c]))
  return (['grr', 'repeatability', 'reproducibility', 'part'] as CompSource[]).map((s) => by.get(s)!).filter(Boolean) as (GageComponent & { source: CompSource })[]
})
const compSeries = computed(() => {
  const cat = chartPalette.categorical
  const list = [
    { key: 'contribution', label: t.value.series.contribution, color: cat[0], value: (g: GageComponent) => g.contribution },
    { key: 'studyVar', label: t.value.series.studyVar, color: cat[1], value: (g: GageComponent) => g.pctStudyVar },
  ]
  if (hasTol.value) list.push({ key: 'tolerance', label: t.value.series.tolerance, color: cat[2], value: (g: GageComponent) => g.pctTolerance ?? 0 })
  return list
})
const compGroupW = computed(() => innerOf('components') / Math.max(1, compGroups.value.length))
const compBarW = computed(() => Math.max(4, Math.min(22, (compGroupW.value * 0.7) / compSeries.value.length)))
const compX = (gi: number, si: number) => slotX('components', gi, compGroups.value.length) - (compBarW.value * compSeries.value.length) / 2 + si * compBarW.value

// ---- 管制界限 ----
function limitsOf(pk: GagePanel) {
  const r = res.value!
  if (pk === 'range') {
    return [
      { v: r.rLimits.ucl, label: `UCL ${fmt(r.rLimits.ucl)}`, center: false },
      { v: r.rBar, label: `R̄ ${fmt(r.rBar)}`, center: true },
      { v: r.rLimits.lcl, label: `LCL ${fmt(r.rLimits.lcl)}`, center: false },
    ]
  }
  return [
    { v: r.xLimits.ucl, label: `UCL ${fmt(r.xLimits.ucl)}`, center: false },
    { v: r.grandMean, label: `X̄ ${fmt(r.grandMean)}`, center: true },
    { v: r.xLimits.lcl, label: `LCL ${fmt(r.xLimits.lcl)}`, center: false },
  ]
}
/** 界限標籤放在右側空白，太近時上下推開（至少 10px） */
function limitLabels(pk: GagePanel) {
  const items = limitsOf(pk).map((l) => ({ ...l, y: yOf(pk, l.v) }))
  const GAPY = 10
  for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < GAPY) items[i].y = items[i - 1].y + GAPY
  const over = items[items.length - 1].y - (props.panelHeight - bOf(pk) + 4)
  if (over > 0) for (const it of items) it.y -= over
  return items
}
const meanPath = (pts: [number, number][]) => d3.line()(pts) ?? ''
function cellPath(pk: GagePanel, j: number): string {
  const op = res.value!.operators[j]
  const n = res.value!.parts.length
  return meanPath(cellsOf(op).map((c, i) => [cellX(j * n + i), yOf(pk, pk === 'range' ? c.range : c.mean)]))
}

// ---- 依零件 / 作業員 ----
function partValues(pt: string) {
  const r = res.value!
  const spread = Math.min(10, partStep.value * 0.3)
  return r.operators.flatMap((op, j) => {
    const dx = r.operators.length > 1 ? (j / (r.operators.length - 1) - 0.5) * spread : 0
    return cell(pt, op).values.map((value) => ({ value, op, opIndex: j, dx }))
  })
}
const opStats = computed(() =>
  (res.value?.operators ?? []).map((op) => {
    const v = res.value!.cells.filter((c) => c.operator === op).flatMap((c) => c.values).sort(d3.ascending)
    return { min: v[0], max: v[v.length - 1], q1: d3.quantileSorted(v, 0.25)!, median: d3.quantileSorted(v, 0.5)!, q3: d3.quantileSorted(v, 0.75)! }
  })
)

// ---- 顏色 / 文字 ----
const opColor = (j: number) => chartPalette.categorical[j % 8]
/** 量測值的範圍：零件之間差很少時（10,000.1～10,000.4）多留幾位小數 */
const valueSpan = computed(() => {
  const [lo, hi] = d3.extent((res.value?.cells ?? []).flatMap((c) => c.values))
  return lo === undefined ? 0 : hi - lo
})
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, valueSpan.value))
const fmtPct = (v: number) => `${d3.format('.2f')(v)}%`
const fmtF = (v: number) => (Number.isFinite(v) ? numberText(v, 4) : '∞')
const fmtP = (p: number) => (p < 0.001 ? '< 0.001' : d3.format('.3f')(p))
const fmtNdc = (n: number) => (Number.isFinite(n) ? String(n) : '∞')
/** 零件明細：量測值之間的差異常在第 4 位有效數字之後，用 6 位；偏差用 3 位 */
const fmtFine = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, valueSpan.value))
const fmtDiff = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 3))
const fmtSigned = (v: number) => (Math.abs(v) < 1e-12 ? fmtDiff(0) : v > 0 ? `+${fmtDiff(v)}` : `−${fmtDiff(-v)}`)
/** 零件放不下時隔幾個標一個或截短；滑到的寫完整 */
const partTicks = computed(() => {
  const parts = res.value?.parts ?? []
  const at = { at: partX, fontSize: TICK_SIZE, width: panelW.value }
  return strongTicks(pointTicks(parts, { ...at, step: partStep.value }), [activePart.value === null ? null : partIdx(activePart.value)], { ...at, name: (i) => parts[i] })
})
const partNames = (i: number) => partTicks.value.filter((tk) => tk.i === i)
const verdictClass = computed(() => {
  const v = res.value?.verdict
  return v === 'acceptable' ? 'bg-success-subtle text-success-on-subtle' : v === 'marginal' ? 'bg-warning-subtle text-warning-on-subtle' : 'bg-danger-subtle text-danger-on-subtle'
})
const verdictIcon = computed(() => ({ acceptable: 'check_circle', marginal: 'error', unacceptable: 'cancel' })[res.value?.verdict ?? 'unacceptable'])

function panelAria(pk: GagePanel): string {
  const r = res.value!
  const s = t.value
  if (pk === 'byPart') return s.clauses([s.panels.byPart, s.partHint])
  const text = {
    components: () => s.list(compGroups.value.map((g) => `${s.sources[g.source]} ${fmtPct(g.pctStudyVar)}`)),
    range: () => s.clauses([`R̄ ${fmt(r.rBar)}`, `UCL ${fmt(r.rLimits.ucl)}`, s.overUcl(r.cells.filter((c) => c.range > r.rLimits.ucl).length)]),
    mean: () => s.outside(fmtPct(outsidePct.value)),
    byOperator: () => s.list(r.operators.map((op) => `${op} ${fmt(r.operatorMeans.get(op)!)}`)),
    interaction: () => (r.interactionP === null ? '' : `p = ${fmtP(r.interactionP)}`),
  }[pk]()
  return s.labeled(s.panels[pk], s.clauses([text, s.keyHint]))
}

// ---- 互動 ----
const hoverOp = ref<string | null>(null)
const pinnedOp = ref<string | null>(props.selectedOperator)
const hoverPart = ref<string | null>(null)
const pinnedPart = ref<string | null>(props.selectedPart)
watch(
  () => props.selectedOperator,
  (v) => (pinnedOp.value = v),
)
watch(
  () => props.selectedPart,
  (v) => (pinnedPart.value = v),
)
const activePart = computed(() => hoverPart.value ?? pinnedPart.value)
const activeOp = computed(() => hoverOp.value ?? pinnedOp.value)
const dimOp = (op: string) => activeOp.value !== null && activeOp.value !== op
const dimPart = (pt: string) => activePart.value !== null && activePart.value !== pt
watch(res, (r) => {
  // 滑過的也一樣：零件已經不在時，其他零件不能還淡著
  if (hoverOp.value && !r?.operators.includes(hoverOp.value)) hoverOp.value = null
  if (hoverPart.value && !r?.parts.includes(hoverPart.value)) onLeave()
  // 重新載入時常常先清空：等資料回來再看還在不在
  if (error.value === 'empty') return
  if (pinnedOp.value && !r?.operators.includes(pinnedOp.value)) setOp(null)
  if (pinnedPart.value && !r?.parts.includes(pinnedPart.value)) setPart(null)
})
function setOp(op: string | null): void {
  if (pinnedOp.value === op) return
  pinnedOp.value = op
  emit('update:selectedOperator', op)
  announcement.value = op === null ? t.value.cleared : t.value.labeled(t.value.operator, op)
}
function setPart(pt: string | null, from: GagePanel = 'byPart'): void {
  if (pinnedPart.value === pt) return
  if (pinnedPart.value === null) detailUnder.value = from
  pinnedPart.value = pt
  emit('update:selectedPart', pt)
  if (pt !== null && res.value) kbAt.byPart = Math.max(0, res.value.parts.indexOf(pt))
  announcement.value = pt === null ? t.value.cleared : t.value.clauses(partLines(pt))
}
function clearAll(): void {
  setOp(null)
  setPart(null)
}
function clickPart(pt: string): void {
  emit('part-click', pt)
  setPart(pinnedPart.value === pt ? null : pt)
}
function clickOp(op: string): void {
  kbAt.byOperator = res.value!.operators.indexOf(op)
  setOp(pinnedOp.value === op ? null : op)
}
function clickCell(pk: GagePanel, c: GageCell): void {
  // 用滑鼠點過之後，方向鍵從這一點接著走
  kbAt[pk] = res.value!.operators.indexOf(c.operator) * res.value!.parts.length + partIdx(c.part)
  emit('cell-click', c)
  const same = pinnedPart.value === c.part && pinnedOp.value === c.operator
  setPart(same ? null : c.part, pk)
  setOp(same ? null : c.operator)
}

// ---- R 超出 UCL 的點：依序跳到下一個 ----
const oocCells = computed(() => {
  const r = res.value
  if (!r) return []
  return r.operators.flatMap((op) => cellsOf(op).filter((c) => c.range > r.rLimits.ucl))
})
function nextOoc(): void {
  const list = oocCells.value
  if (!list.length) return
  const cur = list.findIndex((c) => c.part === pinnedPart.value && c.operator === pinnedOp.value)
  const c = list[(cur + 1) % list.length]
  setPart(c.part, 'range')
  setOp(c.operator)
  announcement.value = t.value.clauses([`${t.value.part} ${c.part} · ${t.value.operator} ${c.operator}`, `${t.value.range} ${fmt(c.range)}`, `UCL ${fmt(res.value!.rLimits.ucl)}`])
}

// ---- 已選零件的明細 ----
const partDetail = computed(() => {
  const r = res.value
  const pt = pinnedPart.value
  if (!r || pt === null || !r.parts.includes(pt)) return null
  const mean = r.partMeans.get(pt)!
  const rows = r.operators.map((op, index) => {
    const c = cell(pt, op)
    return { operator: op, index, values: c.values, mean: c.mean, range: c.range, diff: c.mean - mean, overUcl: c.range > r.rLimits.ucl }
  })
  const all = rows.flatMap((x) => x.values)
  const worst = r.operators.length > 1 ? rows.reduce((a, b) => (Math.abs(b.diff) > Math.abs(a.diff) ? b : a)) : null
  return { part: pt, mean, min: minOf(all), max: maxOf(all), rows, worst }
})

const vTip = useTooltipFit()
useKeepFocus()
interface GageTip {
  x: number
  y: number
  lines: string[]
}
/** 圖上的一樣東西：記下怎麼算出說明（已經不在了是 null），資料更新時滑鼠沒動，數字也會換成新的 */
interface GageMark {
  panel: GagePanel
  part?: string
  read: (r: GageResult) => GageTip | null
  click?: () => void
}
const tipOf = shallowRef<GageMark | null>(null)
const tip = computed(() => {
  const at = tipOf.value && res.value && tipOf.value.read(res.value)
  return at && { panel: tipOf.value!.panel, style: tooltipPlacement(at.x, at.y, panelW.value, props.panelHeight), lines: at.lines }
})
function onLeave(): void {
  tipOf.value = null
  hoverPart.value = null
}
function pointAt(mark: GageMark): void {
  hoverPart.value = mark.part ?? null
  tipOf.value = mark
}
function compMark(source: GageComponent['source'], key: string): GageMark {
  const read = () => {
    const gi = compGroups.value.findIndex((g) => g.source === source)
    const si = compSeries.value.findIndex((s) => s.key === key)
    if (gi < 0 || si < 0) return null
    const s = compSeries.value[si]
    const v = s.value(compGroups.value[gi])
    return { x: compX(gi, si) + compBarW.value / 2, y: yOf('components', v), lines: [t.value.sources[source], t.value.labeled(s.label, fmtPct(v))] }
  }
  return { panel: 'components', read }
}
function cellMark(panel: GagePanel, at: GageCell): GageMark {
  const { part, operator } = at
  const read = ({ parts, operators }: GageResult) => {
    const s = t.value
    const c = cell(part, operator)
    if (!c) return null
    const x = panel === 'interaction' ? partX(partIdx(part)) : cellX(operators.indexOf(operator) * parts.length + partIdx(part))
    const lines = [`${s.part} ${part} · ${s.operator} ${operator}`, s.clauses([`${s.mean} ${fmt(c.mean)}`, `${s.range} ${fmt(c.range)}`]), c.values.map(fmt).join(' / ')]
    return { x, y: yOf(panel, panel === 'range' ? c.range : c.mean), lines }
  }
  return { panel, part, read, click: () => clickCell(panel, at) }
}
function partLines(pt: string): string[] {
  const s = t.value
  const vals = res.value!.cells.filter((c) => c.part === pt).flatMap((c) => c.values)
  return [`${s.part} ${pt}`, `${s.mean} ${fmt(res.value!.partMeans.get(pt)!)}`, s.between(fmt(minOf(vals)), fmt(maxOf(vals)))]
}
function partMark(pt: string): GageMark {
  const read = ({ partMeans }: GageResult) => (partMeans.has(pt) ? { x: partX(partIdx(pt)), y: yOf('byPart', partMeans.get(pt)!), lines: partLines(pt) } : null)
  return { panel: 'byPart', part: pt, read, click: () => clickPart(pt) }
}
function opMark(op: string): GageMark {
  const read = ({ operators, operatorMeans }: GageResult) => {
    const s = t.value
    const j = operators.indexOf(op)
    if (j < 0) return null
    const st = opStats.value[j]
    const lines = [`${s.operator} ${op}`, `${s.mean} ${fmt(operatorMeans.get(op)!)}`, `${s.median} ${fmt(st.median)}`, s.between(fmt(st.min), fmt(st.max))]
    return { x: opX(j), y: yOf('byOperator', st.q3), lines }
  }
  return { panel: 'byOperator', read, click: () => clickOp(op) }
}

// ---- 鍵盤：在每張圖上 ←→ 逐一看，等同滑過；Enter 等同點擊 ----
const announcement = ref('')
/** 各圖上可以逐一看的東西，由左到右（作業員 × 零件的照作業員分段） */
const marks = computed<Record<GagePanel, GageMark[]>>(() => {
  const r = res.value
  const cells = (pk: GagePanel) => (r?.operators ?? []).flatMap((op) => r!.parts.map((pt) => cellMark(pk, cell(pt, op))))
  return {
    components: r ? compGroups.value.flatMap((g) => compSeries.value.map((s) => compMark(g.source, s.key))) : [],
    range: cells('range'),
    mean: cells('mean'),
    byPart: (r?.parts ?? []).map(partMark),
    byOperator: (r?.operators ?? []).map(opMark),
    interaction: cells('interaction'),
  }
})
/** 各圖停在第幾個 */
const kbAt = reactive<Record<GagePanel, number>>({ components: 0, range: 0, mean: 0, byPart: 0, byOperator: 0, interaction: 0 })
/** 換成零件較少的資料時停在最後一個 */
const markAt = (pk: GagePanel) => Math.max(0, Math.min(kbAt[pk], marks.value[pk].length - 1))
const markText = (pk: GagePanel) => t.value.clauses(marks.value[pk][markAt(pk)]?.read(res.value!)?.lines ?? [])
function goTo(pk: GagePanel, i: number): void {
  kbAt[pk] = Math.max(0, Math.min(marks.value[pk].length - 1, i))
  pointAt(marks.value[pk][kbAt[pk]])
  announcement.value = markText(pk)
}
function onPanelFocus(pk: GagePanel, e: FocusEvent): void {
  // 用滑鼠點的：提示框已經在點的位置
  if (isKeyboardFocus(e)) goTo(pk, markAt(pk))
}
function onPanelKey(pk: GagePanel, e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const at = markAt(pk)
  const n = marks.value[pk].length
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    marks.value[pk][at].click?.()
    return
  }
  if (e.key === 'Escape') {
    if (pinnedPart.value !== null || pinnedOp.value !== null) clearAll()
    else if (tipOf.value) onLeave()
    else return
    e.preventDefault()
    return
  }
  const map: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }
  // 作業員 × 零件的圖：↑↓ 看另一位作業員量的同一個零件，沒有下一位就停在原處
  if (pk === 'range' || pk === 'mean' || pk === 'interaction') {
    const parts = res.value!.parts.length
    map.ArrowDown = at + parts < n ? at + parts : at
    map.ArrowUp = at >= parts ? at - parts : at
  }
  if (!(e.key in map)) return
  e.preventDefault()
  goTo(pk, map[e.key])
}

defineExpose({
  /** 完整的分析結果（變異成分、ANOVA、ndc、判定、管制界限）；資料有問題時為 null */
  result: () => res.value,
  /** 資料問題：empty / parts / operators / trials / missing */
  error: () => error.value,
  /** 選取零件（null 清除） */
  selectPart: (pt: string | null) => setPart(pt),
  /** 標示作業員（null 清除） */
  selectOperator: (op: string | null) => setOp(op),
})
</script>

<style scoped>
/* 每張表至少跟自己的內容一樣寬（但不超過整張圖），湊不滿一列就換到下一列 */
.grr-table {
  flex: 1 1 calc(50% - 0.5rem);
  min-width: fit-content;
}
.grr-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .grr-link:hover {
    text-decoration: underline;
  }
}
.grr-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
