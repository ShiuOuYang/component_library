/**
 * 框選縮放（d3.brush / brushX）、重設縮放，以及 brush overlay 底下元素的滑鼠提示穿透
 * @internal
 */
import * as d3 from 'd3'
import { isBandScale } from '../../types/chart.types'
import { brushBox, brushPoint, isPageScroll, letPageScroll } from '../../utils/brushGesture'
import type { XDomain, YDomain, YScale } from '../../types/chart.types'
import { clickPayload, triggerLineBound } from './helpers'
import { HOVERABLE_CLASSES, type BoundDatum, type BrushSelectionEvent } from './types'
import type { BrushDeps } from './context'
import type { DualAxisContext } from './context'

/** 拖不到這個距離（px）的當作點一下：手抖 1、2px 就被放大成一條線那麼窄的範圍，等於圖不見了 */
const MIN_DRAG = 6
/** 參考線只有 2px 寬，上下幾 px 內都算指到 */
const LINE_REACH = 3

export function useBrushZoom(ctx: DualAxisContext, deps: BrushDeps) {
  const { props, emit, brushEnabled, plotRef, brushLayerRef, xScale, yLeftScale, yRightScale, currentXDomain, currentYLeftDomain, currentYRightDomain, isLocalBrush, resetBtnShow, chartWidth, chartHeight } = ctx
  const { handleLayerHover, handleLayerLeave, hoverLargeAt, largeHitAt, clearLargeHover, hoverAxisAt, clickAxis } = deps

  // ===== overlay 底下的圖形 =====

  /**
   * 游標底下的 SVG 圖形
   * @description brush 的 overlay 蓋在所有圖形上面，先讓它不接事件再找；元素上綁著完整的資料
   */
  const elementAt = (event: MouseEvent): { bound: BoundDatum; dot: boolean } | null => {
    const overlay = brushLayerRef.value?.querySelector<SVGRectElement>('.overlay');
    // jsdom 沒有 elementFromPoint
    if (!overlay || typeof document.elementFromPoint !== 'function') return null;
    overlay.style.pointerEvents = 'none';
    const el = document.elementFromPoint(event.clientX, event.clientY);
    overlay.style.pointerEvents = 'all';
    if (!el || !HOVERABLE_CLASSES.some((cls) => el.classList.contains(cls))) return null;
    const bound = d3.select(el).datum() as BoundDatum | undefined;
    return bound?.layer ? { bound, dot: el.classList.contains('line-dot') || el.classList.contains('scatter-dot') } : null;
  };

  /** 🔧 參考線：overlay 蓋住後原本滑不到也點不到 */
  const triggerLineAt = (event: MouseEvent): BoundDatum | null => {
    if (!plotRef.value) return null;
    const [mx, my] = d3.pointer(event, plotRef.value);
    if (mx < 0 || my < 0 || mx > chartWidth.value || my > chartHeight.value) return null;
    const xs = xScale.value;
    const hit = props.triggerLines.find((line) => {
      if (line.interactive === false) return false;
      if (line.type === 'vertical') {
        if (!xs) return false;
        const x = isBandScale(xs) ? (xs(String(line.value)) ?? NaN) + xs.bandwidth() / 2 : (xs as d3.ScaleContinuousNumeric<number, number>)(line.value);
        return Math.abs(x - mx) <= LINE_REACH;
      }
      const ys = line.yAxis === 'right' ? yRightScale.value : yLeftScale.value;
      return !!ys && Math.abs(ys(line.value) - my) <= LINE_REACH;
    });
    return hit ? triggerLineBound(hit) : null;
  };

  const hoverAt = (event: MouseEvent): void => {
    const el = elementAt(event);
    const big = el?.dot ? null : largeHitAt(event);
    // 點最小、最難指到，所以最優先；參考線畫在長條上面，排在長條前面
    const hit = (el?.dot || big?.kind === 'point' ? null : triggerLineAt(event)) ?? el?.bound;
    if (hit) {
      clearLargeHover(false);
      handleLayerHover(event, hit.rawData, hit.layer, hit.seriesKey, hit.key);
      return;
    }
    // 大量資料模式的點畫在 Canvas 上，沒有元素可以找，改用座標命中測試（它自己畫標記）
    if (big && hoverLargeAt(event)) return;
    clearLargeHover(false);
    if (!hoverAxisAt(event)) handleLayerLeave();
  };

  /**
   * 設置 Brush overlay 的 Tooltip 穿透檢測
   * @param {d3.Selection} overlay - Brush overlay 元素
   */
  const setupTooltipDetection = (
    overlay: d3.Selection<SVGRectElement, unknown, null, undefined>
  ): void => {
    overlay
      .on('mousemove.tooltip', (event: MouseEvent) => {
        // 按著鍵拖曳（選取、中鍵平移）時不讀數。看事件本身有沒有按著，不自己記：brush 把 mouseup 攔在 window，
        // 🔧 overlay 收不到，原本點一下之後提示框就不再出現，要滑出圖外再回來
        if (event.buttons) handleLayerLeave();
        else hoverAt(event);
      })
      .on('mouseleave.tooltip', () => {
        clearLargeHover(false);
        handleLayerLeave();
      });
  };

  /**
   * 點一下：對指到的資料送 layer-click
   * @description 🔧 overlay 蓋在圖形上，圖形自己的 click 收不到 —— 框選開著時（預設）點長條、點、參考線原本都沒有反應
   */
  const clickAt = (source: BrushSelectionEvent['sourceEvent']): void => {
    const event = (source && 'changedTouches' in source ? source.changedTouches[0] : source) as MouseEvent | null | undefined;
    if (!event) return;
    const el = elementAt(event);
    const big = el?.dot ? null : largeHitAt(event);
    const hit = el?.dot ? el.bound : big?.kind === 'point' ? big.bound : (triggerLineAt(event) ?? el?.bound ?? big?.bound);
    if (hit) emit('layer-click', clickPayload(hit));
    else clickAxis();
  };

  /** move(selection, null) 會把 brush 的選取框收掉 */
  const clearBrush = (): void => {
    if (!brushLayerRef.value) return;
    const brushBehavior = props.brushMode === 'xy' ? d3.brush() : d3.brushX();
    brushBehavior.move(d3.select(brushLayerRef.value), null);
  };

  /** 從哪裡開始拖（繪圖區座標） */
  let dragFrom: [number, number] = [0, 0];

  /**
   * 處理 Brush 選取完成事件
   * @param {Object} event - D3 brush 事件
   */
  const handleBrushSelection = (event: BrushSelectionEvent): void => {
    // 手指往上下滑是在捲動頁面：不是框選，也不是點一下
    if (isPageScroll(event.sourceEvent)) {
      if (event.selection) clearBrush();
      return;
    }
    const xy = props.brushMode === 'xy';
    // 解析選取範圍。xy 模式是兩個角，x 模式只有一對 X 座標
    let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    if (xy) {
      // 🔧 剛好拖成水平或垂直的一條線時 D3 沒有選取範圍，原本會被當成點一下
      const to = event.sourceEvent ? brushPoint(event.sourceEvent, plotRef.value) : dragFrom;
      [[x0, y0], [x1, y1]] = brushBox(event.selection as [[number, number], [number, number]] | null, dragFrom, to);
    } else if (event.selection) {
      [x0, x1] = event.selection as [number, number];
    }
    const dragX = x1 - x0 >= MIN_DRAG;
    const dragY = xy && y1 - y0 >= MIN_DRAG;
    if (!dragX && !dragY) {
      if (event.selection) clearBrush();
      clickAt(event.sourceEvent);
      return;
    }

    const xs = xScale.value;
    if (!xs) return;

    // 計算 X 軸 domain；只往上下拖時 X 維持目前的範圍
    let selectedXDomain: XDomain;
    if (!dragX) {
      selectedXDomain = xs.domain() as XDomain;
    } else if (isBandScale(xs)) {
      const bandWidth = xs.bandwidth();
      // 🔧 從畫面上的類別裡挑：原本用第一次的類別清單，資料換一批後新的類別框不到
      selectedXDomain = xs.domain().filter((d) => {
        // Band Scale 的長條結構：假設 bandWidth 為 50px
        // |----A----|----B----|----C----|
        //    50px      50px      50px
        // 與框選範圍有重疊就算選中（與 useD3Brush 的「必須完整落入」不同：
        // 這裡是圖表本身的框選，行為刻意較寬鬆）
        const bandStart = xs(d);
        if (bandStart === undefined) return false;
        return bandStart + bandWidth > x0 && bandStart < x1;
      });
    } else {
      const continuous = xs as d3.ScaleContinuousNumeric<number, number>;
      selectedXDomain = [continuous.invert(x0), continuous.invert(x1)];
    }

    if (selectedXDomain.length === 0) return;

    // 計算 Y 軸 domain。x 模式讓 Y 依選取的 X 自動調整；
    // 🔧 xy 模式只往左右拖時 Y 維持目前的範圍（原本會被壓成拖曳時上下晃的那 1、2px）
    const yOf = (scale: YScale | null, current: YDomain | null): YDomain | null => {
      if (!xy || !scale) return null;
      return dragY ? [scale.invert(y1), scale.invert(y0)] : current;
    };
    const selectedYLeftDomain = yOf(yLeftScale.value, currentYLeftDomain.value);
    const selectedYRightDomain = yOf(yRightScale.value, currentYRightDomain.value);

    // 更新狀態
    isLocalBrush.value = true; // 標記為本地 Brush
    if (dragX) currentXDomain.value = selectedXDomain;
    currentYLeftDomain.value = selectedYLeftDomain;
    currentYRightDomain.value = selectedYRightDomain;
    resetBtnShow.value = true;

    // 發出事件
    emit('selection-change', {
      xDomain: selectedXDomain,
      yLeftDomain: selectedYLeftDomain,
      yRightDomain: selectedYRightDomain,
      mode: props.brushMode
    });

    clearBrush();
  };

  /**
   * 渲染 Brush（框選縮放）功能 - 支援雙模式
   * 
   * @description 根據 brushMode 創建不同類型的選取框：
   *              - 'xy' 模式：使用 d3.brush()，可框選 X 和 Y 軸範圍，同時縮放兩軸
   *              - 'x' 模式：使用 d3.brushX()，只框選 X 軸範圍，Y 軸自動調整
   *              支援 Band Scale（離散數據）和連續型 Scale，自動計算選取範圍並更新座標軸 domain。
   *              選取完成後會顯示重置按鈕，並觸發 selection-change 事件。
   * 
   * @returns {void} 無回傳值，直接操作 SVG DOM 元素並更新響應式狀態
   * 
   * @fires selection-change - 當框選完成時觸發，傳遞新的 X、Y 軸 domain
   * 
   * @example
   * // 雙軸模式：框選會同時縮放 X 和 Y 軸
   * <DualAxisComboChart brush-mode="xy" :enable-brush="true" />
   * 
   * // 單軸模式：框選只縮放 X 軸，Y 軸自動調整以顯示選取範圍內的數據細節
   * <DualAxisComboChart brush-mode="x" :enable-brush="true" />
   */
  const renderBrush = () => {
    if (!brushEnabled.value || !brushLayerRef.value || !xScale.value) return;

    const brushLayer = d3.select(brushLayerRef.value);
  
    // 🔧 清除舊的 brush（避免重複渲染造成的多個 overlay）
    brushLayer.selectAll('.brush').remove();

    const brush = props.brushMode === 'xy' ? d3.brush() : d3.brushX();
  
    brush
      .extent([[0, 0], [chartWidth.value, chartHeight.value]])
      .on('start', (event: BrushSelectionEvent) => {
        if (event.sourceEvent) dragFrom = brushPoint(event.sourceEvent, plotRef.value);
      })
      .on('brush', () => {
        clearLargeHover(false);
        handleLayerLeave();
      })
      .on('end', handleBrushSelection);

    // 🔧 D3 預設攔住所有觸控，手指從圖上往下滑頁面不會動；上下滑交給瀏覽器捲動，左右拖才是框選
    brushLayer.call(brush).call(letPageScroll);
    setupTooltipDetection(brushLayer.select('.overlay'));
  };


  /**
   * 重置圖表縮放狀態
   * 
   * @description 將所有座標軸的 domain 恢復到原始狀態，清除 Brush 選取效果。
   *              隱藏重置按鈕並觸發 zoom-reset 事件通知父元件。
   * 
   * @returns {void} 無回傳值，更新響應式狀態並觸發事件
   * 
   * @fires zoom-reset - 當重置縮放時觸發
   * 
   * @example
   * // 點擊「重設縮放」按鈕時調用
   * handleResetZoom();
   */
  const handleResetZoom = () => {
    isLocalBrush.value = false; // 重置標記
    currentXDomain.value = null;
    currentYLeftDomain.value = null;
    currentYRightDomain.value = null;
    resetBtnShow.value = false;

    clearBrush(); // 🔧 清除 brush selection overlay
    emit('zoom-reset');
  };

  return { renderBrush, handleResetZoom }
}
