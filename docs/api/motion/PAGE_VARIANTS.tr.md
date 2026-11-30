`PAGE_VARIANTS`, `march/motion`'ın temel `fade`, `slide` ve `scale`'in üstüne getirdiği tüm hazır sayfa geçişlerinin
listesidir: sabit sırada on `PageVariant` nesnesi. Hepsini `meta.transition`'a açmak için listenin tamamını
`usePageTransitions`'a ver ya da geçişleri adıyla listeleyen bir seçici (ayarlar sayfası, demo, tasarım aracı) kurmak
için kullan.

## Ne zaman kullanılır

- Her birini ayrı içe aktarmadan tüm varyantları kullanılabilir yapmak: `usePageTransitions(...PAGE_VARIANTS)`.
- Kullanıcıya ya da geliştiriciye seçenekleri göstermek (`v.name` listeleyen bir seçim kutusu): **PAGE_VARIANTS**.
- Yalnızca bazılarını kullanmak, gerisini kod yolunun dışında tutmak: ihtiyacın olanları (`circle`, `cube`) içe aktar ve
  yalnızca onları kaydet.

## Nasıl çalışır

Her öğe `{ name, frames }`'tir. `name`, bir rotanın `meta.transition`'ında yazdığın değerdir; `frames(side, dir, rtl, distance)`
eski sayfa (`"out"`) ya da yeni sayfa (`"in"`) için anahtar kareleri verir ve yönlendirici onları motorla oynatır. Kaydetmek,
`usePageTransitions`'ın senin için yaptığı `definePageTransition(name, frames)` çağrısıdır.

| Dışa aktarma | `name` | Ne olur |
|---|---|---|
| `circle` | `"circle"` | yeni sayfa basılan noktadan daire olarak açılır |
| `wipe` | `"wipe"` | satır sonundan düz bir silme (RTL'de yansır) |
| `stack` | `"stack"` | yeni sayfa eskinin üstüne kayar, eskisi geriye batar |
| `cube` | `"cube"` | sayfalar dönen bir küpün iki yüzüdür |
| `flip` (`flipPage` adıyla dışa açık) | `"flip"` | bir kart çevrilir |
| `zoomThrough` | `"zoom-through"` | eski sayfa izleyicinin yanından büyüyerek geçer, yenisi uzaktan gelir |
| `curtain` | `"curtain"` | ortadan dışa doğru açılır |
| `blinds` | `"blinds"` | sekiz şerit birlikte açılır |
| `pixelDissolve` | `"pixel"` | yeni sayfa hücre hücre belirir |
| `morphPage` | `"morph"` | yeni sayfa basılan bağlantı ya da karttan büyür |

Geri gitmek hepsini tersine çevirir. `wipe`, `stack`, `cube`, `flip` ve `blinds` metin yönünü izler; `circle` ve `morph`
işaretçinin son bastığı yerden başlar. Bir varyantı kaydetmek onu açmaz: bir rota ona adıyla başvurmalı ya da adını
`pageTransitions()`'ın `type`'ı olarak vermelisin.

## Dönüş değeri

Salt okunur bir `PageVariant` dizisi, `readonly PageVariant[]`.

## Örnek

```tsx
import { PAGE_VARIANTS, pageTransitions, usePageTransitions } from "march/motion";

// make every transition available by name
usePageTransitions(...PAGE_VARIANTS);
pageTransitions({ type: "fade" });

// a settings control that lists them
function TransitionPicker(props: { onPick: (name: string) => void }) {
  return <select on:change={(e) => props.onPick((e.currentTarget as HTMLSelectElement).value)}>
    <For each={PAGE_VARIANTS} key="name">{(v) => <option value={v().name}>{v().name}</option>}</For>
  </select>;
}

// a page module chooses one: export const meta = { transition: "cube" };
```

## Sık yapılan hatalar

- Geçiş adı beklenen yerde dışa aktarma adını kullanmak: adlar `"zoom-through"`, `"pixel"`, `"morph"` ve `"flip"`'tir;
  `"zoomThrough"`, `"pixelDissolve"`, `"morphPage"` ya da `"flipPage"` değil. `v.name`'i oku.
- İkisini kullanırken on tanesini de kaydetmek: hepsi tek modülde olduğundan kod her halde gönderilir, ama kayıt ad
  tablosunu temiz tutar.
- Kaydın uygulamanın görünümünü değiştirmesini beklemek: bir rota ya da `pageTransitions({ type })` bir varyantın adını
  yazmadıkça hiçbir şey değişmez.
