`shareUrl(draft, href?)` taslağı bir `ThemeEditor`'da açan bağlantıyı üretir: geçerli sayfa adresi artı
`encodeDraft(draft)` değerini taşıyan bir `theme` sorgu parametresi. Editör başlarken bunu okur (`share` prop'u açıksa);
böylece bir tasarımcı, sunucu olmadan, yaptığı temayı tam olarak iş arkadaşına gönderebilir.

## Ne zaman kullanılır

- Editörün yanındaki "Paylaş" düğmesi: **shareUrl**.
- Temayı adresten geri okumak: **sharedDraft**.
- Adressiz, yalnız bir belirteç: **encodeDraft**.

## Nasıl çalışır

`href` varsayılan olarak geçerli sayfadır (`location.href`; `location` olmayan yerlerde, örn. testlerde
`http://localhost/`). Adres `URL` ile ayrıştırılır, `theme` ayarlanır (var olan `theme` parametresi değiştirilir,
diğer parametreler ve `#/rota` hash'i kalır) ve tam adres döndürülür. Hiçbir şey yüklenmez; tema bağlantının
kendisidir, bu yüzden tam taslakların bağlantıları uzundur.

## Parametreler

- `draft` — bir `ThemeDraft`.
- `href` — üzerine kurulacak adres. Varsayılan: geçerli sayfa. Bağlantıyı başka bir yerden üretiyorsan editör
  sayfanın adresini ver.

## Dönüş değeri

Bağlantı, bir metin.

## Örnek

```tsx
import { shareUrl, ThemeEditor } from "march/components/composite/theme-editor";
import { CopyButton } from "march/ui";

export function Share() {
  let $draft = null; // bind:value gives the editor's draft
  return (
    <>
      <ThemeEditor bind:value={$draft} />
      <CopyButton text={() => ($draft ? shareUrl($draft, "https://app.example.com/theme") : "")} label="Copy link" />
    </>
  );
}
```

## Sık yapılan hatalar

- İçinde `ThemeEditor` olmayan ya da `share={false}` olan bir sayfaya bağlantı paylaşmak: bağlantıyı kimse okumaz.
- Bağlantının her sohbet ya da SMS sınırına sığacak kadar kısa olmasını beklemek.
