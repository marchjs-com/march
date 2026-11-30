`listFrames(preset, side, rtl)`, March'ın liste giriş stillerinden birinin **iki keyframe'ini** döndürür. Aynı tablo,
beliren ve kaybolan öğeler için `animateList()` ve `staggerIn()` tarafından kullanılır; `listFrames` bu tabloyu size
doğrudan verir; böylece kendi kodunuz (özel bir liste, bir döngü, bir `use:` eylemi) aynı hareketi `animate()` ya da
`el.animate()` ile oynatabilir.

## Ne zaman kullanılır

- Bir liste öğesinin giriş ya da çıkışını kendiniz oynatmak için: `animate(el, listFrames("rise"), { duration: 400 })`.
- Özel bir bileşeni `animateList` listeleriyle görsel olarak tutarlı tutmak için.
- Tüm bir kapsayıcı için otomatik giriş / çıkış / yer değiştirme için `animateList(container)`; bir öğe kümesi için
  kademeli giriş için `staggerIn(elements)`. Onlar bunu sizin yerinize çağırır.

## Nasıl çalışır

Her ön ayar, gizli bir pozdan dinlenme konumuna iki karelik bir giriştir. `side: "out"` için aynı kareler ters
çevrilir; yani ayrılış, gelişin geriye oynatılmasıdır.

| ön ayar | giriş: ilk kareden `opacity: 1; transform: none`'a |
|---|---|
| `fade` | `opacity: 0` |
| `scale` | `opacity: 0`, `scale(.85)` |
| `rise` | `opacity: 0`, `translateY(16px)` |
| `slide` | `opacity: 0`, `translateX(-24px)` |
| `pop` | `opacity: 0`, `scale(.4)` |
| `flip` | `opacity: 0`, `perspective(600px) rotateX(-80deg)` |

`slide` yazı yönünü izler: `rtl` true ise `translateX(24px)` ile başlar. Bilinmeyen ön ayar adı `fade` verir. `rtl`'ye
yalnızca `slide` bağlıdır.

Kareler zamanlama taşımaz. `animateList`, `pop`'u `spring` easing ile, `flip`'i `back` ile, diğerlerini `out` ile
(kademeli girişlerde `expo`) eşler; oynatırken kendinizinkini seçin.

## Parametreler

- `preset` (`"fade" | "scale" | "rise" | "slide" | "pop" | "flip"`): stil.
- `side` (`"in" | "out"`, varsayılan `"in"`): `"out"` kareleri ters döndürür.
- `rtl` (boolean, varsayılan false): `slide`'ı sağdan sola düzenler için aynalar.

## Dönüş değeri

`Keyframe[]`: iki keyframe (her seferinde yeni dizi).

## Örnek

```tsx
import { animate, listFrames } from "march/motion";

function rowIn(el: HTMLElement) {
  // The same entrance animateList uses for "rise", with our own timing
  animate(el, listFrames("rise"), { duration: 450, easing: "expo", fill: "backwards" });
}

export function Notifications(props: { items: string[] }) {
  return (
    <ul>
      <For each={props.items}>{(text) => <li use:rowIn>{text()}</li>}</For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- `"out"` karelerinin girişten daha çok solmasını ya da küçülmesini beklemek: tam tersidirler.
- Sağdan sola sayfalarda `slide` için `rtl`'yi unutmak: soldan girmeye devam eder.
- Sonucu paylaşılan bir sabit saymak: dizi yenidir, ama çoğu ön ayarda içindeki nesneler tabloyla paylaşılır; değiştirmeyin.
