import { describe, expect, it } from 'vitest'
import { extendSeries } from '@/components/library/excel/autofill'

/**
 * 期望值都是「在 Excel 裡選取來源、拖曳填充控點」會得到的結果。
 */

describe('數字', () => {
  it('兩個數字延伸等差數列', () => {
    expect(extendSeries([1, 2], 3)).toEqual([3, 4, 5])
    expect(extendSeries(['10', '20'], 2)).toEqual([30, 40])
  })

  it('三個以上不等差時延伸線性趨勢（Excel 的最小平方法）', () => {
    // 1, 2, 4 的趨勢線斜率 1.5、截距 0.833…
    expect(extendSeries([1, 2, 4], 1)).toEqual([5.33333333333])
  })

  it('小數不會留下浮點誤差的尾巴', () => {
    expect(extendSeries([0.1, 0.2], 2)).toEqual([0.3, 0.4])
  })

  it('單一數字回傳 null（Excel 預設是複製，不是遞增）', () => {
    expect(extendSeries([5], 3)).toBeNull()
  })

  it('往上填：依「離來源由近到遠」遞減', () => {
    expect(extendSeries([3, 4], 2, -1)).toEqual([2, 1])
  })

  /** ⚠️ 原本 1,000、2,000 只會複製；單獨一格 1,000 變成 1,001、NT$500 變成 NT$501 */
  it('千分位、百分比、貨幣、補 0 的編號：照同樣的寫法往下', () => {
    expect(extendSeries(['1,000', '2,000'], 2)).toEqual(['3,000', '4,000'])
    expect(extendSeries(['5%', '10%'], 2)).toEqual(['15%', '20%'])
    expect(extendSeries(['12%', '12.5%'], 2)).toEqual(['13.0%', '13.5%'])
    expect(extendSeries(['NT$500', 'NT$1,000'], 2)).toEqual(['NT$1,500', 'NT$2,000'])
    expect(extendSeries(['00123', '00124'], 2)).toEqual(['00125', '00126'])
    expect(['1,000', 'NT$500', '5%', '00123', '42'].map((typed) => extendSeries([typed], 2))).toEqual([null, null, null, null, null])
  })

  it('寫法不一樣的填數字', () => {
    expect(extendSeries(['1,000', 2000], 1)).toEqual([3000])
    // 一千以下的本來就不打逗號
    expect(extendSeries(['800', '1,200'], 2)).toEqual(['1,600', '2,000'])
    expect(extendSeries(['1,200', 800.5], 2)).toEqual(['401.0', '1.5'])
    expect(extendSeries(['50%', '1'], 1)).toEqual([1.5])
  })

  /** ⚠️ 原本四捨五入到 12 位：4710088410016、…017 往下拉是 …020、…020 */
  it('套了數字格式的：填的還是數字', () => {
    expect(extendSeries([1, 2], 2, 1, ['0.00', '0.00'])).toEqual([3, 4])
    expect(extendSeries(['1', '2'], 1, 1, ['0%', '0%'])).toEqual([3])
  })

  it('位數很多的也一個都不差', () => {
    const codes = Array.from({ length: 10 }, (_, i) => 999_999_999_999_981 + i)
    expect(extendSeries(codes, 2)).toEqual([999_999_999_999_991, 999_999_999_999_992])
  })

  it('13 位的條碼一個一個往下，不會少一位', () => {
    expect(extendSeries(['4710088410016', '4710088410017'], 3)).toEqual([4710088410018, 4710088410019, 4710088410020])
    expect(extendSeries([4710088410016, 4710088410023], 1)).toEqual([4710088410030])
  })
})

