/**
 * 拖曳中圖的大小不變，放開再調整
 *
 * 拖曳時圖旁邊的文字會跟著變（選到幾筆、超過幾站……），多一行就把固定高度外框裡的圖擠矮：
 * 比例尺變了，拖曳的起點與手指底下的值跟著跳。所以拖曳中先不量，放開後再補量。
 * @internal
 */
/** 開始拖曳；回傳的函式在結束時呼叫一次 */
export declare function holdLayout(): () => void;
/** 沒有在拖曳就馬上做；拖曳中先記著，放開後才做（同一個函式只做一次） */
export declare function whenSettled(job: () => void): void;
