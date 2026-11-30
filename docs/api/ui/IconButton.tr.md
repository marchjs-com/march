`IconButton`, yalnızca ikon gösteren kare (ya da yuvarlak) bir düğmedir: pencereyi kapatan ×, satır menüsünü açan ⋯,
gönderinin altındaki kalp, başlıktaki zil. Görünür metin olmadığından ekran okuyucunun onun hakkında söyleyeceği bir
şey kalmaz; bu yüzden IconButton **bir ad ister**: `label` prop'u `aria-label`'ı ve varsayılan olarak yerel ipucunu
(`title`) oluşturur. Hem `label`'ı hem `aria-label`'ı unutursan, adsız bir denetimi yayına çıkarmak yerine geliştirme
sırasında hata fırlatır.

## Ne zaman kullanılır

- Yalnız ikonundan anlaşılan bir denetim; çoğunlukla araç çubuklarında, başlıklarda, kartlarda ve tablo satırlarında:
  **IconButton**.
- İkon artı bir sözcük ya da sayı ("♥ 12", "+ Yeni"): `icon` ile **Button** (beğeni sayısı için `variant="ghost"`,
  `shape="pill"`).
- Bir şeyi kopyalayan ikon: `iconOnly` ile **CopyButton**. Geri al / yinele çifti: **UndoRedo**.
- Menü açan ikon: `icon` ile **Menu** (doğru ARIA'yla bir IconButton tetikleyicisi çizer).

## Nasıl çalışır

`IconButton` bir kez çalışır ve `<button type="button" class="m-icon-btn">` döndürür (`href` ile bağlantı). Boyutu
temanın denetim yüksekliğidir; şekil küçük olsa da tıklama alanı rahat kalır. Değişebilen prop'lar (`label`, `title`,
`variant`, `size`, `shape`, `pressed`, `inverse`, `class`, `icon`) değer ya da erişimci alır; yalnızca etkilenen
sınıf ya da öznitelik güncellenir.

- `aria-label`, `label`'dır (`label` yoksa verdiğin `aria-label`).
- `title` varsayılan olarak `label`'dır; üzerine gelince yerel ipucu çıkar. Düğme zaten bir `Tooltip` içindeyse
  `title={false}` ile kapat ya da kendi metnini ver.
- `pressed` aç/kapa düğmesi yapar: `aria-pressed="true"` / `"false"` ve ortak basılı görünüm (`is-pressed`). Sıradan
  düğme için hiç yazma; o zaman IconButton `aria-pressed` yazmaz (senin verdiğin korunur).
- `href` aynı görünümde bir bağlantı çizer (uygulama içinde yönlendiricinin `Link`'i, `https://…` için düz `<a>`).
- `children` ikondan sonra çizilir. Oraya konan bir sayı `Badge`'i düğmenin üst köşesine oturur.
- Tanımadığı her öznitelik (`onClick`, `on:click`, `disabled`, `aria-expanded`, `data-*`) elemente geçer.

## Prop'lar

- `label` — zorunlu (ya da `aria-label`). Erişilebilir ad ve varsayılan ipucu. Metin ya da erişimci.
- `icon` — ikon: `march/icons`'tan bir ikon nesnesi, ikon adı ya da düğüm (`"✕"` gibi metin de olur).
- `size` — `"xs"` (1.5rem, sık satırlar için), `"sm"`, `"md"` (varsayılan) ya da `"lg"` (temanın denetim
  yükseklikleri).
- `variant` — boş: üzerine gelince yumuşak zemin alan sakin bir ikon. `"danger"`: kırmızı ikon. `"solid"`: vurgu
  rengiyle dolu (`m:color`, varsayılan temanın ana rengi). `"raised"`: içeriğin üstünde yüzen düğme için yüzey,
  kenarlık ve gölge.
- `shape` — `"round"` daire yapar.
- `pressed` — aç/kapa düğmesi için `true` / `false` (ya da sinyal); düz düğme için boş.
- `inverse` — koyu medya üzerinde kullanım (fotoğraf, video, koyu örtü): açık ikon, açık üzerine gelme ve açık odak
  halkası; `raised` ile koyu ikonlu açık bir disk.
- `href` — düğmeye benzeyen bir bağlantı çizer.
- `title` — yerel ipucu: varsayılan etiket, kendi metnin ya da hiç olmaması için `false`.
- `aria-label` — `label` istemediğinde ad (o zaman varsayılan ipucu yoktur).
- `class` — ek sınıflar. `m:color` ikonu (ve `solid`'in dolgusunu) boyar.
- `children` — ikondan sonraki içerik, ör. `<Badge count={3} />`.

## Olaylar

`onClick={fn}` ya da `on:click={fn}` ver; işleyici `MouseEvent` alır. Enter ve Space de `click` üretir.

## Örnek

```tsx
import { IconButton, Badge } from "march/ui";
import { x, bell, pin, arrowUp } from "march/icons";

function PhotoCard(props: { unread: number; onClose: () => void }) {
  let $pinned = false;
  return <figure class="photo">
    {/* on a photo: light icon and focus ring */}
    <IconButton icon={x} label="Close" inverse on:click={props.onClose} />
    {/* a toggle with aria-pressed */}
    <IconButton icon={pin} label="Pin photo" size="sm" pressed={$pinned} on:click={() => { $pinned = !$pinned; }} />
    {/* a count badge sits on the corner */}
    <IconButton icon={bell} label={`Notifications (${props.unread})`}>
      <Badge count={props.unread} />
    </IconButton>
    <IconButton icon={arrowUp} label="Back to top" variant="raised" shape="round" />
  </figure>;
}
```

## Erişilebilirlik ve klavye

Her zaman adlıdır: `label` (ya da `aria-label`) zorunludur ve erişilebilir ad olur; varsayılan `title` fareyle
gezen kullanıcıya da aynı sözcüğü gösterir. Yerel bir düğmedir: odaklanır, Enter ve Space ile çalışır, odak halkası
klavye odağında görünür (`inverse` ile açık renk). `aria-pressed` yalnızca aç/kapa düğmelerinde çıkar, bağlantıda
çıkmaz. `xs`'i hedeflerin zaten aralıklı olduğu sık satırlara sakla; varsayılan boyut dokunmatik hedef önerilerine daha
iyi uyar.

## Sık yapılan hatalar

- Etiket olarak ikonun kendi adını yazmak (`label="X"`, `label="Trash"`): eylemi adlandır ("Kapat", "Taslağı sil").
- Çevresinde `Tooltip` yokken `title={false}` vermek: fare kullanıcısı hiçbir ipucu görmez.
- `href`'li IconButton'a `disabled` koymak: bağlantı devre dışı bırakılamaz; bunun yerine `href`'i kaldır.
- İkonun yanına etiket eklemek için onu sarmak: ikon artı metin için yapılmış `icon`'lu `Button`'ı kullan.
