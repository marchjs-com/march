`defineExtension` bir **eklenti** (extension) üretir: bileşenlere "ne olmalı" sorusunun adlandırılmış, yeniden
kullanılabilir tarifi; yeni bir prop, sarılmış bir geri çağrı, değiştirilmiş bir çıktı ya da her örnek için bir kez
çalışan bir kod olabilir. Yalnız *tarif eder*; sonucu `extend()`, `intercept()` ya da `<Extensions use>` ile
kaydedene kadar hiçbir şey değişmez.

Neden sarmalayıcı bileşen değil? `TrackedButton` ya da `SmallButton` yazmak her kullanım yerini yeni ada geçirmeyi
gerektirir; aynı bileşenin etrafındaki iki sarmalayıcı da birleşmez. Eklenti, gerçek `Button`'ı tek bir yerden tüm
uygulama (ya da bir bölümü) için değiştirir.

## Ne zaman kullanılır

- Birçok bileşende aynı davranışla bulunması gereken bir prop (`track="signup"`, `testId`): `props` nesnesi ve `setup`
  içeren bir eklenti tanımla, sonra `extend("*", it)` yap.
- Tek bir bileşen için kural ("her Button varsayılan `size="sm"` olsun", "onClick'ten önce onay iste"): props
  fonksiyonu, `on` ya da `render` içeren bir eklenti, `intercept(Button, it)` ile kaydedilir.
- Tek dosyalık bir iş için `defineExtension`'ı atlayıp düz nesneyi doğrudan `extend` ya da `intercept`'e verebilirsin;
  onlar `defineExtension`'ı senin yerine çağırır. Paylaşabileceğin bir ad, eklediği prop'ların türü ya da aynı
  eklentiyi birkaç yere vermek istediğinde açıkça kullan.

## Nasıl çalışır

Tanım düz bir nesnedir; `defineExtension` `name`'in boş olmayan bir metin olduğunu denetler, nesneyi kopyalar ve
eklenti olarak işaretler. `name` dışındaki tüm alanlar isteğe bağlıdır:

- `name` — benzersiz; geliştirme araçlarında ve uyarılarda görünür, `m:extend={["name"]}` ile örnek başına eklenti
  seçmek için kullanılır.
- `target` — eklenti `<Extensions use>`'a verildiğinde varsayılan hedef (varsayılan `"*"`, her bileşen).
- `props` — ya prop **ekleyen** bir spec nesnesi (`{ track: { type: "string", doc: "…" } }`; bileşen bunları hiç
  görmez, eklentide kalırlar), ya da bileşenin aldığı prop'ları **değiştiren** `(p, ctx) => changes` fonksiyonu.
  Fonksiyon reaktiftir: okuduğu prop'lar değişince yeniden çalışır ve döndürdüğü değer örneğin kendi değerinin önüne geçer.
- `on` — geri çağrıları sarar: `{ onClick: (next, event, props) => … }`. `next(...)` özgün işleyiciyi çağırır;
  çağırmazsan işleyici durdurulur.
- `render` — çıktıyı sarar ya da değiştirir: `(next, props, ctx) => …`; `next()` bileşeni çizer.
- `setup` — her örnek çizildikten sonra, örneğin sahibi altında bir kez çalışır; `roots()` (kök öğeler), `onCleanup` ve
  `props` verilir.
- `order` — küçük sayı daha dışta çalışır (varsayılan `0`).

Hata fırlatan eklenti `console.error` ile bildirilir ve atlanır; bileşen yine çizilir. Tür parametresi eklediğin
prop'ların türlerini korur; böylece `ExtensionPropsOf<typeof ext>` onları JSX'e ekleyebilir.

## Örnek

```tsx
import { defineExtension, extend } from "march";
import { Button, Link } from "march/ui";

// adds `track="signup"` to Button and Link; the components themselves are untouched
const track = defineExtension({
  name: "track",
  props: { track: { type: "string", doc: "Analytics event name sent on click." } },
  setup({ props, roots, onCleanup }) {
    const el = roots()[0];
    const send = () => analytics.send(String(props.track));
    el?.addEventListener("click", send);
    onCleanup(() => el?.removeEventListener("click", send));
  },
});

extend([Button, Link], track);

// anywhere in the app
<Button track="signup">Create account</Button>;
```

## Sık yapılan hatalar

- Tanımlayıp hiç kaydetmemek: yalnız `defineExtension` hiçbir etki yapmaz.
- İki eklentinin aynı bileşene aynı prop adını eklemesi: geliştirme uyarısı verir; birini yeniden adlandır.
- Bir prop'u props fonksiyonundan yalnız sonraki çalışmalarda döndürmek: bileşen prop adlarını oluşturulurken öğrenir;
  prop'u örnekte ver ya da ilk çalışmada döndür.
