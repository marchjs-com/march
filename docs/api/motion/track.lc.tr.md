`track(source, options)` başka bir değeri yumuşakça izleyen bir sinyal oluşturur. Ona hedefi veren bir işlev
(bir sayı ya da `[x, y]` gibi sayı dizisi) verirsin; hedef değiştiğinde sinyal ona sıçramaz, ya sabit bir sürede ya da
fiziksel bir yay gibi süzülerek gider. Sonucu JSX'te bağlarsın; ekran hedefi hareketle izler, bileşeninde animasyon kodu
olmaz.

## Ne zaman kullanılır

- Sıçramalarla değişen ama sürekli görünmesi gereken değer (sayaç, kaydırma ofseti, işaretçi konumu, seçili sıra): `track`.
- Aynısı, süre ve yavaşlama eğrisiyle ve en yalın yazımla: `tween(() => $x, { duration })`. Süreye dayalı hazır ayarlı
  `track`'tir.
- Aynısı, hız taşıyan bir yay olarak (sürükleme, imleci izleyen öğe): `spring(() => $x)` ya da `spring: true` ile `track`.
- Bir olayla başlayıp bir kez oynayan animasyon (kayarak giren bildirim): `animate()`.
- Kaynak sinyal olmadan bir başlangıçtan bitişe canlandırma: `animateValue(from, to, options)`.

Not: `track` (küçük harf) bir işlevdir; `Track` (büyük harf) derlenmiş keyframe'ler için ilgisiz bir iç sınıftır.

## Nasıl çalışır

`track(() => $target, options)` başlangıç değerini belirlemek için kaynağı başta bir kez okur, sonra onu izler: kaynak her
değiştiğinde çıktıyı yeni hedefe doğru hareket ettirir. Bir sinyal gibi okuduğun bir işlev döndürür (March kodunda `$x`, düz JavaScript'te `x()`; böylece onu okuyan
bağlamalar ve etkiler hareket boyunca her karede güncellenir) ve üç yardımcı ekler:

- `$x.peek()` - abone olmadan şimdiki değer.
- `$x.moving()` - reaktif mantıksal değer: hareket ederken `true`.
- `$x.snap(value)` - animasyonsuz hemen o değere atla (ilk yüklemede ya da sıfırlamada).

İki izleme biçimi vardır:

- Süreli (varsayılan): şimdiki değerden yeni hedefe bir tween. Animasyon seçeneklerini alır: `duration` (motorun
  varsayılanı), `easing`, `delay` vb. Hareketin ortasında hedef değişirse tween değerin o anki yerinden yeniden başlar.
- Yay (`spring: true` ya da `spring: { stiffness, damping, mass, precision }`): fiziksel simülasyon; varsayılanlar
  stiffness 170, damping 26, mass 1, precision 0,01. Hedef değişince hız korunur, hızlı değişimler doğal hissettirir.
  Hız ve hedefe uzaklık ikisi de `precision` değerinin altına inince durur (`moving()` false olur).

Dizilerde her eleman birlikte izlenir; sinyal her karede yerinde yeniden yazılan tek bir dizi tutar (saklayacaksan kopyala).
Azaltılmış harekette çıktı doğrudan hedefe atlar. Ortak motor saatini kullanır, bu yüzden "hepsini duraklat" ve hız
ayarı geçerlidir. İzleyici o anki sahibe aittir: onu oluşturan bileşen ya da dal kaldırılınca durur. Onu bileşen
gövdesinde oluştur; sonradan çalışan bir geri çağrıda değil.

## Parametreler

- `source` - hedefi döndüren `() => number | number[]` işlevi. İçinde sinyal okumak izleyicinin onlara tepki vermesini sağlar.
- `options` - motorun animasyon seçenekleri (`duration`, `easing`, `delay`, ...), `onUpdate` hariç, ve `spring`
  (`boolean` ya da `{ stiffness, damping, mass, precision }`).

## Dönüş değeri

Kaynak değerle aynı türde sinyal benzeri bir işlev; `peek()`, `moving()` ve `snap()` ile birlikte.

## Örnek

```tsx
import { track } from "march/motion";

function FollowDot() {
  let $x = 0;
  let $y = 0;
  // The dot springs toward the pointer; velocity carries across fast pointer changes.
  const $pos = track(() => [$x, $y], { spring: { stiffness: 220, damping: 22 } });
  return <div class="pad" on:pointermove={(e: PointerEvent) => { $x = e.offsetX; $y = e.offsetY; }}
              style="position: relative; height: 240px">
    <span class="dot" style={{ position: "absolute", transform: `translate(${$pos[0]}px, ${$pos[1]}px)` }} />
    <p>{$pos.moving() ? "moving" : "still"}</p>
  </div>;
}
```

## Sık yapılan hatalar

- JSX içinde `$pos.peek()` çağırmak: bir kez okunur ve hiç güncellenmez. `$pos` oku.
- Verdiği diziyi değiştirmek ya da saklamak: hep aynı dizidir ve her karede yeniden yazılır. Anlık görüntü gerekiyorsa kopyala (`[...$pos]`).
- Sayı olmayan (metin, renk) değer döndüren kaynak vermek: yalnızca sayı ya da sayı dizisi desteklenir. Renk ve CSS
  metinleri için `animate()` kullan.
- Sahibi olmayan bir yerde (zamanlayıcı içinde) oluşturmak: asla temizlenmez.
