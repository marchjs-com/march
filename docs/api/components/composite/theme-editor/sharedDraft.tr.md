`sharedDraft(href?)` bir paylaşım bağlantısının taşıdığı temayı okur. Adreste `?`, `#` ya da `&`'den sonra gelen
`theme=<kod>` parametresini arar ve kodu `decodeDraft`'a verir. `ThemeDraft` döndürür; adreste tema yoksa ya da kod
bozuksa `null`. `ThemeEditor` başlarken sana gönderilmiş bir temayı açmak için bunu çağırır.

## Ne zaman kullanılır

- Kendi sayfanın yüklendiği adresten tema açmak: **sharedDraft()**.
- Başka yerden aldığın bir bağlantıyı ayrıştırmak: **sharedDraft(link)**.
- Elinde yalnız kod varsa: **decodeDraft**.

## Nasıl çalışır

Varsayılan `href` geçerli sayfa adresidir (`location.href`; `location` yoksa boş metin). Kalıp
`[?#&]theme=([\w-]+)`'dir; yani `?theme=…`, `#/rota?theme=…` biçimli hash rotaları ve başka parametrelerden sonra
`&theme=…` için çalışır. Adresi değiştirmez: adres çubuğunda kalmasını istemiyorsan parametreyi kendin kaldır
(yönlendirici ya da `history.replaceState` ile).

## Parametreler

- `href` — içinde aranacak adres. Varsayılan: geçerli sayfa.

## Dönüş değeri

Normalleştirilmiş bir `ThemeDraft` ya da `null`.

## Örnek

```ts
import { sharedDraft, applyDraft } from "march/components/composite/theme-editor";

// at startup: if the page was opened from a share link, show that theme
const shared = sharedDraft();
if (shared) applyDraft(shared);

console.log(sharedDraft("https://x.dev/?a=1&theme=abc")); // null: "abc" is not a valid code
```

## Sık yapılan hatalar

- Yönlendirici hash'i yerleştirmeden önce çağırmak: hash yönlendirmede adresi gezinme başladıktan sonra oku.
- Null olmayan sonucun güvenilir veri olduğunu sanmak: yalnız biçimi doğrudur. Renkler hiçbir palete karşı denetlenmez.
