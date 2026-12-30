// Values printed in thousands of đồng. Keep variants as distinct kitchen tickets.
const item = (id, name, k, style, prep = 7) => ({
  id,
  name,
  price: k * 1000,
  style,
  prep,
})
const pots = [220, 280, 330, 390, 440, 500].map((k, i) =>
  item(
    'lau' + k,
    'Lẩu bò ' + ['2–3', '4–5', '6–8'][i >> 1] + ' người · ' + k + 'k',
    k,
    'pot',
    9 + i,
  ),
)
const plates = [
  ['chan', 'Chân gà sả tắc', 99],
  ['luoi', 'Gỏi lưỡi bò', 70],
  ['goibo', 'Gỏi bò + khoai môn', 139],
  ['rung', 'Bò tơ + rau rừng', 159],
  ['me', 'Bò tơ cháy mè', 149],
  ['nang', 'Bò một nắng đặc biệt', 99],
].map(([id, n, k]) => item(id, n, k, id))
const extras = [
  ['chien', 'Bò viên chiên', 60],
  ...['Bò viên', 'Thịt', 'Gân'].flatMap((n, i) =>
    [60, 115].map((k) => [
      ['vien', 'thit', 'gan'][i] + k,
      n + ' thêm · ' + k + 'k',
      k,
    ]),
  ),
  ['ky', 'Đậu hũ ky', 16],
  ['non', 'Đậu hũ non', 11],
  ['pho', 'Bánh phở', 14],
  ['vat', 'Mì vắt', 12],
  ['goi', 'Mì gói', 6],
  ['khan', 'Khăn lạnh', 4],
].map(([id, n, k]) => item(id, n, k, id.replace(/\d/g, ''), 5))
const drinks = [
  ['tra', 'Trà tắc mật ong đường phèn', 22],
  ['pepsi', 'Pepsi', 17],
  ['coca', 'Coca', 17],
  ['7up', '7Up', 17],
  ['sting', 'Sting', 17],
  ['xi', 'Xá xị', 17],
  ['suoi', 'Suối', 14],
  ['bac', 'Ken bạc', 26],
  ['xanh', 'Ken xanh', 29],
  ['lun', 'Ken lùn', 24],
  ['tiger', 'Tiger nâu / bạc', 25],
  ['hoi', 'Bia hơi', 63],
].map(([id, n, k]) => item(id, n, k, 'cup', 3))
export const MENU = {
  foods: [...pots, ...plates, ...extras],
  drinks,
  groups: {
    'Lẩu bò': pots,
    'Món đặc biệt': plates,
    'Gọi thêm': extras,
    'Nước uống': drinks,
  },
}
export const MENU_BY_ID = Object.fromEntries(
  [...MENU.foods, ...drinks].map((x) => [x.id, x]),
)
// Preserve in-progress orders from older saves.
Object.assign(MENU_BY_ID, {
  laubo: pots[0],
  lauduoi: pots[2],
  balau: plates[4],
  nuocngot: drinks[1],
})
export function menuView() {
  return (
    '<div class="paper"><strong>TIỆM LẨU BÒ　·　NHÀ GỖ</strong>' +
    Object.entries(MENU.groups)
      .map(
        ([group, items]) =>
          '<h3>' +
          group +
          '</h3>' +
          items
            .map(
              (x) =>
                '<div><span>' +
                x.name +
                '</span><b>' +
                x.price / 1000 +
                'k</b></div>',
            )
            .join(''),
      )
      .join('') +
    '</div>'
  )
}
