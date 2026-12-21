export type Field = { key:string; no:number; label:string; timing:string; method:string; options:string[]; note:string; rule:string };
export const actionFields: Field[] = [
  {
    "key": "a1",
    "no": 1,
    "label": "顧客名",
    "timing": "訪問前（計画）",
    "method": "顧客を選ぶ／文字",
    "options": [],
    "note": "",
    "rule": "顧客管理の顧客と紐づける（顧客を選んで入力）。1顧客に対して行動は何件でも登録できる"
  },
  {
    "key": "a2",
    "no": 2,
    "label": "アポ状況",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "前回訪問時に取得",
      "訪問前に取得",
      "未取得"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a3",
    "no": 3,
    "label": "予定通り",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "訪問済み",
      "リスケ",
      "未訪問"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a4",
    "no": 4,
    "label": "訪問日時",
    "timing": "訪問前（計画）",
    "method": "日付＋時刻",
    "options": [],
    "note": "日付と開始時刻を入力（例：2026/12/8 10:00）",
    "rule": "→ 顧客管理「最終訪問日」へ反映（予定通り＝訪問済みの行のみ）"
  },
  {
    "key": "a5",
    "no": 5,
    "label": "活動計画",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "初回訪問",
      "ラベルアップ",
      "ラベルダウン防止",
      "解約防止",
      "上位提案",
      "トスアップ",
      "STEP進捗",
      "サブスク提案",
      "対応"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a6",
    "no": 6,
    "label": "面談方法",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "訪問",
      "リモート"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a7",
    "no": 7,
    "label": "客先担当属性",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "決裁者",
      "準決裁者：上申力有り",
      "担当：上申力無し"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a8",
    "no": 8,
    "label": "宿題獲得",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "獲得",
      "未獲得"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a9",
    "no": 9,
    "label": "宿題内容",
    "timing": "訪問後（実績）",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "a10",
    "no": 10,
    "label": "次回訪問日時",
    "timing": "訪問後（実績）",
    "method": "日付＋時刻",
    "options": [],
    "note": "日付と時刻を入力。次回アポが取れていない場合は空欄にし、未アポ要因・理由を入力",
    "rule": "→ 顧客管理「次回アポ日」へ反映"
  },
  {
    "key": "a11",
    "no": 11,
    "label": "未アポ要因",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "自己都合",
      "顧客都合"
    ],
    "note": "次回アポが取れなかったときに入力",
    "rule": ""
  },
  {
    "key": "a12",
    "no": 12,
    "label": "未アポ理由",
    "timing": "訪問後（実績）",
    "method": "文字",
    "options": [],
    "note": "次回アポが取れなかったときに入力",
    "rule": ""
  },
  {
    "key": "a13",
    "no": 13,
    "label": "効果測定",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "カルテ",
      "GXレポート",
      "可視化診断",
      "導入商材",
      "RM一覧",
      "なし"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a14",
    "no": 14,
    "label": "取得予定",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "採用力診断",
      "DX",
      "ESG",
      "決算書",
      "セキュリティ",
      "予定なし"
    ],
    "note": "今回の訪問で実施する予定の可視化診断を1つ選ぶ",
    "rule": "→ 診断実施と組み合わせて、顧客管理の可視化診断へ反映"
  },
  {
    "key": "a15",
    "no": 15,
    "label": "診断実施",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "実施",
      "途中まで実施",
      "未取得",
      "提案なし"
    ],
    "note": "取得予定で選んだ診断すべての結果として扱う",
    "rule": "→「実施」を選ぶと、取得予定で選んだ診断が顧客管理で「実施」になる"
  },
  {
    "key": "a16",
    "no": 16,
    "label": "上位提案内容",
    "timing": "訪問前（計画）",
    "method": "文字",
    "options": [],
    "note": "選択肢なし（入力例：DX支援、情報管理支援、人材支援、採用支援）",
    "rule": ""
  },
  {
    "key": "a17",
    "no": 17,
    "label": "結果（上位提案）",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "獲得",
      "検討",
      "失注",
      "提案なし"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a18",
    "no": 18,
    "label": "トス内容",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "なし",
      "ﾋﾞｼﾞﾎﾝ（GUP)",
      "UTM（GUP）",
      "AP（GUP）",
      "Guard（GUP）",
      "ｻｰﾊﾞー（GUP)",
      "複合機（GUP)",
      "ｶﾒﾗ（GUP)",
      "BCP（GUP)",
      "ﾙｰﾀｰ（GUP)",
      "PC（GUP)",
      "その他（GUP)",
      "ﾋﾞｼﾞﾎﾝ（他商材)",
      "UTM（他商材）",
      "AP（他商材）",
      "Guard（他商材）",
      "ｻｰﾊﾞー（他商材)",
      "複合機（他商材）",
      "ｶﾒﾗ（他商材)",
      "BCP（他商材)",
      "ﾙｰﾀｰ（他商材）",
      "ﾄﾋﾞﾗﾎﾝ（他商材）",
      "ｽﾃｰﾌﾞﾙ（他商材）",
      "PC（他商材）",
      "その他（他商材）",
      "増設"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a19",
    "no": 19,
    "label": "結果（トス）",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "トスアップ",
      "検討",
      "トス失敗",
      "提案なし"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a20",
    "no": 20,
    "label": "サブスク",
    "timing": "訪問前（計画）",
    "method": "選択",
    "options": [
      "α光",
      "V6",
      "ﾊﾞｯｸｱｯﾌﾟ",
      "Look",
      "CiEMS",
      "ﾅﾋﾞﾀｲﾑ",
      "ホスティング",
      "買いやすネット",
      "なし"
    ],
    "note": "提案する予定のサブスク商材",
    "rule": ""
  },
  {
    "key": "a21",
    "no": 21,
    "label": "結果（サブスク）",
    "timing": "訪問後（実績）",
    "method": "選択",
    "options": [
      "獲得",
      "検討",
      "失注",
      "提案なし"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "a22",
    "no": 22,
    "label": "移動時間",
    "timing": "訪問後（実績）",
    "method": "数値（分）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "a23",
    "no": 23,
    "label": "予定滞在時間／分",
    "timing": "訪問前（計画）",
    "method": "数値（分）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "a24",
    "no": 24,
    "label": "実滞在時間／分（結果）",
    "timing": "訪問後（実績）",
    "method": "数値（分）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "a25",
    "no": 25,
    "label": "今回活動内容",
    "timing": "訪問後（実績）",
    "method": "文字（長文）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "a26",
    "no": 26,
    "label": "顧客ラベル",
    "timing": "更新があったとき",
    "method": "選択",
    "options": [
      "プラチナ：既に上位顧客",
      "ダイヤモンド：RM作成・提案フェーズ",
      "ゴールド：課題は有(月一訪問)",
      "シルバー：毎月訪問",
      "ブロンズ：2か月に一度",
      "アイアン：有事対応"
    ],
    "note": "訪問時に更新があったときだけ入力",
    "rule": "→ 顧客管理「顧客ラベル」へ反映"
  },
  {
    "key": "a27",
    "no": 27,
    "label": "STEP進捗状況",
    "timing": "更新があったとき",
    "method": "選択",
    "options": [
      "STEP1：基本活動",
      "STEP2：可視化",
      "STEP3：課題抽出",
      "STEP4：上位提案",
      "STEP5：効果測定"
    ],
    "note": "訪問時に更新があったときだけ入力",
    "rule": "→ 顧客管理「STEP進捗状況」へ反映"
  }
];
export const customerFields: Field[] = [
  {
    "key": "c1",
    "no": 1,
    "label": "顧客名",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "行動管理と紐づける基準。契約先ごとに一意のIDを持たせる（本社・拠点で契約が分かれる場合はそれぞれ登録）",
    "rule": "行動管理と1対多で紐づく"
  },
  {
    "key": "c2",
    "no": 2,
    "label": "ステータス",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "契約中",
      "解約済み"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c3",
    "no": 3,
    "label": "最終訪問日",
    "timing": "自動反映",
    "method": "自動反映（日付＋時刻）",
    "options": [],
    "note": "",
    "rule": "行動管理の「訪問日時」のうち、最新の日時を自動表示（予定通り＝訪問済みの行が対象。リスケ・未訪問は対象外）"
  },
  {
    "key": "c4",
    "no": 4,
    "label": "次回アポ日",
    "timing": "自動反映",
    "method": "自動反映（日付＋時刻）",
    "options": [],
    "note": "",
    "rule": "行動管理で最新の訪問の行に入力された「次回訪問日時」を自動表示"
  },
  {
    "key": "c5",
    "no": 5,
    "label": "営業",
    "timing": "初回のみ登録（基本固定）",
    "method": "社員名",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c6",
    "no": 6,
    "label": "AXCEL",
    "timing": "初回のみ登録（基本固定）",
    "method": "社員名",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c7",
    "no": 7,
    "label": "契約場所",
    "timing": "初回のみ登録（基本固定）",
    "method": "選択",
    "options": [
      "本社",
      "拠点"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c8",
    "no": 8,
    "label": "都道府県",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c9",
    "no": 9,
    "label": "地区",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "市区町村",
    "rule": ""
  },
  {
    "key": "c10",
    "no": 10,
    "label": "住所",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c11",
    "no": 11,
    "label": "業務内容",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "業種",
    "rule": ""
  },
  {
    "key": "c12",
    "no": 12,
    "label": "訪問相手",
    "timing": "初回のみ登録（基本固定）",
    "method": "文字",
    "options": [],
    "note": "顧客側の担当者",
    "rule": ""
  },
  {
    "key": "c13",
    "no": 13,
    "label": "ポテンシャル",
    "timing": "初回のみ登録（基本固定）",
    "method": "選択",
    "options": [
      "A",
      "B",
      "C",
      "D"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c14",
    "no": 14,
    "label": "受注日",
    "timing": "更新があるとき",
    "method": "日付",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c15",
    "no": 15,
    "label": "工事日／解約日",
    "timing": "更新があるとき",
    "method": "日付",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c16",
    "no": 16,
    "label": "後確日",
    "timing": "更新があるとき",
    "method": "日付",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c17",
    "no": 17,
    "label": "初回アポ組連絡",
    "timing": "更新があるとき",
    "method": "日付",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c18",
    "no": 18,
    "label": "初回訪問日",
    "timing": "更新があるとき",
    "method": "日付",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c19",
    "no": 19,
    "label": "初回訪問前",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "訪問済",
      "ｺﾗﾎﾞ待ち",
      "初回訪問日程確定",
      "初回訪問日程未定",
      "申込待ち",
      "入院中",
      "解約",
      "営業相談"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c20",
    "no": 20,
    "label": "プラン",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "Lプラン",
      "Mプラン",
      "Sプラン",
      "なし"
    ],
    "note": "",
    "rule": "選んだプランに応じて、基本プラン売上・基本プラン粗利を自動で入れる"
  },
  {
    "key": "c21",
    "no": 21,
    "label": "基本プラン売上",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "プランから自動：Lプラン 8,800円／Mプラン 7,300円／Sプラン 5,800円／なし 0円"
  },
  {
    "key": "c22",
    "no": 22,
    "label": "基本プラン粗利",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "プランから自動：Lプラン 5,800円／Mプラン 5,800円／Sプラン 5,800円／なし 0円"
  },
  {
    "key": "c23",
    "no": 23,
    "label": "上位メニュー①",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "入力例：DX支援、財務支援、採用支援",
    "rule": ""
  },
  {
    "key": "c24",
    "no": 24,
    "label": "上位粗利①",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "",
    "rule": "→ 上位売上・上位粗利の合計に含める"
  },
  {
    "key": "c25",
    "no": 25,
    "label": "上位メニュー②",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c26",
    "no": 26,
    "label": "上位粗利②",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "",
    "rule": "→ 上位売上・上位粗利の合計に含める"
  },
  {
    "key": "c27",
    "no": 27,
    "label": "上位メニュー③",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c28",
    "no": 28,
    "label": "上位粗利③",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "",
    "rule": "→ 上位売上・上位粗利の合計に含める"
  },
  {
    "key": "c29",
    "no": 29,
    "label": "上位メニュー④",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c30",
    "no": 30,
    "label": "上位粗利④",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "",
    "rule": "→ 上位売上・上位粗利の合計に含める"
  },
  {
    "key": "c31",
    "no": 31,
    "label": "上位メニュー⑤",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c32",
    "no": 32,
    "label": "上位粗利⑤",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "",
    "rule": "→ 上位売上・上位粗利の合計に含める"
  },
  {
    "key": "c33",
    "no": 33,
    "label": "上位売上",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "上位粗利①〜⑤の合計"
  },
  {
    "key": "c34",
    "no": 34,
    "label": "上位粗利",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "上位粗利①〜⑤の合計（上位売上と同額）"
  },
  {
    "key": "c35",
    "no": 35,
    "label": "コラボ",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材。契約がある場合に金額を入力（空欄＝契約なし）",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c36",
    "no": 36,
    "label": "IPv6",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c37",
    "no": 37,
    "label": "アルファバックアップ",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c38",
    "no": 38,
    "label": "ホスティング",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c39",
    "no": 39,
    "label": "LOOOC",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c40",
    "no": 40,
    "label": "CiEMS",
    "timing": "更新があるとき",
    "method": "数値（金額）",
    "options": [],
    "note": "サブスク商材",
    "rule": "→ サブスク売上・サブスク粗利の合計に含める"
  },
  {
    "key": "c41",
    "no": 41,
    "label": "サブスク売上",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "サブスク商材6項目（コラボ〜CiEMS）の金額の合計"
  },
  {
    "key": "c42",
    "no": 42,
    "label": "サブスク粗利",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "サブスク商材6項目（コラボ〜CiEMS）の金額の合計（サブスク売上と同額）"
  },
  {
    "key": "c43",
    "no": 43,
    "label": "ストック売上",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "基本プラン売上＋上位売上＋サブスク売上"
  },
  {
    "key": "c44",
    "no": 44,
    "label": "ストック粗利",
    "timing": "自動計算",
    "method": "自動計算（金額）",
    "options": [],
    "note": "",
    "rule": "基本プラン粗利＋上位粗利＋サブスク粗利"
  },
  {
    "key": "c45",
    "no": 45,
    "label": "顧客ラベル",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "プラチナ：既に上位顧客",
      "ダイヤモンド：RM作成・提案フェーズ",
      "ゴールド：課題は有(月一訪問)",
      "シルバー：毎月訪問",
      "ブロンズ：2か月に一度",
      "アイアン：有事対応"
    ],
    "note": "",
    "rule": "行動管理の「顧客ラベル」に入力された値のうち、最新の訪問日の値を自動表示"
  },
  {
    "key": "c46",
    "no": 46,
    "label": "STEP進捗状況",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "STEP1：基本活動",
      "STEP2：可視化",
      "STEP3：課題抽出",
      "STEP4：上位提案",
      "STEP5：効果測定"
    ],
    "note": "",
    "rule": "行動管理の「STEP進捗状況」に入力された値のうち、最新の訪問日の値を自動表示"
  },
  {
    "key": "c47",
    "no": 47,
    "label": "採用力診断",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "実施",
      "未実施"
    ],
    "note": "可視化診断",
    "rule": "行動管理で「取得予定に採用力診断を含む」かつ「診断実施＝実施」の行があれば「実施」、なければ「未実施」を自動表示"
  },
  {
    "key": "c48",
    "no": 48,
    "label": "DX",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "実施",
      "未実施"
    ],
    "note": "可視化診断",
    "rule": "行動管理で「取得予定にDXを含む」かつ「診断実施＝実施」の行があれば「実施」、なければ「未実施」を自動表示"
  },
  {
    "key": "c49",
    "no": 49,
    "label": "ESG",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "実施",
      "未実施"
    ],
    "note": "可視化診断",
    "rule": "行動管理で「取得予定にESGを含む」かつ「診断実施＝実施」の行があれば「実施」、なければ「未実施」を自動表示"
  },
  {
    "key": "c50",
    "no": 50,
    "label": "決算書",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "実施",
      "未実施"
    ],
    "note": "可視化診断",
    "rule": "行動管理で「取得予定に決算書を含む」かつ「診断実施＝実施」の行があれば「実施」、なければ「未実施」を自動表示"
  },
  {
    "key": "c51",
    "no": 51,
    "label": "セキュリティ",
    "timing": "自動反映",
    "method": "自動反映（選択肢）",
    "options": [
      "実施",
      "未実施"
    ],
    "note": "可視化診断",
    "rule": "行動管理で「取得予定にセキュリティを含む」かつ「診断実施＝実施」の行があれば「実施」、なければ「未実施」を自動表示"
  },
  {
    "key": "c52",
    "no": 52,
    "label": "可視化診断実施数（自動）",
    "timing": "自動計算",
    "method": "自動計算（件数）",
    "options": [],
    "note": "",
    "rule": "可視化診断5項目（採用力診断〜セキュリティ）のうち「実施」の数"
  },
  {
    "key": "c53",
    "no": 53,
    "label": "電話",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c54",
    "no": 54,
    "label": "UTM",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c55",
    "no": 55,
    "label": "SV",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c56",
    "no": 56,
    "label": "PPC",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c57",
    "no": 57,
    "label": "セキュリティスイッチ",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c58",
    "no": 58,
    "label": "AP",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c59",
    "no": 59,
    "label": "NWカメラ",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c60",
    "no": 60,
    "label": "サーバーラック",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c61",
    "no": 61,
    "label": "SSW",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c62",
    "no": 62,
    "label": "PC",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c63",
    "no": 63,
    "label": "ホームページ",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c64",
    "no": 64,
    "label": "α光",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c65",
    "no": 65,
    "label": "警備",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c66",
    "no": 66,
    "label": "α電気",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c67",
    "no": 67,
    "label": "エアコン",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "自社",
      "他社",
      "なし"
    ],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c68",
    "no": 68,
    "label": "その他商材",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "導入商材",
    "rule": ""
  },
  {
    "key": "c69",
    "no": 69,
    "label": "PC使用台数",
    "timing": "更新があるとき",
    "method": "数値（台）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c70",
    "no": 70,
    "label": "電話機台数",
    "timing": "更新があるとき",
    "method": "数値（台）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c71",
    "no": 71,
    "label": "従業員数",
    "timing": "更新があるとき",
    "method": "数値（人）",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c72",
    "no": 72,
    "label": "ホームページ（URL）",
    "timing": "更新があるとき",
    "method": "文字",
    "options": [],
    "note": "",
    "rule": ""
  },
  {
    "key": "c73",
    "no": 73,
    "label": "決裁者とアクセルの関係度",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "0：未着手（1にも当てはまらない）",
      "1：立ち話のみ",
      "2：座って用件の話ができる",
      "3：世間話ができる",
      "4：こちらの話を腰を据えて聞いてくれる関係",
      "5：決算情報や人事情報など社員レベルで情報をくれる"
    ],
    "note": "経営者がいない支店・拠点は対象外",
    "rule": ""
  },
  {
    "key": "c74",
    "no": 74,
    "label": "面談レベル",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "0：未着手（アポが取れない）",
      "1：アポは取れるが、飛ぶことが多い",
      "2：担当・キーマンに100%会える／次回アポが取れないときがある",
      "3：担当・キーマンに100%会える／次回アポは必ず取れる",
      "4：決裁者に100%会える／次回アポが取れないときがある",
      "5：決裁者に100%会える／次回アポは必ず取れる"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c75",
    "no": 75,
    "label": "IT相談レベル",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "0：未着手（1にも当てはまらない）",
      "1：PC・NWへの期待値なし",
      "2：情報提供は聞いてくれるが、PCは触れない",
      "3：障害対応など条件つきならPC・NWを触らせてもらえる",
      "4：PC・NWは自由に触らせてもらえる",
      "5：IT管理者・情報システム室的な立ち位置"
    ],
    "note": "",
    "rule": ""
  },
  {
    "key": "c76",
    "no": 76,
    "label": "経営相談レベル",
    "timing": "更新があるとき",
    "method": "選択",
    "options": [
      "0：未着手（1にも当てはまらない）",
      "1：雑談のみ",
      "2：仕事以外の何かしらの相談はもらえる",
      "3：仕事にまつわる「情報」を聞いてもらえる",
      "4：売上拡大やマーケティングなど仕事の相談をもらえる",
      "5：ビジョン、経営方針、事業計画、事業展開の相談をもらえる"
    ],
    "note": "",
    "rule": ""
  }
];
export const financeNumbers = [20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44];
export const editableFinance = [20,23,24,25,26,27,28,29,30,31,32,35,36,37,38,39,40];
export const computedCustomer = [3,4,21,22,33,34,41,42,43,44,45,46,47,48,49,50,51,52];
export const diagnosisNames = ['採用力診断','DX','ESG','決算書','セキュリティ'];
export const labelOptions = actionFields.find(f=>f.key==='a26')!.options;
export const stepOptions = actionFields.find(f=>f.key==='a27')!.options;
