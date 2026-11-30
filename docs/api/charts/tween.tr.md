`tween(target, keys, how, first, opts)`, grafik işaretlerinin (çubuk, dilim, nokta) şu an çizildikleri yerden verinin
söylediği yere hareket etmesi için kullandığı animasyon yardımcısıdır. O kare çizilecek şekli tutan bir erişimci döndürür.
Kendi grafik parçalarını yazanlar için dışa açılmış iç bir yapı taşıdır; uygulama kodunda grafiğin `animate` prop'unu
verirsin, bunu çağırmazsın.

## Ne zaman kullanılır

- Yerleşik olanlar gibi canlanması gereken özel bir işaret ya da grafik bileşeni yazıyorsan (aynı `animate` prop'u, aynı
  azaltılmış hareket ve aynı genel hız / duraklatma davranışı).
- Uygulamada yalnızca tek bir sayıyı canlandıracaksan: bunun yerine hareket motorunun `animateValue`'sunu ya da bir
  `spring` kullan.

## Nasıl çalışır

`tween` bir bileşenin içinde çalışmalıdır (bir etki üretir ve temizlik kaydeder). Ekrandaki şekli tutan bir sinyal ve
`target()`'ı izleyen bir etki tutar:

1. `target()` değişince her `keys` alanını gösterilenle karşılaştırır. Hiçbiri farklı değilse, `animate` ayarı "kapalı"
   çıkıyorsa (`animate={false}`) ya da kullanıcı azaltılmış hareketi tercih ediyorsa yeni şekil hemen gösterilir.
2. Aksi halde ortak hareket saatinde, geçerli değerlerden yenilerine tek bir oynatma yapar; listelenen alanları (sayılar ya
   da aynı uzunlukta sayı dizileri) aradeğerler, diğer alanları olduğu gibi kopyalar. Yeni bir değişiklik süren oynatmayı
   iptal eder ve o an gösterilen şekilden başlar; hızlı veri değişimlerinde zıplama olmaz.
3. İlk çalışma `enter` evresidir: `first` verirsen işaret `first(initial)` şeklinden başlar (örneğin yüksekliği 0 olan
   çubuk) ve hedefe geçer; vermezsen işaret yerinde belirir. Sonraki çalışmalar `update`'tir; `opts.leaving()` doğruyken
   evre `exit`'tir.

Zamanlama (ivme, süre, gecikme, kademe) `how()`'dan gelir: işaretin sırası ve anahtarıyla çözülen bir `AnimateProp`.

## Parametreler

- `target` — işaretin sahip olması gereken şeklin erişimcisi (sayılar ve başka alanlar içeren nesne).
- `keys` — aradeğerlenecek alan adları.
- `how` — grafiğin `animate` prop'unu döndüren erişimci.
- `first` — isteğe bağlı: hedefi giriş animasyonunun başlangıç şekline çevirir.
- `opts` — `index` (kademe için erişimci), `key` (bir `animate` işlevine geçer), `leaving` (işaret çıkarken true olan
  erişimci), `onSettle` (hedefe ulaşılınca çağrılır; çıkıştan sonra işareti burada kaldır).

## Dönüş değeri

Şimdi çizilecek şeklin erişimcisi.

## Örnek

```ts
import { tween } from "march/charts";

// inside a component that draws one bar
function bar(props: { value: () => number; animate: () => boolean; index: () => number }) {
  const shape = tween(
    () => ({ h: props.value() * 2, w: 24 }),   // where the bar should be
    ["h"],                                      // only the height is interpolated
    props.animate,
    (to) => ({ ...to, h: 0 }),                  // new bars grow up from height 0
    { index: props.index },                     // used for the stagger option
  );
  return () => `height: ${shape().h}px; width: ${shape().w}px`;
}
```

## Sık yapılan hatalar

- Bileşen ya da etki dışında çağırmak: animasyonu iptal eden temizliğin sahibi olmaz.
- Değeri sayı (ya da aynı uzunlukta sayı dizisi) olmayan bir alanı listelemek: sayısal olmayan değerler aradeğerlenmez,
  hedef değer hemen kullanılır.
- `how()`'ı bir kez okumak: değişen `animate` prop'u etki etsin diye erişimci ver.
