`NotForYou`, dürüst anti-açılış bloğudur: ürünün kimin için **olmadığını** ve isteğe bağlı olarak kimin için olduğunu açıkça
söyler. İnsanlara ne zaman uzaklaşmaları gerektiğini söylemek güven kurar ve zaten ayrılacak ziyaretçileri eler.
`check` ile liste etkileşimli olur: her satır, ziyaretçinin üstünü çizmek için dokunabileceği ("bu ben değilim") bir
karttır ve bir sonuç satırı kaç tanesinin hâlâ geçerli olduğunu özetler.

## Ne zaman kullanılır

- Bir ürün sayfasında "şunlar için değil" bölümü: **NotForYou**.
- Alternatiflerle özellik özellik karşılaştırma: `HonestCompare`.
- Düz bir fayda listesi: `variant="list"` ile `FeatureGrid`.
- Gerçek cevapların saklandığı doğru/yanlış anketi: bu blok değil, bir form.

## Nasıl çalışır

`items` "sizin için değil" satırlarıdır: `{ text, detail?, instead? }` (`text` satır, `detail` bir cümle daha, `instead`
olumlu yüz). `forYou` verilirse aynı biçimde ikinci bir listedir ve ilkinin yanında onay işaretleriyle çizilir. `title` ve
`forYouTitle` iki listenin başlığıdır (varsayılan "Not for you if…" ve "For you if…"; `false` başlığı kaldırır).

Her satır yuvarlak bir işaretli `ListRow`'dur: "değil" satırında çarpı, "için" satırında tik. `mark={false}` işaretleri
kaldırır; `mark={(state, item, index) => content}` kendi işaretinizi çizer; `state` `"not"`, `"marked"` ya da `"for"`'dur.

`check` ile "değil" satırları geçiş kartlarına (`role="checkbox"` olan bir düğme) dönüşür:

- Başta her kart "kırmızıdır" ve küçük bir ipucu "Not you? Tap it!" (`hint`) ile "That's me" (`meLabel`) der.
- Dokunmak satırın üstünü çizer, yeşile çevirir, çarpıyı hareketle tike döndürür, ipucunu "Not you"a (`markedHint`)
  değiştirir ve öğenin `instead` metnini gösterir. Bir daha dokunmak geri alır.
- Listelerin altında bir sonuç satırı (nazik bir durum) gösterilir. Varsayılan olarak önce "Strike out the lines that are
  not you." der, sonra "2 of 4 still apply. Worth a closer look before you decide.", sonra "None of these is you. Good:
  read on." (bkz. `notForYouVerdict`). `verdict={(n, total) => content}` onu değiştirir, `verdict={false}` kaldırır.
- `onCheck(marked)` her dokunuştan sonra üstü çizilen satırların sıralı indeksleriyle çağrılır.

`variant`: `cards` (varsayılan) ya da `list` (aralarında çizgi olan yalın satırlar). `forYou` listesi hiçbir zaman
işaretlenebilir değildir.

## Prop'lar

- `items` (zorunlu), `forYou`, `title`, `forYouTitle`.
- `check`, `verdict`, `onCheck`, `meLabel`, `hint`, `markedHint` — etkileşimli kip.
- `variant`, `mark`, `class`.

## Örnek

```tsx
import { NotForYou } from "march/landing";

function Honest() {
  return <NotForYou
    check
    title="This might not be for you if…"
    forYouTitle="This is for you if…"
    meLabel="That's me"
    items={[
      { text: "You need an on-premise installation", detail: "We are cloud only.", instead: "You are happy with a hosted service." },
      { text: "You want a 500-page admin template", instead: "You prefer building from small parts." },
      { text: "You need Internet Explorer support" },
    ]}
    forYou={[
      { text: "You ship a web app with a small team" },
      { text: "You care about speed and accessibility" },
    ]}
    onCheck={(marked) => console.log("struck out:", marked)}
  />;
}
```

## Erişilebilirlik ve klavye

İşaretlenebilir kart, `role="checkbox"` ve `aria-checked` olan gerçek bir düğmedir; Tab ona ulaşır, Enter ya da Space
değiştirir. Yuvarlak işaretler, "That's me" etiketi ve ipucu süstür (anlamı kartın kendi metni taşır). Sonuç nazik bir canlı
bölgedir; her değişimden sonra yeni sonuç duyurulur.

## Sık yapılan hatalar

- `check`'i tek öğeyle kullanmak: tek dokunuştan sonra sonuç "None of these is you" der; en az üç öğe verin.
- Olumlu metni `detail`'a koymak: `detail` her zaman görünür; `instead` yalnız satırın üstü çizilince açılır.
- `forYou` satırlarının dokunulabilir olmasını beklemek: yalnız "sizin için değil" listesi etkileşimlidir.
- Küçümseyen ya da alaycı satırlar: blok cömert olduğu için işe yarar; her satırı somut ve nazik tutun.
