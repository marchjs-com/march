`CornerMark`, daha büyük bir şeyin köşesinde duran küçük yuvarlak işarettir: oynatılabildiği anlaşılsın diye fotoğraf
karosundaki "video" ikonu, proje kartının üzerine gelince kayarak beliren ok, hikâye avatarındaki "+" rozeti. Tek bir
`<span>`'dır; belirttiğin köşeye mutlak konumla yerleşir ve ortasında bir ikon (ya da kendi içeriğin) durur. Köşe,
boyut, görünüm, renk ve her zaman mı yoksa yalnız üzerine gelinince mi görüneceği prop'larla seçilir; işaret hiçbir
zaman işaretçi olayı almadığı için altındaki kart ya da resim tıklanabilir kalır.

## Ne zaman kullanılır

- Bir resmin, kartın ya da avatarın köşesinde küçük, yuvarlak, etkileşimsiz bir ipucu: **CornerMark**.
- Bir sayı ya da durum sözcüğü ("3", "Yeni", "Canlı"): **Badge**; çevrimiçi / meşgul noktası: **StatusDot**.
- Köşede bir düğme (kapat, daha fazla): CSS'inle konumlanmış bir **IconButton** ya da **CornerControls**;
  CornerMark asla tıklanmaz.
- Bir kutunun üzerine tam bir süs katmanı (gradyan, cam, video): **Overlay**.

## Nasıl çalışır

`CornerMark` bir kez çalışır ve bir `<span class="m-corner-mark …">` döndürür. Nerede duracağına üst öğesi karar
verir; bu yüzden üst öğe konumlandırılmış olmalıdır (`position: relative`). En kolayı üst öğeye `m-corner-host`
sınıfını vermektir: stil dosyası onu sıfır özgüllükle `position: relative` yapar, senin `position` değerin yine
kazanır.

- `corner`, `size`, `variant`, `ring`, `overlap`, `show` ve `label` sinyal alabilir; yalnız ilgili sınıf ya da
  öznitelik değişir. `icon` ve `children` bir kez okunur.
- Köşeler mantıksaldır: `top-end` soldan sağa metinde sağ üst, sağdan sola metinde sol üst köşedir.
- `show="hover"` işareti, en yakın `.m-corner-host` üst öğesinin üzerine gelinene ya da içine odak girene kadar gizler
  (soluk ve biraz aşağıda), sonra kayarak getirir. Dokunmatik ekranlarda (üzerine gelme yok) hep görünür; azaltılmış
  harekette kaymadan belirir.
- `overlap` onu boyunun beşte biri kadar köşenin dışına taşır (avatardaki rozet gibi); `ring` yüzey renginde 2 px'lik
  bir halka çizer, işaret durduğu yerden oyulmuş gibi görünür.

## Prop'lar

- `icon` — `march/icons`'tan bir ikon nesnesi, ikon adı, metin ya da düğüm. Verilmezse alt öğeler kullanılır.
- `children` — `icon` yokken işaretin içeriği ("4K" gibi kısa bir metin).
- `corner` — `"top-start"`, `"top-end"` (varsayılan), `"bottom-start"` ya da `"bottom-end"`.
- `size` — `"sm"` (20 px), `"md"` (28 px, varsayılan) ya da `"lg"` (36 px); köşeden uzaklık da onunla büyür.
- `variant` — `"scrim"` (varsayılan: fotoğraf üstünde okunan koyu yarı saydam cam), `"surface"` (düz zeminler için
  gölgeli kart rengi) ya da `"solid"` (vurgu rengiyle dolu).
- `ring` — `true` yüzey renginde bir halka ekler. Varsayılan `false`.
- `overlap` — `true` yarısı köşenin dışında durur. Varsayılan `false`.
- `show` — `"always"` (varsayılan) ya da `"hover"` (yukarıya bak).
- `label` — erişilebilir ad. Verilirse işaret `role="img"` olur; verilmezse ekran okuyuculardan gizlenir.
- `class` — ek sınıflar. Renk ortak prop `m:color`'dan gelir (`m:color="brand-orange"`); `scrim`'de ikonu renklendirir,
  `surface`'te ikonun rengidir, `solid`'de dolgudur.

## Örnek

```tsx
import { CornerMark, Picture, Avatar } from "march/ui";
import { video, arrowUpRight, plus } from "march/icons";

function ClipTile(props: { href: string; thumb: string; title: string }) {
  // the link names the media kind itself, so the mark stays decorative
  return <a class="tile m-corner-host" href={props.href} aria-label={`Video: ${props.title}`}>
    <Picture src={props.thumb} alt="" fit="cover" />
    <CornerMark icon={video} />
  </a>;
}

const ProjectCard = (props: { href: string; name: string }) =>
  <a class="card m-corner-host" href={props.href}>
    {props.name}
    {/* slides in on hover or keyboard focus */}
    <CornerMark icon={arrowUpRight} variant="surface" show="hover" />
  </a>;

const AddStory = () => <span class="m-corner-host">
  <Avatar name="Ada Lovelace" />
  <CornerMark corner="bottom-end" icon={plus} variant="solid" m:color="brand-orange" size="sm" ring overlap />
</span>;
```

## Erişilebilirlik ve klavye

`label` yoksa işaret `aria-hidden="true"`'dur: anlamını karonun ya da bağlantının adında söyle ("Video: …"). `label`
ile o adı taşıyan `role="img"` olur. Hiçbir zaman odaklanmaz ve tıklama almaz. `show="hover"` konak içine klavye odağı
girince de belirir; klavye kullanıcıları da aynı ipucunu görür.

## Sık yapılan hatalar

- Konumlandırılmış üst öğeyi unutmak: işaret o zaman uzaktaki bir üst öğenin köşesine düşer. `m-corner-host` ekle.
- Üzerine `color="…"` yazmak: `color` diye bir prop yoktur; `m:color` kullan.
- Tıklanabilsin diye bir düğmeye sarmak: `pointer-events: none` taşır. Eylemler için IconButton kullan.
- Dokunmatik cihazlarda gereken bilgi için `show="hover"` kullanmak: orada hep görünür ama masaüstünde üzerine
  gelinene kadar görünmez; temel bilgileri onunla saklama.
