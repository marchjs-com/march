`FEED_ENTER`, `LiveFeed`'in hazır giriş animasyonları tablosudur: yeni bir öğe akışa katılırken yaptığı hareket. Her anahtar
bir hazır ayar adıdır (`flip`, `slide`, `fade`, `pop`, `drop`, `zoom`, `blur`, `swing`, `unfold`, `glide`, `spin`); her değer
o hareketin keyframe'lerini, süresini ve easing'ini döndüren bir işlevdir. Tabloya normalde hiç dokunmazsınız: bir
`LiveFeed`'e `enter="pop"` yazarsınız. Bir hazır ayarı okumak, başka bir öğede yeniden kullanmak ya da kendi hareketini
kurmak için ondan yola çıkmak isteyenler için dışa aktarılır.

## Ne zaman kullanılır

- Bir akışın yeni öğelerinin nasıl geleceğini seçmek: adı verin, `<LiveFeed enter="drop" />`.
- Kendi hareketinizi yazmak: `enter`'a bir `FeedMotion` nesnesi verin (`{ keyframes, duration?, easing? }`); tabloya gerek yok.
- Bir hazır ayarı akış olmayan bir şeyde yeniden kullanmak: ayarı çağırın, sonucu hareket motorunun `animate`'ine verin.

## Nasıl çalışır

Her hazır ayar `(ctx) => FeedMotion` biçimindedir. `{ wall, rtl }` bağlamı, akışın kart duvarı görünümü olup olmadığını
(`flip` orada biraz daha küçük başlar) ve metin yönünün sağdan sola olup olmadığını (`glide` okuma başlangıcı tarafından
gelir, yani aynalanır) söyler. Sonuç `{ keyframes, duration, easing }`'dir; `keyframes` yalnız `opacity`, `transform` ve
`filter` kullanır, yani tarayıcının yeniden yerleşim olmadan animasyonladığı özellikleri. Süreler yaklaşık 520 ms'den
(`slide`) 1000 ms'ye (`swing`) kadardır.

Hazır ayarlar: `flip` (bulanıklıktan 3B olarak aşağı döner, varsayılan), `slide` (yukarıdan iner), `fade`, `pop`
(boyutunu aşıp yerleşir), `drop` (düşer ve zıplar), `zoom` (ekranın önünden gelir), `blur` (parıltıdan netleşir), `swing`
(üst kenardan asılı sallanır), `unfold` (jaluzi gibi açılır), `glide` (yana eğimle kayarak gelir), `spin` (ekseninde bir
kez döner).

## Örnek

```tsx
import { LiveFeed, FEED_ENTER } from "march/landing";

// 1. the normal way: a name
const feed = <LiveFeed enter="pop" next={() => nextEvent()} />;

// 2. read a preset and reuse it on any element
const motion = FEED_ENTER.zoom({ wall: false, rtl: false });
function highlight(el: HTMLElement) {
  // the keyframes are a plain { property: [from, to] } object, which the Web Animations API accepts as it is
  el.animate(motion.keyframes as PropertyIndexedKeyframes, { duration: motion.duration, easing: "ease-out" });
}

// 3. your own motion: no table involved
const own = <LiveFeed enter={{ keyframes: { opacity: [0, 1], transform: ["scale(.9)", "scale(1)"] }, duration: 400 }} />;
```

## Sık yapılan hatalar

- Bir hazır ayarı bağlam nesnesi olmadan çağırmak: her ayar `{ wall, rtl }` alır.
- Tabloda yaptığınız değişikliklerin tanınmasını beklemek: LiveFeed tabloyu bir öğe geldiğinde okur; tabloyu salt okunur
  sayın ve onun yerine kendi `FeedMotion`'ınızı verin.
- Genişlik, yükseklik ya da `top` animasyonlamak: yerleşim özellikleri akışı zıplatır; `opacity`, `transform` ve
  `filter` ile kalın.
