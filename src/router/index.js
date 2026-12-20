import { createRouter, createWebHistory } from "vue-router";

/*
 * ⚠️ 除了文件站的外框與首頁，其他頁面一律用 () => import() 延遲載入。
 *    原本這裡直接 import 了登入頁、四個圖表文件頁與五個 D3 教學頁 ——
 *    整個 D3（含用不到的 d3-geo、d3-delaunay）、所有圖表元件、axios 全被打進入口檔（842 KB），
 *    打開文件首頁就要先下載完這些。
 */
import DocLayout from "../layouts/DocLayout.vue";
import DocsHome from "../views/docs/Home.vue";

const Login = () => import("../views/Login.vue");
const D3LearningView = () => import("../views/D3Learning/D3LearningView.vue");
const D3LearningIndex = () => import("../views/D3Learning/D3LearningIndex.vue");
const D3Week3_4View = () => import("../views/D3Learning/D3Week3-4View.vue");
const D3Week5_6View = () => import("../components/D3Learning/Week5/D3Week5-6View.vue");
const TestReusableBarChart = () => import("../components/D3Learning/Week5/TestReusableBarChart.vue");
const DualAxisChartDoc = () => import("../views/docs/DualAxisChartDoc.vue");
const HeatmapDoc = () => import("../views/docs/HeatmapDoc.vue");
const ParetoDoc = () => import("../views/docs/ParetoDoc.vue");
const TooltipDoc = () => import("../views/docs/TooltipDoc.vue");

