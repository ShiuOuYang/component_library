/**
 * 拖曳座標軸：沿軸方向平移、垂直於軸的方向縮放
 * @internal
 */
import * as d3 from 'd3'
import type { ChartAxisSide, XDomain, YDomain } from '../../types/chart.types'
import { axisSpace } from '../../utils/layerExtent'
import { toNumericDomain } from './helpers'
import type { DualAxisContext } from './context'

/**
 * 覆蓋層移到最上面。
 * 🔧 縮放、資料更新後新的刻度會排在覆蓋層後面（蓋在上面），按在那幾個刻度文字上就拖不動
 */
function keepOnTop<S extends d3.BaseType, D>(overlay: d3.Selection<S, D, SVGGElement, unknown>) {
  overlay.filter(function () { return (this as Element).nextSibling !== null; }).raise();
  return overlay;
}

export function useAxisDrag(ctx: DualAxisContext) {
  const { props, emit, xAxisRef, yAxisLeftRef, yAxisRightRef, xScale, yLeftScale, yRightScale, currentXDomain, currentYLeftDomain, currentYRightDomain, resetBtnShow, chartWidth, chartHeight } = ctx

  /**
   * 渲染座標軸拖曳功能（平移）
   * 
   * @description 在 X/Y 軸上添加拖曳事件，允許用戶通過拖曳座標軸來平移視圖範圍。
   *              - X 軸：左右拖曳平移 X 軸範圍
   *              - Y 軸：上下拖曳平移 Y 軸範圍（左右 Y 軸獨立）
   *              拖曳時會顯示對應的游標樣式（ew-resize/ns-resize）。
   * 
   * @returns {void} 無回傳值，直接操作 DOM 元素並更新響應式狀態
   * 
   * @fires axis-drag - 當拖曳座標軸時觸發，傳遞新的 domain
   * 
   * @example
   * // 啟用座標軸拖曳功能
   * <DualAxisComboChart :enable-axis-drag="true" />
   */
  const renderAxisDrag = () => {
    const on = props.enableAxisDrag;
    // 類別軸不能拖，不放覆蓋層（原本游標會變成左右箭頭，拖了卻沒反應）
    const onX = on && props.xScaleType !== 'band';
    // 🔧 中途關掉、換成類別軸或那一側的軸不見了時收掉，不然還是拖得動
    for (const [el, keep] of [[xAxisRef.value, onX], [yAxisLeftRef.value, on && yLeftScale.value], [yAxisRightRef.value, on && yRightScale.value]] as const) {
      if (el && !keep) d3.select(el).select('rect.axis-drag-overlay').remove();
    }
    if (!on) return;

    // X 軸拖曳
    if (onX && xAxisRef.value && xScale.value && chartWidth.value > 0) {
      const xAxisGroup = d3.select(xAxisRef.value);
    
      // 創建一個透明覆蓋層來捕獲拖曳事件
      const overlay = xAxisGroup.selectAll('rect.axis-drag-overlay').data([null])
        .join('rect')
        .attr('class', 'axis-drag-overlay')
        .attr('x', 0)
        // 🔧 不能往上蓋到繪圖區：原本最下面 10px 的點和長條滑不到、點不到，也不能從那裡開始框選
        .attr('y', 0)
        .attr('width', chartWidth.value)
        .attr('height', 30)
        .attr('fill', 'transparent')
        .attr('pointer-events', 'all')
        .style('cursor', 'ew-resize');
    
      // 移除舊的拖曳事件並重新綁定
      keepOnTop(overlay).on('.drag', null);
      // 收窄成 SVGRectElement，drag behavior 的 selection 型別才對得上
      (overlay as d3.Selection<SVGRectElement, unknown, SVGGElement, unknown>).call(
        d3.drag<SVGRectElement, unknown>()
        .on('start', function (this: SVGRectElement) {
          d3.select(this).style('cursor', 'grabbing');
        })
        .on('drag', function (this: SVGRectElement, event: d3.D3DragEvent<SVGRectElement, unknown, unknown>) {
          handleXAxisDrag(event.dx, event.dy);
        })
        .on('end', function() {
          d3.select(this).style('cursor', 'ew-resize');
        })
      );
    }

    // 左 Y 軸拖曳
    if (yAxisLeftRef.value && yLeftScale.value && chartHeight.value > 0) {
      const yAxisGroup = d3.select(yAxisLeftRef.value);
    
      const overlay = yAxisGroup.selectAll('rect.axis-drag-overlay').data([null])
        .join('rect')
        .attr('class', 'axis-drag-overlay')
        .attr('x', -40)
        .attr('y', 0)
        .attr('width', 40)
        .attr('height', chartHeight.value)
        .attr('fill', 'transparent')
        .attr('pointer-events', 'all')
        .style('cursor', 'ns-resize');
    
      keepOnTop(overlay).on('.drag', null);
      // 收窄成 SVGRectElement，drag behavior 的 selection 型別才對得上
      (overlay as d3.Selection<SVGRectElement, unknown, SVGGElement, unknown>).call(
        d3.drag<SVGRectElement, unknown>()
        .on('start', function (this: SVGRectElement) {
          d3.select(this).style('cursor', 'grabbing');
        })
        .on('drag', function (this: SVGRectElement, event: d3.D3DragEvent<SVGRectElement, unknown, unknown>) {
          handleYAxisDrag(event.dx, event.dy, 'left');
        })
        .on('end', function() {
          d3.select(this).style('cursor', 'ns-resize');
        })
      );
    }

    // 右 Y 軸拖曳
    if (yAxisRightRef.value && yRightScale.value && chartHeight.value > 0) {
      const yAxisGroup = d3.select(yAxisRightRef.value);
    
      const overlay = yAxisGroup.selectAll('rect.axis-drag-overlay').data([null])
        .join('rect')
        .attr('class', 'axis-drag-overlay')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', 40)
        .attr('height', chartHeight.value)
        .attr('fill', 'transparent')
        .attr('pointer-events', 'all')
        .style('cursor', 'ns-resize');
    
      keepOnTop(overlay).on('.drag', null);
      // 收窄成 SVGRectElement，drag behavior 的 selection 型別才對得上
      (overlay as d3.Selection<SVGRectElement, unknown, SVGGElement, unknown>).call(
        d3.drag<SVGRectElement, unknown>()
        .on('start', function (this: SVGRectElement) {
          d3.select(this).style('cursor', 'grabbing');
        })
        .on('drag', function (this: SVGRectElement, event: d3.D3DragEvent<SVGRectElement, unknown, unknown>) {
          handleYAxisDrag(event.dx, event.dy, 'right');
        })
        .on('end', function() {
          d3.select(this).style('cursor', 'ns-resize');
        })
      );
    }
  };

  /**
   * 拖曳後的範圍：沿著軸拖為平移，垂直於軸拖為縮放（以中間為準）
   * @description 🔧 從畫面上的範圍算起：原本用第一次記下的範圍，資料換一批後一拖就跳回舊的範圍
   * @param along 沿著軸移動的距離（px），shift 為換算成範圍的比例
   * @param across 垂直於軸移動的距離（px），grow 為範圍要變大的比例
   */
  const dragDomain = (domain: [number, number], scaleType: string | undefined, along: number, shift: number, across: number, grow: number): [number, number] | null => {
    const { to, from } = axisSpace(scaleType);
    const a = to(domain[0]);
    const range = to(domain[1]) - a;
    if (Math.abs(along) > Math.abs(across) && Math.abs(along) >= 1) return [from(a + range * shift), from(a + range * (1 + shift))];
    if (Math.abs(across) > Math.abs(along) && Math.abs(across) >= 1) {
      const half = (range * Math.max(0.01, 1 + grow)) / 2;
      return [from(a + range / 2 - half), from(a + range / 2 + half)];
    }
    return null;
  };

  /**
   * 拖曳 X 軸：左右平移、上下縮放。類別軸不支援
   * @param {number} dx - X 方向的拖曳距離（像素）
   * @param {number} dy - Y 方向的拖曳距離（像素）
   */
  const handleXAxisDrag = (dx: number, dy: number): void => {
    if (!xScale.value || props.xScaleType === 'band') return;
    const isTime = props.xScaleType === 'time';
    const next = dragDomain(toNumericDomain(xScale.value.domain() as XDomain, isTime), props.xScaleType, dx, -dx / chartWidth.value, dy, (dy / chartHeight.value) * 2);
    if (!next) return;
    // 時間軸轉回 Date
    const domain: XDomain = isTime ? [new Date(next[0]), new Date(next[1])] : next;
    currentXDomain.value = domain;
    resetBtnShow.value = true;
    emit('axis-drag', { axis: 'x', domain });
  };

  /**
   * 拖曳 Y 軸：上下平移、左右縮放（往右拖為縮小）
   * @param {number} dx - X 方向的拖曳距離（像素）
   * @param {number} dy - Y 方向的拖曳距離（像素）
   * @param {string} side - 'left' | 'right' - 哪一側的 Y 軸
   */
  const handleYAxisDrag = (dx: number, dy: number, side: ChartAxisSide): void => {
    const left = side === 'left';
    const scale = (left ? yLeftScale : yRightScale).value;
    if (!scale) return;
    const next = dragDomain(scale.domain().map(Number) as YDomain, left ? props.yLeftScaleType : props.yRightScaleType, dy, dy / chartHeight.value, dx, (dx / chartWidth.value) * 2);
    if (!next) return;
    (left ? currentYLeftDomain : currentYRightDomain).value = next;
    resetBtnShow.value = true;
    emit('axis-drag', { axis: left ? 'yLeft' : 'yRight', domain: next });
  };

  return { renderAxisDrag }
}
