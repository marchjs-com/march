`Secret`, omuz üstünden okunmaması gereken bir değeri bazı kısımları maskelenmiş olarak gösterir: bir API anahtarı
(`sk_l••••••••3456`), kart numarası (`4111••••••••1111`), telefon numarası. Göz düğmesi değerin tamamını gösterir
ve yeniden gizler; isteğe bağlı kopyala düğmesi gerçek değeri göstermeden kopyalar. Bir kısım gizliyken karakterleri
sayfada hiç yoktur: ne DOM'da ne erişilebilirlik ağacında. Yalnızca maske çizilir.

## Ne zaman kullanılır

- Kayıtlı bir gizli değeri, belirteci, anahtarı ya da kısmen özel bir numarayı göstermek: **Secret**.
- Parola ya da yeni bir gizli değer yazdırmak: **PasswordInput** (bir giriş alanı), Secret değil.
- Hassas olmayan bir değeri kopyalamak (URL, kimlik): düz metnin yanında **CopyButton** ya da **CodeView**.
- Kendi çiziminde (tablo hücresi, PDF) görünen / gizli ayrımına ihtiyacın varsa: **secretParts**.

## Nasıl çalışır

`Secret` bir kez çalışır ve `span.m-secret` döndürür; içinde metin (`span.m-secret-text`), göz düğmesi (bir
**IconButton**) ve `copy` verildiyse bir **CopyButton** vardır.

- `value`, `regions`, `mask`, `maskLength` ya da `revealed` değiştikçe metin yeniden kurulur. Gizli kısımlar
  `secretParts(value, regions)` ile ayrılır; her gizli kısım, maske karakterlerini (`aria-hidden`) ve ekran okuyucu
  için görünmez bir metni ("gizli, 12 karakter") taşıyan bir `span.m-secret-mask` olur.
- Bölgeler `[start, end]` dizin çiftleridir, `end` dahil değildir; negatif dizin sondan sayar; `end` yoksa "sonuna
  kadar" demektir. Örtüşen ya da bitişik aralıklar birleşir. Varsayılan `[[4, -4]]` ilk ve son dört karakteri gösterir;
  bu hiçbir şey gizlemeyecekse (8 ya da daha az karakterli değer), değerin tamamı gizlenir.
- Gösterilme durumu bir giriş alanının değeri gibi bir modeldir: varsayılan olarak denetimsizdir (`revealed` ya da
  `false` ile başlar, göz düğmesi çevirir), `bind:revealed={$open}` ile iki yönlüdür, ya da canlı bir `revealed` ve
  `onRevealChange` ile denetimlidir.
- Gösterilirken kök `is-revealed` alır ve değerin tamamı tek bir `span.m-secret-shown` olur.

## Prop'lar

- `value` — değer (zorunlu). Dizgi, `null` / `undefined` (boş) ya da erişimci; canlı değişebilir.
- `regions` — gizli aralıklar, ör. `[[0, -4]]` (son 4 dışında hepsi), `[[4, 12]]`, `[[4, 12], [16]]`. Varsayılan
  `[[4, -4]]`. Canlı.
- `mask` — gizli bir karakter yerine çizilen karakter. Varsayılan `"•"`.
- `maskLength` — her gizli aralığın kaç maske karakteri çizeceği. Varsayılan: gizlediği kadar. Sabit bir sayı (`6`)
  değerin uzunluğunu da gizler.
- `revealed` / `bind:revealed` — değerin tamamını gösterir. `setRevealed`, `bind:`'ın verdiği yazıcıdır; nadiren
  kendin yazarsın.
- `onRevealChange(revealed)` — göz düğmesi değeri gösterince ya da gizleyince çağrılır.
- `toggle` — göz düğmesi, varsayılan `true`. `false`: düğme yok; değer `revealed` neyse öyle kalır.
- `copy` — gizli olsun olmasın gerçek değeri kopyalayan düğme. Varsayılan `false`.
- `onCopy()` — değer kopyalandıktan sonra çağrılır.
- `mono` — eş aralıklı yazı, varsayılan `true` (anahtarlar ve sayılar hizalanır).
- `size` — `"md"` (varsayılan) ya da `"sm"` (daha küçük yazı ve `xs` düğmeler, tablolar için).
- `labels` — kendi metinlerin: `show` ("Show"), `hide` ("Hide"), `copy` ("Copy"), `copied` ("Copied") ve ekran
  okuyucunun duyduğu metin için `hidden(count)`. Varsayılanların hepsi çevrilir.
- `class` — köke eklenen sınıflar.

## Olaylar

Göz düğmesine basılınca `onRevealChange(revealed: boolean)`; başarılı bir kopyalamadan sonra `onCopy()`.

## Örnek

```tsx
import { Secret, Button } from "march/ui";

function ApiKeyRow(props: { apiKey: () => string; rotate: () => Promise<void> }) {
  let $show = false;
  return <div class="key-row">
    {/* first 8 shown, the rest masked with a fixed length; the eye writes back into $show */}
    <Secret value={props.apiKey} regions={[[8]]} maskLength={6} copy bind:revealed={$show}
      onCopy={() => console.info("key copied")} />
    <Button size="sm" variant="danger" on:click={props.rotate}>Rotate key</Button>
    {$show ? <p class="warn">Do not share this key.</p> : null}
  </div>;
}

function CardNumber(props: { number: string }) {
  // only the last four digits, no eye button: the full number is never shown here
  return <Secret value={props.number} regions={[[0, -4]]} mask="*" toggle={false} size="sm" />;
}
```

## Erişilebilirlik ve klavye

Maske karakterleri `aria-hidden` durumundadır; ekran okuyucu görünen kısımları ve her gizli kısım için "gizli, N
karakter" duyar (`labels.hidden` bunu değiştirir). Göz bir aç/kapa düğmesidir: adı basınca ne olacağını söyler
("Göster" / "Gizle"), `aria-pressed` değerin görünüp görünmediğini söyler. İki düğmeye de Tab ile ulaşılır, Enter ve
Boşluk ile çalışırlar.

## Sık yapılan hatalar

- Secret'ı bir koruma sanmak: tam değer yine JavaScript'inde (ve kopyala düğmesinde) durur. Değeri ekrandan ve DOM'dan
  uzak tutar, o kadar; kullanıcının görmemesi gereken gizli değerleri tarayıcıya hiç gönderme.
- `bind:` ya da `onRevealChange` olmadan `revealed={$show}` vermek: senin değerin kazanır, göz düğmesi onu değiştiremez.
- `maskLength`'in uzunluğu ekran okuyucudan da gizlemesini beklemek: okunan metin yine kaç karakter gizli olduğunu
  söyler. Uzunluk hassassa `labels.hidden`'a sabit bir metin ver (`() => "gizli"`).
- Çok kısa değerlerde kendi `regions` değerini kullanmak: kısa değeri tümüyle yalnızca varsayılan gizler; 8 karakterli
  bir değere elle yazılmış `[[4, -4]]` hiçbir şey gizlemez.
