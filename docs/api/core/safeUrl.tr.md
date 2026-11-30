`safeUrl(value, tag?)`, bir adresin `href` ya da `src` gibi bir özniteliğe konmasının güvenli olup olmadığını denetler ve
güvenliyse olduğu gibi, değilse `"about:blank"` döndürür. `<a href={userInput}>` içindeki bir `javascript:` metninin
tıklanınca çalışan betiğe dönüşmesini engelleyen budur. March bunu her URL özniteliği için senin yerine çağırır;
yalnızca böyle bir özniteliği elle atarken doğrudan ihtiyacın olur.

## Ne zaman kullanılır

- Öğeyi kendin kuruyorsan ve insanların ya da sunucuların denetlediği veriden `el.href = value` / `el.src = value`
  atıyorsan.
- Bir adresi gezinen ya da yükleyen bir kitaplığa veriyorsan (`window.open`, `location.assign`).
- JSX'te `<a href={link}>`, `<img src={url}>` gibileri otomatik denetlenir: hiçbir şey yapma.
- Kendi sunucularından oluşan izin listesi için: `safeUrl` yalnızca şemaya bakar, sunucuya bakmaz.

## Nasıl çalışır

Metin kırpılır ve şemasına (ilk `:`'dan önceki kısım) göre değerlendirilir:

- **Şemasız** (göreli adres: `/docs`, `a/b.png`, `?x=1`, `#top`): izinli.
- **`http:`, `https:`, `mailto:`, `tel:`, `sms:`**: izinli.
- **`blob:`** ve **`data:image/png|jpeg|jpg|gif|webp|avif;…`**: yalnızca `tag` `img`, `image`, `a`, `audio`, `video` ya da
  `source` ise izinli; diğer etiketlerde engellenir. Diğer `data:` türleri (HTML, SVG, metin) hiçbir zaman izinli değildir.
- **Geri kalan her şey** (`javascript:`, `vbscript:`, `file:`…): engellenir. Geliştirmede uyarı yazılır
  (`blocked unsafe URL "…"`) ve fonksiyon `"about:blank"` döndürür.

`null` ve `undefined` boş metne dönüşür. Denetim büyük/küçük harfe duyarsızdır. Fonksiyon sinyal okumaz; geliştirme
uyarısı dışında yan etkisi yoktur.

## Parametreler

- `v` (`unknown`): `String()` ile çevrilen ve kırpılan değer.
- `tag` (`string`, isteğe bağlı): `blob:` ve `data:image/…` kararını belirleyen küçük harfli öğe etiketi. Verilmezse bu
  ikisi engellenir.

## Dönüş değeri

`string`: izinliyse kırpılmış adres, değilse `"about:blank"`.

## Örnek

```tsx
import { safeUrl } from "march";

safeUrl("/pricing");                     // "/pricing"
safeUrl("https://marchjs.com");          // same
safeUrl("javascript:alert(1)");          // "about:blank"
safeUrl("data:image/png;base64,iVBOR", "img");   // allowed for an image
safeUrl("data:image/png;base64,iVBOR", "iframe"); // "about:blank"

// by hand: the destination comes from user content
function openExternal(link: string) {
  const a = document.createElement("a");
  a.href = safeUrl(link, "a");
  a.rel = "noopener noreferrer";
  a.click();
}
```

## Sık yapılan hatalar

- Sayfanın var olduğunu ya da sunucunun güvenilir olduğunu doğruladığını sanmak: yalnızca tehlikeli şemaları süzer.
- Çağırıp `"about:blank"`'ı yok saymak: engellenen bağlantı sessizce değiştirilir; kullanıcıya bildirmen gerekiyorsa
  kontrol et.
- `window.open(userUrl)` için atlamak: JSX öznitelikleri korunur, doğrudan çağrılar korunmaz.
- Değer olarak önceden kodlanmış HTML vermek: bu bir adres denetimidir, HTML temizleyici değil.
