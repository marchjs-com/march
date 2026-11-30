`transitionFrames(type, side, dir, rtl, distance)` bir sayfa geçişinin yarısının keyframe'lerini döndürür: ayrılan ("out")
ya da gelen ("in") sayfanın baştan sona nasıl görüneceğini. `pageTransitions()` yönlendirici sayfa değiştirdiğinde bu
tabloyu okur; aynı kareleri görmek ya da yeniden kullanmak için dışa açılmıştır: bir geçişi önizlemek, başka bir şeyi
aynı hareketle canlandırmak ya da kendi varyantını denemek için.

## Ne zaman kullanılır

- Bir rotanın hangi geçişi kullanacağını seçmek: rotada `meta.transition` ayarla ve `pageTransitions()` çağır;
  `transitionFrames`'i kendin çağırmazsın.
- Özel bir geçiş türü yazmak: `definePageTransition(name, frames)` bu işlevin danıştığı işlevle aynı biçimde bir işlev
  kaydeder; `transitionFrames` o ad için senin karelerini döndürür.
- Bir öğeyi sayfa değişimiyle aynı hareketle canlandırmak (sayfa gibi kayarak giren panel): sonucu
  `animate(el, transitionFrames("slide", "in", "forward"))` biçiminde ver.

## Nasıl çalışır

`type` için yerleşik türleri bilir; `definePageTransition` ile kaydedilmiş bir ad (örneğin `usePageTransitions` varyantları)
yerleşiklerden önce gelir, `"none"` hiç kare döndürmez. Sonuç, bilinen web animasyonu biçiminde keyframe dizisidir
(`[from, to]`); başlangıç ve bitiş durumları tarafa göre doğru sıralanır:

- `"fade"`: yalnızca opaklık. In: 0'dan 1'e. Out: 1'den 0'a.
- `"slide"`: opaklık ve `distance` piksellik (varsayılan 32) yatay kayma. İleri giderken yeni sayfa satır sonu yönünden
  (soldan sağa metinde sağdan, RTL'de soldan) gelir, eski sayfa satır başına doğru çıkar. `dir: "back"` tüm hareketleri
  tersine çevirir, `rtl: true` aynalar.
- `"scale"`: opaklık ve küçük bir yakınlaştırma. İleri giderken yeni sayfa biraz büyük bir boyuttan (1,04) yerine oturur,
  eski sayfa küçülerek (0,96) çıkar; geri giderken tersi olur.
- Bilinmeyen herhangi bir ad kayma hareketine düşer; yazımı kontrol et.

`side` `"in"` ya da `"out"`, `dir` `"forward"` ya da `"back"`, `rtl` metin yönünün sağdan sola olup olmadığıdır. Kareler
yalnızca hareketi anlatır; süre ve yavaşlama eğrisi `pageTransitions()` seçeneklerinden ya da rotanın `meta.transition`
değerinden gelir.

## Parametreler

- `type` - `"fade"`, `"slide"`, `"scale"`, `"none"` ya da kayıtlı bir geçişin adı.
- `side` - `"in"` (gelen sayfa) ya da `"out"` (ayrılan sayfa).
- `dir` - `"forward"` ya da `"back"` (geri gitmek animasyonu tersine çevirir).
- `rtl` - metin yönü sağdan sola ise `true`. Varsayılan `false`.
- `distance` - `"slide"` yatay kayması için piksel. Varsayılan 32. Özel geçişler de bunu alır.

## Dönüş değeri

`Keyframe` nesnelerinden oluşan dizi (`"none"` için boş).

## Örnek

```ts
import { animate, transitionFrames } from "march/motion";

// Slide a side panel in with exactly the motion the router uses for a forward page change.
const panel = document.querySelector<HTMLElement>(".side-panel")!;
animate(panel, transitionFrames("slide", "in", "forward", false, 48), { duration: 280, easing: "out" });

// Close it with the matching outgoing frames.
function close() {
  return animate(panel, transitionFrames("slide", "out", "forward", false, 48), { duration: 200, easing: "in" });
}
```

## Sık yapılan hatalar

- `transitionFrames`'in sayfa geçişini çalıştırmasını beklemek: yalnızca kareleri döndürür. Yönlendirici kullansın diye
  başlangıçta bir kez `pageTransitions()` çağır.
- Sağdan sola yazılan uygulamalarda `rtl` vermeyi unutmak: kayma okuyucu için ters yöne gider.
- Kayıtlı olmayan bir geçiş adı yazmak: sessizce `"slide"` gibi davranır.
