/**
 * 圖表外框：網格、座標軸、標題、圖例
 * @internal
 */
import * as d3 from 'd3'
import { chartTheme } from '../../chartTheme'
import { estimateTextWidth, truncateText } from '../../utils/chartText'
import { isBandScale, type YScale } from '../../types/chart.types'
import type { DualAxisContext } from './context'
import { LEGEND_ROW, LEGEND_SYMBOL, TICK_FONT, continuousTickText, fitBandLabels, fitTickCount, rotatedRoom, type PlacedLegendItem } from './frameLayout'

/** 標題文字大小（text-xl） */
const TITLE_FONT = 20
/** 軸標題文字大小 */
const AXIS_TITLE_FONT = 12

const measureAt = (fontSize: number) => (s: string) => estimateTextWidth(s, fontSize)

/** 標題太長時截短，完整文字放在 <title>（滑過可看） */
function setText(node: SVGTextElement, full: string, maxWidth: number, fontSize: number): void {
  const shown = truncateText(full, maxWidth, measureAt(fontSize));
  const text = d3.select(node);
  text.text(shown);
  if (shown !== full) text.append('title').text(full);
}

export function useFrameRenderers(ctx: DualAxisContext) {
  const { props, i18n, gridLayerRef, xAxisRef, yAxisLeftRef, yAxisRightRef, titleLayerRef, legendLayerRef, xScale, yLeftScale, yRightScale, xTickCount, yTickCount, chartWidth, chartHeight, layout, effectiveAnimationDuration, animate, hiddenLayerSet, toggleLayer } = ctx

  /**
   * 渲染圖表背景網格線
   * 
   * @description 根據左側 Y 軸的刻度繪製水平網格線，提供視覺參考輔助線。
   *              網格線會橫跨整個圖表寬度，並在 showGrid 為 false 時不顯示。
   * 
   * @returns {void} 無回傳值，直接操作 DOM 元素
   * 
   * @example
   * // 當 props.showGrid 為 true 且存在左 Y 軸時，會自動渲染網格線
   * renderGrid();
   */
  const renderGrid = () => {
    if (!gridLayerRef.value) return;

    const g = d3.select(gridLayerRef.value);

    // ✅ 如果不顯示網格（或沒有左軸），移除所有網格線
    if (!props.showGrid || !yLeftScale.value) {
      g.selectAll('*').remove();
      return;
    }

    // Y 軸網格線
    // tickFormat 要傳函式；原本傳字串 '' 只是碰巧被 d3 忽略
    const gridLeft = d3
      .axisLeft<number>(yLeftScale.value)
      .ticks(yTickCount.value)
      .tickSize(-chartWidth.value)
      .tickFormat(() => '');

    g.selectAll<SVGGElement, null>('.grid-left')
      .data([null])
      .join('g')
      .attr('class', 'grid-left')
      .call(gridLeft)
      .selectAll('line')
      .style('stroke', chartTheme.grid)
      .attr('stroke-opacity', 0.5);

    // 移除 domain 線
    g.selectAll('.domain').remove();
  };

  /** 對數軸的刻度很密，d3 自己會留白不標字；自訂格式也只標它要標的那幾個，不然整排疊在一起 */
  const yTickText = (ys: YScale, format: (v: number) => string): ((v: d3.NumberValue) => string) => {
    const own = ys.tickFormat(yTickCount.value);
    return (v) => (own(Number(v)) ? format(Number(v)) : '');
  };

  /**
   * 渲染圖表的三個座標軸
   * 
   * @description 繪製 X 軸、左 Y 軸和右 Y 軸，並應用自定義的刻度格式化函式。
   *              使用 D3 的過渡動畫平滑更新座標軸變化（Brush 縮放時會禁用動畫以提升性能）。
   * 
   * @returns {void} 無回傳值，直接操作 SVG DOM 元素
   * 
   * @example
   * // 根據當前的 xScale, yLeftScale, yRightScale 自動渲染座標軸
   * renderAxes();
   */
  const renderAxes = () => {
    // 🔧 右軸的圖層拿掉、或資料清空後，沒有比例尺的那一軸要清掉；原本舊的刻度一直留著
    for (const [el, scale] of [[xAxisRef.value, xScale.value], [yAxisLeftRef.value, yLeftScale.value], [yAxisRightRef.value, yRightScale.value]] as const) {
      if (el && !scale) d3.select(el).interrupt().selectAll('*').remove();
    }

    // X 軸
    if (xAxisRef.value && xScale.value) {
      // XScale 是 band / 連續型的聯集，d3.axisBottom 需要一個具體的 AxisScale；
      // 兩者在座標軸的用法相同，這裡統一視為 AxisScale<d3.AxisDomain>
      const xs = xScale.value;
      const rotate = props.xAxisLabelRotate;
      const xAxis = d3.axisBottom(xs as d3.AxisScale<d3.AxisDomain>);
      const format = props.xAxisFormat as unknown as ((value: d3.AxisDomain) => string) | null;
      if (!isBandScale(xs)) {
        const continuous = xs as d3.ScaleContinuousNumeric<number, number>;
        // 標籤比預期寬（例如「2026-12-22 08:00」）時少放幾個，不要疊在一起
        const count = rotate ? xTickCount.value : fitTickCount(xTickCount.value, (n) => {
          const text = continuousTickText(xs, n, props.xAxisFormat, i18n.value);
          return continuous.ticks(n).map((v) => ({ at: continuous(v), text: text(v) })).filter((t) => t.text);
        });
        xAxis.ticks(count).tickFormat(continuousTickText(xs, count, props.xAxisFormat, i18n.value));
      } else {
        // 🔧 類別很多時（例如 10 萬個）只標一部分：原本每個類別一個刻度，10 萬個 <text> 直接卡死頁面
        const categories = xs.domain();
        const maxTicks = Math.max(xTickCount.value, Math.floor(chartWidth.value / 20));
        const step = Math.max(1, Math.ceil(categories.length / maxTicks));
        const picked = step > 1 ? categories.filter((_c, i) => i % step === 0) : categories;
        const textOf = (c: string) => String((format ? format(c) : c) ?? '');
        const measure = measureAt(TICK_FONT);
        // 🔧 標籤比一格寬時截短，連四個字都放不下就隔幾個標一個（原本全部疊在一起）
        const fit = rotate ? { every: 1, max: Infinity } : fitBandLabels(picked.map((c) => measure(textOf(c))), xs.step() * step);
        const shown = fit.every > 1 ? picked.filter((_c, i) => i % fit.every === 0) : picked;
        const roomOf = (c: string): number => {
          if (!rotate) return fit.max;
          // 轉了角度：往下不能蓋到圖例，往旁邊不能超出圖外
          const at = (xs(c) ?? 0) + xs.bandwidth() / 2;
          const side = rotate < 0 ? layout.plotMargin.value.left + at : layout.plotMargin.value.right + chartWidth.value - at;
          return rotatedRoom(layout.tickRoom.value, side, rotate);
        };
        xAxis.tickValues(shown).tickFormat((c) => truncateText(textOf(String(c)), roomOf(String(c)), measure));
      }

      // 往下斜的文字：負角度由右上往左下（靠右對齊），正角度由左上往右下（靠左對齊）
      animate(d3.select(xAxisRef.value), effectiveAnimationDuration.value, d3.easeCubic)
        .call(xAxis)
        .selectAll('text')
        .style('text-anchor', rotate === 0 ? 'middle' : rotate < 0 ? 'end' : 'start')
        .attr('dx', rotate === 0 ? '0' : rotate < 0 ? '-.8em' : '.8em')
        .attr('dy', rotate !== 0 ? '.15em' : '.71em')
        .attr('transform', `rotate(${rotate})`);
    }

    // 左 Y 軸
    if (yAxisLeftRef.value && yLeftScale.value) {
      const yAxis = d3.axisLeft<number>(yLeftScale.value).ticks(yTickCount.value);
      if (props.yLeftAxisFormat) yAxis.tickFormat(yTickText(yLeftScale.value, props.yLeftAxisFormat));

      animate(d3.select(yAxisLeftRef.value), effectiveAnimationDuration.value, d3.easeCubic)
        .call(yAxis);
    }

    // 右 Y 軸
    if (yAxisRightRef.value && yRightScale.value) {
      const yAxis = d3.axisRight<number>(yRightScale.value).ticks(yTickCount.value);
      if (props.yRightAxisFormat) yAxis.tickFormat(yTickText(yRightScale.value, props.yRightAxisFormat));

      animate(d3.select(yAxisRightRef.value), effectiveAnimationDuration.value, d3.easeCubic)
        .call(yAxis);
    }
  };

  /**
   * 渲染圖表標題與三個軸標題
   * 
   * @description 圖表標題在頂部中央；X 軸標題在刻度文字下方（圖例之上），
   *              左右 Y 軸標題直排在圖的兩側。沒有給文字、或那一側沒有座標軸時不顯示。
   * 
   * @returns {void} 無回傳值，直接操作 SVG DOM 元素
   * 
   * @example
   * // 當 props.title = '銷售趨勢分析' 時，會在圖表上方顯示標題
   * renderTitle();
   */
  const renderTitle = () => {
    if (!titleLayerRef.value) return;

    const g = d3.select(titleLayerRef.value);
    const titleData = props.title ? [props.title] : [];

    g.selectAll<SVGTextElement, string>('text.chart-title')
      .data(titleData)
      .join('text')
      .attr('x', chartWidth.value / 2)
      // 上方留白 60 時離圖 20；留白比較小時往下靠，不要被切掉
      .attr('y', -Math.max(6, layout.plotMargin.value.top / 2 - 10))
      .attr('text-anchor', 'middle')
      .attr('class', 'chart-title text-xl font-semibold text-content-primary')
      .each(function (d) {
        const { left, right } = layout.plotMargin.value;
        setText(this, d, chartWidth.value + 2 * Math.min(left, right) - 8, TITLE_FONT);
      });

    renderAxisTitles();
  };

  /** Y 軸標題離軸多遠：放在刻度文字旁邊，但不超出圖外。取 4 的倍數，縮放時才不會一直跟著小數位左右移 */
  const yTitleOffset = (ys: YScale, format: ((v: number) => string) | null, room: number): number => {
    const text = format ?? ys.tickFormat(yTickCount.value);
    const widest = ys.ticks(yTickCount.value).reduce((m, v) => Math.max(m, estimateTextWidth(String(text(v)), TICK_FONT)), 0);
    return Math.min(room - 14, Math.ceil((widest + 18) / 4) * 4);
  };

  /** 🔧 xAxisLabel、yLeftAxisLabel、yRightAxisLabel 原本只有宣告，設了不會畫出來 */
  const renderAxisTitles = () => {
    const { left, right } = layout.plotMargin.value;
    const w = chartWidth.value;
    const h = chartHeight.value;
    const leftAt = yLeftScale.value ? -yTitleOffset(yLeftScale.value, props.yLeftAxisFormat, left) : 0;
    const rightAt = yRightScale.value ? w + yTitleOffset(yRightScale.value, props.yRightAxisFormat, right) : 0;
    const titles = [
      { id: 'x', text: xScale.value ? props.xAxisLabel : '', at: `translate(${w / 2},${h + layout.xTitleY.value})`, room: w + 2 * Math.min(left, right) - 8 },
      { id: 'y-left', text: yLeftScale.value ? props.yLeftAxisLabel : '', at: `translate(${leftAt},${h / 2}) rotate(-90)`, room: h },
      { id: 'y-right', text: yRightScale.value ? props.yRightAxisLabel : '', at: `translate(${rightAt},${h / 2}) rotate(90)`, room: h },
    ].filter((t) => t.text);

    d3.select(titleLayerRef.value)
      .selectAll<SVGTextElement, (typeof titles)[number]>('text.axis-title')
      .data(titles, (t) => t.id)
      .join('text')
      .attr('class', 'axis-title')
      .attr('data-axis-title', (t) => t.id)
      .attr('transform', (t) => t.at)
      .attr('text-anchor', 'middle')
      .each(function (t) {
        setText(this, t.text, t.room, AXIS_TITLE_FONT);
      });
  };

  /**
   * 渲染圖表圖例
   * 
   * @description 在圖表下方顯示所有圖層的圖例項目，依文字寬度排列、放不下時換行（見 useFrameLayout）。
   *              堆疊圖會顯示每個堆疊系列的顏色方塊，折線圖會顯示線條樣式。
   *              支援通過 layer.legend.show 控制是否顯示特定圖層的圖例。
   * 
   * @returns {void} 無回傳值，直接操作 SVG DOM 元素
   * 
   * @example
   * // 自動收集所有圖層的圖例配置並渲染
   * renderLegend();
   */
  const renderLegend = () => {
    if (!legendLayerRef.value) return;

    const g = d3.select(legendLayerRef.value);
    // ✅ 每一列各自置中，放在刻度文字與 X 軸標題下方
    const top = chartHeight.value + layout.legendTop.value;
    const items = layout.legendRows.value.flatMap((row, r) =>
      row.items.map((d) => ({ ...d, x: (chartWidth.value - row.width) / 2 + d.x, y: top + r * LEGEND_ROW }))
    );

    g.selectAll<SVGGElement, PlacedLegendItem & { y: number }>('g.legend-item')
      // 項目的種類不同時換新的元素：色塊、線、圓點用的標籤不一樣，沿用舊的會少掉色塊
      .data(items, (d, i) => `${i}-${d.type}`)
      .join(
        enter => {
          const item = enter.append('g').attr('class', 'legend-item');
          item.append('rect').attr('class', 'legend-symbol');
          item.append('line').attr('class', 'legend-line');
          item.append('text').attr('class', 'legend-text');
          return item;
        },
        update => update,
        exit => exit.remove()
      )
      .attr('transform', (d) => `translate(${d.x}, ${d.y})`)
      .each(function (this: SVGGElement, d) {
        const item = d3.select(this);
      
        if (d.type === 'rect') {
          item.select('.legend-symbol')
            .attr('x', 0)
            .attr('y', 0)
            .attr('width', 15)
            .attr('height', 15)
            .attr('fill', d.color);
          item.select('.legend-line').remove();
        } else if (d.type === 'trigger-line') {
          // ✅ Trigger 線樣式（支援虛線）
          item.select('.legend-line')
            .attr('x1', 0)
            .attr('x2', 15)
            .attr('y1', 7)
            .attr('y2', 7)
            .attr('stroke', d.color)
            .attr('stroke-width', 2)
            .attr('stroke-dasharray', d.strokeDasharray || null);
          item.select('.legend-symbol').remove();
        } else if (d.type === 'scatter') {
          // ✅ 散點圖樣式
          item.select('.legend-symbol')
            .attr('cx', 7.5)
            .attr('cy', 7.5)
            .attr('r', d.dotSize || 4)
            .attr('fill', d.color)
            .attr('fill-opacity', 0.7)
            .style('stroke', chartTheme.surface)
            .attr('stroke-width', 1);
          // 將 rect 改為 circle
          const symbol = item.select('.legend-symbol');
          if ((symbol.node() as Element | null)?.tagName === 'rect') {
            symbol.remove();
            item.insert('circle', '.legend-text')
              .attr('class', 'legend-symbol')
              .attr('cx', 7.5)
              .attr('cy', 7.5)
              .attr('r', d.dotSize || 4)
              .attr('fill', d.color)
              .attr('fill-opacity', 0.7)
              .style('stroke', chartTheme.surface)
              .attr('stroke-width', 1);
          }
          item.select('.legend-line').remove();
        } else {
          item.select('.legend-line')
            .attr('x1', 0)
            .attr('x2', 15)
            .attr('y1', 7)
            .attr('y2', 7)
            .attr('stroke', d.color)
            .attr('stroke-width', 2);
          item.select('.legend-symbol').remove();
        }

        const text = item.select('.legend-text')
          .attr('x', LEGEND_SYMBOL)
          .attr('y', 12)
          .attr('class', 'legend-text text-sm text-content-primary')
          .text(d.text);
        if (d.text !== d.label) text.append('title').text(d.label);

        // ✅ 點圖例（或聚焦後按 Enter／空白鍵）切換圖層顯示；隱藏的項目淡化
        const toggleable = props.layerToggle && !!d.layerKey;
        const hidden = !!d.layerKey && hiddenLayerSet.value.has(d.layerKey);
        item
          .attr('data-layer-key', () => d.layerKey ?? null)
          .attr('data-hidden', () => hidden ? '' : null)
          .attr('tabindex', () => toggleable ? 0 : null)
          .attr('role', () => toggleable ? 'button' : null)
          .attr('aria-pressed', () => toggleable ? String(!hidden) : null)
          .attr('aria-label', () => toggleable ? (hidden ? i18n.value.chart.show(d.label) : i18n.value.chart.hide(d.label)) : null)
          .style('opacity', () => hidden ? 0.4 : null)
          .classed('is-toggleable', toggleable)
          .on('click', () => {
            if (toggleable) toggleLayer(d.layerKey as string, d.label);
          })
          .on('keydown', (event: KeyboardEvent) => {
            if (!toggleable || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            toggleLayer(d.layerKey as string, d.label);
          });
      });
  };

  return { renderGrid, renderAxes, renderTitle, renderLegend }
}
