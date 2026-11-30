`decodeDraft(code)`, `encodeDraft`'ın tersidir: bir temanın URL'de güvenle taşınabilen metin kodunu eksiksiz ve
geçerli bir `ThemeDraft`'a çevirir; metin böyle bir kod değilse `null` döner. Paylaşım bağlantılarının (`?theme=<code>`)
ve `draftCss`'in stil dosyasının başına yazdığı yorumun arkasındaki fonksiyon budur.

## Ne zaman kullanılır

- Elinde yalnız kod varsa (bağlantıdan, QR koddan, veritabanı alanından): **decodeDraft**.
- Elinde tam bir bağlantı varsa: **sharedDraft(href)** kodu bulup `decodeDraft`'ı senin yerine çağırır.
- Elinde ne olduğu belirsiz yapıştırılmış metin varsa (JSON, CSS, bağlantı ya da kod): biçimi kendisi anlayan
  **importTheme**.

## Nasıl çalışır

Kod base64url metnidir (harf, rakam, `-` ve `_`; dolgu yok). `decodeDraft` onu UTF-8'e çözer, JSON'u ayrıştırır ve
`normalizeDraft`'tan geçirir; böylece sonuç her zaman eksiksizdir: eksik alanlar varsayılan alır, sayılar izinli
aralıklara sıkıştırılır. Yolda bir şey başarısız olursa (base64 değil, JSON değil, `light` ve `dark` içeren nesne
değil) sonuç `null` olur; fonksiyon hiçbir zaman hata fırlatmaz.

## Parametreler

- `code` — `encodeDraft`'ın ürettiği metin.

## Dönüş değeri

Bir `ThemeDraft` ya da `null`.

## Örnek

```ts
import { decodeDraft, encodeDraft, presetCopy } from "march/components/composite/theme-editor";

const code = encodeDraft(presetCopy("neon"));
const back = decodeDraft(code);
console.log(back?.name); // "Neon (copy)"
console.log(decodeDraft("not a theme")); // null
```

## Sık yapılan hatalar

- Tüm URL'yi vermek: bunun için `sharedDraft(url)` var.
- Sonucun girdinin birebir aynısı olduğuna güvenmek: sonuç normalleştirilir, aralık dışı sayılar sıkıştırılmış gelir.
