`Media`, ne olursa olsun tek bir medya dosyasını gösterir: bir görsel, bir video ya da bir ses kaydı. Ona bir adres ve
biliyorsan türünü verirsin; `kind="auto"` ile türü dosya uzantısından tahmin eder. Doğru öğeyi seçer (`<img>`,
`<video>` ya da `<audio>`), video ve seste tarayıcının kendi oynatıcı denetimlerini açar, dosyayı kapsayıcısının içinde
tutar ve dosya yüklenemezse ya da hiç adres yoksa yerine kısa bir ileti koyar. Ek önizlemelerinin, sohbet
dosyalarının, içerik yönetimi alanlarının ve `openMedia` penceresinin yapı taşıdır.

## Ne zaman kullanılır

- Türünü senin belirlemediğin bir dosyayı göstermek (yükleme, ek, veriden gelen bağlantı): **Media**.
- Yalnız görseller; `srcset`, doğal boyut ve "veri ya da düğüm" yuvalarıyla: **Picture**.
- Tıklayınca tam ekran önizleme: `openMedia(url)`; onu açan küçük resim ızgarası: **MediaGrid**.
- İçeriğin arkasında sessiz, döngülü arka plan videosu: **Overlay**.
- Sesin biçimini de gösteren bir ses oynatıcı: kendi `<audio>`'nun yanında **Waveform**.

## Nasıl çalışır

`Media` sabit bir öğe değil, reaktif bir bölge döndürür. Okuduğu bir değer değiştiğinde (`src`, `kind`, `alt`,
`poster`, `size`, `class`) bölge yeni değerler için baştan bir öğe kurar: `src` bir videodan görsele geçerse
`<video>` gerçekten `<img>` ile değişir. Erişimci olmayan değerler (`controls`, `autoplay`, `loop`, `muted`) öğe
kurulurken okunur.

- `src` yoksa (boş, `null`, `undefined`): `fallback` ya da "No media" içeren bir `<p class="m-media-fallback">`.
- `kind`, `"image"` (varsayılan), `"video"` ya da `"audio"` olur; `"auto"` `mediaKind(src)` çağırır.
- Görsel: `alt` (varsayılan `""`) ile `<img loading="lazy" decoding="async">`.
- Video: `controls` (`controls={false}` değilse), `playsinline`, `preload="metadata"` (oynatılana kadar yalnız ilk
  baytlar yüklenir), `poster` ve verilmişse `autoplay` / `loop` / `muted` ile `<video>`.
- Ses: `controls`, `preload="auto"` ve verilmişse `autoplay` / `loop` ile `<audio>`.
- Öğe ortalanmış bir `.m-media-wrap` içinde durur. `error` olayı gelirse yerini `fallback` ya da "Could not load
  media" içeren bir `<p class="m-media-fallback" role="status">` alır.
- Adresler March'ın adres denetiminden geçer: `http(s)`, göreli ve `blob:` adresleri çalışır; başka bir şey
  (`javascript:` adresi) `about:blank` ile değiştirilir.

## Prop'lar

- `src` (zorunlu) — dosyanın adresi; sinyal alabilir. Boşsa "medya yok" metni görünür.
- `kind` — `"image"` (varsayılan), `"video"`, `"audio"` ya da `"auto"` (uzantıdan).
- `alt` — görselin alternatif metni. Varsayılan `""` (süs).
- `poster` — video oynamadan önce gösterilen görsel.
- `controls` — video ve ses için tarayıcının oynatıcı denetimleri. Varsayılan `true`.
- `autoplay` — kendiliğinden başlar. Varsayılan `false`. Tarayıcılar bunu çoğunlukla yalnız sessiz medyada izin verir.
- `loop` — başa dönüp yeniden çalar. Varsayılan `false`.
- `muted` — video sessiz başlar. Varsayılan `false`.
- `size` — `"sm"`: 4 rem'lik kare küçük resim (kırpılır); `"md"`: en çok 12 rem yükseklik. Varsayılan: görüntü alanı
  yüksekliğinin en çok %75'i.
- `fallback` — "yüklenemedi" ve "adres yok" için metin ya da düğüm; erişimci alabilir. Varsayılanlar çevrilir.
- `class` — sarmalayıcıya değil, medya öğesinin kendisine eklenen sınıflar.

## Örnek

```tsx
import { Media, Empty, openMedia, Button } from "march/ui";
import { image } from "march/icons";

function Attachment(props: { file: { url: string; name: string } }) {
  return <figure>
    {/* the kind comes from the extension: .mp4 plays, .jpg shows, .mp3 gets an audio player */}
    <Media src={props.file.url} kind="auto" alt={props.file.name} size="md"
      fallback={<Empty icon={image} title="The file is gone" />} />
    <figcaption>
      {props.file.name}
      <Button variant="link" on:click={() => openMedia(props.file.url, { title: props.file.name })}>Open</Button>
    </figcaption>
  </figure>;
}
```

## Erişilebilirlik ve klavye

Görseller `alt` alır: onları anlat ya da yanındaki açıklama her şeyi söylüyorsa `""` bırak. Video ve ses
tarayıcının klavye ve ekran okuyucu dostu kendi denetimlerini korur. Başarısız yükleme `role="status"` iletisi olarak
gösterilir, ekran okuyucular duyurur. Sesi kendiliğinden başlatma: ekran okuyucu kullananlar konuşmasını onun altında
kaybeder.

## Sık yapılan hatalar

- Uzantısız sunulan bir dosyayı (`/files/123`) `kind="auto"`'nun tanımasını beklemek: `"image"`'a düşer; `kind`'ı
  kendin ver.
- Bir ses kaydı için `muted` vermek: `muted` özniteliğini yalnız video alır.
- Oynayan bir videonun `src`'sini değiştirip oynatmanın süreceğini sanmak: yeni öğe kurulur, oynatma baştan başlar.
- Sarmalayıcıyı boyutlamak için Media'ya `class` vermek: sınıf `<img>` / `<video>` / `<audio>`'ya gider.
