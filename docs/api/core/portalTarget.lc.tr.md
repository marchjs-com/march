`portalTarget(name)`, o adlı `<PortalTarget name>`'ın çizdiği öğeyi döndürür; yoksa `null` döner. Bir sinyal okuduğu için
**tepkiseldir**: bağlama, `computed` ya da `effect` içinde hedef belirdiğinde, değiştiğinde ya da gittiğinde yeniden çalışır.
`PortalTarget` bileşeninin fonksiyon ikizidir (bileşen yeri çizer, bu fonksiyon onu arar).

## Ne zaman kullanılır

- Adlandırılmış yerin gerçek DOM öğesine ihtiyacın varsa: ölçmek, üçüncü taraf bir araç bağlamak ya da kabuğun onu çizip
  çizmediğine bakmak için.
- Bir hedefin olup olmamasına göre kodda bir şey çizip çizmemeye karar verirken.
- Hedefe içerik koymak için `<Portal to="name">` kullan; öğenin kendisine neredeyse hiç ihtiyaç duymazsın.

## Nasıl çalışır

Hedefler, ad başına bir sinyal olan ve ilk kullanımda oluşturulan bir tabloda tutulur. `portalTarget(name)`, `name` için
sinyali okur ve değerini döndürür: o adla en son yerleşen öğe ya da `null`. Henüz kimsenin kullanmadığı bir adla çağırmak
boş bir kayıt oluşturur; sonradan gelen `PortalTarget` onu doldurur ve okuyucular yeniden çalışır. İki hedef aynı adı
paylaşıyorsa sonuncusu kazanır; o atılınca, belgeye bağlıysa öncekine dönülür.

## Parametreler

- `name` (`string`): `<PortalTarget name="…">`'taki hedef adı.

## Dönüş değeri

`Element | null`.

## Örnek

```tsx
import { portalTarget, effect } from "march";

// runs again whenever a target called "inspector" appears or disappears
effect(() => {
  const el = portalTarget("inspector");
  if (el) console.log("inspector is mounted, width", el.getBoundingClientRect().width);
  else console.log("no inspector yet");
});
```

## Sık yapılan hatalar

- Bileşenin en üstünde bir kez çağırıp sonucu saklamak: kabuk henüz çizilmemiş olabilir ve sonsuza dek `null` alırsın.
  `effect` ya da bağlama içinde oku.
- Öğeye elle yazmak: çocuklarını Portal'lar yönetir; `<Portal to>` kullan.
- Bileşenle karıştırmak: `portalTarget` (küçük harf) arar; `PortalTarget` çizer.