describe('日期、時間', () => {
  /** ⚠️ 原本當成「前綴 + 尾數」：2026-12-31 往下拉是 2026-12-32 */
  it('一天一天往下，跨月、跨年；照原本的寫法', () => {
    expect(extendSeries(['2026-12-30'], 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
    expect(extendSeries(['2026/2/27'], 3)).toEqual(['2026/2/28', '2026/3/1', '2026/3/2'])
    expect(extendSeries(['2026年2月28日'], 1)).toEqual(['2026年3月1日'])
    expect(extendSeries(['2026/3/1'], 2, -1)).toEqual(['2026/2/28', '2026/2/27'])
  })

  it('照間隔：每週、隔天；間隔不一樣的取平均的間隔', () => {
    expect(extendSeries(['2026/12/21', '2026/12/28'], 2)).toEqual(['2027/1/4', '2027/1/11'])
    expect(extendSeries(['2026/12/25', '2027/01/01'], 1)).toEqual(['2027/01/08'])
    expect(extendSeries(['2026/1/1', '2026/1/3'], 2, -1)).toEqual(['2025/12/30', '2025/12/28'])
    expect(extendSeries(['2026/1/1', '2026/1/2', '2026/1/5'], 1)).toEqual(['2026/1/7'])
    expect(extendSeries(['2026/1/1', '2026/1/1'], 1)).toEqual(['2026/1/1'])
  })

  it('每個月同一天、每個月底、每年、每季：照月份', () => {
    expect(extendSeries(['2026/1/15', '2026/2/15'], 3)).toEqual(['2026/3/15', '2026/4/15', '2026/5/15'])
    expect(extendSeries(['2026/1/31', '2026/2/28'], 3)).toEqual(['2026/3/31', '2026/4/30', '2026/5/31'])
    expect(extendSeries(['2024/2/29', '2025/2/28'], 3)).toEqual(['2026/2/28', '2027/2/28', '2028/2/29'])
    expect(extendSeries(['2026/3/31', '2026/6/30'], 2)).toEqual(['2026/9/30', '2026/12/31'])
    expect(extendSeries(['2026/3/1', '2026/2/1'], 2)).toEqual(['2026/1/1', '2025/12/1'])
  })

  it('時間一小時一小時，或照間隔；過了半夜從 0 點開始', () => {
    expect(extendSeries(['8:30'], 2)).toEqual(['9:30', '10:30'])
    expect(extendSeries(['8:59'], 1)).toEqual(['9:59'])
    expect(extendSeries(['08:00', '08:15'], 3)).toEqual(['08:30', '08:45', '09:00'])
    expect(extendSeries(['22:30'], 2)).toEqual(['23:30', '00:30'])
    expect(extendSeries(['1:00'], 2, -1)).toEqual(['0:00', '23:00'])
    expect(extendSeries([1 / 24], 2, -1, ['h:mm'])).toEqual([0, 23 / 24])
    expect(extendSeries(['10:00', '9:00'], 1)).toEqual(['8:00'])
    // 每 20 分鐘填一整天，沒有多一秒少一秒
    expect(extendSeries(['00:00', '00:20'], 70)!.slice(-1)).toEqual(['23:40'])
  })

  it('累計的時數一直加上去；沒有負的', () => {
    expect(extendSeries(['40:00', '48:00'], 2)).toEqual(['56:00', '64:00'])
    expect(extendSeries(['25:00', '30:00'], 1, -1)).toEqual(['20:00'])
    expect(extendSeries(['25:00', '40:00'], 2, -1)).toBeNull()
  })

  it('日期帶時間：一天一天，或照間隔', () => {
    expect(extendSeries(['2026/12/31 08:00'], 1)).toEqual(['2027/1/1 08:00'])
    expect(extendSeries(['2026/12/31 20:00', '2027/1/1 04:00'], 2)).toEqual(['2027/1/1 12:00', '2027/1/1 20:00'])
    expect(extendSeries(['2026/1/31 08:00', '2026/2/28 08:00'], 1)).toEqual(['2026/3/31 08:00'])
    // 幾點不一樣的不是每個月同一天，照間隔：31 天又一小時
    expect(extendSeries(['2026/1/5 08:00', '2026/2/5 09:00'], 2)).toEqual(['2026/3/8 10:00', '2026/4/8 11:00'])
  })

  it('套了日期格式的數字：填的還是數字', () => {
    expect(extendSeries([46054], 2, 1, ['yyyy-mm-dd'])).toEqual([46055, 46056])
    expect(extendSeries([46053, 46081], 1, 1, ['yyyy-mm-dd', 'yyyy-mm-dd'])).toEqual([46112]) // 1/31、2/28 → 3/31
    expect(extendSeries([0.25], 1, 1, ['h:mm'])).toEqual([7 / 24])
    // 有一格是手打的日期，照它的寫法
    expect(extendSeries([46054, '2026/2/2'], 1, 1, ['yyyy-mm-dd'])).toEqual(['2026/2/3'])
    // 套的是數字格式：還是一般的數字
    expect(extendSeries([46054], 2, 1, ['#,##0'])).toBeNull()
  })

  it('日期跟時間、數字混在一起的不是數列；填到 1900 年以前的照抄', () => {
    expect(extendSeries(['2026/2/1', '8:30'], 2)).toBeNull()
    expect(extendSeries(['2026/2/1', 5], 2)).toBeNull()
    expect(extendSeries([5, '2026/2/1'], 2)).toBeNull()
    expect(extendSeries(['1900/1/2'], 3, -1)).toBeNull()
    expect(extendSeries(['1900/1/31', '1900/2/28'], 2, -1)).toBeNull()
    expect(extendSeries(['9999/12/31'], 1)).toBeNull()
  })

  /** ⚠️ 原本 2026/12 往下拉是 2026/13 */
  it('年月一個月一個月；看起來不是月份的是編號', () => {
    expect(extendSeries(['2026/11'], 3)).toEqual(['2026/12', '2027/1', '2027/2'])
    expect(extendSeries(['2026-11'], 3)).toEqual(['2026-12', '2027-01', '2027-02'])
    expect(extendSeries(['2026/09', '2026/10'], 4)).toEqual(['2026/11', '2026/12', '2027/01', '2027/02'])
    expect(extendSeries(['2026年11月'], 2)).toEqual(['2026年12月', '2027年1月'])
    expect(extendSeries(['2026/3', '2026/6'], 3)).toEqual(['2026/9', '2026/12', '2027/3'])
    expect(extendSeries(['2026/2'], 2, -1)).toEqual(['2026/1', '2025/12'])
    expect(extendSeries(['2026-13'], 2)).toEqual(['2026-14', '2026-15'])
    expect(extendSeries(['2026-12', '2026-13'], 1)).toEqual(['2026-14'])
    // 間隔不一樣的：照抄
    expect(extendSeries(['2026/1', '2026/2', '2026/6'], 1)).toEqual(['2026/8'])
    // 寫法不一樣的、兩種混著寫的：照抄
    expect([extendSeries(['2026/3', '2026-04'], 1), extendSeries(['2026/3月'], 1)]).toEqual([null, null])
  })
})

describe('文字 + 尾數', () => {
  it('尾數遞增', () => {
    expect(extendSeries(['項目 1'], 3)).toEqual(['項目 2', '項目 3', '項目 4'])
  })

  it('多個來源時依步長', () => {
    expect(extendSeries(['Q1', 'Q3'], 2)).toEqual(['Q5', 'Q7'])
  })

  it('保留前導零', () => {
    expect(extendSeries(['單號 007'], 2)).toEqual(['單號 008', '單號 009'])
  })

  it('前綴不同就不是數列', () => {
    expect(extendSeries(['A1', 'B2'], 2)).toBeNull()
  })

  it('往上填到 0 以前是負的', () => {
    expect(extendSeries(['第 2'], 3, -1)).toEqual(['第 1', '第 0', '第 -1'])
    expect(extendSeries(['單號002'], 3, -1)).toEqual(['單號001', '單號000', '單號-1'])
  })

  /** ⚠️ 原本超過 15 位的尾數會變成別的：A123456789012345678 往下拉是 …680 */
  it('很長的序號、條碼一個一個往下，一位都不差', () => {
    expect(extendSeries(['A123456789012345678'], 2)).toEqual(['A123456789012345679', 'A123456789012345680'])
    expect(extendSeries(['SN0000000000000099998', 'SN0000000000000099999'], 1)).toEqual(['SN0000000000000100000'])
    expect(extendSeries(['123456789012345678', '123456789012345679'], 2)).toEqual(['123456789012345680', '123456789012345681'])
    expect(extendSeries(['A123456789012345678', 'A123456789012345680'], 1, -1)).toEqual(['A123456789012345676'])
    // 單獨一格條碼是複製；間隔不一樣的、跟一般的數字混在一起的不是數列
    expect(extendSeries(['123456789012345678'], 2)).toBeNull()
    expect(extendSeries(['123456789012345678', '5'], 1)).toBeNull()
    expect(extendSeries(['A123456789012345678', 'A123456789012345679', 'A123456789012345689'], 1)).toBeNull()
  })
})

describe('內建清單', () => {
  it('中文星期', () => {
    expect(extendSeries(['週一'], 3)).toEqual(['週二', '週三', '週四'])
    expect(extendSeries(['星期六'], 2)).toEqual(['星期日', '星期一'])
  })

  it('中文月份跨年循環', () => {
    expect(extendSeries(['十一月'], 3)).toEqual(['十二月', '一月', '二月'])
  })

  it('英文縮寫與全名', () => {
    expect(extendSeries(['Mon'], 2)).toEqual(['Tue', 'Wed'])
    expect(extendSeries(['December'], 1)).toEqual(['January'])
  })

  it('保留大小寫風格', () => {
    expect(extendSeries(['MON'], 1)).toEqual(['TUE'])
    expect(extendSeries(['jan'], 1)).toEqual(['feb'])
  })

  it('依來源的間隔跳著填', () => {
    expect(extendSeries(['週一', '週三'], 2)).toEqual(['週五', '週日'])
  })

  it('往上填沿清單倒退', () => {
    expect(extendSeries(['週一'], 2, -1)).toEqual(['週日', '週六'])
  })

  it('季度', () => {
    expect(extendSeries(['第三季'], 2)).toEqual(['第四季', '第一季'])
  })
})

describe('無法辨識 → 由呼叫端循環複製', () => {
  it('一般文字', () => {
    expect(extendSeries(['蘋果', '香蕉'], 2)).toBeNull()
  })

  it('數字與文字混合', () => {
    expect(extendSeries([1, '蘋果'], 2)).toBeNull()
  })

  it('公式（開頭是 =）不當成數列', () => {
    expect(extendSeries(['=A1+1'], 2)).toBeNull()
  })
})
