// These observations describe the scans, so key them to a particular source
// record. A different print of the same player must not inherit the caption.
const labels = new Map<string, [string, string]>([
  [
    "photo-202609027C240427",
    [
      "文班亚马侧身护球，身后是密密的蓝色碎光。顺着手臂往下看，红色边框在球鞋旁拐了个弯，把视线引向底部的马刺队标。",
      "Blue flecks surround Wembanyama as he shields the ball. Follow the red border down past his shoes to the small Spurs logo at the bottom.",
    ],
  ],
  [
    "photo-2026080256C218940",
    [
      "东契奇摊开双手，身后只剩一片黑。橙色波纹绕过他的手肘，在左下角让出一小块地方，留给湖人队标。",
      "Dončić spreads his arms across a field of black. The orange waves sweep past his elbows and leave a small opening for the Lakers logo at the lower left.",
    ],
  ],
  [
    "photo-2026071630C197612",
    [
      "顺着爱德华兹指尖的方向看。银色光点在他的手臂后排成一行行，像球馆里一层层亮起来的看台。",
      "Follow Edwards’ outstretched finger. The rows of silver dots behind his arm look like tiers of arena seats lighting up.",
    ],
  ],
  [
    "photo-2026080249C219227",
    [
      "库里把篮网挂在脖子上，手里捧着奖杯。沿着紫色边框找一圈，左右两侧各藏了一组竖排的 MVP。",
      "A net around his neck, a trophy in his hands. Look along the purple frame and you’ll find MVP printed vertically on both sides of Curry.",
    ],
  ],
  [
    "photo-2026081816C227516",
    [
      "把目光移到姓名下方，那里印着洛杉矶快船。看一张早年的球星卡，队名有时比年份更快把人带回那个赛季。",
      "Read the small line under Gilgeous-Alexander’s name. It says Los Angeles Clippers. Sometimes the team name takes you back to a season faster than the date does.",
    ],
  ],
  [
    "photo-2026082848C233822",
    [
      "看詹姆斯左侧的蓝绿色折线。它们挨着篮球一层层展开，到右边又折回来，和他向前运球的方向正好相反。",
      "Look to the left of James. Blue and green lines spread out beside the ball, then fold back on the right against the direction of his dribble.",
    ],
  ],
  [
    "photo-2026072238C211798",
    [
      "翻到背面。顶端的 129 是这张卡在系列里的卡号，右侧的 060/299 才标出它在限量版里的顺序。",
      "Turn the card over. The 129 at the top identifies the card in the set. The 060/299 on the right identifies this particular copy in the print run.",
    ],
  ],
]);

export function exhibitionNote(id: string, en: boolean) {
  return labels.get(id)?.[en ? 1 : 0];
}
