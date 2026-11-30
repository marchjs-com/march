`Markdown`, Markdown metnini biçimli içerik olarak gösterir: başlıklar, paragraflar, listeler, alıntılar, kod blokları,
bağlantılar ve görseller. Yapısı gereği güvenlidir: hiçbir aşamada HTML metni kurmaz; bu yüzden kullanıcıların yazdığı
metin (yorumlar, açıklamalar, sohbet mesajları) betik ya da işaretleme enjekte edemez. Markdown'ın küçük, sabit bir alt
kümesidir ve temanın tipografisiyle `.m-markdown` adlı bir sarmalayıcının içinde çizilir.

## Ne zaman kullanılır

- Markdown olarak gelen içeriği göstermek: README, yazı gövdesi, sürüm notları, yardım metni.
- Kullanıcının Markdown **yazması**: **MarkdownEditor** (araç çubuğu ve önizlemesi var; önizlemesi bu bileşeni kullanır).
- Zaten güvendiğin HTML içeriği: kendi düğümlerinle çiz; bu bileşen HTML etiketlerini metin olarak gösterir.
- Biçimsiz düz bir paragraf: yalnızca bir `<p>`.
- Sarmalayıcı değil, öğeleri değer olarak istiyorsan: `markdownNodes()`.

## Nasıl çalışır

`Markdown`, bir `<div class="m-markdown">` çizer ve içini `markdownNodes()` ile doldurur. Metin `source` prop'u, yoksa
metin çocuktur. Çağrı reaktif bir fonksiyonun içindedir; `source` bir sinyal ya da erişimciyse değişince içerik
yeniden çizilir.

Anladıkları: başlıklar (`#` … `######`), satır sonlu paragraflar, madde ve numaralı listeler, görev listeleri (devre dışı
onay kutulu `- [x]`), alıntılar, çitli kod blokları (vurgulama için `language-…` sınıfıyla), yatay çizgiler, satır içi
`code`, **kalın**, *italik*, ~~üstü çizili~~, bağlantılar, `<https://…>` otomatik bağlantılar, görseller ve anmalar
(`[@Ad](mention:id)`). Listeler iç içe geçer (bir öğenin altına girintilenmiş liste o öğeye aittir). Tabloları, dipnotları ve ham HTML'i (metin olarak gösterilir) anlamaz.

Güvenlik: bağlantılar `isSafeLink`'ten geçmeli (yoksa düz metin olur), dış bağlantılar
`rel="noopener noreferrer nofollow"` alır, görseller yalnız `https`'ten yüklenir.

## Prop'lar

- `source` — Markdown metni. `null` ya da eksikse hiçbir şey (ya da çocuk metin) gösterilir.
- `children` — `source` verilmediğinde kullanılan metin çocuk: `<Markdown>{text}</Markdown>`.
- `images` — `false` görselleri gizler (alt metin gösterilir). Varsayılan true.
- `newTab` — `http(s)` bağlantılarını yeni sekmede aç. Varsayılan true; `false` aynı sekmede tutar.
- `headingOffset` — her başlık düzeyine eklenen sayı (`h6` ile sınırlı). `1` ile `#` bir `<h2>` olur: sayfanda zaten
  `<h1>` varsa kullan.
- `class` — sarmalayıcıya ek sınıflar (metin, dizi ya da nesne).

## Örnek

```tsx
import { Markdown, Button } from "march/ui";

function Comment(props: { body: string }) {
  let $raw = false;
  return <section class="comment">
    {/* the body was typed by a user: scripts and raw HTML stay inert */}
    <Markdown source={props.body} headingOffset={2} images={false} />
    <Button variant="link" on:click={() => { $raw = !$raw; }}>View source</Button>
    <If when={$raw}><pre>{props.body}</pre></If>
  </section>;
}
```

## Erişilebilirlik ve klavye

Çıktı anlamsal HTML'dir (gerçek başlıklar, listeler, `<a>`, `<pre>`); ekran okuyucular normal gezinir. Görev listesi
onay kutuları devre dışıdır ve metinleriyle bir etiketin içindedir. Başlık düzeyleri kaynağı izler: sayfada tek `<h1>`
ve mantıklı bir anahat kalsın diye `headingOffset` kullan.

## Sık yapılan hatalar

- Markdown'a HTML koyup çizilmesini beklemek: bilerek metin olarak gösterilir.
- `<Markdown source={$text.peek()} />` yazmak: değer bir kez okunur. Güncellensin diye sinyali ver
  (`source={$text}`).
- Tablo beklemek: tablolar desteklenmez; tablo verisini `Table` ile göster.
