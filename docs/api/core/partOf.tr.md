`partOf(A, B)`, "bir `A`'nın **doğrudan parçası** olan `B`"yi tarif eder ve `extend` ya da `intercept`'e vereceğin bir hedef
döndürür. Bir eklentinin, uygulamadaki diğer tüm `Spinner`'lara dokunmadan yalnızca bir bileşenin kendi iç parçasını
(`Button`'ın `loading` için çizdiği `Spinner`) değiştirmesini sağlar. Kaldırıcı değil, hedef tarifi döndürür: sonra
çağırdığın fonksiyon (`extend(...)` / `intercept(...)`) kaldırıcıyı döndürür.

## Ne zaman kullanılır

- Bir bileşenin içindeki parçayı dışarıdan yeniden biçimlendirmek ya da ayarlamak: `Button`'ın `Spinner`'ı, `Dialog`'un
  kapatma düğmesi, `Card`'ın `Avatar`'ı; sarmalayıcı bileşen yazmadan.
- Yalnızca bileşenin **kendi** parçası. Birinin Button'ın etiketine koyduğu `Spinner` onun parçası değildir.
- `A`'nın içinde herhangi bir derinlikteki her `B` için: `inside(A, B)`.
- Yalnızca tek örnek için: o örnekteki `m:parts` ya da prop'lar.

## Nasıl çalışır

March her bileşen örneğinin **yolunu** tutar: onu yaratan bileşenler zinciri (DOM değil; yani portala taşınan parça da
sayılır). `partOf(A, B)`, **en yakın yaratıcı bileşeni `A` olan** bir `B` örneğiyle eşleşir. Tesisat bileşenleri
(`Fragment`, `If`, `Else`, `Try`, `For`, `Switch`, `Match`, `Await`, `Dynamic`, `Portal`) zincire girmez; bu yüzden
`partOf(Button, Spinner)`, Button'ın bir `<If>` içinde çizdiği Spinner'la da eşleşir.

- En az **iki adım** gerekir; tek adım `TypeError` fırlatır ("inside() / partOf() take at least two steps").
- Zincir ve liste çalışır: `partOf(Toolbar, Button, Icon)`, doğrudan Toolbar'ın içindeki Button'ın doğrudan içindeki
  Icon'dur; bir adım liste `[Card, Dialog]` (biri) ya da `"*"` (herhangi bir bileşen) olabilir.
- Hedef, prop ya da kurulum ekleyen eklentilere (`extend`) ve kesicilere (`intercept`) uygulanır. `"*"` kısıtı geçerlidir:
  yalnızca prop / kurulum eklenir, geri çağrı ya da çizim değiştirilmez.
- `partOf` çağırmanın kendi başına etkisi yoktur; hedef kullanılana kadar hiçbir şey kaydedilmez.

## Parametreler

- `...steps` (`(Component | Component[] | "*")[]`): dıştan içe zincir. Son adım değiştirilen bileşendir. İki ya da daha fazla
  gerekir.

## Dönüş değeri

`PathTarget`: `{ steps, direct: true }`; `extend` / `intercept`'in ilk argümanı olarak ver.

## Örnek

```tsx
import { intercept, partOf } from "march";
import { Button, Spinner } from "march/ui";

// every Button's own spinner is small; a Spinner anywhere else is untouched
const remove = intercept(partOf(Button, Spinner), {
  name: "button-spinner",
  props: () => ({ size: "sm" }),
});

// later, to undo it
remove();
```

## Sık yapılan hatalar

- İki seviye aşağıdaki parçaya ulaşmak için kullanmak: araya bir `Button` girince `partOf(Dialog, Spinner)` eşleşmez;
  `inside(Dialog, Spinner)` ya da üç adımlı zincir kullan.
- Tek argüman vermek: hem sahibi hem parçayı ister.
- DOM ağacının önemli olmasını beklemek: yalnızca hangi bileşenin hangisini yarattığı önemlidir.
- `h()` / JSX ile çizilmeyen bileşene güvenmek: bileşen fonksiyonunu doğrudan çağırmak yolu atlar.
