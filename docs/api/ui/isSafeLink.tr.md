`isSafeLink(url)`, bir adresin bağlantıya konmasının güvenli olup olmadığını söyler. Sıradan web ve e-posta
bağlantılarını ve göreli yolları geçirir; kod çalıştırabilecek ya da beklenmedik bir şey yükleyebilecek her şeyi
(`javascript:`, `data:`, `vbscript:`, tuhaf şemalar) reddeder. March'ın Markdown çizici ve HTML temizleyicisi bunu
kullanır; bir bağlantı adresi başkasından geldiğinde (profil alanı, yorum, bir CMS) sen de kullanmalısın.

## Ne zaman kullanılır

- Kullanıcının verdiği bir adresi `href`'e koymadan önce: `<a href={isSafeLink(u) ? u : undefined}>`.
- Zengin içerik için kendi çiziciini yazarken.
- Markdown ya da temizlenmiş HTML içindeki bağlantılar: yapacak bir şey yok; `Markdown`, `markdownNodes` ve zengin metin
  temizleyicisi her bağlantıyı zaten denetler.
- Bir bağlantının yeni sekmede açılıp açılmayacağına ya da kendi sitende olup olmadığına karar vermek: bu fonksiyon
  bunların hiçbirini yapmaz.

## Nasıl çalışır

Metin önce temizlenir: denetim karakterleri ve boşluklar silinir (tarayıcılar bunları şemanın içinde yok sayar; klasik
bir hiledir: `java\tscript:`). Sonuç boş olmamalı ve şunlardan biri olmalıdır:

- `http://` ya da `https://`, `mailto:` veya `tel:` ile başlar (harf büyüklüğü fark etmez);
- sitenin kökünden bir yol (`/docs`); ama **`//host` değil** (başka yere işaret eden protokolsüz adres);
- bir parça (`#top`) ya da `./` ya da `../` ile başlayan yol;
- hiç şeması olmayan düz göreli adres (`docs/page.html`, `?page=2`); ilk `/`, `?` ya da `#`'den önce iki nokta üst üste
  olmamak şartıyla.

Bunun dışındaki her şey, örneğin `javascript:alert(1)`, `data:text/html,…`, `ftp://…`, `file:///…` ya da
`//evil.example`, `false` verir. Yalnızca metne bakar; adresi asla yüklemez ya da çözümlemez.

## Parametreler

- `url` — herhangi bir şey; metne çevrilir (`null` ve `undefined` boş sayılır ve güvensizdir).

## Dönüş değeri

Adres bağlanabilirse `true`, değilse `false`.

## Örnek

```tsx
import { isSafeLink } from "march/ui";

function Website(props: { url: string | null }) {
  // a profile field typed by a user: show a link only when it is safe
  return <If when={isSafeLink(props.url)}>
    <a href={props.url as string} rel="noopener noreferrer nofollow" target="_blank">{props.url}</a>
    <Else><span class="muted">No website</span></Else>
  </If>;
}
```

## Sık yapılan hatalar

- Adresi denetleyip sonra başka bir metni kullanmak: `href`'e koyduğun tam değeri doğrula.
- Güvenli bağlantıyı güvenilir site sanmak: yalnızca adresin türünü garanti eder, nereye gittiğini değil. Dış
  bağlantılara `rel="noopener noreferrer"` ekle.
- `ftp:` ya da özel uygulama şemaları (`slack://`) için kullanmak: bilerek reddedilir; onları kendin işle.
