`inside`, `extend` ve `intercept` için **kısmi bir hedef** kurar: "bir `A`'nın herhangi bir yerinde çizilen her `B`".
Eklentinin bileşene her yerde değil, yalnız durduğu yerde uygulanmasını sağlar.

## Ne zaman kullanılır

- Büyük bir bileşenin bir parçasını, aynı parçanın başka yerlerini etkilemeden biçimlendirmek ya da değiştirmek:
  `Button`'ın içindeki `Spinner`, `Toolbar`'ın içindeki `Badge`.
- Yalnız bileşenin **kendi** doğrudan parçası eşleşsin istiyorsan bunun yerine `partOf` kullan.
  `inside(Button, Spinner)` Button'ın iç içe içeriğindeki spinner'ı da eşler.

## Nasıl çalışır

`inside(...steps)` bir yol nesnesi (`{ steps, direct: false }`) döndürür; hiçbir şey kaydedilmez. En az iki adım
gerekir (`inside(Button)` `TypeError` fırlatır). **Son adım eklentinin uygulanacağı bileşendir**; önceki adımlar, onun
içinde bulunması gereken atalardır; sırayla ve aralarında istenen derinlikte.

Her adım bir bileşen, bileşen listesi (hangisi olursa) ya da `"*"` (herhangi bir bileşen) olabilir. Adımlar zincirlenir:
`inside(Toolbar, Button, Icon)`, bir `Toolbar` içindeki `Button` içindeki `Icon` demektir.

Yol, DOM ağacının değil, örneği **oluşturan bileşenlerin** zinciridir. Bir portala çizilen parça (belgenin başka
yerinde görünen bir diyalog) yine onu oluşturan bileşenin içinde sayılır. Akış bileşenleri (`If`, `For`, `Switch`, `Try`,
`Dynamic`, `Portal`, `Fragment`) atlanır: bunlar tesisattır, parça değil.

Yol hedefi kullanmak, March'ın her örnek için bileşen soyağacını tutmasını gerektirir; bu bileşen başına küçük bir maliyet
getirir ve yalnız yol hedefi kaydedildiğinde açılır.

## Parametreler

- `...steps` — iki ya da daha fazla `PathStep`: bir bileşen, salt okunur bileşen listesi ya da `"*"`.

## Dönüş değeri

`extend` ya da `intercept`'e hedef olarak verilecek bir `PathTarget`.

## Örnek

```tsx
import { intercept, inside } from "march";
import { Button, Spinner } from "march/ui";

// only spinners drawn inside a Button become small; other spinners are untouched
intercept(inside(Button, Spinner), {
  name: "button-spinner-small",
  props: () => ({ size: "sm" }),
});

<Button loading>Saving</Button>; // small spinner
<Spinner />; // normal spinner
```

## Sık yapılan hatalar

- Tek adım vermek: iki ya da daha fazla gerekir.
- DOM iç içeliğinin belirleyici olduğunu sanmak: portala çizilen bileşen yine onu oluşturan bileşeni izler.
- Doğrudan parçayı kastederken `inside` kullanmak: `partOf` kullan.