const routes = [
    {
    path: "/login",
    name: "Login",
    component: Login,
    meta: {
      title: "系統登入",
      requiresAuth: false,
      hideInMenu: true,
    },
  },
  {
    path: "/",
    redirect: "/docs",
  },
  
  // ========== 組件庫文檔系統 ==========
  {
    path: "/docs",
    component: DocLayout,
    meta: {
      title: "組件庫文檔",
      requiresAuth: false,
    },
    children: [
      {
        path: "",
        name: "DocsHome",
        component: DocsHome,
        meta: {
          title: "組件庫首頁",
        },
      },
      {
        path: "components/dual-axis-chart",
        name: "DualAxisChartDoc",
        component: DualAxisChartDoc,
        meta: {
          title: "雙軸組合圖",
        },
      },
      {
        path: "components/pareto",
        name: "ParetoDoc",
        component: ParetoDoc,
        meta: {
          title: "柏拉圖",
        },
      },
      {
        path: "components/heatmap",
        name: "HeatmapDoc",
        component: HeatmapDoc,
        meta: {
          title: "熱力圖",
        },
      },
      {
        path: "components/status-scatter-map",
        name: "StatusScatterMapDoc",
        component: () => import("../views/docs/StatusScatterMapDoc.vue"),
        meta: {
          title: "狀態散佈圖",
        },
      },
      {
        path: "components/wafer-map",
        name: "WaferMapDoc",
        component: () => import("../views/docs/WaferMapDoc.vue"),
        meta: {
          title: "晶圓圖",
        },
      },
      {
        path: "components/gantt-chart",
        name: "GanttChartDoc",
        component: () => import("../views/docs/GanttChartDoc.vue"),
        meta: {
          title: "甘特圖",
        },
      },
      {
        path: "components/horizontal-bar-chart",
        name: "HorizontalBarChartDoc",
        component: () => import("../views/docs/HorizontalBarChartDoc.vue"),
        meta: {
          title: "水平長條圖",
        },
      },
      {
        path: "components/pie-chart",
        name: "PieChartDoc",
        component: () => import("../views/docs/PieChartDoc.vue"),
        meta: {
          title: "圓餅圖",
        },
      },
      {
        path: "components/chart-frame",
        name: "ChartFrameDoc",
        component: () => import("../views/docs/ChartFrameDoc.vue"),
        meta: {
          title: "圖表外框與匯出",
        },
      },
      {
        path: "components/kpi-charts",
        name: "KpiChartsDoc",
        component: () => import("../views/docs/KpiChartsDoc.vue"),
        meta: {
          title: "KPI 卡片與小圖",
        },
      },
      {
        path: "components/spc-charts",
        name: "SpcChartsDoc",
        component: () => import("../views/docs/SpcChartsDoc.vue"),
        meta: {
          title: "SPC 管制圖與製程能力",
        },
      },
      {
        path: "components/state-timeline",
        name: "StateTimelineDoc",
        component: () => import("../views/docs/StateTimelineDoc.vue"),
        meta: {
          title: "機台狀態時間軸",
        },
      },
      {
        path: "components/probability-plot",
        name: "ProbabilityPlotDoc",
        component: () => import("../views/docs/ProbabilityPlotDoc.vue"),
        meta: {
          title: "機率圖",
        },
      },
      {
        path: "components/histogram-chart",
        name: "HistogramChartDoc",
        component: () => import("../views/docs/HistogramChartDoc.vue"),
        meta: {
          title: "直方圖",
        },
      },
      {
        path: "components/beeswarm-chart",
        name: "BeeswarmChartDoc",
        component: () => import("../views/docs/BeeswarmChartDoc.vue"),
        meta: {
          title: "蜂群圖",
        },
      },
      {
        path: "components/waffle-chart",
        name: "WaffleChartDoc",
        component: () => import("../views/docs/WaffleChartDoc.vue"),
        meta: {
          title: "格子圖",
        },
      },
      {
        path: "components/polar-area-chart",
        name: "PolarAreaChartDoc",
        component: () => import("../views/docs/PolarAreaChartDoc.vue"),
        meta: {
          title: "玫瑰圖",
        },
      },
      {
        path: "components/diverging-bar-chart",
        name: "DivergingBarChartDoc",
        component: () => import("../views/docs/DivergingBarChartDoc.vue"),
        meta: {
          title: "發散長條圖",
        },
      },
      {
        path: "components/chord-diagram",
        name: "ChordDiagramDoc",
        component: () => import("../views/docs/ChordDiagramDoc.vue"),
        meta: {
          title: "和弦圖",
        },
      },
      {
        path: "components/time-series-chart",
        name: "TimeSeriesChartDoc",
        component: () => import("../views/docs/TimeSeriesChartDoc.vue"),
        meta: {
          title: "時間序列圖",
        },
      },
      {
        path: "components/hexbin-chart",
        name: "HexbinChartDoc",
        component: () => import("../views/docs/HexbinChartDoc.vue"),
        meta: {
          title: "六角密度圖",
        },
      },
      {
        path: "components/circle-pack-chart",
        name: "CirclePackChartDoc",
        component: () => import("../views/docs/CirclePackChartDoc.vue"),
        meta: {
          title: "圓堆積圖",
        },
      },
      {
        path: "components/slope-chart",
        name: "SlopeChartDoc",
        component: () => import("../views/docs/SlopeChartDoc.vue"),
        meta: {
          title: "斜率圖",
        },
      },
      {
        path: "components/icicle-chart",
        name: "IcicleChartDoc",
        component: () => import("../views/docs/IcicleChartDoc.vue"),
        meta: {
          title: "冰柱圖",
        },
      },
      {
        path: "components/radial-bar-chart",
        name: "RadialBarChartDoc",
        component: () => import("../views/docs/RadialBarChartDoc.vue"),
        meta: {
          title: "環形長條圖",
        },
      },
      {
        path: "components/punch-card-chart",
        name: "PunchCardChartDoc",
        component: () => import("../views/docs/PunchCardChartDoc.vue"),
        meta: {
          title: "打卡圖",
        },
      },
      {
        path: "components/stacked-bar-chart",
        name: "StackedBarChartDoc",
        component: () => import("../views/docs/StackedBarChartDoc.vue"),
        meta: {
          title: "堆疊長條圖",
        },
      },
      {
        path: "components/dot-plot-chart",
        name: "DotPlotChartDoc",
        component: () => import("../views/docs/DotPlotChartDoc.vue"),
        meta: {
          title: "點圖",
        },
      },
      {
        path: "components/ternary-chart",
        name: "TernaryChartDoc",
        component: () => import("../views/docs/TernaryChartDoc.vue"),
        meta: {
          title: "三元圖",
        },
      },
      {
        path: "components/variwide-chart",
        name: "VariwideChartDoc",
        component: () => import("../views/docs/VariwideChartDoc.vue"),
        meta: {
          title: "寬度可變長條圖",
        },
      },
      {
        path: "components/cycle-plot-chart",
        name: "CyclePlotChartDoc",
        component: () => import("../views/docs/CyclePlotChartDoc.vue"),
        meta: {
          title: "週期子序列圖",
        },
      },
      {
        path: "components/scatter-matrix-chart",
        name: "ScatterMatrixChartDoc",
        component: () => import("../views/docs/ScatterMatrixChartDoc.vue"),
        meta: {
          title: "散佈圖矩陣",
        },
      },
      {
        path: "components/forest-plot-chart",
        name: "ForestPlotChartDoc",
        component: () => import("../views/docs/ForestPlotChartDoc.vue"),
        meta: {
          title: "信賴區間圖",
        },
      },
      {
        path: "components/candlestick-chart",
        name: "CandlestickChartDoc",
        component: () => import("../views/docs/CandlestickChartDoc.vue"),
        meta: {
          title: "高低圖",
        },
      },
      {
        path: "components/dendrogram-chart",
        name: "DendrogramChartDoc",
        component: () => import("../views/docs/DendrogramChartDoc.vue"),
        meta: {
          title: "樹狀分群圖",
        },
      },
      {
        path: "components/fan-chart",
        name: "FanChartDoc",
        component: () => import("../views/docs/FanChartDoc.vue"),
        meta: {
          title: "分位數帶狀圖",
        },
      },
      {
        path: "components/survival-chart",
        name: "SurvivalChartDoc",
        component: () => import("../views/docs/SurvivalChartDoc.vue"),
        meta: {
          title: "存活曲線",
        },
      },
      {
        path: "components/stacked-area-chart",
        name: "StackedAreaChartDoc",
        component: () => import("../views/docs/StackedAreaChartDoc.vue"),
        meta: {
          title: "堆疊面積圖",
        },
      },
      {
        path: "components/bland-altman-chart",
        name: "BlandAltmanChartDoc",
        component: () => import("../views/docs/BlandAltmanChartDoc.vue"),
        meta: {
          title: "一致性分析圖",
        },
      },
      {
        path: "components/radial-heatmap-chart",
        name: "RadialHeatmapChartDoc",
        component: () => import("../views/docs/RadialHeatmapChartDoc.vue"),
        meta: {
          title: "環狀熱度圖",
        },
      },
      {
        path: "components/ecdf-chart",
        name: "EcdfChartDoc",
        component: () => import("../views/docs/EcdfChartDoc.vue"),
        meta: {
          title: "累積分布圖",
        },
      },
      {
        path: "components/marginal-scatter-chart",
        name: "MarginalScatterChartDoc",
        component: () => import("../views/docs/MarginalScatterChartDoc.vue"),
        meta: {
          title: "邊際分布散佈圖",
        },
      },
      {
        path: "components/tornado-chart",
        name: "TornadoChartDoc",
        component: () => import("../views/docs/TornadoChartDoc.vue"),
        meta: {
          title: "龍捲風圖",
        },
      },
      {
        path: "components/event-drop-chart",
        name: "EventDropChartDoc",
        component: () => import("../views/docs/EventDropChartDoc.vue"),
        meta: {
          title: "事件時間軸",
        },
      },
      {
        path: "components/box-plot-chart",
        name: "BoxPlotChartDoc",
        component: () => import("../views/docs/BoxPlotChartDoc.vue"),
        meta: {
          title: "箱型圖",
        },
      },
      {
        path: "components/scatter-chart",
        name: "ScatterChartDoc",
        component: () => import("../views/docs/ScatterChartDoc.vue"),
        meta: {
          title: "散佈圖與迴歸",
        },
      },
      {
        path: "components/metric-tree-chart",
        name: "MetricTreeChartDoc",
        component: () => import("../views/docs/MetricTreeChartDoc.vue"),
        meta: {
          title: "指標樹",
        },
      },
      {
        path: "components/treemap-chart",
        name: "TreemapChartDoc",
        component: () => import("../views/docs/TreemapChartDoc.vue"),
        meta: {
          title: "矩形樹圖",
        },
      },
      {
        path: "components/sunburst-chart",
        name: "SunburstChartDoc",
        component: () => import("../views/docs/SunburstChartDoc.vue"),
        meta: {
          title: "旭日圖",
        },
      },
      {
        path: "components/parallel-chart",
        name: "ParallelChartDoc",
        component: () => import("../views/docs/ParallelChartDoc.vue"),
        meta: {
          title: "平行座標圖",
        },
      },
      {
        path: "components/energy-load-chart",
        name: "EnergyLoadChartDoc",
        component: () => import("../views/docs/EnergyLoadChartDoc.vue"),
        meta: {
          title: "用電負載圖",
        },
      },
      {
        path: "components/abc-xyz-chart",
        name: "AbcXyzChartDoc",
        component: () => import("../views/docs/AbcXyzChartDoc.vue"),
        meta: {
          title: "ABC / XYZ 分析",
        },
      },
      {
        path: "components/reliability-growth-chart",
        name: "ReliabilityGrowthChartDoc",
        component: () => import("../views/docs/ReliabilityGrowthChartDoc.vue"),
        meta: {
          title: "可靠度成長圖",
        },
      },
      {
        path: "components/smed-chart",
        name: "SmedChartDoc",
        component: () => import("../views/docs/SmedChartDoc.vue"),
        meta: {
          title: "換線時間分析",
        },
      },
      {
        path: "components/reliability-quadrant-chart",
        name: "ReliabilityQuadrantChartDoc",
        component: () => import("../views/docs/ReliabilityQuadrantChartDoc.vue"),
        meta: {
          title: "設備可靠度象限圖",
        },
      },
      {
        path: "components/cumulative-flow-chart",
        name: "CumulativeFlowChartDoc",
        component: () => import("../views/docs/CumulativeFlowChartDoc.vue"),
        meta: {
          title: "累積流量圖",
        },
      },
      {
        path: "components/line-balance-chart",
        name: "LineBalanceChartDoc",
        component: () => import("../views/docs/LineBalanceChartDoc.vue"),
        meta: {
          title: "線平衡圖",
        },
      },
      {
        path: "components/network-graph",
        name: "NetworkGraphDoc",
        component: () => import("../views/docs/NetworkGraphDoc.vue"),
        meta: {
          title: "關係圖",
        },
      },
      {
        path: "components/dumbbell-chart",
        name: "DumbbellChartDoc",
        component: () => import("../views/docs/DumbbellChartDoc.vue"),
        meta: {
          title: "啞鈴圖",
        },
      },
      {
        path: "components/ridgeline-chart",
        name: "RidgelineChartDoc",
        component: () => import("../views/docs/RidgelineChartDoc.vue"),
        meta: {
          title: "山脊圖",
        },
      },
      {
        path: "components/horizon-chart",
        name: "HorizonChartDoc",
        component: () => import("../views/docs/HorizonChartDoc.vue"),
        meta: {
          title: "地平線圖",
        },
      },
      {
        path: "components/upset-chart",
        name: "UpSetChartDoc",
        component: () => import("../views/docs/UpSetChartDoc.vue"),
        meta: {
          title: "集合交集圖",
        },
      },
      {
        path: "components/bump-chart",
        name: "BumpChartDoc",
        component: () => import("../views/docs/BumpChartDoc.vue"),
        meta: {
          title: "排名變化圖",
        },
      },
      {
        path: "components/gage-rr-chart",
        name: "GageRRChartDoc",
        component: () => import("../views/docs/GageRRChartDoc.vue"),
        meta: {
          title: "量測系統分析圖",
        },
      },
      {
        path: "components/doe-effects-chart",
        name: "DoeEffectsChartDoc",
        component: () => import("../views/docs/DoeEffectsChartDoc.vue"),
        meta: {
          title: "實驗設計效果圖",
        },
      },
      {
        path: "components/contour-plot",
        name: "ContourPlotDoc",
        component: () => import("../views/docs/ContourPlotDoc.vue"),
        meta: {
          title: "回應曲面等高線圖",
        },
      },
      {
        path: "components/attribute-agreement-chart",
        name: "AttributeAgreementChartDoc",
        component: () => import("../views/docs/AttributeAgreementChartDoc.vue"),
        meta: {
          title: "屬性一致性分析",
        },
      },
      {
        path: "components/spaghetti-diagram",
        name: "SpaghettiDiagramDoc",
        component: () => import("../views/docs/SpaghettiDiagramDoc.vue"),
        meta: {
          title: "動線圖",
        },
      },
      {
        path: "components/capacity-load-chart",
        name: "CapacityLoadChartDoc",
        component: () => import("../views/docs/CapacityLoadChartDoc.vue"),
        meta: {
          title: "產能負荷圖",
        },
      },
      {
        path: "components/capability-summary-chart",
        name: "CapabilitySummaryChartDoc",
        component: () => import("../views/docs/CapabilitySummaryChartDoc.vue"),
        meta: {
          title: "製程能力總覽",
        },
      },
      {
        path: "components/multi-vari-chart",
        name: "MultiVariChartDoc",
        component: () => import("../views/docs/MultiVariChartDoc.vue"),
        meta: {
          title: "多變異圖",
        },
      },
      {
        path: "components/marimekko-chart",
        name: "MarimekkoChartDoc",
        component: () => import("../views/docs/MarimekkoChartDoc.vue"),
        meta: {
          title: "馬賽克圖",
        },
      },
      {
        path: "components/sankey-chart",
        name: "SankeyChartDoc",
        component: () => import("../views/docs/SankeyChartDoc.vue"),
        meta: {
          title: "流向圖",
        },
      },
      {
        path: "components/waterfall-chart",
        name: "WaterfallChartDoc",
        component: () => import("../views/docs/WaterfallChartDoc.vue"),
        meta: {
          title: "瀑布圖",
        },
      },
      {
        path: "components/gerber-viewer",
        name: "GerberViewerDoc",
        component: () => import("../views/docs/GerberViewerDoc.vue"),
        meta: {
          title: "Gerber 檢視器",
        },
      },
      {
        path: "components/pcb-layout",
        name: "PcbLayoutDoc",
        component: () => import("../views/docs/PcbLayoutDoc.vue"),
        meta: {
          title: "PCB Layout",
        },
      },
      {
        path: "components/schematic-viewer",
        name: "SchematicViewerDoc",
        // 原本直接指向元件本身，與其他文件頁不一致（而且 SchematicViewer
        // 是自帶 header 的整頁應用，直接塞進 DocLayout 會有兩層版面）。
        component: () => import("../views/docs/SchematicViewerDoc.vue"),
        meta: {
          title: "Schematic Viewer",
        },
      },
      {
        path: "components/tooltip",
        name: "TooltipDoc",
        component: TooltipDoc,
        meta: {
          title: "Tooltip 提示框",
        },
      },
            {
        path: "components/form-atoms",
        name: "FormAtomsDoc",
        component: () => import("../views/docs/components/FormAtoms.vue"),
        meta: {
          title: "基礎表單元件",
        },
      },
            {
        path: "components/feedback",
        name: "FeedbackDoc",
        component: () => import("../views/docs/components/FeedbackDocs.vue"),
        meta: {
          title: "反饋元件",
        },
      },
      {
        path: "components/interactive",
        name: "InteractiveDoc",
        component: () => import("../views/docs/components/InteractiveDocs.vue"),
        meta: {
          title: "互動元件",
        },
      },
      {
        path: "components/overlay",
        name: "OverlayDoc",
        component: () => import("../views/docs/components/OverlayDocs.vue"),
        meta: {
          title: "浮層元件",
        },
      },
            {
              path: "components/layout-nav",
              name: "LayoutNavDoc",
              component: () => import("../views/docs/components/LayoutNavDocs.vue"),
              meta: {
                title: "佈局與流程元件",
              },
            },
            {
              path: "components/data-filter",
              name: "DataFilterDoc",
              component: () => import("../views/docs/components/DataFilterDocs.vue"),
              meta: {
                title: "資料呈現與過濾元件",
              },
            },
            {
              path: "components/scan-input",
              name: "ScanInputDoc",
              component: () => import("../views/docs/components/ScanInputDocs.vue"),
              meta: {
                title: "條碼掃描輸入",
              },
            },
            {
              path: "components/form",
              name: "FormDoc",
              component: () => import("../views/docs/components/FormDocs.vue"),
              meta: {
                title: "表單驗證與上傳",
              },
            },
            {
              path: "components/facet-charts",
              name: "FacetChartDoc",
              component: () => import("../views/docs/components/FacetChartDocs.vue"),
              meta: {
                title: "分面圖",
              },
            },
            {
              path: "components/utilities",
              name: "UtilityDoc",
              component: () => import("../views/docs/components/UtilityDocs.vue"),
              meta: {
                title: "版面與實用元件",
              },
            },
            {
              path: "components/navigation",
              name: "NavigationDoc",
              component: () => import("../views/docs/components/NavigationDocs.vue"),
              meta: {
                title: "導覽元件",
              },
            },
            {
              path: "components/pickers",
              name: "PickerDoc",
              component: () => import("../views/docs/components/PickerDocs.vue"),
              meta: {
                title: "進階選擇元件",
              },
            },
            {
              path: "components/data-display",
              name: "DataDisplayDoc",
              component: () => import("../views/docs/components/DataDisplayDocs.vue"),
              meta: {
                title: "資料展示元件",
              },
            },
            {
              path: "components/theme-tools",
              name: "ThemeToolsDoc",
              component: () => import("../views/docs/components/ThemeToolsDocs.vue"),
              meta: {
                title: "主題與工具元件",
              },
            },
            {
              path: "components/excel-editor",
              name: "ExcelEditorDoc",
              component: () => import("../views/docs/components/ExcelEditorDocs.vue"),
              meta: {
                title: "Excel 編輯器",
              },
            },
      {
        path: "components/whiteboard",
        name: "WhiteboardDoc",
        component: () => import("../views/docs/WhiteboardDoc.vue"),
        meta: {
          title: "Whiteboard 白板",
        },
      },
      {
        path: "guide/getting-started",
        name: "GettingStarted",
        component: () => import("../views/docs/guide/GettingStarted.vue"),
        meta: {
          title: "快速開始",
        },
      },
      {
        path: "guide/best-practices",
        name: "BestPractices",
        component: () => import("../views/docs/guide/BestPractices.vue"),
        meta: {
          title: "最佳實踐",
        },
      },
    ],
  },
  // 未匹配的路徑原本會渲染成白畫面（沒有 catch-all 路由）
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: () => import("../views/NotFound.vue"),
    meta: {
      title: "找不到頁面",
      requiresAuth: false,
    },
  },
  {
    path: "/d3-learning",
    name: "D3Learning",
    component: D3LearningIndex,
    meta: {
      title: "D3 學習路線圖",
      requiresAuth: false,
      icon: "school",
    },
  },
  {
    path: "/d3-learning/week1",
    name: "D3LearningWeek1",
    component: D3LearningView,
    meta: {
      title: "D3 學習 - Week 1-2",
      requiresAuth: false,
      hideInMenu: true,
    },
  },
  {
    path: "/d3-learning/week3-4",
    name: "D3LearningWeek3-4",
    component: D3Week3_4View,
    meta: {
      title: "D3 學習 - Week 3-4",
      requiresAuth: false,
      hideInMenu: true,
    },
  },
  {
    path: "/d3-learning/week5-6",
    name: "D3LearningWeek5-6",
    component: D3Week5_6View,
    meta: {
      title: "D3 學習 - Week 5-6",
      requiresAuth: false,
      hideInMenu: true,
    },
  },
  {
    path: "/d3-learning/week5-test",
    name: "TestReusableBarChart",
    component: TestReusableBarChart,
    meta: {
      title: "D3 Week 5 Test",
      requiresAuth: false,
      hideInMenu: true,
    },
  },

];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// 路由守衛
// ✅ 使用 useRouteGuard Composable 簡化路由守衛邏輯
router.beforeEach(async (to, from, next) => {
  // 文件站全部是 requiresAuth: false：不需要認證的頁面不必載入認證模組（它會連帶載入 axios 與使用者 store）
  if (to.path !== "/login" && to.meta.requiresAuth === false) {
    next();
    return;
  }
  const { useRouteGuard } = await import("../composables/useRouteGuard.js");
  const { checkAuth, checkLoginPageRedirect } = useRouteGuard();

  // 開發模式：可選擇跳過登入檢查
  // if (process.env.NODE_ENV === 'development') {
  //   console.log('🔧 開發模式，跳過登入檢查');
  //   next();
  //   return;
  // }

  // 如果是登入頁面，檢查是否已經登入
  if (to.path === "/login") {
    if (checkLoginPageRedirect()) {
      next("/");  // 已登入則導向首頁（會自動重定向到 /docs）
      return;
    } else {
      next();
      return;
    }
  }

  // 檢查路由是否需要認證
  if (to.meta.requiresAuth !== false) {
    const result = await checkAuth(to);
    
    if (result.allowed) {
      next();
    } else {
      // 根據失敗原因決定重定向位置
      if (result.redirectTo) {
        next(result.redirectTo);
      } else {
        next(false); // 取消導航，停留原頁面
      }
    }
  } else {
    // 不需要認證的路由
    next();
  }
});

// 設置頁面標題
// 原本這段被整段註解掉，所以不論切到哪一頁，分頁標題都停在 index.html 的
// 「組件庫文檔」不會變。
const BASE_TITLE = '組件庫文檔'
router.afterEach((to) => {
  document.title = to.meta?.title ? `${to.meta.title} - ${BASE_TITLE}` : BASE_TITLE
})

export default router;
