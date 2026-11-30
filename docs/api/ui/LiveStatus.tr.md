`LiveStatus`, ekran okuyucu kullananlara az önce neyin değiştiğini söyleyen bir metin satırıdır: "3 seçildi",
"120 içinden 21–40", "14 Kasım'a taşındı". Gören kullanıcı değişikliği görür (bir satır maviye döner, bir etkinlik
başka güne zıplar); ekran okuyucu kullanan ise sayfa söylemedikçe bunu bilemez. LiveStatus kibar bir canlı bölgedir
(`role="status"`): metni her değiştiğinde okuyucu odağı taşımadan yeni metni söyler. Görünür olabilir (herkesin işine
yarayan bir sayaç) ya da yalnızca okunur (`visible={false}`); bir bileşenin `aria-describedby` ile işaret ettiği bir
ipucu satırı ("Taşımak için bir etkinliği sürükle") da taşıyabilir.

## Ne zaman kullanılır

- Kullanıcı çalışırken değişen bir sayı ya da konum (seçim, sayfa aralığı, filtre sonucu): görünür **LiveStatus**.
- Gören kullanıcının zaten gördüğü bir değişiklik (sürükleme, yeniden sıralama, boyutlandırma): `visible={false}` ile
  LiveStatus.
- Ekranda yeri olmayan tek seferlik bir mesaj ("Kopyalandı", "Kaydedildi"): bunun yerine `march/managers`'taki
  `announce()`'u çağır; öğe gerektirmez.
- Kullanıcının fark etmesi ve belki bir şey yapması gereken mesaj: **Alert** ya da **toast**.
- Yüklenen bütün bir alan: **Loader** (kendisi zaten bir durum bölgesidir).

## Nasıl çalışır

`LiveStatus` bir kez çalışır. `role="status"` ve `aria-live` taşıyan durum öğesini (varsayılan `<span>`) oluşturur ve
içine `text`'i (ya da alt öğeleri) koyar. `text` bir kez, LiveStatus oluşturulurken okunur: JSX'te bir fonksiyon ver
(``text={() => `${$n} seçildi`}``; `h()` ile bir sinyal de olur), öğenin içeriği her değişimde yerinde güncellenir;
ekran okuyucunun duyurduğu da bu değişikliktir. Düz bir değer, `text={$n}` ya da bir sinyalden kurulan şablon metni
bile, ilk okunduğu gibi kalır.

- Canlı bölge, metni değişmeden önce sayfada olmalıdır; metniyle birlikte beliren bir bölge çoğu zaman okunmaz. Bu
  yüzden LiveStatus'u bir kez ve her zaman çiz, yalnızca metnini değiştir.
- `visible={false}` `m-sr-only` ekler: öğe görünmez olacak kadar kırpılır ama erişilebilirlik ağacında kalır
  (`display: none` değildir), yani yine okunur. `visible` bir getter üzerinden açılıp kapanabilir.
- `help` verilirse önce bir `<p class="m-live-status-help">` çizilir ve LiveStatus iki öğeyi birlikte döndürür
  (`[ipucu, durum]`). Ona `helpId` ver ve bileşene `aria-describedby={helpId}` yaz: ipucu odak bileşene girince bir
  kez okunur, durum ise her değişimde.
- Diğer öznitelikler (`id`, `data-*`) durum öğesine geçer. Durum, bulunduğu yerin yazı stilini alır; yalnızca ipucunun
  kendine ait küçük, soluk bir stili vardır.
- `as`, `politeness` ve `help` bir kez, oluşturulurken okunur (bir `help` erişimcisinin kelimeleri yine güncellenir).

## Prop'lar

- `text` — söylenen: metin, düğüm ya da değişen metin için bir erişimci (fonksiyon). `text` verilmezse alt öğeler
  kullanılır.
- `visible` — `true` (varsayılan) metni gösterir; `false` görsel olarak gizler ama okunmaya devam eder.
- `politeness` — `"polite"` (varsayılan): okuyucunun o an söylediğinden sonra okunur. `"assertive"`: sözünü keser;
  hemen duyulması gereken hatalar için sakla.
- `as` — öğe: `"span"` (varsayılan), `"div"` ya da `"p"`.
- `help` — durumdan önce bir ipucu satırı: metin, düğüm ya da erişimci. `false` ya da boş: yok.
- `helpId` — ipucu satırının id'si; bileşendeki `aria-describedby` için.
- `helpClass` — ipucu satırına ek bir sınıf.
- `class` — durum öğesine eklenen sınıflar.

## Örnek

```tsx
import { LiveStatus } from "march/ui";
import { Checkbox } from "march/forms";

function FileList(props: { files: { id: string; name: string }[] }) {
  let $selected: string[] = [];
  const toggle = (id: string) => {
    $selected = $selected.includes(id) ? $selected.filter((x) => x !== id) : [...$selected, id];
  };
  return <section aria-describedby="files-help">
    <ul>
      <For each={props.files} key="id">{(f) =>
        <li><Checkbox label={f().name} value={$selected.includes(f().id)} onChange={() => toggle(f().id)} /></li>}
      </For>
    </ul>
    {/* rendered once; text is an accessor, so only its words change and every change is announced */}
    <LiveStatus as="p" text={() => `${$selected.length} of ${props.files.length} selected`}
      help="Tab moves between files; Space selects one." helpId="files-help" />
  </section>;
}
```

## Erişilebilirlik ve klavye

`role="status"` ve `aria-live`: varsayılan kibar, istenirse ısrarcı (assertive). Öğe odaklanamaz ve klavye davranışı
yoktur; yalnızca konuşur. Gizli durum `m-sr-only` ile kırpılır, hiçbir zaman kaldırılmaz. Metni kısa ve eksiksiz tut
("3 seçildi" değil, "12 içinden 3 seçildi"), çünkü çevresindeki düzen olmadan okunur. İpucu satırı düz bir paragraftır;
bileşen odak alınca `aria-describedby` üzerinden okunur.

## Sık yapılan hatalar

- LiveStatus'u yalnızca söyleyecek bir şey olunca çizmek (`<If when={$msg}>`): bölge metniyle birlikte belirir ve
  çoğu zaman duyurulmaz. Sayfada tut, yalnızca metni değiştir.
- Sayaçlar için `assertive` kullanmak: her seçim okuyucunun sözünü keser. Varsayılan `polite`'ı kullan.
- `display: none` ya da `hidden` ile gizlemek: o zaman hiç okunmaz. `visible={false}` kullan.
- ``text={`${$n} seçildi`}`` yazmak: prop bir kez okunur, metin hiç değişmez ve hiçbir şey duyurulmaz. Fonksiyon ver:
  ``text={() => `${$n} seçildi`}``. Aynısı `text={$moved}` için de geçerlidir.
