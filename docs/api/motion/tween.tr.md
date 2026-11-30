`tween(source, options)` bir sayının başka bir değeri sabit bir sürede izlemesini sağlar. Hedefi döndüren bir işlev
verirsin; hedef değiştiğinde tween'in kendi değeri sıçramak yerine bulunduğu yerden yeni hedefe `duration` milisaniyede,
bir yavaşlama eğrisiyle kayar. Sonuç, JSX'te bağladığın sinyal benzeri bir değerdir: arayüz kaymanın her karesinde
güncellenir ve bileşeninde animasyon kodu olmaz.

## Ne zaman kullanılır

- Sıçramalarla değişen ama bilinen bir sürede sürekli görünmesi gereken sayı: sayaç, grafik değeri, ilerleme çubuğu
  genişliği, panel yüksekliği, yakınlaştırma düzeyi. `tween`.
- Aynısı, fizikli ve hız taşıyan bir yay olarak (sürükleme, imleci izleyen öğe): `spring`.
- Seçeneklerin, vektörlerin ve daha fazla motor ayarının tam denetimi: `track` (`tween`, bu varsayılanlarla `track`'tir).
- Bir olayla başlayan tek seferlik öğe efekti: `animate()`.
- Renkler ya da CSS metinleri: `tween` sayılar (ve `[x, y]` gibi sayı dizileri) içindir; geri kalanı için `animate()`.

## Nasıl çalışır

`tween(() => $target, { duration, delay, easing })` başlangıç değerini belirlemek için kaynağı bir kez okur, sonra onu
reaktif olarak izler. Kaynak her değiştiğinde tween'in şimdiki değerinden yeni hedefe bir animasyon oynatır; kayma sürerken
hedef yine değişirse kayma o anki konumdan yeniden başlar. Dönen değer bir sinyal gibi okunur (March kodunda `$value`);
bu yüzden onu okuyan her bağlama ya da hesap yalnızca hareket sürerken her karede güncellenir.

Ayrıca `peek()` (abone olmadan okuma), `moving()` (kayma sürerken `true` olan reaktif değer) ve `snap(value)` (ilk değer
ya da sıfırlama için animasyonsuz hemen o değere atlama) vardır. Azaltılmış harekette doğrudan hedefe atlar; motorun saatinde
çalıştığı için "hepsini duraklat" ve genel hız ayarı geçerlidir. Onu oluşturan sahibe aittir; bileşen ya da dal
kaldırılınca durur, bu yüzden bileşen gövdesinde oluştur.

## Seçenekler

- `duration` - milisaniye. Varsayılan 300.
- `delay` - her kayma başlamadan önce beklenecek milisaniye. Varsayılan 0.
- `easing` - yavaşlama kaydındaki bir ad (`"out"`, `"in-out"`, `"spring"`, ...), bir CSS yavaşlama metni, bir
  `(t) => number` işlevi ya da bir `Ease`. Varsayılan `"easeOutCubic"`.

## Dönüş değeri

İşlev benzeri bir değer (`Animated<number>` ya da `Animated<number[]>`): şimdiki değer için onu oku; yukarıda anlatılan
`peek()`, `moving()` ve `snap(value)` de vardır.

## Örnek

```tsx
import { tween } from "march/motion";

function Score(props: { value: number }) {
  // The displayed number counts toward the real score over half a second.
  const $shown = tween(() => props.value, { duration: 500, easing: "out" });
  return <div class="score">
    <strong>{Math.round($shown)}</strong>
    <progress max={100} value={$shown} />
    {/* Show a hint only while the number is still moving. */}
    <small class:busy={$shown.moving()}>updating</small>
  </div>;
}
```

## Sık yapılan hatalar

- Şablonda `peek()` kullanmak: bir kez okunur ve ekran hiç değişmez. Değerin kendisini oku.
- Hedefi düz değer olarak vermek (`tween(5)`): izleyebilmesi için işlev gerekir (`() => $target`).
- Sonradan çalışan bir geri çağrıda (zamanlayıcı, olay işleyici) oluşturmak: sahibi olmadığı için hiç temizlenmez. Bileşen
  çalışırken oluştur.
- Kayma sırasında değerin `Math.round()` sonucunun kesin olmasını beklemek: değer ondalıklıdır; göstereceğin yerde yuvarla.
