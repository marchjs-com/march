`Avatar`, bir kişiyi (ya da bir ekibi, bir botu, bir misafiri) adının yanında temsil eden küçük yuvarlak resimdir: bir
yorumda, üye listesinde, sohbet başlığında. Kişinin adını `name` ile, varsa resim adresini `src` ile verirsin. Resim
yüklenirken, hiç resim yokken ya da adres bozuksa avatar kişinin baş harflerini ("Ada Lovelace" → "AL") addan seçilen
bir renk üstünde gösterir. Böylece fotoğrafsız kişilerden oluşan bir liste bile renkli görünür ve aynı kişi her sayfada
aynı rengi alır.

## Ne zaman kullanılır

- Tek bir kişinin resmi ya da baş harfleri: **Avatar**.
- Bir şeye ait birkaç kişi (katılımcılar, üyeler, okuyanlar) yan yana, kalanlar için "+N": Avatar'ları senin yerine
  çizen **AvatarGroup**.
- Hikâye şeridindeki halkanın içinde kişinin resmi: **StoryRing** (içinde bir Avatar vardır).
- Kişi olmayan düz bir fotoğraf (ürün, kapak resmi): **Picture** ya da `<img>`; Avatar her zaman daireye ya da
  yuvarlak köşeli kareye kırpar ve harflere düşer.
- Yalnızca harfler, metin olarak (ipucu, dosya adı, kendi çizimin için): **initials()** yardımcısı.

## Nasıl çalışır

`Avatar` bir kez çalışır ve bir `<span class="m-avatar">` döndürür. Değişebilen her prop (`name`, `src`, `size`, `text`,
`color`, `shape`, `label`) düz bir değer ya da erişimci / sinyal alır; değişince yalnızca ilgili sınıf, öznitelik ya da
iç içerik güncellenir.

- İçeride ne çizileceği, öncelik sırasıyla: senin `children`'ın; yoksa `src` verilmiş ve hata vermemişse resim; yoksa
  `text`; yoksa `icon`; yoksa `name`'in baş harfleri (ad yoksa `"?"`).
- Resim bir `<img alt="">`'dir, varsayılan olarak `loading="lazy"`. `error` olayı gelirse avatar kalıcı olarak harflere
  geçer (hatayı bileşen yaşadığı sürece hatırlar).
- Zemin rengi adın karma değerinden gelir: temanın sekiz kategori renginden biri (`--m-cat-1` … `--m-cat-8`), yumuşak
  bir geçişle çizilir. `color` verirsen (`"brand-orange"`, `"neutral"` gibi bir tema renk adı) onun yerine o tek renk
  kullanılır; köke `data-m-color` olarak yazılır.
- Boyutlar sabit adımlardır: `xs` 20 px, `sm` 28 px, `md` 36 px (varsayılan), `lg` 56 px, `xl` 80 px; harfler de
  onlarla birlikte büyür.

## Prop'lar

- `name` — kişinin adı. Baş harfler, renk ve (`label` verilmemişse) erişilebilir ad buradan gelir.
- `src` — resim adresi. Boş / `null` ise yedek içerik görünür.
- `size` — `"xs"`, `"sm"`, `"md"` (varsayılan), `"lg"`, `"xl"`.
- `text` — baş harfler yerine hazır metin: `"+3"`, `"?"`, `"AI"`. `icon`'dan önce gelir.
- `icon` — resim ve `text` yokken çizilen, `march/icons`'tan bir ikon (ya da herhangi bir düğüm); misafir ya da bot için.
- `color` — addan alınan renk yerine sabit bir tema renk adı.
- `shape` — `"circle"` (varsayılan) ya da `"square"` (yuvarlak köşeli; ekipler, kurumlar, uygulamalar için).
- `label` — erişilebilir ad. Varsayılan: `name`, sonra `text`, sonra "Avatar" (Türkçede "Profil resmi").
- `decorative` — `true` avatarı ekran okuyuculardan gizler. Ad hemen yanında yazılıysa kullan; böylece ad iki kez
  okunmaz. Reaktif değildir.
- `loading` — `<img>` için `"lazy"` (varsayılan) ya da `"eager"`; sayfanın en üstündeki avatar için `"eager"` seç.
- `class` — köke eklenen sınıflar.
- `children` — resim / harfler yerine kendi içeriğin (bir logo SVG'si, bir emoji).

## Örnek

```tsx
import { Avatar } from "march/ui";
import { user } from "march/icons";
import { For } from "march";

function CommentList(props: { comments: { id: string; author: string; photo?: string; body: string }[] }) {
  return <ul class="comments">
    <For each={props.comments} key="id">{(c) =>
      <li>
        {/* the name is written next to it, so the avatar itself is decorative */}
        <Avatar name={c().author} src={c().photo} size="sm" decorative />
        <b>{c().author}</b> {c().body}
      </li>}
    </For>
    {/* a guest has no name: show an icon and give it its own accessible name */}
    <li><Avatar icon={user} label="Guest" color="neutral" size="sm" /> Comments from guests are hidden.</li>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Kök `role="img"` ve bir `aria-label` taşır (`label`, ad, metin ya da "Profil resmi"); içindeki resim (`alt=""`) ve harfler
(`aria-hidden`) gizlidir, böylece ekran okuyucu adı bir kez okur. `decorative` ile avatarın tamamı `aria-hidden` olur ve
rolü kalkar. Avatar odak almaz, klavye davranışı yoktur; tıklayınca profil açılacaksa onu adı taşıyan bir bağlantının ya
da Button'ın içine koy.

## Sık yapılan hatalar

- Adı vermek için `alt` ya da `title` yazmak: ad `label`'dır (ya da `name`); içteki `<img>` her zaman `alt=""`'dır.
- Ad avatarın yanında yazılıyken `decorative`'i unutmak: ekran okuyucu adı iki kez söyler.
- Önceki adres hata verdikten sonra `src`'yi yeni bir adrese çevirmek: hata hatırlandığı için avatar harflerde kalır.
  Resim gerçekten değişiyorsa avatarı yeniden oluştur (örneğin anahtarlı bir `<For>` satırının içinde).
- `color`'a CSS rengi (`"#f60"`) vermek: tema renk adı alır (`"brand-orange"`, `"neutral"`, …).
